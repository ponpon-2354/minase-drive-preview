// N10u-b S1: 生麦JCTのランプ3本（routes[41]=E K1下り→K5、[42]=F K5→K1上り、[43]=G K5上り→K1下りループ）。
// 中心線は k5_ramp_center.js（実ランプ形状。Y は配列で与えられ、F・G は K1 を平面交差する部分でバンプ+7の立体分離済み）。
// 両端とも他エッジへ接続するため drawEdgeEnd・標識は付けない（大師ランプ前例）。
import { Route } from './route.js?v=0.9.16';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.16';
import { groundAt } from './shuto_ground.js?v=0.9.16';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.16';
import { K5RE_X, K5RE_Z, K5RE_Y, K5RE_STEP, K5RE_N, K5RF_X, K5RF_Z, K5RF_Y, K5RF_STEP, K5RF_N, K5RG_X, K5RG_Z, K5RG_Y, K5RG_STEP, K5RG_N, K5RH_X, K5RH_Z, K5RH_Y, K5RH_STEP, K5RH_N, K5RI_X, K5RI_Z, K5RI_Y, K5RI_STEP, K5RI_N, K5RJ_X, K5RJ_Z, K5RJ_Y, K5RJ_STEP, K5RJ_N, K5RK_X, K5RK_Z, K5RK_Y, K5RK_STEP, K5RK_N } from './k5_ramp_center.js?v=0.9.16';

export { K5RE_STEP, K5RE_N, K5RF_STEP, K5RF_N, K5RG_STEP, K5RG_N, K5RH_STEP, K5RH_N, K5RI_STEP, K5RI_N, K5RJ_STEP, K5RJ_N, K5RK_STEP, K5RK_N };
export const K5RE_ROUTE_INDEX = 41, K5RF_ROUTE_INDEX = 42, K5RG_ROUTE_INDEX = 43;
// N10u-b S2: 大黒JCTランプ4本（H=K5→湾岸線東行き、I=K5→湾岸線西行き、J=湾岸線西行き→K5、K=湾岸線東行き→K5）
export const K5RH_ROUTE_INDEX = 44, K5RI_ROUTE_INDEX = 45, K5RJ_ROUTE_INDEX = 46, K5RK_ROUTE_INDEX = 47;
export const K5RH_LEN = (K5RH_N - 1) * K5RH_STEP, K5RI_LEN = (K5RI_N - 1) * K5RI_STEP, K5RJ_LEN = (K5RJ_N - 1) * K5RJ_STEP, K5RK_LEN = (K5RK_N - 1) * K5RK_STEP;
export const K5_DAIKOKU_RAMP_NAME = '大黒JCTランプ';
export const K5RE_LEN = (K5RE_N - 1) * K5RE_STEP, K5RF_LEN = (K5RF_N - 1) * K5RF_STEP, K5RG_LEN = (K5RG_N - 1) * K5RG_STEP;
export const K5_RAMP_SPEED = 40; // 暫定（要確認）
export const K5_RAMP_NAME = '生麦JCTランプ';
export const k5RampGround = () => groundAt(FUKAGAWA_JOIN_S); // k1Ground と同じ暫定

function buildRamp(X_, Z_, Y_, STEP, N) {
  const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * STEP; X[i] = X_[i]; Z[i] = Z_[i]; Y[i] = Y_[i]; // 縦断は中心線データの配列をそのまま使う（smoothstep はしない）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(X_[b] - X_[a], Z_[b] - Z_[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: STEP });
}
export const buildK5RampERoute = () => buildRamp(K5RE_X, K5RE_Z, K5RE_Y, K5RE_STEP, K5RE_N);
export const buildK5RampFRoute = () => buildRamp(K5RF_X, K5RF_Z, K5RF_Y, K5RF_STEP, K5RF_N);
export const buildK5RampGRoute = () => buildRamp(K5RG_X, K5RG_Z, K5RG_Y, K5RG_STEP, K5RG_N);export const buildK5RampHRoute = () => buildRamp(K5RH_X, K5RH_Z, K5RH_Y, K5RH_STEP, K5RH_N);
export const buildK5RampIRoute = () => buildRamp(K5RI_X, K5RI_Z, K5RI_Y, K5RI_STEP, K5RI_N);
export const buildK5RampJRoute = () => buildRamp(K5RJ_X, K5RJ_Z, K5RJ_Y, K5RJ_STEP, K5RJ_N);
export const buildK5RampKRoute = () => buildRamp(K5RK_X, K5RK_Z, K5RK_Y, K5RK_STEP, K5RK_N);

// 路面。E: 始点側=K1(35)、終点側=K5(40)。F: 始点側=K5(40)、終点側=K1(35)。G: 同 F
export function drawK5RampE(w) { return { nearSpine: drawEdgeDeck(w, K5RE_ROUTE_INDEX, K5RE_STEP, k5RampGround(), { nearRi: 35, nearRi2: 40 }) }; }
export function drawK5RampF(w) { return { nearSpine: drawEdgeDeck(w, K5RF_ROUTE_INDEX, K5RF_STEP, k5RampGround(), { nearRi: 40, nearRi2: 35 }) }; }
export function drawK5RampG(w) { return { nearSpine: drawEdgeDeck(w, K5RG_ROUTE_INDEX, K5RG_STEP, k5RampGround(), { nearRi: 40, nearRi2: 35 }) }; }
// 大黒JCTランプ。H/I: 始点側=K5(40)、終点側=湾岸線(11)。J/K: 始点側=湾岸線(11)、終点側=K5(40)。ランプには drawEdgeEnd・標識は付けない（標識は H/I のみ中間に方向標識）
export function drawK5RampH(w) { return { nearSpine: drawEdgeDeck(w, K5RH_ROUTE_INDEX, K5RH_STEP, k5RampGround(), { nearRi: 40, nearRi2: 11 }) }; }
export function drawK5RampI(w) { return { nearSpine: drawEdgeDeck(w, K5RI_ROUTE_INDEX, K5RI_STEP, k5RampGround(), { nearRi: 40, nearRi2: 11 }) }; }
export function drawK5RampJ(w) { return { nearSpine: drawEdgeDeck(w, K5RJ_ROUTE_INDEX, K5RJ_STEP, k5RampGround(), { nearRi: 11, nearRi2: 40 }) }; }
export function drawK5RampK(w) { return { nearSpine: drawEdgeDeck(w, K5RK_ROUTE_INDEX, K5RK_STEP, k5RampGround(), { nearRi: 11, nearRi2: 40 }) }; }
