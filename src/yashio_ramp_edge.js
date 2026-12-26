// N10y-b: 八潮連結路（routes[60]。大井JCT: 湾岸線 dir-1 → 羽田線 dir-1 の連結ランプ）。
// 中心線は yashio_ramp_center.js（Y配列あり）。両端とも他エッジへ接続するため drawEdgeEnd は付けない。
import { Route } from './route.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { HANEDA_JOIN_S } from './haneda_edge.js?v=0.9.22';
import { YASHIO_X, YASHIO_Z, YASHIO_Y, YASHIO_STEP, YASHIO_N } from './yashio_ramp_center.js?v=0.9.22';

export { YASHIO_STEP, YASHIO_N };
export const YASHIO_ROUTE_INDEX = 60;
export const YASHIO_LEN = (YASHIO_N - 1) * YASHIO_STEP;
export const YASHIO_SPEED = 40; // 暫定（要確認）
export const YASHIO_NAME = '八潮連結路';
export const YASHIO_JOIN_S = 10548; // 湾岸線 routes[11] 上のゴア s
export const yashioRampGround = () => groundAt(HANEDA_JOIN_S);

export function buildYashioRampRoute() {
  const N = YASHIO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * YASHIO_STEP; X[i] = YASHIO_X[i]; Z[i] = YASHIO_Z[i]; Y[i] = YASHIO_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(YASHIO_X[b] - YASHIO_X[a], YASHIO_Z[b] - YASHIO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: YASHIO_STEP });
}

export function drawYashioRamp(w) {
  const near = drawEdgeDeck(w, YASHIO_ROUTE_INDEX, YASHIO_STEP, yashioRampGround(), { nearRi: 11, nearRi2: 12, nearRi3: 59 });
  drawRouteSign(w, w.routes[YASHIO_ROUTE_INDEX], 200, ['1号羽田線', '浜崎橋方面']);
  return { nearSpine: near };
}
