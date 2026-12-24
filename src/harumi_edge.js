// N10l-b S1: 10号晴海線（東雲JCT→晴海・上り）エッジ（routes[24]）。中心線データは harumi_center.js（gen_harumi_center.py 生成）。
// 始端（edge s=0）は東雲JCT側の本線始点。湾岸線との接続（ランプ）は後続スライス。終端は晴海（drawEdgeEnd で閉じる）。
import { Route } from './route.js?v=0.9.19';
import { drawEdgeDeck, drawEdgeEnd, drawRouteSign } from './ueno_edge.js?v=0.9.19';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.19';
import { groundAt } from './shuto_ground.js?v=0.9.19';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.19';
import { HARUMI_X, HARUMI_Z, HARUMI_Y, HARUMI_STEP, HARUMI_N } from './harumi_center.js?v=0.9.19';

export { HARUMI_STEP, HARUMI_N };
export const HARUMI_EDGE_ID = 'harumi', HARUMI_ROUTE_INDEX = 24;
export const HARUMI_LEN = (HARUMI_N - 1) * HARUMI_STEP;
export const HARUMI_SPEED = 60; // 実値（JEHDRA協定書：晴海線の設計速度は両区間とも60km/h）
export const HARUMI_NAME = '10号晴海線', HARUMI_EXIT = '晴海';
export const HARUMI_HUD = '晴海方面';
export const harumiGround = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：辰巳接続点の地面を流用（wanganGround と同じ）

export function buildHarumiRoute() {
  const N = HARUMI_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * HARUMI_STEP; X[i] = HARUMI_X[i]; Z[i] = HARUMI_Z[i]; Y[i] = HARUMI_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(HARUMI_X[b] - HARUMI_X[a], HARUMI_Z[b] - HARUMI_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: HARUMI_STEP });
}

export function drawHarumi(w) {
  const near = drawEdgeDeck(w, HARUMI_ROUTE_INDEX, HARUMI_STEP, harumiGround(), { nearRi: 11 });
  const R = w.routes[HARUMI_ROUTE_INDEX];
  drawEdgeEnd(w, R, HARUMI_LEN, [['晴海', '方面', '600m'], ['晴海', '出口', '250m']]);
  drawRouteSign(w, R, 200, ['晴海方面']);
  drawRouteSignRev(w, R, HARUMI_LEN - 400, ['東雲・湾岸線方面']);
  return { nearSpine: near };
}
