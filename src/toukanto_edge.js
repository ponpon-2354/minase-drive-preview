// N10q-b: 東関東自動車道エッジ（routes[33]。湾岸線東（routes[19]）終端＝高谷JCT（edge s=WANGAN_EAST_LEN）から 宮野木JCT まで）の構築・路面・標識。
// 中心線データは toukanto_center.js（gen_toukanto_center.py 生成）。縦断は TOUKANTO_Y（全線一定）をそのまま使う。高谷JCTは終端ではなく通過点。
import { Route } from './route.js?v=0.9.20';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.20';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.20';
import { wanganEastGround, WANGAN_EAST_LEN } from './wangan_east_edge.js?v=0.9.20';
import { TOUKANTO_X, TOUKANTO_Z, TOUKANTO_Y, TOUKANTO_STEP, TOUKANTO_N } from './toukanto_center.js?v=0.9.20';

export { TOUKANTO_STEP, TOUKANTO_N };
export const TOUKANTO_EDGE_ID = 'toukanto', TOUKANTO_ROUTE_INDEX = 33;
export const TOUKANTO_HOST_ROUTE = 19;           // 接続相手の routes index（湾岸線東）
export const TOUKANTO_JOIN_S = WANGAN_EAST_LEN;  // 高谷JCT（湾岸線東 edge s）
export const TOUKANTO_LEN = (TOUKANTO_N - 1) * TOUKANTO_STEP;
export const TOUKANTO_SPEED = 80;                // 実値（全線）
export const TOUKANTO_NAME = '東関東自動車道', TOUKANTO_EXIT = '宮野木', TOUKANTO_HUD = '成田方面';
export const toukantoGround = wanganEastGround;

export function buildToukantoRoute() {
  const N = TOUKANTO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * TOUKANTO_STEP; X[i] = TOUKANTO_X[i]; Z[i] = TOUKANTO_Z[i]; Y[i] = TOUKANTO_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(TOUKANTO_X[b] - TOUKANTO_X[a], TOUKANTO_Z[b] - TOUKANTO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: TOUKANTO_STEP });
}

export function drawToukanto(w) {
  const near = drawEdgeDeck(w, TOUKANTO_ROUTE_INDEX, TOUKANTO_STEP, toukantoGround(), { nearRi: TOUKANTO_HOST_ROUTE });
  const R = w.routes[TOUKANTO_ROUTE_INDEX];
  drawRouteSign(w, R, 3000, ['成田方面']);
  drawRouteSign(w, R, 14500, ['湾岸千葉', '成田方面']); // 湾岸千葉IC 合流ゴア（≈15,033）の手前
  drawRouteSignRev(w, R, TOUKANTO_LEN - 400, ['高谷・湾岸線方面']);
  drawEdgeEnd(w, R, TOUKANTO_LEN, [['宮野木JCT', '京葉道路・千葉北方面', '400m'], ['宮野木JCT', '終点', '150m']]);
  return { nearSpine: near };
}

// 高谷JCT手前の東関東道 案内標識（湾岸線東＝routes[19] 上、dir+1 向け。1km・300m 手前）
export function drawToukantoSigns(w) {
  const R = w.routes[TOUKANTO_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(WANGAN_EAST_LEN - 1050, ['成田', TOUKANTO_NAME, '1km']);
  sign(WANGAN_EAST_LEN - 330, ['成田', TOUKANTO_NAME, '300m']);
}
