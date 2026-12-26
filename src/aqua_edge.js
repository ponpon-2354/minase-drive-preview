// N10p-b: 東京湾アクアラインエッジ（routes[32]。湾岸線（routes[11]）の川崎浮島（edge s=26645.4）で分岐し 木更津金田 まで）の構築・路面・トンネル・海面・島・標識。
// 中心線データは aqua_center.js（gen_aqua_center.py 生成）。縦断は AQUA_Y をそのまま使う（可変）。接続は JCT 内リンクを接続点1点へ集約（独立ランプエッジなし）。
import { Route } from './route.js?v=0.9.20';
import { L } from './textures.js?v=0.9.20';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.20';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.20';
import { groundAt } from './shuto_ground.js?v=0.9.20';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.20';
import { AQUA_X, AQUA_Z, AQUA_Y, AQUA_STEP, AQUA_N } from './aqua_center.js?v=0.9.20';

export { AQUA_STEP, AQUA_N };
export const AQUA_EDGE_ID = 'aqualine', AQUA_ROUTE_INDEX = 32;
export const AQUA_HOST_ROUTE = 11;       // 接続相手の routes index（湾岸線）
export const AQUA_JOIN_S = 26645.4;      // 川崎浮島（湾岸線 edge s＝枝始点の射影。分岐ゴア実測26947.5／合流ゴア実測27948.2は記録のみ）
export const AQUA_LEN = (AQUA_N - 1) * AQUA_STEP;
export const AQUA_SPEED = 80;            // 実値（全線）
export const AQUA_NAME = '東京湾アクアライン', AQUA_EXIT = '木更津金田', AQUA_HUD = '木更津方面';
export const AQUA_TUN = [645, 14262];    // アクアトンネル（edge s）
export const AQUA_ISLAND = [14262, 15300]; // 海ほたる島区間
export const AQUA_BRIDGE = [15300, 21073]; // アクアブリッジ
const SEA_Y = -10.6;                     // 海面（daiba_edge.js と同じ）
export const aquaGround = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：辰巳接続点の地面を流用（k6Ground・wanganGround と同じ）

