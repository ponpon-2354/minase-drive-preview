// 自動車教習モードの判定器の土台（K-f）。
// 新しい kind の判定は K-g 以降で cp.kind ごとに足す。土台は通過イベントと loc / 停止 / 合図ログだけを提供する。
// 未知の kind（将来の railway など）は node 型として扱い、通過イベントだけ出す。
import { fumikiriState, FK } from './fumikiri.js?v=0.9.18';
const STOP_V = 0.3, STOP_HOLD = 0.5, FRONT = 1.7;
const EV_MAX = 2000, WINK_MAX = 500;
const NODE_REACH = 25;

// 横断歩道テーブル：中間横断歩道は city.crosswalks、信号交差点は進入 edge ごとにゼブラ帯を合成する。
export function buildCrosswalkTable(city) {
  const tbl = [];
  for (const c of city.crosswalks || []) tbl.push({ e: c.e, s: c.s, x: c.x, z: c.z, kind: 'mid', node: null });
  for (const n of city.nodes) {
    if (n.ctrl !== 'signal') continue;
    for (const e of city.edges) if (e.to === n.id) tbl.push({ e: e.id, s: e.len + 2.5, band: [e.len + 0.5, e.len + 4.5], x: n.x, z: n.z, kind: 'signal', node: n.id });
  }
  return tbl;
}

