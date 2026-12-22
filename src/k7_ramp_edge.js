// N10v-b: 生麦JCT K7ランプ5本（routes[49]=L K1下り→K7、[50]=M1 K1上り→K7、[51]=M2 K1上り→K5方面、[52]=N K7→K1上り、[53]=O K7→K1下りループ）。
// 中心線は k7_ramp_center.js。両端とも他エッジへ接続するため drawEdgeEnd・標識は付けない。
import { Route } from './route.js?v=0.9.17';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.17';
import { groundAt } from './shuto_ground.js?v=0.9.17';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.17';
import { K7RL_X, K7RL_Z, K7RL_Y, K7RL_STEP, K7RL_N, K7RM1_X, K7RM1_Z, K7RM1_Y, K7RM1_STEP, K7RM1_N, K7RM2_X, K7RM2_Z, K7RM2_Y, K7RM2_STEP, K7RM2_N, K7RN_X, K7RN_Z, K7RN_Y, K7RN_STEP, K7RN_N, K7RO_X, K7RO_Z, K7RO_Y, K7RO_STEP, K7RO_N } from './k7_ramp_center.js?v=0.9.17';

export { K7RL_STEP, K7RL_N, K7RM1_STEP, K7RM1_N, K7RM2_STEP, K7RM2_N, K7RN_STEP, K7RN_N, K7RO_STEP, K7RO_N };
export const K7RL_ROUTE_INDEX = 49, K7RM1_ROUTE_INDEX = 50, K7RM2_ROUTE_INDEX = 51, K7RN_ROUTE_INDEX = 52, K7RO_ROUTE_INDEX = 53;
export const K7RL_LEN = (K7RL_N - 1) * K7RL_STEP, K7RM1_LEN = (K7RM1_N - 1) * K7RM1_STEP, K7RM2_LEN = (K7RM2_N - 1) * K7RM2_STEP, K7RN_LEN = (K7RN_N - 1) * K7RN_STEP, K7RO_LEN = (K7RO_N - 1) * K7RO_STEP;
export const K7_RAMP_SPEED = 40; // 暫定（要確認）
export const K7_RAMP_NAME = '生麦JCTランプ';
export const k7RampGround = () => groundAt(FUKAGAWA_JOIN_S); // k5RampGround と同じ暫定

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
export const buildK7RampLRoute = () => buildRamp(K7RL_X, K7RL_Z, K7RL_Y, K7RL_STEP, K7RL_N);
export const buildK7RampM1Route = () => buildRamp(K7RM1_X, K7RM1_Z, K7RM1_Y, K7RM1_STEP, K7RM1_N);
export const buildK7RampM2Route = () => buildRamp(K7RM2_X, K7RM2_Z, K7RM2_Y, K7RM2_STEP, K7RM2_N);
export const buildK7RampNRoute = () => buildRamp(K7RN_X, K7RN_Z, K7RN_Y, K7RN_STEP, K7RN_N);
export const buildK7RampORoute = () => buildRamp(K7RO_X, K7RO_Z, K7RO_Y, K7RO_STEP, K7RO_N);

// 路面。共有区間の二重描画は drawEdgeDeck の既存接続部抑制（nearRi/2/3）で避ける
export function drawK7RampL(w) { return { nearSpine: drawEdgeDeck(w, K7RL_ROUTE_INDEX, K7RL_STEP, k7RampGround(), { nearRi: 35, nearRi2: 48 }) }; }
export function drawK7RampM1(w) { return { nearSpine: drawEdgeDeck(w, K7RM1_ROUTE_INDEX, K7RM1_STEP, k7RampGround(), { nearRi: 35, nearRi2: 48 }) }; }
export function drawK7RampM2(w) { return { nearSpine: drawEdgeDeck(w, K7RM2_ROUTE_INDEX, K7RM2_STEP, k7RampGround(), { nearRi: 35, nearRi2: 50, nearRi3: 48 }) }; }
export function drawK7RampN(w) { return { nearSpine: drawEdgeDeck(w, K7RN_ROUTE_INDEX, K7RN_STEP, k7RampGround(), { nearRi: 48, nearRi2: 42, nearRi3: 35 }) }; }
export function drawK7RampO(w) { return { nearSpine: drawEdgeDeck(w, K7RO_ROUTE_INDEX, K7RO_STEP, k7RampGround(), { nearRi: 48, nearRi2: 43, nearRi3: 35 }) }; }
