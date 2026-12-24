// N1-b: 1号上野線エッジ（routes[1]）の構築と路面描画（最小構成）。
// 中心線データは ueno_center.js（gen_ueno_center.py が n1a_ueno_blended.npy から生成）。
// 縦断は暫定で一定高さ（接続点 y=11.5）、地面も暫定の一定高さ（ueno_ground）。
import { Route } from './route.js?v=0.9.18';
import { L } from './textures.js?v=0.9.18';
import { drawPier } from './shuto_pier.js?v=0.9.18';
import { groundAt } from './shuto_ground.js?v=0.9.18';
import { UENO_X, UENO_Z, UENO_STEP, UENO_Y, UENO_N } from './ueno_center.js?v=0.9.18';

export { UENO_STEP, UENO_N };
// ld_world.js の EDGE_U / ROAD_HW と同値（循環 import を避けて複製。route.js の PROJ_ROAD_HW と同じ扱い）
const EDGE_U = 9.9, HW = 10.5;
export const UENO_EDGE_ID = 'ueno', UENO_ROUTE_INDEX = 1;
// 接続点（背骨 s=15456）付近の地面高。上野線の地面（橋脚の足元・路外の接地）は暫定でこの一定値
export const UENO_JOIN_S = 15456; // 接続点（背骨 s）
export const uenoGround = () => groundAt(UENO_JOIN_S);
export const UENO_LEN = (UENO_N - 1) * UENO_STEP; // 上野線の全長（ゲームm。6450.4）
export const UENO_SPEED = 60; // 上野線の制限速度 km/h（暫定・要確認）
export const UENO_NAME = '1号上野線', UENO_EXIT = '入谷出入口';

export function buildUenoRoute() {
  const N = UENO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * UENO_STEP; X[i] = UENO_X[i]; Z[i] = UENO_Z[i]; Y[i] = UENO_Y;
    // 方位：両隣の点を結ぶ弦（Route.pos/project の規約＝前方向 (sin h, cos h)）。連続になるよう 2π を巻き戻す
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(UENO_X[b] - UENO_X[a], UENO_Z[b] - UENO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: UENO_STEP });
}

// 背骨の中心線までの距離と、背骨がある側（上野線の u 正方向なら +1）。背骨の lastI を壊さないよう hash を直接読む
function spineNear(R0, x, z, h) {
  const gx = Math.floor(x / 40), gz = Math.floor(z / 40); let best = 99, px = 0, pz = 0;
  for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) { const a = R0.hash.get(ix * 100003 + iz); if (!a) continue;
    for (const i of a) { const j = Math.min(i + 2, R0.N - 1), dx = R0.X[j] - R0.X[i], dz = R0.Z[j] - R0.Z[i], t = Math.max(0, Math.min(1, ((x - R0.X[i]) * dx + (z - R0.Z[i]) * dz) / (dx * dx + dz * dz || 1)));
      const qx = R0.X[i] + dx * t, qz = R0.Z[i] + dz * t, d = Math.hypot(x - qx, z - qz); if (d < best) { best = d; px = qx; pz = qz; } } }
  return { d: best, sg: (px - x) * Math.cos(h) - (pz - z) * Math.sin(h) >= 0 ? 1 : -1 };
}

