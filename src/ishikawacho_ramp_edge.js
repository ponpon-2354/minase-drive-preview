// N10t-b: 石川町JCTランプ（routes[39]。K3上り→K1上り）。中心線は ishikawacho_ramp_center.js。
// 両端とも他エッジへ接続するため drawEdgeEnd・標識は付けない（大師ランプと同型）。
import { Route } from './route.js?v=0.9.24';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.24';
import { groundAt } from './shuto_ground.js?v=0.9.24';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.24';
import { RAMPE_X, RAMPE_Z, RAMPE_STEP, RAMPE_N, RAMPE_Y0, RAMPE_Y1 } from './ishikawacho_ramp_center.js?v=0.9.24';

export { RAMPE_STEP, RAMPE_N };
export const RAMPE_ROUTE_INDEX = 39;
export const RAMPE_LEN = (RAMPE_N - 1) * RAMPE_STEP;
export const K3_RAMP_SPEED = 40; // 暫定（要確認。大師ランプと同値）
export const ISHIKAWACHO_RAMP_NAME = '石川町JCTランプ';
export const ishikawachoRampGround = () => groundAt(FUKAGAWA_JOIN_S); // daishiRampGround と同じ暫定

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildRampERoute() {
  const N = RAMPE_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N), LEN = (N - 1) * RAMPE_STEP;
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * RAMPE_STEP; X[i] = RAMPE_X[i]; Z[i] = RAMPE_Z[i];
    Y[i] = RAMPE_Y0 + (RAMPE_Y1 - RAMPE_Y0) * smooth(S[i] / LEN);
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(RAMPE_X[b] - RAMPE_X[a], RAMPE_Z[b] - RAMPE_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: RAMPE_STEP });
}

// 路面。始点側ホスト=K3(38)、終点側=K1(35)
export function drawRampE(w) { return { nearSpine: drawEdgeDeck(w, RAMPE_ROUTE_INDEX, RAMPE_STEP, ishikawachoRampGround(), { nearRi: 38, nearRi2: 35 }) }; }
