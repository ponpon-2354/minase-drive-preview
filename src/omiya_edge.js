// N10g-b s2: 埼玉大宮線（美女木JCT→与野JCT）エッジ（routes[18]）。中心線データは omiya_center.js。
// 始端（edge s=0）は ikebukuro_north（routes[17]）の終点（美女木）。終端（与野JCT）は N10n-b で S2埼玉新都心線（routes[30]）への通過点になった。
import { Route } from './route.js?v=0.9.17';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.17';
import { c2eGround } from './c2e_edge.js?v=0.9.17';
import { OMIYA_X, OMIYA_Z, OMIYA_Y, OMIYA_STEP, OMIYA_N } from './omiya_center.js?v=0.9.17';
import { IKE_NORTH_LEN } from './ikebukuro_north_edge.js?v=0.9.17';

export { OMIYA_STEP, OMIYA_N };
export const OMIYA_EDGE_ID = 'omiya', OMIYA_ROUTE_INDEX = 18;
export const OMIYA_JOIN_S = IKE_NORTH_LEN; // 接続点（routes[17] edge s）
export const OMIYA_LEN = (OMIYA_N - 1) * OMIYA_STEP;
export const OMIYA_SPEED = 80;
export const OMIYA_NAME = '埼玉大宮線', OMIYA_EXIT = '与野', OMIYA_HUD = '与野方面';
export const omiyaGround = () => c2eGround();

export function buildOmiyaRoute() {
  const N = OMIYA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * OMIYA_STEP; X[i] = OMIYA_X[i]; Z[i] = OMIYA_Z[i]; Y[i] = OMIYA_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(OMIYA_X[b] - OMIYA_X[a], OMIYA_Z[b] - OMIYA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: OMIYA_STEP });
}

// 路面のみ（N10n-b: 与野JCTは終端ではなく S2埼玉新都心線（routes[30]）への通過点になったため、drawEdgeEnd の終端壁・標識は置かない）
export function drawOmiya(w) {
  const near = drawEdgeDeck(w, OMIYA_ROUTE_INDEX, OMIYA_STEP, omiyaGround(), { nearRi: 17 });
  const R = w.routes[OMIYA_ROUTE_INDEX];
  // N10n-b: 終端壁・標識を削除（置くと S2 への道を塞ぐ）
  return { nearSpine: near };
}
