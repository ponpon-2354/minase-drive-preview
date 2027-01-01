// 首都高のJCT・出入口の形。分岐道路は実形データ(shuto_branches.js)、出入口の左右と位置も実形から（西行き基準）。
// 本線は1本の床版なので、右側の出口・合流は対向車線の外側に分かれる形で見え、手前の中央寄りに予告の門型を置く。
import { L } from './textures.js?v=0.9.43';
import { BRANCHES } from './shuto_branches.js?v=0.9.43';
import { K } from './shuto_kit.js?v=0.9.43';
import { groundAt, wetAt } from './shuto_ground.js?v=0.9.43';
import { branchPiers, drawPier } from './shuto_pier.js?v=0.9.43';

// [cum km, 種類(x=出口・分岐, e=入口・合流), 側(1=左, -1=右), 案内の文字]
export const RAMPS = [
  [1.72, 'x', 1, 'C2 小松川JCT'], [5.75, 'x', 1, '錦糸町 出口'], [6.48, 'e', 1, ''], [9.16, 'x', -1, '箱崎 出口'], [9.53, 'x', -1, '9号 湾岸線'], [9.78, 'e', 1, ''],
  [10.21, 'x', -1, '神田橋・北池袋'], [10.74, 'e', -1, ''], [11.06, 'x', 1, '宝町 出口'], [11.51, 'x', -1, '京橋JCT'], [13.33, 'e', 1, ''], [13.99, 'e', 1, ''],
  [14.6, 'x', 1, '1 羽田線'], [15.11, 'e', 1, ''], [15.83, 'x', -1, '芝公園 出口'], [16.7, 'e', -1, ''], [16.8, 'x', 1, '2 目黒線'], [17.28, 'e', -1, ''],
  [17.34, 'x', -1, '飯倉 出口'], [18.24, 'x', -1, 'C1 霞が関'], [18.53, 'e', -1, ''], [20.01, 'x', 1, '高樹町 出口'], [21.74, 'e', 1, ''], [22.57, 'x', 1, '渋谷 出口'],
  [23.32, 'x', -1, '3 東名'], [25.54, 'e', -1, ''], [26.55, 'x', -1, '初台南 出口'], [27.04, 'x', -1, 'C2 5号方面'], [28.34, 'e', -1, ''],
  [30.82, 'x', 1, '永福 出口'], [31.22, 'e', -1, ''], [32.91, 'x', -1, '高井戸 出口'], [40.98, 'x', 1, '調布 出口']
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 急カーブの外側の赤白の矢羽根（半径約220m未満の所だけ）
export function curveChevrons(w, g, s0, s1) {
  for (let s = s0; s < s1 - 1; s += 10) {
    const k = (w.at(s + 15).h - w.at(s - 5).h) / 20; if (Math.abs(k) < 1 / 220) continue;
    const u = (k > 0 ? -1 : 1) * 10.02, p = w.pos(s, u, .2), q = w.pos(s + 5, u, .2), p2 = w.pos(s + 5, u, 1.15), q2 = w.pos(s, u, 1.15), n = w.pos(s, u > 0 ? -1 : 1), c = w.pos(s, 0);
    const N = [n[0] - c[0], 0, n[2] - c[2]];
    g.s.quadN(p, q, p2, q2, N, { c: [.82, .14, .13] });
    const r = w.pos(s + 5, u, .2), t = w.pos(s + 10, u, .2), t2 = w.pos(s + 10, u, 1.15), r2 = w.pos(s + 5, u, 1.15);
    g.s.quadN(r, t, t2, r2, N, { c: [.92, .92, .9] });
  }
}

// 分岐データは本線の近くだけを切り出しているので、そのままだと桁が宙で終わる。
// どこにもつながらない端は地面まで下ろして終わらせる。下ろす場所が無い道路は丸ごと作らない。
const STEP_X = 14, SLOPE_X = 1.8; // 延長の1区切りと、その間に下がる高さ
// 分岐の1区切りの板（四隅と中点）。作れない所（車道に掛かる・周回の内側・トンネル内・水面の上の低い所）は null
function slab(w, half, [s, u, dy], [e, v, ey]) {
  const len = Math.hypot(e - s, v - u);
  const nx = -(v - u) / len, nz = (e - s) / len; // (u,s)平面の横向き
  const Q = (ss, uu, d, y) => w.pos(ss + nx * d, uu + nz * d, y);
  const c = [Q(s, u, -half, dy), Q(s, u, half, dy), Q(e, v, half, ey), Q(e, v, -half, ey)], m = w.pos((s + e) / 2, (u + v) / 2, (dy + ey) / 2);
  const low = groundAt((s + e) / 2) + 1; // 水面の上の低い所は作らない
  if ([...c, m].some(([x, y, z]) => w.roadNear(x, z, y - 1.4, y + 1.1) || (y < low && wetAt(w, x, z))) || w.hitsLoop(m[0], m[2], m[0], m[2], 14) || w.inTunnelS((s + e) / 2)) return null;
  return { c, m, len };
}
const groundDy = (w, s, u) => w.terrainH(s, u) - w.roadY(s) - .3;
// end から地面まで下ろす点列（end は含まない）。dir=[ds,du]。置けなければ null
function descend(w, half, end, dir) {
  const out = []; let [s, u, dy] = end, [ds, du] = dir; const side = u >= 0 ? 1 : -1;
  for (let i = 0; i < 40; i++) {
    const g = groundDy(w, s, u);
    if (Math.abs(dy - g) < .4) return out;
    if (Math.abs(u) < 40) { ds = ds >= 0 ? 1 : -1; du = Math.abs(u) < 27 ? side * .38 : 0; } // 本線の近くでは外へ寄せながら並走
    const n = Math.hypot(ds, du) || 1, ns = s + ds / n * STEP_X, nu = u + du / n * STEP_X;
    if (ns < -140 || ns > w.ROUTE_LEN + 90) return null;
    const t = groundDy(w, ns, nu), ny = Math.abs(nu) < 20 ? dy : dy + clamp(t - dy, -SLOPE_X, SLOPE_X);
    const q = [ns, nu, ny]; if (!slab(w, half, [s, u, dy], q)) return null;
    out.push(q); [s, u, dy] = q;
  }
  return null;
}
// 端の3先にも路面が続くか（他の桁・自分の離れた区間・本線の縁）。地面とトンネル内は終われる
const AHEAD = 3;
function deckAt(w, list, x, y, z, skipK, skipI) {
  for (let k = 0; k < list.length; k++) {
    const [half, pts, wp] = list[k];
    for (let i = 0; i < wp.length - 1; i++) {
      if (k === skipK && Math.abs(i - skipI) < 4) continue;
      const a = wp[i], b = wp[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1, raw = ((x - a[0]) * dx + (z - a[2]) * dz) / L2, t = clamp(raw, 0, 1), slack = .6 / Math.sqrt(L2);
      if ((i === 0 && raw < -slack) || (i === wp.length - 2 && raw > 1 + slack)) continue; // 桁の終わりより先は路面が無い
      if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < half + .4 && Math.abs(a[1] + (b[1] - a[1]) * t - y) < .9) return true;
    }
  }
  return false;
}
export const mainJoin = (half, [, u, dy]) => Math.abs(dy) < .8 && Math.abs(u) - half < 12.5;
export function endState(w, list, k, atStart) {
  const [half, pts, wp] = list[k], n = pts.length, i = atStart ? 0 : n - 1, j = atStart ? 1 : n - 2, end = pts[i], E = wp[i], Q = wp[j];
  if (w.inTunnelS(end[0])) return 'tunnel';
  if (Math.abs(end[2] - groundDy(w, end[0], end[1])) < .6) return 'ground';
  if (mainJoin(half, end)) return 'main';
  const l = Math.hypot(E[0] - Q[0], E[2] - Q[2]) || 1, x = E[0] + (E[0] - Q[0]) / l * AHEAD, z = E[2] + (E[2] - Q[2]) / l * AHEAD;
  return deckAt(w, list, x, E[1], z, k, atStart ? 0 : n - 2) ? 'joined' : null;
}
// 端の先 48 以内にある他の桁の点へ、1区切りで橋渡しする（勾配は 12% まで）
function bridge(w, list, k, atStart) {
  const [half, pts, wp] = list[k], n = pts.length, i = atStart ? 0 : n - 1, E = wp[i], Q = wp[atStart ? 1 : n - 2];
  const l = Math.hypot(E[0] - Q[0], E[2] - Q[2]) || 1, fx = (E[0] - Q[0]) / l, fz = (E[2] - Q[2]) / l, cand = [];
  list.forEach(([, p2, w2], m) => w2.forEach((q, ii) => {
    if (m === k) return;
    const dx = q[0] - E[0], dz = q[2] - E[2], d = Math.hypot(dx, dz);
    if (d < .5 || d > 48 || Math.abs(q[1] - E[1]) > Math.max(.8, d * .12)) return;
    const cos = (dx * fx + dz * fz) / d; if (cos < (d < 8 ? -.2 : .8)) return;
    cand.push([d * (2 - cos), p2[ii]]);
  }));
  cand.sort((a, b) => a[0] - b[0]);
  for (const [, q] of cand.slice(0, 6)) if (slab(w, half, pts[i], q)) return q.slice();
  return null;
}
export function closedBranches(w) {
  if (w._branches) return w._branches;
  const all = BRANCHES.filter(([, p]) => !p.every(([s]) => s > w.ROUTE_LEN - 12) && !p.every(([s]) => s < 6)); // 路線の両端で潰れた切れ端は捨てる
  const world = p => p.map(q => w.pos(...q));
  let list = [];
  all.forEach(([half, pts]) => {
    // 車道に掛かって作れない区切りで分ける
    let cur = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (len >= .5 && len <= 90 && slab(w, half, pts[i], pts[i + 1])) { if (!cur) list.push([half, cur = [pts[i]]]); cur.push(pts[i + 1]); }
      else if (len >= .5) cur = null;
    }
  });
  for (const part of list) part[2] = world(part[1]);
  // 元データで短く、両端がどこにもつながらない切れ端は作らない（延ばすと行き先の無い山形の高架になる）
  const rawLen = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  list = list.filter((part, k) => rawLen(part[1]) >= 130 || [true, false].some(a => endState(w, list, k, a) || bridge(w, list, k, a)));
  // 宙の端：橋渡し → 地面まで延ばす → どちらも無理なら撤去。撤去で新しく宙になる端が出なくなるまで繰り返す
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (let k = 0; k < list.length; k++) for (const atStart of [true, false]) {
      if (!list[k] || endState(w, list, k, atStart)) continue;
      const [half, part, wp] = list[k], end = atStart ? part[0] : part[part.length - 1], prev = atStart ? part[1] : part[part.length - 2];
      let ext = null;
      const q = pass < 3 && bridge(w, list, k, atStart);
      if (q) ext = [q];
      else if (pass < 9) { const d = [end[0] - prev[0], end[1] - prev[1]], sg = d[0] >= 0 ? 1 : -1; for (const dir of [d, [sg, 0], [-sg, 0], [d[0], d[1] + 12], [d[0], d[1] - 12]]) if ((ext = descend(w, half, end, dir)) && ext.length) break; }
      changed = true;
      if (!ext || !ext.length) { list.splice(k, 1); k--; break; }
      if (atStart) { part.unshift(...ext.slice().reverse()); wp.unshift(...world(ext.slice().reverse())); }
      else { part.push(...ext); wp.push(...world(ext)); }
    }
    if (!changed) break;
  }
  return (w._branches = list.map(([half, pts]) => [half, pts]));
}