// 路面・区画線・中央分離帯・ガードレール・橋脚と、当たり判定の壁。w = LongWorld（routes[1] 構築済み）。
// 接続部（背骨と重なる最初の約150m）：背骨の車道に掛かる所は描かない。外側にはみ出す所だけ路面を張り、
// 背骨から 22m 以内は中央分離帯・ガードレール・壁・橋脚も置かない（背骨側の見た目・当たり判定を変えないため）。
export function drawUeno(w) {
  const near = drawEdgeDeck(w, UENO_ROUTE_INDEX, UENO_STEP, uenoGround());
  drawUenoEnd(w, w.routes[UENO_ROUTE_INDEX]);
  return { nearSpine: near };
}
// 枝エッジ共通の路面・壁描画（N2-b で深川線も使う）。ri = routes の index。戻り値は各点の背骨までの距離
export function drawEdgeDeck(w, ri, st, G0, opts = {}) { // opts.pierSkip=[s0,s1] または [[s0,s1],...]：この s 範囲（両端を除く）は自動橋脚を立てない。opts.pierG0(sp)：橋脚の足元高さを上書き（任意）。opts.nearRi：接続部判定の相手 Route の index（既定0＝背骨）。opts.forceFull=[s0,s1]：この s 範囲に掛かる区間は背骨までの距離を無限大として扱い、路面フル幅・区画線・床版裏・分離帯・ガードレール・壁を通常区間と同じに作る（橋脚の判定は従来どおり）
  const R = w.routes[ri], R0 = w.routes[opts.nearRi || 0], N = R.N; // R0＝接続部判定の相手（既定は背骨。池袋線は routes[5]）
  const ff = opts.forceFull, forced = (s, e) => !!ff && e > ff[0] && s < ff[1];
  const R3 = opts.nearRi3 ? w.routes[opts.nearRi3] : null; // 第3の接続相手（任意。羽田線の台場線など）
  const R2 = opts.nearRi2 ? w.routes[opts.nearRi2] : null; // 第2の接続相手（任意）。どちらか近い方で抑制する
  const near = []; for (let i = 0; i < N; i++) { let nr = spineNear(R0, R.X[i], R.Z[i], R.Hd[i]); if (R2) { const n2 = spineNear(R2, R.X[i], R.Z[i], R.Hd[i]); if (n2.d < nr.d) nr = n2; } if (R3) { const n3 = spineNear(R3, R.X[i], R.Z[i], R.Hd[i]); if (n3.d < nr.d) nr = n3; } near.push(nr); }
  const P = (s, u, dy = 0) => R.pos(s, u, dy), sideN = (s, sd) => { const h = R.at(s).h; return [Math.cos(h) * sd, 0, -Math.sin(h) * sd]; };
  const asph = { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, rock = { c: [0.55, 0.53, 0.5], lay: L.ROCK };
  const PER = 7; // 1チャンク内に積む区間数（約51m）
  for (let i0 = 0; i0 < N - 1; i0 += PER) {
    const i1 = Math.min(N - 1, i0 + PER), mid = R.at((i0 + i1) / 2 * st);
    const cmd = g => {
      for (let i = i0; i < i1; i++) {
        const s = i * st, e = s + st, a = near[i], b = near[i + 1], fz = forced(s, e), dm = fz ? Infinity : Math.min(a.d, b.d);
        if (!fz && Math.max(a.d, b.d) < HW) continue; // 完全に背骨の車道の中
        const q = (u, ss) => P(ss, u, 0), strip = (u0s, u0e, u1s, u1e, o) => g.s.quadN(q(u0s, s), q(u1s, s), q(u1e, e), q(u0e, e), [0, 1, 0], o);
        if (dm >= 2 * HW) { // 背骨から十分離れた通常区間（背骨の segment() と同じ構成）
          strip(-7.9, -7.9, 7.9, 7.9, asph);
          for (const side of [1, -1]) { strip(side > 0 ? 7.9 : -EDGE_U, side > 0 ? 7.9 : -EDGE_U, side > 0 ? EDGE_U : -7.9, side > 0 ? EDGE_U : -7.9, asph);
            strip(side > 0 ? EDGE_U : -HW, side > 0 ? EDGE_U : -HW, side > 0 ? HW : -EDGE_U, side > 0 ? HW : -EDGE_U, rock); }
        } else { // 接続部：背骨の車道の外側に出ている分だけ張る（背骨側 sg の端を d-HW まで内側へ）
          const sg = a.sg, inA = sg * Math.max(0, Math.min(HW, a.d - HW)), inB = sg * Math.max(0, Math.min(HW, b.d - HW));
          if (sg > 0) strip(-HW, -HW, inA, inB, asph); else strip(inA, inB, HW, HW, asph); // 常に u の小さい側から（面の向きを揃える）
        }
        if (dm < 2 * HW) continue;
        const line = (u, ca, cb) => { const p0 = P(ca, u - 0.075, 0.015), p1 = P(ca, u + 0.075, 0.015), p2 = P(cb, u + 0.075, 0.015), p3 = P(cb, u - 0.075, 0.015); g.d2.quadN(p0, p1, p2, p3, [0, 1, 0], { c: [1, 1, 1] }); };
        for (const side of [1, -1]) { line(side * 0.85, s, e); line(side * 7.85, s, e); line(side * 4.35, s, Math.min(e, s + 8)); }
        // 床版の下側（橋の下から見える裏面と縁）
        { const pa = P(s, -HW), pb = P(s, HW), qa = P(e, -HW), qb = P(e, HW), cc = { c: [0.7, 0.7, 0.68] };
          g.s.quadN([pb[0], pb[1] - 1.35, pb[2]], [pa[0], pa[1] - 1.35, pa[2]], [qa[0], qa[1] - 1.35, qa[2]], [qb[0], qb[1] - 1.35, qb[2]], [0, -1, 0], cc);
          for (const [p, r, sd] of [[pa, qa, -1], [pb, qb, 1]]) g.s.quadN([p[0], p[1] - 1.35, p[2]], [r[0], r[1] - 1.35, r[2]], [r[0], r[1], r[2]], [p[0], p[1], p[2]], sideN(s, sd), cc); }
        // 中央分離帯
        { const a0 = P(s, -0.35), a1 = P(s, 0.35), b0 = P(e, -0.35), b1 = P(e, 0.35), y = 0.8, cc = { c: [0.78, 0.78, 0.75] };
          g.s.quadN([a0[0], a0[1] + y, a0[2]], [a1[0], a1[1] + y, a1[2]], [b1[0], b1[1] + y, b1[2]], [b0[0], b0[1] + y, b0[2]], [0, 1, 0], cc);
          for (const [p, r] of [[a0, b0], [a1, b1]]) g.s.quadN([p[0], p[1], p[2]], [r[0], r[1], r[2]], [r[0], r[1] + y, r[2]], [p[0], p[1] + y, p[2]], [0, 0, 1], cc); }
        // ガードレール（背骨の高架の低擁壁＋フェンスと同じ形）
        for (const side of [1, -1]) { const u = side * 10.05, p = P(s, u, .15), r = P(e, u, .15), p2 = P(s, u, 1.0), r2 = P(e, u, 1.0);
          g.s.quadN(p, r, r2, p2, sideN(s, -side), { c: [.65, .67, .68] }); g.det.beam(P(s, u, 1.35), P(e, u, 1.35), .07, { c: [.7, .72, .71] });
          for (let t = s; t < e; t += 4) { const c = P(t, u, 0); g.det.box(c[0] - .045, c[1], c[2] - .045, c[0] + .045, c[1] + 1.45, c[2] + .045, { c: [.52, .54, .54] }); } }
      }
      // 橋脚（背骨の本線と同じ 30 間隔の T 形）。背骨に近い所・地面が低すぎない所だけ
      for (let k = Math.ceil(i0 * st / 30); k * 30 < i1 * st; k++) { const sp = k * 30; if (sp <= 0 || sp >= (N - 1) * st) continue;
        const ii = Math.round(sp / st); if (near[ii].d < 4 * HW) continue;
        if (opts.pierSkip && (Array.isArray(opts.pierSkip[0]) ? opts.pierSkip : [opts.pierSkip]).some(r => sp > r[0] && sp < r[1])) continue;
        const c = R.at(sp), top = c.y - 1.35, cap = top - 1.0, Gp = opts.pierG0 ? opts.pierG0(sp, G0) : G0; if (top < Gp + 2) continue;
        const e0 = P(sp, -8.6), e1 = P(sp, 8.6);
        drawPier(g, { cols: [[c.x, c.z, 1.15, Gp, cap + .05]], beam: [[e0[0], cap + .5, e0[2]], [e1[0], cap + .5, e1[2]]], yaw: c.h }); }
    };
    cmd.ueno = true; // 検証用の目印（geom_check が背骨の cmds と区別する）
    w.branchChunkAt(mid.x, mid.z).cmds.push(cmd);
  }
  // 当たり判定の壁（背骨と同じ：中央分離帯と両側ガードレール）。接続部（背骨から 22m 以内）は張らない
  for (let i = 0; i < N - 1; i++) {
    const s = i * st, e = s + st;
    if (!forced(s, e) && Math.min(near[i].d, near[i + 1].d) < 2 * HW + 1) continue;
    const a = P(s, 0), b = P(e, 0), y0 = Math.min(a[1], b[1]) - 1.5, y1 = Math.max(a[1], b[1]) + 1.3;
    w.W.addWall(a[0], a[2], b[0], b[2], y0, y1);
    for (const side of [1, -1]) { const p = P(s, side * 9.95), q = P(e, side * 9.95); w.W.addWall(p[0], p[2], q[0], q[2], y0, y1); }
  }
  return near;
}

// 入谷の端点（出口で終わる形）：出口予告の標識（終端手前 600m・250m）と、終端の先の物理的な壁・車止め。
// LongDrive は s > UENO_LEN-8 で startEnding するので、壁は通常は触れない（行き止まりの閉じ）
function drawUenoEnd(w, R) { drawEdgeEnd(w, R, UENO_LEN, [[UENO_EXIT, '入谷・国道4号', '400m'], [UENO_EXIT, '出口', '150m']]); }
// 汎用の案内標識（門型：支柱＋橋＋パネル）。位置 s のチャンクへ登録。drawEdgeEnd の sign ヘルパーと同じ流儀（scale 1.0、法線は進行方向の逆向き）
export function drawRouteSign(w, R, s, lines) {
  const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.0 });
  const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
    const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
    for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
    g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
    const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); });
}
export function drawEdgeEnd(w, R, e, signs) {
  const W = w.W, HWr = HW;
  // 終端の閉じ：e+14 に路幅いっぱいの壁（前後に厚み）。両脇のガードレール壁は N-1 まで張ってあるので、端から先も延ばして袋にする
  const q = (s, u) => R.pos(s, u), y0 = R.roadY(e) - 1.5, y1 = R.roadY(e) + 3;
  const a = q(e + 14, -HWr - 1), b = q(e + 14, HWr + 1); W.addWall(a[0], a[2], b[0], b[2], y0, y1);
  for (const side of [1, -1]) { const p = q(e, side * 9.95), r = q(e + 14, side * 9.95); W.addWall(p[0], p[2], r[0], r[2], y0, y1); }
  // 車止め（路面に置く低い壁。見た目のみ）。路面は終端まで張ってあるので、終端の先の小さな舗装と壁を足す
  const at = R.at(e), pad = w.branchChunkAt(at.x, at.z);
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.0 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => { // 標識の位置のチャンクへ登録（終端チャンクだと600m手前では描画されない）。路肩の門型ではなく左右の支柱＋橋（背骨の gantry と同じ寸法）。dir+1 走行者向き（法線＝後ろ向き）
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(e - 600, signs[0]);
  sign(e - 250, signs[1]);
  pad.cmds.push(g => { // 終端の車止め（黄黒でなく灰色のブロック）と、終端の先 14m までの舗装
    const c0 = R.pos(e, -HWr), c1 = R.pos(e, HWr), d0 = R.pos(e + 14, -HWr), d1 = R.pos(e + 14, HWr);
    g.s.quadN(c0, c1, d1, d0, [0, 1, 0], { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT });
    const m0 = R.pos(e + 12, -HWr, 0), m1 = R.pos(e + 12, HWr, 0);
    g.s.beam([m0[0], m0[1] + 0.6, m0[2]], [m1[0], m1[1] + 0.6, m1[2]], 0.5, { c: [.8, .8, .2] });
  });
}