export function buildAquaRoute() {
  const N = AQUA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * AQUA_STEP; X[i] = AQUA_X[i]; Z[i] = AQUA_Z[i]; Y[i] = AQUA_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(AQUA_X[b] - AQUA_X[a], AQUA_Z[b] - AQUA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: AQUA_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。drawK6Tunnel と同じ実装。坑口フェイスなし。
function drawAquaTunnel(w, R) {
  const st = AQUA_STEP, PER = 7, i0t = Math.ceil(AQUA_TUN[0] / st), i1t = Math.min(AQUA_N - 1, Math.floor(AQUA_TUN[1] / st));
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (let i0 = i0t; i0 < i1t; i0 += PER) {
    const i1 = Math.min(i1t, i0 + PER), mid = R.at((i0 + i1) / 2 * st);
    w.branchChunkAt(mid.x, mid.z).cmds.push(g => {
      for (let i = i0; i < i1; i++) {
        const s = i * st, e = s + st;
        for (const side of [1, -1]) {
          const p = R.pos(s, side * 10.4), q = R.pos(e, side * 10.4), h = R.at(s + st / 2).h, n = [Math.cos(h) * -side, 0, -Math.sin(h) * -side];
          g.s.quadN([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + 6.2, q[2]], [p[0], p[1] + 6.2, p[2]], n, wallC);
          const l0 = R.pos(s + 1.5, side * 10.3, 5), l1 = R.pos(s + 4.5, side * 10.3, 5); g.det.beam(l0, l1, 0.12, { c: [1, 0.85, 0.6], mat: 8 });
        }
        const c0 = R.pos(s, -10.4, 6.2), c1 = R.pos(s, 10.4, 6.2), d0 = R.pos(e, -10.4, 6.2), d1 = R.pos(e, 10.4, 6.2);
        g.s.quadN(c1, c0, d0, d1, [0, -1, 0], { c: [0.5, 0.5, 0.5] });
      }
    });
  }
}

// 海面：edge に沿う帯を 100m ごとのパネルで張る（daiba_edge.js drawSea と同じ方式）。島の取付トレンチ区間は除外（路面より上の水面がトレンチを横切らないように）
const WAVE = { c: [0.7, 0.85, 0.95], lay: L.WATER, mat: 21 }, SEA_HW = 380, TRENCH = [14162, 14800];
function drawSea(w, R) {
  for (let s = AQUA_TUN[0]; s < AQUA_LEN; s += 100) {
    const e = Math.min(AQUA_LEN, s + 100);
    if (e > TRENCH[0] && s < TRENCH[1]) continue;
    const m = R.at((s + e) / 2);
    const q = (ss, u) => { const p = R.pos(ss, u, 0); return [p[0], SEA_Y, p[2]]; };
    w.branchChunkAt(m.x, m.z).cmds.push(g => { for (const [u0, u1] of [[-SEA_HW, -190], [-190, 0], [0, 190], [190, SEA_HW]]) g.s.quadN(q(s, u0), q(s, u1), q(e, u1), q(e, u0), [0, 1, 0], WAVE); });
  }
}
// 海ほたる島：路面の両側に平坦な側方エプロン（Y=海面+5）。路面回廊（|u|<13）は drawEdgeDeck に任せる。PA建物・駐車場は作らない（通過点扱い）
const APRON = { c: [0.62, 0.6, 0.56] };
function drawIsland(w, R) {
  for (let s = AQUA_ISLAND[0]; s < AQUA_ISLAND[1]; s += 100) {
    const e = Math.min(AQUA_ISLAND[1], s + 100), m = R.at((s + e) / 2);
    const q = (ss, u) => { const p = R.pos(ss, u, 0); return [p[0], SEA_Y + 5, p[2]]; };
    w.branchChunkAt(m.x, m.z).cmds.push(g => { for (const [u0, u1] of [[-110, -13], [13, 110]]) g.s.quadN(q(s, u0), q(s, u1), q(e, u1), q(e, u0), [0, 1, 0], APRON); });
  }
}

// 路面（橋梁区間の橋脚は水面下まで・トンネル区間は橋脚なし）＋トンネル＋海面＋島＋標識＋終端
export function drawAqua(w) {
  const near = drawEdgeDeck(w, AQUA_ROUTE_INDEX, AQUA_STEP, aquaGround(), { nearRi: AQUA_HOST_ROUTE, pierSkip: [AQUA_TUN], pierG0: (sp, G0) => (sp > AQUA_BRIDGE[0] && sp < AQUA_BRIDGE[1] ? SEA_Y - 0.4 : G0) });
  const R = w.routes[AQUA_ROUTE_INDEX];
  drawAquaTunnel(w, R); drawSea(w, R); drawIsland(w, R);
  drawRouteSign(w, R, 3000, ['木更津方面']);
  drawRouteSign(w, R, 13800, ['海ほたるPA', '木更津方面']);
  drawRouteSignRev(w, R, AQUA_LEN - 400, ['川崎浮島・湾岸線方面']);
  drawEdgeEnd(w, R, AQUA_LEN, [['木更津金田', '木更津金田IC・国道409号方面', '400m'], ['木更津金田', '終点', '150m']]);
  return { nearSpine: near };
}

// 川崎浮島手前のアクアライン案内標識（湾岸線＝routes[11] 上、dir+1 向け）。標準の1km/350m位置は K6 予告標識（K6_JOIN_S−1000／−350＝25660.4／26310.4）と15m差で重なるため、2km・700m手前に置く（K6標識との間隔285m以上）。
export function drawAquaSigns(w) {
  const R = w.routes[AQUA_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(AQUA_JOIN_S - 2000, ['川崎浮島JCT', '東京湾アクアライン 木更津方面', '2km']);
  sign(AQUA_JOIN_S - 700, ['川崎浮島JCT', '東京湾アクアライン 木更津方面', '700m']);
}
