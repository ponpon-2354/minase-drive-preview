// N10x-b: KK線（東京高速道路・西銀座〜汐留。routes[58]）の構築・路面・標識。
// 中心線は kk_center.js（統括生成）。一般自動車道・全線無料・40km/h。縦断は Y=12.00→-7.93 の全長 smoothstep（暫定）。
// 西銀座＝八重洲線（routes[29]）との本線直通（八重洲線終点＝KK線始点）。汐留＝背骨（routes[0]）dir+1 へ合流／背骨 dir-1 から分岐（game s=KK_JOIN_S）。
// 両端とも接続点なので終端壁（drawEdgeEnd）は付けない。
import { Route } from './route.js?v=0.9.18';
import { L } from './textures.js?v=0.9.18';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.18';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.18';
import { groundAt } from './shuto_ground.js?v=0.9.18';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.18';
import { YAESU_LEN } from './yaesu_edge.js?v=0.9.18';
import { KK_X, KK_Z, KK_Y, KK_STEP, KK_N } from './kk_center.js?v=0.9.18';

export { KK_STEP, KK_N };
export const KK_EDGE_ID = 'kk', KK_ROUTE_INDEX = 58, KK_JOIN_S = 20036.5;
export const KK_LEN = (KK_N - 1) * KK_STEP;
export const KK_SPEED = 40; // 実値・全線
export const KK_NAME = '東京高速道路', KK_EXIT = '汐留', KK_HUD = '汐留方面';
export const kkGround = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k2Ground と同じ

export function buildKKRoute() {
  const N = KK_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * KK_STEP; X[i] = KK_X[i]; Z[i] = KK_Z[i]; Y[i] = KK_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(KK_X[b] - KK_X[a], KK_Z[b] - KK_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: KK_STEP });
}

export function drawKK(w) {
  const near = drawEdgeDeck(w, KK_ROUTE_INDEX, KK_STEP, kkGround(), { nearRi: 0, nearRi2: 29 });
  const R = w.routes[KK_ROUTE_INDEX];
  drawRouteSign(w, R, 500, ['汐留方面']);
  drawRouteSignRev(w, R, KK_LEN - 500, ['西銀座方面']);
  return { nearSpine: near };
}

// 西銀座（八重洲線 dir+1）／汐留（背骨 dir-1）の予告標識
export function drawKKSigns(w) {
  drawRouteSign(w, w.routes[29], YAESU_LEN - 1000, ['西銀座JCT', '東京高速道路 汐留方面', '1km']);
  drawRouteSign(w, w.routes[29], YAESU_LEN - 350, ['西銀座JCT', '東京高速道路 汐留方面', '350m']);
  drawRouteSignRev(w, w.routes[0], KK_JOIN_S + 1000, ['汐留JCT', '東京高速道路 西銀座方面', '1km']);
  drawRouteSignRev(w, w.routes[0], KK_JOIN_S + 350, ['汐留JCT', '東京高速道路 西銀座方面', '350m']);
}
