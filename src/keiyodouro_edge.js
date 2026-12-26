// N10r-b: 京葉道路エッジ（routes[34]。7号小松川線 keiyo（routes[21]）終端＝京葉口（edge s=KEIYO_LEN）から 宮野木JCT まで）の構築・路面・標識。
// 中心線データは keiyodouro_center.js（gen_keiyodouro_center.py 生成）。縦断は KEIYODOURO_Y（8.0→11.93 へ smoothstep）。京葉口は終端ではなく通過点。
// 宮野木JCT は routes[33]（東関東道）と切り替えない（可能な切替が登録上不可の東京方面同士に一致するため）。両路線とも宮野木JCT 地点を終端とする。
import { Route } from './route.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.22';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.22';
import { keiyoGround, KEIYO_LEN } from './keiyo_edge.js?v=0.9.22';
import { KEIYODOURO_X, KEIYODOURO_Z, KEIYODOURO_Y, KEIYODOURO_STEP, KEIYODOURO_N } from './keiyodouro_center.js?v=0.9.22';

export { KEIYODOURO_STEP, KEIYODOURO_N };
export const KEIYODOURO_EDGE_ID = 'keiyodouro', KEIYODOURO_ROUTE_INDEX = 34;
export const KEIYODOURO_HOST_ROUTE = 21;         // 接続相手の routes index（7号小松川線 keiyo）
export const KEIYODOURO_JOIN_S = KEIYO_LEN;      // 京葉口（keiyo edge s）
export const KEIYODOURO_LEN = (KEIYODOURO_N - 1) * KEIYODOURO_STEP;
export const KEIYODOURO_SPEED = 60;              // 実値（80km/h 区間は FAST_S〜FAST_E のみ。京葉市川IC−船橋IC）
export const KEIYODOURO_FAST_S = 5524, KEIYODOURO_FAST_E = 9262;
export const KEIYODOURO_NAME = '京葉道路', KEIYODOURO_EXIT = '宮野木', KEIYODOURO_HUD = '蘇我方面';
export const keiyodouroGround = keiyoGround;

export function buildKeiyodouroRoute() {
  const N = KEIYODOURO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * KEIYODOURO_STEP; X[i] = KEIYODOURO_X[i]; Z[i] = KEIYODOURO_Z[i]; Y[i] = KEIYODOURO_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(KEIYODOURO_X[b] - KEIYODOURO_X[a], KEIYODOURO_Z[b] - KEIYODOURO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: KEIYODOURO_STEP });
}

export function drawKeiyodouro(w) {
  const near = drawEdgeDeck(w, KEIYODOURO_ROUTE_INDEX, KEIYODOURO_STEP, keiyodouroGround(), { nearRi: KEIYODOURO_HOST_ROUTE });
  const R = w.routes[KEIYODOURO_ROUTE_INDEX];
  drawRouteSign(w, R, 3000, ['蘇我方面']);
  drawRouteSign(w, R, 26500, ['宮野木JCT', '成田・蘇我方面']);
  drawRouteSignRev(w, R, KEIYODOURO_LEN - 400, ['篠崎・東京方面']);
  drawEdgeEnd(w, R, KEIYODOURO_LEN, [['宮野木JCT', '東関東道・成田方面', '400m'], ['宮野木JCT', '終点', '150m']]);
  return { nearSpine: near };
}

// 京葉口手前の京葉道路 案内標識（keiyo＝routes[21] 上、dir+1 向け。1km・300m 手前）
export function drawKeiyodouroSigns(w) {
  const R = w.routes[KEIYODOURO_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(KEIYO_LEN - 1050, ['蘇我', KEIYODOURO_NAME, '1km']);
  sign(KEIYO_LEN - 330, ['蘇我', KEIYODOURO_NAME, '300m']);
}
