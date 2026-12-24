// 自動車教習モード第2部（首都高）の判定器（K-i）。LD（長距離ドライブ）基盤の LongWorld の上で動く。
// 外部形は第1部 KyoshuJudge と同じ（records / cps / score() / reset() / update(dt, w)）なので KyoshuUI がそのまま読める。
import { LANE_U } from './ld_world.js?v=0.9.18';
import { C2S_LEN, C2S_JOIN_S } from './c2s_edge.js?v=0.9.18';

export const KYOSHU_LD_COURSE = {
  checkpoints: [
    { id: 'lc-c2s', kind: 'lanechange', route: 13, note: '品川線で車線変更', s0: 9500, s1: 12500 },
    { id: 'merge-ohashi', kind: 'merge', route: 13, note: '大橋JCTで山手トンネル方面へ合流' },
    { id: 'lc-yamate', kind: 'lanechange', route: 0, note: '山手トンネルで車線変更', s0: 36200, s1: 39200 },
    { id: 'goal-nishishinjuku', kind: 'goal', route: 0, note: '西新宿JCTを過ぎてゴール', s: 39600 },
  ],
};

export function kyoshuLdPose(world) {
  const R = world.routes[13], s = C2S_LEN - 6000, p = R.pos(s, LANE_U[0]);
  return { x: p[0], z: p[2], yaw: R.at(s).h, y: p[1] + 1 };
}

export function kyoshuLdUiLayout(world) {
  const checkpoints = KYOSHU_LD_COURSE.checkpoints.map(d => {
    let q;
    if (d.kind === 'merge') q = world.routes[0].pos(C2S_JOIN_S, 0);
    else if (d.kind === 'lanechange') q = world.routes[d.route].pos((d.s0 + d.s1) / 2, 0);
    else q = world.routes[0].pos(d.s, 0);
    return { ...d, pos: [q[0], q[2]] };
  });
  return { title: '自動車教習　第2部（首都高）', checkpoints };
}

