// N10s-b: 大師JCTのループランプ2本（routes[36]=ランプC K6→K1、routes[37]=ランプD K1→K6）。
// 中心線は daishi_ramp_center.js（実ランプ形状）。両端とも他エッジへ接続するため drawEdgeEnd・標識は付けない。
import { Route } from './route.js?v=0.9.19';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.19';
import { groundAt } from './shuto_ground.js?v=0.9.19';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.19';
import { RAMPC_X, RAMPC_Z, RAMPC_STEP, RAMPC_N, RAMPC_Y0, RAMPC_Y1, RAMPD_X, RAMPD_Z, RAMPD_STEP, RAMPD_N, RAMPD_Y0, RAMPD_Y1 } from './daishi_ramp_center.js?v=0.9.19';

export { RAMPC_STEP, RAMPC_N, RAMPD_STEP, RAMPD_N };
export const RAMPC_ROUTE_INDEX = 36, RAMPD_ROUTE_INDEX = 37;
export const RAMPC_LEN = (RAMPC_N - 1) * RAMPC_STEP, RAMPD_LEN = (RAMPD_N - 1) * RAMPD_STEP;
export const DAISHI_RAMP_SPEED = 40; // 暫定（要確認）
export const DAISHI_RAMP_NAME = '大師JCTランプ';
export const daishiRampGround = () => groundAt(FUKAGAWA_JOIN_S); // k6Ground と同じ暫定

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

function buildRamp(X_, Z_, STEP, N, Y0, Y1) {
  const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N), LEN = (N - 1) * STEP;
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * STEP; X[i] = X_[i]; Z[i] = Z_[i];
    Y[i] = Y0 + (Y1 - Y0) * smooth(S[i] / LEN); // 縦断は暫定（両端のホスト高を全長 smoothstep でつなぐ）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(X_[b] - X_[a], Z_[b] - Z_[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: STEP });
}
export const buildRampCRoute = () => buildRamp(RAMPC_X, RAMPC_Z, RAMPC_STEP, RAMPC_N, RAMPC_Y0, RAMPC_Y1);
export const buildRampDRoute = () => buildRamp(RAMPD_X, RAMPD_Z, RAMPD_STEP, RAMPD_N, RAMPD_Y0, RAMPD_Y1);

// 路面。C: 始点側ホスト=K6(31)、終点側=K1(35)。D: 始点側=K1(35)、終点側=K6(31)
export function drawRampC(w) { return { nearSpine: drawEdgeDeck(w, RAMPC_ROUTE_INDEX, RAMPC_STEP, daishiRampGround(), { nearRi: 31, nearRi2: 35 }) }; }
export function drawRampD(w) { return { nearSpine: drawEdgeDeck(w, RAMPD_ROUTE_INDEX, RAMPD_STEP, daishiRampGround(), { nearRi: 35, nearRi2: 31 }) }; }
