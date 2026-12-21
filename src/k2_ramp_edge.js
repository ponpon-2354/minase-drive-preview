// N10w-b: 金港JCT K2ランプ3本（routes[55]=P K1上り→K2、[56]=Q K2→K1上り、[57]=R K2→K1下り）。
// 中心線は k2_ramp_center.js（Y 配列込み）。両端とも他エッジへ接続するため drawEdgeEnd・標識は付けない。
import { Route } from './route.js?v=0.9.16';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.16';
import { groundAt } from './shuto_ground.js?v=0.9.16';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.16';
import { K2RP_X, K2RP_Z, K2RP_Y, K2RP_STEP, K2RP_N, K2RQ_X, K2RQ_Z, K2RQ_Y, K2RQ_STEP, K2RQ_N, K2RR_X, K2RR_Z, K2RR_Y, K2RR_STEP, K2RR_N } from './k2_ramp_center.js?v=0.9.16';

export { K2RP_STEP, K2RP_N, K2RQ_STEP, K2RQ_N, K2RR_STEP, K2RR_N };
export const K2RP_ROUTE_INDEX = 55, K2RQ_ROUTE_INDEX = 56, K2RR_ROUTE_INDEX = 57;
export const K2RP_LEN = (K2RP_N - 1) * K2RP_STEP, K2RQ_LEN = (K2RQ_N - 1) * K2RQ_STEP, K2RR_LEN = (K2RR_N - 1) * K2RR_STEP;
export const K2_RAMP_SPEED = 40; // 暫定（要確認）
export const K2_RAMP_NAME = '金港JCTランプ';
export const k2RampGround = () => groundAt(FUKAGAWA_JOIN_S); // k7RampGround と同じ暫定

function buildRamp(X_, Z_, Y_, STEP, N) {
  const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * STEP; X[i] = X_[i]; Z[i] = Z_[i]; Y[i] = Y_[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(X_[b] - X_[a], Z_[b] - Z_[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: STEP });
}
export const buildK2RampPRoute = () => buildRamp(K2RP_X, K2RP_Z, K2RP_Y, K2RP_STEP, K2RP_N);
export const buildK2RampQRoute = () => buildRamp(K2RQ_X, K2RQ_Z, K2RQ_Y, K2RQ_STEP, K2RQ_N);
export const buildK2RampRRoute = () => buildRamp(K2RR_X, K2RR_Z, K2RR_Y, K2RR_STEP, K2RR_N);

export function drawK2RampP(w) { return { nearSpine: drawEdgeDeck(w, K2RP_ROUTE_INDEX, K2RP_STEP, k2RampGround(), { nearRi: 35, nearRi2: 54 }) }; }
export function drawK2RampQ(w) { return { nearSpine: drawEdgeDeck(w, K2RQ_ROUTE_INDEX, K2RQ_STEP, k2RampGround(), { nearRi: 54, nearRi2: 35 }) }; }
export function drawK2RampR(w) { return { nearSpine: drawEdgeDeck(w, K2RR_ROUTE_INDEX, K2RR_STEP, k2RampGround(), { nearRi: 54, nearRi2: 35 }) }; }