const WINK_MAX = 500, LANE_TOL = 1.0;
const laneU = u => (u > 0 && Math.abs(u - LANE_U[0]) <= LANE_TOL) ? 0 : (u > 0 && Math.abs(u - LANE_U[1]) <= LANE_TOL) ? 1 : null;
const normAng = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class KyoshuJudgeLD {
  constructor(world, course) {
    this.world = world;
    this.def = (course && course.checkpoints) || [];
    this.cps = this.def.map(d => ({ ...d, state: 'pending' }));
    this.records = []; this.winkLog = [];
    this.t = 0;
    this._fresh();
  }
  _fresh() {
    this.prevWink = 0; this.prevPos = null; this.prev = null;
    this.total = 0; this.mergeDone = false; this.first = true;
    this.laneSet = null; this.crossStart = null; this.lcCool = -Infinity;
    this.spd = null; this.spdDone = new Set();
    this.follow = { t0: null, armed: true, noLead: 0 };
    this.ot = new Map(); this.otEp = null;
    this.kl = { acc: 0, rec: false };
    this.slow = { acc: 0, rec: false, ok: 0 };
    this.lastHit = -Infinity;
    this.rev = { dist: 0, done: false };
  }
  addRecord(item, points, detail = '', cp = null) { this.records.push({ t: this.t, item, points, cp, detail }); }
  score() { return Math.max(0, 100 - this.records.reduce((a, r) => a + r.points, 0)); }
  reset() {
    this.records = []; this.winkLog = []; this.t = 0;
    for (const cp of this.cps) cp.state = 'pending';
    this._fresh();
  }
  _cp(id) { return this.cps.find(c => c.id === id); }
  _pass(cp) { if (cp && cp.state !== 'passed') cp.state = 'passed'; }
  _reach(cp) { if (cp && cp.state === 'pending') cp.state = 'reached'; }

  // 合図の連続点灯（左右どちらでも）が直近 win 秒の中で minDur 秒以上あったか
  _winkSustained(win, minDur) {
    const now = this.t; let start = null;
    const chk = (a, b) => Math.min(b, now) - Math.max(a, now - win) >= minDur;
    for (const e of this.winkLog) {
      if (e.dir !== 0 && start == null) start = e.t;
      else if (e.dir === 0 && start != null) { if (chk(start, e.t)) return true; start = null; }
    }
    return start != null && chk(start, now);
  }
  // 車線変更の合図：crossStart より前の最新エントリが必要方向の on で 0.5 秒以上前なら 'ok'
  _lcWink(need, crossStart) {
    let last = null;
    for (const e of this.winkLog) if (e.t <= crossStart) last = e;
    if (last && last.dir === need && crossStart - last.t >= 0.5) return 'ok';
    if (last && last.dir === need) return 'late';
    if (this.winkLog.some(e => e.dir === need && e.t > crossStart && e.t <= this.t)) return 'late';
    return 'none';
  }

  update(dt, w) {
    const world = this.world;
    this.t = w.t != null ? w.t : this.t + dt;
    const proj = world.project(w.x, w.z), lim = world.limitAt(w.x, w.z).lim;
    const v = Math.abs(w.vx || 0), kmh = v * 3.6;
    const cars = w.cars || [];
    // 移動距離（30m 超の跳躍は数えない）
    let dd = 0;
    if (this.prevPos) { const d = Math.hypot(w.x - this.prevPos[0], w.z - this.prevPos[1]); if (d <= 30) dd = d; }
    this.prevPos = [w.x, w.z]; this.total += dd;
    // 合図ログ
    const wk = w.wink || 0;
    if (wk !== this.prevWink) {
      this.winkLog.push({ t: this.t, dir: wk, phase: wk ? 'on' : 'off' });
      if (this.winkLog.length > WINK_MAX) this.winkLog.splice(0, this.winkLog.length - WINK_MAX);
      this.prevWink = wk;
    }
    const prev = this.prev, onSpine = proj.route === 0, onCourse = onSpine || proj.route === 13;
    const cMerge = this._cp('merge-ohashi');

    // 車線（背骨・品川線の u>0 側のみ）
    const lane = onCourse ? laneU(proj.u) : null;
    let laneEvent = null;
    if (!onCourse) { this.laneSet = null; this.crossStart = null; }
    else {
      if (this.laneSet == null) { if (lane != null) this.laneSet = lane; }
      else if (lane === this.laneSet) this.crossStart = null;
      else {
        if (this.crossStart == null) this.crossStart = this.t;
        if (lane != null) { laneEvent = { from: this.laneSet, to: lane, cs: this.crossStart }; this.laneSet = lane; this.crossStart = null; }
      }
    }
    const settled = this.laneSet;

    // 2. 合流（route 13 → 0 の切替フレームで1回）
    if (this.first) {
      this.first = false;
      if (onSpine && proj.s > C2S_JOIN_S + 100) { this.mergeDone = true; this._pass(cMerge); }
    }
    if (!this.mergeDone && prev && prev.route !== 0 && onSpine) {
      this.mergeDone = true;
      // 合流側の左右はブレンド形状で一意に決めにくいので、点灯の有無と早さ（前6秒以内に0.5秒以上）だけを見る割り切り
      const signalOk = this._winkSustained(6, 0.5);
      const blocked = cars.some(c => c.dir === 1 && c.u > 0 && (c.s - proj.s) >= -35 && (c.s - proj.s) <= 14);
      if (!signalOk || blocked) {
        const parts = []; if (!signalOk) parts.push('合図なし／遅い'); if (blocked) parts.push('本線車の進路を妨げた');
        this.addRecord('合流の合図と方法', 10, parts.join('、'), 'merge-ohashi');
      }
      this._pass(cMerge);
    }
    if (proj.route === 13 && C2S_LEN - proj.s < 1500) this._reach(cMerge);

    // 1. 制限速度超過
    {
      const ex = kmh - lim, key = `${proj.route}:${Math.floor(proj.s / 500)}`;
      if (ex > 0.01) {
        if (!this.spd) this.spd = { t0: this.t, max: ex };
        this.spd.max = Math.max(this.spd.max, ex);
        if (this.t - this.spd.t0 >= 1.0 && !this.spdDone.has(key)) {
          this.spdDone.add(key);
          this.addRecord('制限速度超過', this.spd.max <= 10 ? 10 : 20, `制限${lim}km/hに対し最大${Math.round(lim + this.spd.max)}km/h`, null);
        }
      } else this.spd = null;
    }

    // 3. 車線変更の合図＋lc CP
    if (laneEvent && v > 2) {
      for (const cp of this.cps) if (cp.kind === 'lanechange' && cp.route === proj.route && proj.s >= cp.s0 && proj.s <= cp.s1) this._pass(cp);
      if (this.t - this.lcCool >= 3) {
        this.lcCool = this.t;
        const need = laneEvent.to === 1 ? 1 : -1;
        const r = this._lcWink(need, laneEvent.cs);
        if (r !== 'ok') this.addRecord('車線変更の合図', 5, r === 'late' ? '合図が遅い' : '合図なし', null);
      }
    }
    if (onCourse) for (const cp of this.cps) if (cp.kind === 'lanechange' && cp.route === proj.route && proj.s >= cp.s0 && proj.s <= cp.s1) this._reach(cp);

    // 先行車（同一路上 dir=+1）
    let leadGap = Infinity, leadCar = null;
    if (onSpine) for (const c of cars) {
      if (c.dir !== 1 || Math.abs(c.u - proj.u) >= 2.2) continue;
      const g = c.s - proj.s - 6;
      if (g > 0 && g < leadGap) { leadGap = g; leadCar = c; }
    }

    // 4. 車間距離
    if (onSpine) {
      const f = this.follow, thw = leadCar ? leadGap / Math.max(v, 0.1) : Infinity;
      if (!leadCar) { f.noLead += dt; if (f.noLead >= 2) { f.armed = true; f.t0 = null; } }
      else { f.noLead = 0; if (thw > 1.6) { f.armed = true; f.t0 = null; } }
      if (f.armed && leadCar && kmh > 40 && thw < 1.0) {
        if (f.t0 == null) f.t0 = this.t;
        if (this.t - f.t0 >= 3.0) { this.addRecord('車間距離', 10, `車間時間${thw.toFixed(1)}秒`, null); f.armed = false; f.t0 = null; }
      } else f.t0 = null;
    }

    // 5. 追い越しの作法
    if (onSpine) {
      const seen = new Set();
      for (const c of cars) {
        if (c.dir !== 1) continue;
        const rel = c.s - proj.s;
        if (Math.abs(rel) > 300) { this.ot.delete(c); continue; }
        seen.add(c);
        let st = this.ot.get(c);
        if (!st) { st = { sign: rel > 2 ? 1 : rel < -2 ? -1 : 0 }; this.ot.set(c, st); continue; }
        const ns = rel > 2 ? 1 : rel < -2 ? -1 : st.sign;
        if (st.sign === 1 && ns === -1) {
          const cl = laneU(c.u);
          if (settled === 1 && cl === 0) { if (!this.otEp) this.otEp = { s0: proj.s }; }
          else if (settled === 0 && cl === 1) this.addRecord('追い越しの作法', 10, '左側からの追い越し', null);
        }
        st.sign = ns;
      }
      for (const c of [...this.ot.keys()]) if (!seen.has(c)) this.ot.delete(c);
      if (this.otEp) {
        if (settled === 0) this.otEp = null;
        else if (proj.s - this.otEp.s0 > 500) { this.addRecord('追い越しの作法', 10, '追い越し後に走行車線へ戻らなかった', null); this.otEp = null; }
      }
    } else { this.ot.clear(); this.otEp = null; }

    // 6. 左側通行
    if (onCourse && settled === 1) {
      const blockedLead = cars.some(c => c.dir === 1 && laneU(c.u) === 0 && (c.s - proj.s) > 0 && (c.s - proj.s) < 150);
      if (!blockedLead && !this.otEp) this.kl.acc += dd;
      if (this.kl.acc > 600 && !this.kl.rec) { this.kl.rec = true; this.addRecord('左側通行', 5, '追越車線を走り続けた', null); }
    } else { this.kl.acc = 0; this.kl.rec = false; }

    // 7. 速度不履行
    {
      const S = this.slow, low = onCourse && lim >= 60 && kmh < lim - 20;
      if (low) {
        S.ok = 0;
        const follow = cars.some(c => c.dir === 1 && Math.abs(c.u - proj.u) < 2.2 && (c.s - proj.s) > 0 && (c.s - proj.s) <= 40 && (c.v || 0) * 3.6 <= kmh + 3);
        if (this.total > 600 && !follow) S.acc += dd;
        if (S.acc > 300 && !S.rec) { S.rec = true; this.addRecord('速度不履行', 10, `制限${lim}km/hに対し${Math.round(kmh)}km/hで低速走行`, null); }
      } else if (kmh >= lim - 20) { S.ok += dt; if (S.ok >= 5) { S.acc = 0; S.rec = false; } }
    }

    // 衝突・接触（0点）
    if (this.t - this.lastHit >= 2 && (w.hit || 0) >= 0.35) { this.lastHit = this.t; this.addRecord('衝突・接触', 0, '車両または工作物への接触', null); }

    // 逆走（0点）
    {
      const R = world.routes[proj.route], h = R.at(proj.s).h + (proj.u < 0 ? Math.PI : 0);
      const diff = Math.abs(normAng(w.yaw - h));
      if (diff > 2.6) { this.rev.dist += dd; if (this.rev.dist > 30 && !this.rev.done) { this.rev.done = true; this.addRecord('逆走', 0, '進行方向と逆向きに走行', null); } }
      else if (diff < 1.0) { this.rev.dist = 0; this.rev.done = false; }
    }

    // ゴール
    const cg = this._cp('goal-nishishinjuku');
    if (cg && onSpine) { if (proj.s >= cg.s) this._pass(cg); else if (proj.s >= cg.s - 1500) this._reach(cg); }

    this.prev = { route: proj.route, s: proj.s, u: proj.u };
  }
}