// 分岐の平均 s（窓への帰属に使う。kmid の元の値と同じ）
export const jctMidS = pts => pts.reduce((a, q) => a + q[0], 0) / pts.length;
// win = { s0, s1 }（任意）：分岐は平均 s、柱・名板・標識・ペイントは各項目の s がその窓にあるものだけ登録する（PERF-b2）。省略時は全域
export function buildJct(w, win) {
  const inW = s => !win || (s >= win.s0 && s < win.s1);
  const back = { c: [.45, .47, .48] }; // 標識の裏（東行きから鏡文字が見えないように）
  // ───────── 分岐・合流・立体交差する道路 ─────────
  const P = (s, u, dy) => w.pos(s, u, dy);
  const list = w._jctList || (w._jctList = closedBranches(w).map(([half, pts]) => [half, pts, pts.map(q => w.pos(...q))]));
  const asph = { c: [.95, .95, .95], mat: 7, lay: L.ASPHALT }, steel = { c: [.34, .48, .42] }, under = { c: [.5, .52, .5] }, PARAPET = { c: [.76, .76, .72] }, INNER = { c: [.66, .66, .63] };
  const at = (p, d) => [p[0], p[1] + d, p[2]];
  // 箱崎の既存断面用。床版の張出し、主桁間、腹板の上端を塗り分ける。
  const soffit = { c: [.38, .41, .4] }, webShade = { c: [.24, .35, .31] }, webInner = { c: [.29, .41, .36] };
  const flange = { c: [.42, .55, .49] }, cross = { c: [.46, .58, .52] }, slabEdge = { c: [.61, .63, .6] };
  // R7 大3：複数層のJCTが灰色の帯に見えないよう、江戸橋・浜崎橋・谷町・西新宿の分岐桁は桁ごとに高欄と路面の誘導帯を塗り分ける（形は変えない）
  const JW = [[10.0, 10.9], [14.3, 15.3], [17.9, 18.7], [26.7, 27.4]], PAL = [[.95, .55, .15], [.25, .62, .86], [.35, .72, .35], [.86, .3, .3], [.9, .8, .25], [.62, .45, .85]];
  // 実エッジ（上野線）と同じ路面（平面で重なり、高さも同じ）の枝は描かない。データ・橋脚の配置・周辺景観の生成は従来のまま（N1-b）
  const hidden = (half, wp) => { const R = w.routes[1]; if (!R) return false; let n = 0; for (const q of wp) if (R.distTo(q[0], q[2]) < half + 12 && Math.abs(q[1] - R.Y[0]) < 2.5) n++; return n >= wp.length * .4; };
  const hiddenK = w._jctHidden || (w._jctHidden = (() => { const o = new Set(); list.forEach(([half, , wp], k) => { if (hidden(half, wp)) o.add(k); }); return o; })());
  list.forEach(([half, pts, wp], k) => {
    if (!inW(jctMidS(pts)) || hiddenK.has(k)) return;
    const kmid = pts.reduce((a, q) => a + q[0], 0) / pts.length * 41.3 / 60000, jc = JW.some(([a, b]) => kmid > a && kmid < b) ? PAL[k % PAL.length] : null;
    const parapet = jc ? { c: jc.map(v => v * .92) } : PARAPET, inner = jc ? { c: jc.map(v => v * .7 + .12) } : INNER;
    // 折れ目に隙間が出ないよう、頂点ごとに前後の向きを平均して左右の縁を決める
    const dirs = pts.slice(1).map((q, i) => { const d = Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) || 1; return [(q[0] - pts[i][0]) / d, (q[1] - pts[i][1]) / d]; });
    const edge = pts.map(([s, u, dy], i) => {
      const d0 = dirs[i - 1] || dirs[i], d1 = dirs[i] || dirs[i - 1], tx = d0[0] + d1[0], tz = d0[1] + d1[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
      const m = half * Math.min(1.35, 1 / Math.max(.5, Math.abs(nx * -d1[1] + nz * d1[0])));
      return [-1, 1].map(sd => w.pos(s + nx * m * sd, u + nz * m * sd, dy));
    });
    let run = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [s] = pts[i], [e] = pts[i + 1], len = Math.hypot(e - s, pts[i + 1][1] - pts[i][1]);
      if (len < .5) continue;
      run += len;
      const lamp = run > 30 || i === 0 || i === pts.length - 2; if (lamp) run = 0;
      const c = [edge[i][0], edge[i][1], edge[i + 1][1], edge[i + 1][0]];
      const high = (wp[i][1] + wp[i + 1][1]) / 2 - groundAt((s + e) / 2) > 3;
      const hako = high && Math.abs((s + e) / 2 - K(9.7)) < 150;
      // 高欄：他の桁の路面に重なる側は立てない（合流部で壁が車道を横切り、黒い断面が出るのを防ぐ）
      const rails = [[c[0], c[3], c[1]], [c[1], c[2], c[0]]].map(([a, b, o]) => {
        const out = [a[0] - o[0], a[2] - o[2]], ol = Math.hypot(...out) || 1, mx = (a[0] + b[0]) / 2 - out[0] / ol * .2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2 - out[1] / ol * .2;
        return { a, b, n: [out[0], 0, out[1]], open: deckAt(w, list.map(([h, p2, q], j) => j === k ? [h, p2, q] : [h - 1, p2, q]), mx, my, mz, k, i) };
      });
      w.add(clamp((s + e) / 2, -140, w.ROUTE_LEN + 90), g => {
        // 本線と同じ舗装。重なる桁どうしがちらつかないよう、桁ごとに少しだけ高さをずらす
        const lift = (k % 7) * .004, lp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + .04, p[2] + (q[2] - p[2]) * t];
        g.s.quadN(at(c[0], lift), at(c[1], lift), at(c[2], lift), at(c[3], lift), [0, 1, 0], asph);
        if (jc) { const gl = (t0, t1) => g.d2.quadN(at(lp(c[0], c[1], t0), .05), at(lp(c[0], c[1], t1), .05), at(lp(c[3], c[2], t1), .05), at(lp(c[3], c[2], t0), .05), [0, 1, 0], { c: jc }); gl(.44, .56); }
        for (const [t, kk] of [[.35 / half, 1], [1 - .35 / half, 1], [.5, .55]]) { if (t !== .5 && rails[t < .5 ? 0 : 1].open) continue; const d = .14 / half, a = lp(c[0], c[3], 0), b = lp(c[1], c[2], 0), A = lp(c[0], c[3], kk), B = lp(c[1], c[2], kk); g.d2.quadN(lp(a, b, t - d), lp(a, b, t + d), lp(A, B, t + d), lp(A, B, t - d), [0, 1, 0], { c: [.93, .93, .9] }); }
        if (lamp && !rails[0].open) { const p = c[0]; if (!w.roadNear(p[0], p[2], p[1] - 1, p[1] + 8, 12.5)) { g.det.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + 7, p[2] + .12, { c: [.7, .72, .74] }); g.det.box(p[0] - .6, p[1] + 7, p[2] - .6, p[0] + .6, p[1] + 7.35, p[2] + .6, { c: [1, .78, .4], mat: 8 }); } }
        // 床版の裏と縁（コンクリート）
        const inset = .7 / (half * 2);
        if (hako) {
          // lp は路面標示用に +.04 する。床版下面は元の -.4 に合わせる。
          const bottom = (a, b, t) => at(lp(a, b, t), -.44);
          const strip = (l, r, mat) => g.s.quadN(bottom(c[0], c[1], l), bottom(c[0], c[1], r),
            bottom(c[3], c[2], r), bottom(c[3], c[2], l), [0, -1, 0], mat);
          strip(0, inset, under);
          strip(inset, 1 - inset, soffit);
          strip(1 - inset, 1, under);
          // 接続判定は読み取りのみ。床版厚だけを閉じ、路面上や主桁間は塞がない。
          for (const start of [true, false]) {
            if (start ? i !== 0 : i !== pts.length - 2) continue;
            const state = endState(w, list, k, start);
            if (state !== 'joined' && state !== 'main') continue;
            const [a, b, prev] = start ? [c[0], c[1], c[3]] : [c[3], c[2], c[0]];
            const n = [b[2] - a[2], 0, a[0] - b[0]];
            const sign = (a[0] - prev[0]) * n[0] + (a[2] - prev[2]) * n[2] < 0 ? -1 : 1;
            g.s.quadN(at(a, -.4), at(b, -.4), at(b, lift), at(a, lift), n.map(x => x * sign), slabEdge);
          }
        } else g.s.quadN(at(c[0], -.4), at(c[1], -.4), at(c[2], -.4), at(c[3], -.4), [0, -1, 0], under);
        for (const r of rails) {
          if (r.open) continue;
          const { a, b, n } = r;
          if (hako) g.s.quadN(at(a, -.4), at(b, -.4), b, a, n, slabEdge);
          g.s.quadN(at(a, hako ? 0 : -.4), at(b, hako ? 0 : -.4), at(b, 1.05), at(a, 1.05), n, parapet);
          g.s.quadN(at(a, .02), at(b, .02), at(b, 1.05), at(a, 1.05), [-n[0], 0, -n[2]], inner);
        }
        // 緑の主桁2本（縁より内側）と横桁。地面すれすれの所はコンクリートの側面だけ
        if (high) {
          for (const t of [inset, 1 - inset]) {
            const A = lp(c[0], c[1], t), B = lp(c[3], c[2], t), sg = t < .5 ? -1 : 1, nn = [(c[1][0] - c[0][0]) * sg, 0, (c[1][2] - c[0][2]) * sg];
            // 横桁上縁で腹板の色を切り替え、床版への .04 の食い込みを除く。
            const split = hako ? -.85 + .22 : -.4;
            if (hako) g.s.quadN(at(A, split), at(B, split), at(B, -.44), at(A, -.44), nn, webShade);
            g.s.quadN(at(A, -1.45), at(B, -1.45), at(B, split), at(A, split), nn, steel);
            const top = hako ? -.44 : -.4;
            g.det.quadN(at(A, -1.45), at(B, -1.45), at(B, top), at(A, top), [-nn[0], 0, -nn[2]], hako ? webInner : steel);
            g.det.beam(at(A, -1.42), at(B, -1.42), .16, hako ? flange : steel);
          }
          (hako && Math.abs((s + e) / 2 - K(9.7)) < 65 ? g.s : g.det).beam(at(lp(c[0], c[1], inset), -.85), at(lp(c[0], c[1], 1 - inset), -.85), .22, hako ? cross : steel);
        } else for (const { a, b, n } of rails) g.s.quadN(at(a, -1.15), at(b, -1.15), at(b, -.4), at(a, -.4), n, under);
      });
    }
    // 本線の縁に着く端は、本線との間の三角を埋める
    for (const atStart of [true, false]) {
      const i = atStart ? 0 : pts.length - 1, [s, u, dy] = pts[i], q = pts[atStart ? 1 : pts.length - 2], sg = Math.sign(u) || 1;
      if (Math.abs(dy) >= .8 || Math.abs(u) - half <= 10.4 || Math.abs(u) - half >= 12.5 || w.inTunnelS(s)) continue;
      const back = s + (q[0] >= s ? 18 : -18), iu = sg * (Math.abs(u) - half);
      w.add(clamp(s, -140, w.ROUTE_LEN + 90), g => g.s.quadN(P(s, sg * 10.3, -.02), P(s, iu, dy), P(back, iu, dy), P(back, sg * 10.3, -.02), [0, 1, 0], asph));
    }
  });
  // R7 大3：JCT名の大型板（遠くからJCTと分かる。左の路肩の外に立て、車道の上は高さ11m以上）
  for (const [km, lines, sc] of [[10.38, ['江戸橋JCT', 'C1 日本橋・銀座']], [14.55, ['浜崎橋JCT', '1 羽田線 ↖ ／ C1 芝公園']], [18.05, ['3 東名・渋谷'], .9], [26.9, ['西新宿JCT', '山手トンネル／4 中央道']]]) {
    const s = K(km); if (!inW(s)) continue;
    const lay = w.greenSign(lines, { bg: '#006b3c', scale: sc || 1.6 }), h = w.at(s).h;
    w.add(s, g => { const p = P(s, 11.6, 0), a = P(s, 11.2), b = P(s, 1.6), y0 = 11.2, y1 = 15.6;
      g.s.box(p[0] - .2, p[1] - 2, p[2] - .2, p[0] + .2, p[1] + y0, p[2] + .2, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y0, a[1] + y1, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y0, a[1] + y1, 0, [Math.sin(h), 0, Math.cos(h)], back); });
  }
  for (const p of branchPiers(w)) { if (hiddenK.has(p.own[0]) || !inW(clamp(p.s, -140, w.ROUTE_LEN + 90))) continue; w.add(clamp(p.s, -140, w.ROUTE_LEN + 90), g => drawPier(g, p)); }
  // ───────── 分岐予告（約300m手前の片持ち標識）と、路面の案内ペイント ─────────
  // 路面：分岐側の車線に色帯（JCT は緑、出口は青）と斜め矢印、もう一方の車線に直進矢印
  const white = { c: [.95, .95, .92] };
  const arrow = (g, t, u, lean) => { // 長さ約12m。lean は先端が寄る向き（+ が左）
    g.d2.quadN(P(t, u - .18, .035), P(t, u + .18, .035), P(t + 7, u + lean + .18, .035), P(t + 7, u + lean - .18, .035), [0, 1, 0], white);
    g.d2.quadN(P(t + 7, u + lean - .8, .035), P(t + 7, u + lean + .8, .035), P(t + 11.5, u + lean * 1.6 + .05, .035), P(t + 11.5, u + lean * 1.6 - .05, .035), [0, 1, 0], white);
  };
  let lastPaint = -1e9;
  for (const [km, kind, side, name] of RAMPS) {
    if (kind !== 'x') continue;
    const s = K(km), tun = w.inTunnelS(s), lane = side > 0 ? 6.1 : 2.6, other = side > 0 ? 2.6 : 6.1;
    const band = { c: name.includes('出口') ? [.2, .42, .78] : [.16, .55, .34] };
    const from = Math.max(s - 230, lastPaint, 0); lastPaint = s - 40; // 分岐が続く所は塗りを重ねない
    for (let t = from; t < s - 40; t += 8) if (inW(t)) w.add(t, g => { for (const d of [-1.45, 1.15]) g.d2.quadN(P(t, lane + d, .03), P(t, lane + d + .3, .03), P(t + 8, lane + d + .3, .03), P(t + 8, lane + d, .03), [0, 1, 0], band); });
    for (let t = from + 10; t < s - 55; t += 60) if (inW(t + 6)) w.add(t + 6, g => { arrow(g, t, lane, side * .9); arrow(g, t, other, 0); });
    const q = s - 300; if (q < 20 || (w.gantryS || []).some(x => Math.abs(x - q) < 70) || RAMPS.some(([k]) => Math.abs(K(k) - 45 - q) < 70) || !inW(q)) continue;
    const lay = w.greenSign([name, '300m ' + (side > 0 ? '↖' : '↗')], { bg: '#006b3c', scale: 1.15 });
    w.add(q, g => { const h = w.at(q).h, qtun = w.inTunnelS(q), y = qtun ? 4.85 : 5.6, top = qtun ? 6.1 : 9, p = P(q, side > 0 ? 10.55 : 0), a = P(q, side > 0 ? 10.4 : 7), b = P(q, side > 0 ? 4 : .2);
      g.s.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + top, p[2] + .12, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, 0, [Math.sin(h), 0, Math.cos(h)], back); });
  }
  // ───────── 本線側の導流帯と出口の案内（実形の位置と左右） ─────────
  for (const [km, kind, side, name] of RAMPS) {
    const s = K(km), tun = w.inTunnelS(s);
    // 看板テクスチャ（dyn 層）の総数を全域実行と同じにするため、使わない項目（合流）でも自分の s の窓で作る。同内容は greenSign が使い回す
    let lay0; const getLay = () => lay0 !== undefined ? lay0 : (lay0 = name ? w.greenSign([name, side > 0 ? '↖ 左' : '右 ↗'], { bg: '#006b3c', scale: 1.15 }) : null);
    if (inW(s)) getLay();
    for (let t = s - 70; t < s + 30; t += 9) if (inW(t)) w.add(t, g => { // 白いゼブラ（左は路肩、右は中央寄り）
      const a = side > 0 ? 8.1 : .5, b = side > 0 ? 8.1 + 1.6 * clamp((t - s + 80) / 80, .15, 1) : .5 + .3;
      g.d2.quadN(P(t, a, .025), P(t, b, .025), P(t + 4, b, .025), P(t + 3, a, .025), [0, 1, 0], { c: [.93, .93, .9] });
    });
    if (kind !== 'x') { // 合流は黄色の注意板
      if (!inW(s - 60)) continue;
      const m = w.greenSign(['合流注意'], { bg: '#a87e05', scale: 1.7 });
      w.add(s - 60, g => { const x = side > 0 ? 10.9 : .12, p = P(s - 60, x, 0), a = side > 0 ? 12.4 : 1.1, b = side > 0 ? 10.4 : -.9, h = w.at(s - 60).h, y = side > 0 ? 2.2 : tun ? 4.85 : 5.8; // トンネル内は天井(6.2)の下に収める
        g.s.box(p[0] - .09, p[1], p[2] - .09, p[0] + .09, p[1] + y, p[2] + .09, { c: [.62, .64, .64] }); const q = P(s - 60, a), r = P(s - 60, b);
        g.s.panel(q[0], q[2], r[0], r[2], p[1] + y, p[1] + y + (tun ? 1.2 : 1.3), .08, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay: m }); g.s.panel(q[0], q[2], r[0], r[2], p[1] + y, p[1] + y + (tun ? 1.2 : 1.3), 0, [Math.sin(h), 0, Math.cos(h)], back); });
      continue;
    }
    if (!inW(s - 45)) continue;
    const lay = getLay();
    if (side > 0) w.add(s - 45, g => { const h = w.at(s - 45).h, y = tun ? 4.85 : 5.6, top = tun ? 6.1 : 9.4, p = P(s - 45, 10.55), a = P(s - 45, 10.4), b = P(s - 45, 3.4);
      g.s.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + top, p[2] + .12, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, 0, [Math.sin(h), 0, Math.cos(h)], back); });
    else w.add(s - 45, g => { const h = w.at(s - 45).h, y = tun ? 4.85 : 5.6, top = tun ? 6.1 : 9.4, p = P(s - 45, 0), a = P(s - 45, 7.4), b = P(s - 45, .2);
      g.s.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + top, p[2] + .12, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, 0, [Math.sin(h), 0, Math.cos(h)], back); });
  }
}