const normAng = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class KyoshuJudge {
  constructor(city, layout) {
    this.city = city;
    this.cwTable = buildCrosswalkTable(city);
    this.cps = this._resolve(layout && layout.checkpoints ? layout.checkpoints : []);
    this.records = []; this.events = []; this.winkLog = [];
    this.loc = null; this.prevLoc = null; this.prevWink = 0; this.t = 0; this.stopTrk = null;
    this._kgCursor = 0; this._kg = this._kgFresh();
    this.noEntry = this._resolveOneway(layout && layout.oneway ? layout.oneway : []);
  }
  // 一方通行宣言 {axis,c,a,b,dir} → 許可方向と逆向きの edge id 集合（宣言なしなら空＝不活性）
  _resolveOneway(list) {
    const city = this.city, out = new Set();
    for (const d of list) for (const e of city.edges) {
      const r = e.seg && e.seg.road; if (!r || r.axis !== d.axis || r.c !== d.c) continue;
      const A = city.nodes[e.from], B = city.nodes[e.to], ns = d.axis === 'ns';
      const lo = ns ? Math.min(A.z, B.z) : Math.min(A.x, B.x), hi = ns ? Math.max(A.z, B.z) : Math.max(A.x, B.x);
      if (!(lo >= d.a && hi <= d.b)) continue;
      if (((ns ? e.d[1] : e.d[0]) >= 0 ? 1 : -1) !== d.dir) out.add(e.id);
    }
    return out;
  }
  _kgFresh() { return { sig: null, cw: new Map(), cwSlow: new Map(), slow: new Map(), spd: null, appr: null, lcCool: -Infinity, started: false, park: new Map(), parkDone: new Set(), lastHit: -Infinity, rev: { dist: 0, done: false }, ow: null }; }
  _resolve(list) {
    const city = this.city, out = [];
    for (const def of list) {
      const cp = { ...def, state: 'pending' };
      try {
        if (def.node != null && (def.kind !== 'crosswalk' && def.kind !== 'speed')) {
          const [x, z] = String(def.node).split(',').map(Number);
          const n = city.nodeAt(x, z);
          if (n) { cp.node = n.id; cp.ins = city.edges.filter(e => e.to === n.id).map(e => e.id); } else cp.broken = true;
        } else if (def.kind === 'crosswalk') {
          const zones = [];
          for (const cw of city.crosswalks || []) {
            const e = city.edges[cw.e], r = e && e.seg && e.seg.road;
            if (!r || r.axis !== def.axis || r.c !== def.c) continue;
            const along = def.axis === 'ew' ? cw.x : cw.z;
            if (Math.abs(along - def.at) < 1e-6) zones.push({ e: cw.e, s: cw.s });
          }
          cp.zones = zones; if (!zones.length) cp.broken = true;
        } else if (def.kind === 'fumikiri') { // 踏切（K-k）：道路 axis/c 上の両方向 edge から、線路帯（x=at±半幅）の入口・出口・停止線を edge ローカル s で解決
          const zones = [], at = def.at, H = FK.HALF;
          for (const e of city.edges) {
            const r = e.seg && e.seg.road; if (!r || r.axis !== def.axis || r.c !== def.c) continue;
            const A = city.nodes[e.from], B = city.nodes[e.to];
            if (!(at >= Math.min(A.x, B.x) && at <= Math.max(A.x, B.x))) continue;
            const sg = e.d[0] >= 0 ? 1 : -1, sOf = x => (x - e.x0) * sg, s0 = sg > 0 ? sOf(at - H) : sOf(at + H), s1 = sg > 0 ? sOf(at + H) : sOf(at - H);
            zones.push({ e: e.id, s0, s1, sc: sOf(at), sL: s0 - FK.STOP_GAP });
          }
          cp.zones = zones; if (zones.length < 2) cp.broken = true;
        } else if (def.kind === 'speed') {
          const zones = [];
          for (const e of city.edges) {
            const A = city.nodes[e.from], B = city.nodes[e.to], r = e.seg && e.seg.road;
            if (!r || r.axis !== def.axis || r.c !== def.c) continue;
            const ns = def.axis === 'ns';
            const lo = ns ? Math.min(A.z, B.z) : Math.min(A.x, B.x), hi = ns ? Math.max(A.z, B.z) : Math.max(A.x, B.x);
            if (!(lo >= def.a && hi <= def.b)) continue;
            // edge ローカル s：edge 始点の沿軸座標 p0 と進行方向の符号から変換
            const p0 = ns ? e.pts[0][1] : e.pts[0][0], sign = (ns ? e.d[1] : e.d[0]) >= 0 ? 1 : -1;
            const sa = (def.a - p0) * sign, sb = (def.b - p0) * sign;
            zones.push({ e: e.id, s0: Math.max(0, Math.min(sa, sb)), s1: Math.min(e.len, Math.max(sa, sb)) });
          }
          cp.zones = zones; if (!zones.length) cp.broken = true;
        } else cp.broken = true;
      } catch (err) { cp.broken = true; }
      out.push(cp);
    }
    return out;
  }
  _ev(ev) { this.events.push({ t: this.t, ...ev }); if (this.events.length > EV_MAX) { const n = this.events.length - EV_MAX; this.events.splice(0, n); this._kgCursor = Math.max(0, this._kgCursor - n); } }

  locate(x, z, yaw) {
    const city = this.city, fx = Math.sin(yaw), fz = Math.cos(yaw), prev = this.loc;
    const near = [], seen = new Set();
    const push = id => { if (id != null && !seen.has(id) && city.edges[id]) { seen.add(id); near.push(id); } };
    if (prev) {
      push(prev.e);
      const pe = city.edges[prev.e];
      for (const id of city.nodes[pe.to].out) push(id);
      for (const id of city.nodes[pe.from].inn) { push(id); push(city.edges[id].rev); }
    }
    let best = this._scan(near, x, z, fx, fz, prev);
    if (!best) best = this._scan(city.edges.map(e => e.id).filter(id => !seen.has(id)), x, z, fx, fz, prev);
    if (!best) return prev ? { ...prev, inside: true } : null;
    return this._finish(best, x, z);
  }
  _scan(order, x, z, fx, fz, prev) {
    const city = this.city;
    let best = null;
    for (const id of order) {
      const e = city.edges[id], lim = e.base + e.lanes * e.lw + 4, cont = prev && prev.e === id;
      let eb = null;
      for (let i = 0; i < e.pts.length - 1; i++) {
        const a = e.pts[i], b = e.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
        if (ux * fx + uz * fz <= (cont ? -0.2 : 0.3)) continue;
        const t = Math.max(i === 0 ? -3 : 0, Math.min(i === e.pts.length - 2 ? l + 6 : l, (x - a[0]) * ux + (z - a[1]) * uz)); // 端の区間だけ延長（s∈[-3,len+6]）
        const raw = (x - a[0]) * ux + (z - a[1]) * uz; if (Math.abs(raw - t) > 1e-6) continue; // 区間外の点は採用しない
        const px = a[0] + ux * t, pz = a[1] + uz * t;
        const lat = (x - px) * uz + (z - pz) * -ux; // 左方向 (d[1], -d[0])
        const s = e.cum[i] + t;
        if (s < -3 || s > e.len + 6 || Math.abs(lat) > lim) continue;
        const key = Math.abs(lat) + (s < 0 ? -s : s > e.len ? s - e.len : 0) * 1e-3; // 同点は edge 範囲内を優先
        if (!eb || key < eb.key) eb = { s, lat, key };
      }
      if (eb && (!best || eb.key < best.key)) best = { e, s: eb.s, lat: eb.lat, key: eb.key };
    }
    return best;
  }
  _finish(best, x, z) {
    const city = this.city, e = best.e, s = best.s, hd = city.headAt(e, s);
    let bk = 0, bd = Infinity;
    for (let k = 0; k < e.lanes; k++) { const p = city.lanePos(e, k, s); const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; bk = k; } }
    const bp = city.lanePos(e, bk, s);
    const off = (x - bp[0]) * Math.cos(hd) - (z - bp[1]) * Math.sin(hd);
    return { e: e.id, s, k: bk, off, lat: best.lat, nodeNear: s >= e.len - 1 ? e.to : null, inside: false };
  }

  update(dt, w) {
    const city = this.city;
    this.t = w.t != null ? w.t : this.t + dt;
    const loc = this.locate(w.x, w.z, w.yaw);
    const prevLoc = this.loc; this.prevLoc = prevLoc; this.loc = loc;
    let turnNode = null, trans = false;
    // 3. edge 遷移
    if (prevLoc && loc && prevLoc.e !== loc.e) {
      trans = true;
      const pe = city.edges[prevLoc.e], ne = city.edges[loc.e];
      const dHead = normAng(city.headAt(ne, 0) - city.headAt(pe, pe.len));
      let turn = 'straight';
      if (Math.abs(dHead) > 2.6) turn = 'uturn'; else if (dHead > 0.6) turn = 'left'; else if (dHead < -0.6) turn = 'right';
      turnNode = pe.to;
      this._ev({ type: 'turn', from: prevLoc.e, to: loc.e, node: pe.to, turn, dHead });
    }
    // 4. 合図ログ
    const wk = w.wink || 0;
    if (wk !== this.prevWink) {
      this.winkLog.push({ t: this.t, dir: wk, phase: wk ? 'on' : 'off', e: loc ? loc.e : undefined, s: loc ? loc.s : undefined, x: w.x, z: w.z });
      if (this.winkLog.length > WINK_MAX) this.winkLog.splice(0, this.winkLog.length - WINK_MAX);
      this.prevWink = wk;
    }
    // 5. 停止検出
    if (trans && this.stopTrk && this.stopTrk.approach) {
      const k = this.stopTrk;
      this._ev({ type: 'stop', e: k.e, ctrl: k.ctrl, result: k.stopped ? 'stopped' : 'rolled', dStop: k.dStop, dMin: k.dMin });
    }
    if (trans) this.stopTrk = null;
    if (loc) {
      const e = city.edges[loc.e];
      if (e.ctrl === 'stop' || e.ctrl === 'signal') {
        if (!this.stopTrk || this.stopTrk.e !== e.id) this.stopTrk = { e: e.id, ctrl: e.ctrl, approach: false, stillT: 0, stopped: false, dStop: null, dMin: Infinity };
        const k = this.stopTrk, dFront = (e.len - loc.s) - FRONT;
        if (e.len - loc.s < 15) {
          k.approach = true;
          if (dFront < k.dMin) k.dMin = dFront;
          if (Math.abs(w.vx) < STOP_V) { k.stillT += dt; if (k.stillT >= STOP_HOLD && !k.stopped) { k.stopped = true; k.dStop = dFront; } } else k.stillT = 0;
        }
      } else this.stopTrk = null;
    }
    // 6. チェックポイント
    for (const cp of this.cps) {
      if (cp.broken || cp.state === 'passed') continue;
      const kind = cp.kind;
      if (kind === 'crosswalk') {
        for (const z of cp.zones) {
          if (cp.state === 'pending' && loc && loc.e === z.e && Math.abs(loc.s - z.s) < 20) { cp.state = 'reached'; this._ev({ type: 'cp', cp: cp.id, phase: 'reach' }); }
          if (cp.state === 'reached' && ((loc && loc.e === z.e && loc.s > z.s + 3) || (trans && prevLoc && prevLoc.e === z.e))) { cp.state = 'passed'; this._ev({ type: 'cp', cp: cp.id, phase: 'pass' }); break; }
        }
      } else if (kind === 'fumikiri') {
        for (const z of cp.zones) {
          if (cp.state === 'pending' && loc && loc.e === z.e && z.s0 - loc.s > 0 && z.s0 - loc.s < 25) { cp.state = 'reached'; cp.zone = z.e; this._ev({ type: 'cp', cp: cp.id, phase: 'reach' }); }
          if (cp.state === 'reached' && cp.zone === z.e && loc && loc.e === z.e && loc.s - FRONT > z.s1) { cp.state = 'passed'; this._ev({ type: 'cp', cp: cp.id, phase: 'pass' }); break; }
        }
      } else if (kind === 'speed') {
        for (const z of cp.zones) {
          const inZ = loc && loc.e === z.e && loc.s >= z.s0 && loc.s <= z.s1;
          if (cp.state === 'pending' && inZ) { cp.state = 'reached'; cp.zone = z.e; this._ev({ type: 'cp', cp: cp.id, phase: 'reach' }); }
          else if (cp.state === 'reached' && cp.zone === z.e && !inZ) { cp.state = 'passed'; this._ev({ type: 'cp', cp: cp.id, phase: 'pass' }); break; }
        }
      } else {
        if (cp.state === 'pending' && loc && cp.ins.includes(loc.e) && (city.edges[loc.e].len - loc.s) < NODE_REACH) { cp.state = 'reached'; this._ev({ type: 'cp', cp: cp.id, phase: 'reach' }); }
        if (cp.state === 'reached' && turnNode === cp.node) { cp.state = 'passed'; this._ev({ type: 'cp', cp: cp.id, phase: 'pass' }); }
      }
    }
    this._kgJudge(dt, w, loc, prevLoc);
  }

  // ---------------- K-g 判定（第1部12項目）----------------
  _kgJudge(dt, w, loc, prevLoc) {
    const city = this.city, K = this._kg, t = this.t, vx = Math.abs(w.vx || 0), kmh = vx * 3.6;
    const cars = w.cars || [], peds = w.peds || [], hit = w.hit || 0;
    const nodeCps = this.cps.filter(c => !c.broken && c.node != null && c.kind !== 'crosswalk' && c.kind !== 'speed');
    // 新しい基盤イベントを順に処理
    const evs = this.events.slice(this._kgCursor); this._kgCursor = this.events.length;
    for (const ev of evs) {
      if (ev.type === 'stop') this._kgStop(ev, nodeCps);
      else if (ev.type === 'turn') {
        this._kgSignalFinal(ev);
        this._kgTurnWink(ev);
        this._kgTurnMethod(ev, nodeCps, cars);
        this._kgPriority(ev, nodeCps, cars);
        for (const cp of nodeCps) if (cp.kind === 'slow' && cp.node === ev.node) { const st = K.slow.get(cp.id); if (st) st.pending = true; }
      }
    }
    const e = loc ? city.edges[loc.e] : null;
    if (loc && e) {
      this._kgSignalTrack(dt, w, loc, e, vx);
      this._kgCrosswalk(dt, loc, e, vx, kmh, peds);
      this._kgSpeed(dt, loc, e, kmh);
      this._kgSlow(loc, e, kmh, nodeCps);
      this._kgLaneChange(w, loc, prevLoc, e, vx);
      this._kgApproach(loc, e);
      this._kgOneway(dt, loc, vx);
      this._kgReverse(dt, loc, vx);
      this._kgFumikiri(dt, loc, vx);
    }
    this._kgStart(w, vx);
    this._kgParked(w, cars, kmh);
    this._kgCollision(w, peds, hit, vx);
  }

  // 4.1 一時停止
  _kgStop(ev, nodeCps) {
    const node = this.city.edges[ev.e].to;
    const cp = nodeCps.find(c => (c.kind === 'stop' || c.kind === 'priority') && c.node === node);
    if (!cp) return;
    if (ev.result === 'stopped' && ev.dStop >= -0.3) return;
    if (ev.result === 'stopped' && ev.dStop >= -4.0) this.addRecord('一時不停止', 10, '停止線を越えて停止（小）', cp.id);
    else this.addRecord('一時不停止', 20, ev.result === 'rolled' ? '停止せずに通過（大）' : '停止線を大きく越えて停止（大）', cp.id);
  }

  // 4.14 踏切（K-k）。入口＝自車前端が線路帯に入る瞬間。警報中なら −40（不停止は二重に付けない）。警報なしなら停止線での一時停止を判定（一時不停止と同区分）。
  // 停止検出は stopTrk と同じ定数（STOP_V / STOP_HOLD / FRONT）と dStop の定義（停止線までの距離・前端基準）を使う専用トラッカー。
  // 既存 stopTrk は edge 終端の停止線（stop/signal 制御）専用で、edge 途中に停止線がある踏切は別トラッカーにして既存の挙動を一切変えない。
  _kgFumikiri(dt, loc, vx) {
    const K = this._kg; if (!K.fk) K.fk = new Map();
    for (const cp of this.cps) {
      if (cp.broken || cp.kind !== 'fumikiri') continue;
      for (const z of cp.zones) {
        const key = cp.id + ':' + z.e;
        if (z.e !== loc.e) { K.fk.delete(key); continue; }
        let k = K.fk.get(key); if (!k) K.fk.set(key, k = { still: 0, stopped: false, dStop: null, entered: false });
        const front = loc.s + FRONT, dStop = z.sL - front;
        if (!k.entered) {
          if (front < z.s0) {
            if (dStop < 15) { // 停止線の手前15mから停止を監視（stopTrk と同じ形）
              if (vx < STOP_V) { k.still += dt; if (k.still >= STOP_HOLD && !k.stopped) { k.stopped = true; k.dStop = dStop; } } else k.still = 0;
            }
          } else {
            k.entered = true;
            const fk = this.city.fumikiri, st = (fk && fk.state ? fk.state : fumikiriState)(this.t);
            if (st.alarm) this.addRecord('警報中の踏切進入', 40, '警報中に踏切へ進入', cp.id);
            else if (k.stopped && k.dStop >= -0.3) { /* 停止線の手前で一時停止＝正常 */ }
            else if (k.stopped && k.dStop >= -4.0) this.addRecord('踏切不停止', 10, '停止線を越えて停止（小）', cp.id);
            else this.addRecord('踏切不停止', 20, k.stopped ? '停止線を大きく越えて停止（大）' : '停止せずに通過（大）', cp.id);
            this._ev({ type: 'fumikiri', e: z.e, alarm: st.alarm, result: k.stopped ? 'stopped' : 'rolled', dStop: k.dStop });
          }
        } else if (front < z.sL - 1) { K.fk.delete(key); } // 下がって出直した：再判定
      }
    }
  }

  // 4.2 信号：接近状態の維持
  _kgSignalTrack(dt, w, loc, e, vx) {
    const K = this._kg;
    const cp = e.ctrl === 'signal' ? this.cps.find(c => !c.broken && c.kind === 'signal' && c.ins.includes(e.id)) : null;
    if (!cp) { K.sig = null; return; }
    if (!K.sig || K.sig.e !== e.id) K.sig = { e: e.id, cp, firstY: null, cross: null, prevD: null, judged: false, still: 0 };
    const k = K.sig, dFront = (e.len - loc.s) - FRONT;
    if (!k.judged && dFront < 40) {
      const color = this.city.sig(this.city.nodes[e.to], e.axis, this.t);
      if (color === 'y' && !k.firstY && !k.cross) k.firstY = { dFront, vx };
      if (k.cross === null && k.prevD !== null && k.prevD >= 0 && dFront < 0) k.cross = color;
      if (k.cross === 'r') {
        if (vx < STOP_V) k.still += dt; else k.still = 0;
        if (k.still >= STOP_HOLD && -dFront <= 0.5) { this.addRecord('信号無視', 10, '赤で停止線を越えたが横断歩道の手前で停止（小）', cp.id); k.judged = true; }
      }
    }
    k.prevD = dFront;
  }
  _kgSignalFinal(ev) {
    const k = this._kg.sig;
    if (!k || k.e !== ev.from) return;
    this._kg.sig = null;
    if (k.judged || k.cross === null || k.cross === 'g') return;
    if (k.cross === 'y') {
      const f = k.firstY;
      if (f && f.dFront >= 10 && f.vx * f.vx / (2 * 3.5) <= f.dFront - 1) this.addRecord('信号無視', 10, '黄：止まれるのに進入', k.cp.id);
    } else if (k.cross === 'r') this.addRecord('信号無視', 40, '赤で進入（大）', k.cp.id);
  }

  // 4.3 横断歩行者の優先（信号交差点のゼブラ帯 kind 'signal' の歩行者判定はこの段階では行わない＝信号判定に委ねる）
  _kgCrosswalk(dt, loc, e, vx, kmh, peds) {
    const K = this._kg;
    for (const key of [...K.cw.keys()]) if (K.cw.get(key).e !== loc.e) K.cw.delete(key);
    for (const key of [...K.cwSlow.keys()]) if (K.cwSlow.get(key).e !== loc.e) K.cwSlow.delete(key);
    for (const cp of this.cps) {
      if (cp.broken || cp.kind !== 'crosswalk') continue;
      for (const z of cp.zones) {
        if (z.e !== loc.e) continue;
        const key = z.e + ':' + z.s, dCW = (z.s - loc.s) - FRONT;
        // 優先
        let st = K.cw.get(key); if (!st) K.cw.set(key, st = { e: z.e, armed: false, sat: false, still: 0, done: false });
        if (!st.done) {
          const ped = dCW > 4 && dCW <= 30 && peds.some(q => q.mid && q.mid.e === z.e && Math.abs(q.mid.s - z.s) < 1 && q.path && q.pi === 1);
          if (ped) st.armed = true;
          if (st.armed && !st.sat) {
            if (vx < STOP_V) { st.still += dt; if (st.still >= STOP_HOLD && dCW >= -0.3) st.sat = true; } else st.still = 0;
          }
          if (dCW < 0) { if (st.armed && !st.sat) this.addRecord('横断歩行者妨害', 20, '横断歩道で歩行者を優先しなかった', cp.id); st.done = true; }
        }
        // 徐行
        let sl = K.cwSlow.get(key); if (!sl) K.cwSlow.set(key, sl = { e: z.e, max: 0, done: false });
        if (!sl.done) {
          if (Math.abs(dCW) < 5 && kmh > sl.max) sl.max = kmh;
          if (dCW < 0) { if (sl.max > 10) this.addRecord('徐行違反', 10, '横断歩道を' + Math.round(sl.max) + 'km/hで通過', cp.id); sl.done = true; }
        }
      }
    }
  }

  // 4.4 制限速度
  _kgSpeed(dt, loc, e, kmh) {
    const K = this._kg;
    if (!K.spd || K.spd.e !== e.id) K.spd = { e: e.id, tm: 0, max: 0, done: false };
    const k = K.spd, ex = kmh - e.lim;
    if (ex > 0) { k.tm += dt; if (ex > k.max) k.max = ex; } else { k.tm = 0; k.max = 0; }
    if (!k.done && k.tm >= 1.0) {
      k.done = true;
      const sp = this.cps.find(c => !c.broken && c.kind === 'speed' && c.zones.some(z => z.e === loc.e && loc.s >= z.s0 && loc.s <= z.s1));
      this.addRecord('制限速度超過', k.max <= 10 ? 10 : 20, '制限' + e.lim + 'km/hを' + Math.round(k.max) + 'km/h超過', sp ? sp.id : null);
    }
  }

  // 4.5 徐行（node 型 slow CP）
  _kgSlow(loc, e, kmh, nodeCps) {
    const K = this._kg;
    for (const cp of nodeCps) {
      if (cp.kind !== 'slow') continue;
      let st = K.slow.get(cp.id); if (!st) K.slow.set(cp.id, st = { max: 0, pending: false });
      if (!st.pending) { if (cp.ins.includes(loc.e) && (e.len - loc.s) - FRONT < 3 && kmh > st.max) st.max = kmh; continue; }
      if (e.from === cp.node && loc.s < 10) { if (kmh > st.max) st.max = kmh; continue; }
      if (st.max > 10) this.addRecord('徐行違反', 10, '徐行区間を' + Math.round(st.max) + 'km/hで通過', cp.id);
      st.max = 0; st.pending = false;
    }
  }

  // 4.6 合図
  _kgTurnWink(ev) {
    if (ev.turn !== 'left' && ev.turn !== 'right') return;
    const dir = ev.turn === 'left' ? -1 : 1, name = dir < 0 ? '左折' : '右折';
    // off は turn 時刻より前のもののみ有効（同一フレームの自動キャンセルは救う）
    const log = this.winkLog; let on = null;
    for (let i = log.length - 1; i >= 0; i--) {
      const l = log[i]; if (l.t > ev.t) continue;
      if (l.phase === 'on' && l.dir === dir) { on = l; break; }
      if (l.t < ev.t) break;
    }
    if (!on) { this.addRecord('合図不履行', 5, name + 'の合図なし', null); return; }
    if (on.e === ev.from && on.s != null && this.city.edges[ev.from].len - on.s < 28) this.addRecord('合図不履行', 5, name + 'の合図が遅い', null);
  }
  _kgLaneChange(w, loc, prevLoc, e, vx) {
    const K = this._kg;
    if (!prevLoc || prevLoc.e !== loc.e || prevLoc.k === loc.k || vx <= 2 || this.t < K.lcCool) return;
    K.lcCool = this.t + 3;
    const dir = (loc.k - prevLoc.k) * e.lw > 0 ? -1 : 1;
    const log = this.winkLog; let ok = false;
    for (let i = log.length - 1; i >= 0; i--) {
      const l = log[i];
      if (l.phase === 'off') break;
      if (l.dir !== dir) break;
      if (l.t <= this.t - 0.5 && l.e === loc.e) { ok = true; break; }
    }
    if (!ok) this.addRecord('合図不履行', 5, '進路変更の合図なし', null);
  }

  // 4.7 右左折の方法：接近中（node まで20m以内）の寄りを蓄積
  _kgApproach(loc, e) {
    const K = this._kg, dN = e.len - loc.s;
    if (dN < 0 || dN > 20) return;
    if (!K.appr || K.appr.e !== loc.e) K.appr = { e: loc.e, sum: 0, n: 0 };
    K.appr.sum += loc.lat - (e.base + (loc.k + 0.5) * e.lw); K.appr.n++;
  }
  _kgTurnMethod(ev, nodeCps, cars) {
    if (ev.turn !== 'left' && ev.turn !== 'right') return;
    const cp = nodeCps.find(c => c.node === ev.node); if (!cp) return;
    const city = this.city, K = this._kg, ein = city.edges[ev.from], ap = K.appr;
    const why = [];
    if (ap && ap.e === ev.from && ap.n > 0) {
      const rel = ap.sum / ap.n;
      if (ev.turn === 'left' ? rel < 0.3 : rel > -0.3) why.push('寄せ不足');
    }
    if (ev.turn === 'right') {
      const opp = new Set(city.edges.filter(o => o.to === ev.node && o.axis === ein.axis && o.d[0] * ein.d[0] + o.d[1] * ein.d[1] < 0).map(o => o.id));
      if (cars.some(c => opp.has(c.e) && (city.edges[c.e].len - c.s) < 30 && c.v > 1 && c.st !== 'park')) why.push('対向直進車の進路妨害');
    }
    if (why.length) this.addRecord('右左折方法', 10, (ev.turn === 'left' ? '左折：' : '右折：') + why.join('・'), cp.id);
  }

  // 4.8 優先関係
  _kgPriority(ev, nodeCps, cars) {
    const cp = nodeCps.find(c => c.kind === 'priority' && c.node === ev.node); if (!cp) return;
    const city = this.city, ein = city.edges[ev.from]; if (ein.ctrl !== 'stop') return;
    const cross = new Set(city.edges.filter(o => o.to === ev.node && o.axis !== ein.axis).map(o => o.id));
    if (cars.some(c => cross.has(c.e) && (city.edges[c.e].len - c.s) < 25 && c.v > 0.5 && c.st !== 'park')) this.addRecord('優先関係', 20, '優先車の進路を妨げた', cp.id);
  }

  // 4.9 一方通行・進入禁止（layout.oneway 宣言がある場合のみ有効）
  _kgOneway(dt, loc, vx) {
    const K = this._kg;
    if (!this.noEntry.size || !this.noEntry.has(loc.e)) { K.ow = null; return; }
    if (!K.ow || K.ow.e !== loc.e) K.ow = { e: loc.e, dist: 0, done: false };
    if (K.ow.done) return;
    if (vx > 1) K.ow.dist += vx * dt;
    if (K.ow.dist >= 5) { K.ow.done = true; this.addRecord('進入禁止違反', 20, '一方通行を逆行', null); }
  }

  // 4.10 駐車車両の側方間隔
  _kgParked(w, cars, kmh) {
    const K = this._kg, fx = Math.sin(w.yaw), fz = Math.cos(w.yaw), lx = Math.cos(w.yaw), lz = -Math.sin(w.yaw);
    for (const c of cars) {
      if (c.st !== 'park' || K.parkDone.has(c.id)) continue;
      const dx = c.x - w.x, dz = c.z - w.z;
      if (Math.abs(dx) + Math.abs(dz) > 40) { K.park.delete(c.id); continue; }
      const fwd = dx * fx + dz * fz, lat = dx * lx + dz * lz;
      let st = K.park.get(c.id);
      if (Math.abs(fwd) < 8) {
        if (!st) K.park.set(c.id, st = { gap: Infinity, v: 0 });
        const gap = Math.abs(lat) - (0.85 + (c.m && c.m.W ? c.m.W / 2 : 0.9));
        if (gap < st.gap) st.gap = gap; if (kmh > st.v) st.v = kmh;
      } else if (fwd < -8 && st) {
        K.park.delete(c.id); K.parkDone.add(c.id);
        if (st.gap < 1.0 && st.v > 10) this.addRecord('側方間隔不足', 5, '駐車車両との間隔不足のまま通過', null);
      }
    }
  }

  // 4.11 発進の合図
  _kgStart(w, vx) {
    const K = this._kg; if (K.started || vx <= 1) return;
    K.started = true;
    const on = w.wink === 1 || this.winkLog.some(l => l.phase === 'on' && l.dir === 1 && l.t >= this.t - 3);
    if (!on) this.addRecord('発進時の合図なし', 5, '発進時の右合図なし', null);
  }

  // 4.12 衝突・接触（減点なし）
  _kgCollision(w, peds, hit, vx) {
    const K = this._kg;
    if (this.t - K.lastHit < 2) return;
    if (hit >= 0.35) { K.lastHit = this.t; this.addRecord('衝突・接触', 0, '車両または工作物への接触', null); return; }
    if (vx > 1.5 && peds.some(q => (q.x - w.x) ** 2 + (q.z - w.z) ** 2 < 1.21)) { K.lastHit = this.t; this.addRecord('衝突・接触', 0, '歩行者との接触', null); }
  }

  // 4.13 逆走（減点なし）
  _kgReverse(dt, loc, vx) {
    const r = this._kg.rev;
    if (loc.inside) return;
    if (loc.lat >= -0.3) { r.dist = 0; r.done = false; return; }
    if (vx > 2 && loc.lat < -1.0) {
      r.dist += vx * dt;
      if (r.dist > 30 && !r.done) { r.done = true; this.addRecord('逆走', 0, '対向車線側を継続して走行', null); }
    }
  }

  addRecord(item, points, detail = '', cp = null) { this.records.push({ t: this.t, item, points, cp, detail }); }
  score() { return Math.max(0, 100 - this.records.reduce((a, r) => a + r.points, 0)); }
  reset() {
    this.records = []; this.events = []; this.winkLog = []; this.stopTrk = null;
    this._kgCursor = 0; this._kg = this._kgFresh();
    this.loc = null; this.prevLoc = null; this.prevWink = 0;
    for (const cp of this.cps) { cp.state = 'pending'; delete cp.zone; }
  }
}
