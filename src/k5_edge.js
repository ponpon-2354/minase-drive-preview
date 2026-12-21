// N10u-b S1: K5神奈川5号大黒線エッジ（routes[40]。生麦JCT→大黒JCT、大黒方面車線）の構築・路面・標識。
// 中心線は k5_center.js（統括生成）。縦断は Y=11.93 一定（中心線データのまま）。生麦JCTの接続は独立ランプE/F/G（k5_ramp_edge.js）。
import { Route } from './route.js?v=0.9.16';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.16';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.16';
import { groundAt } from './shuto_ground.js?v=0.9.16';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.16';
import { K5_X, K5_Z, K5_Y, K5_STEP, K5_N } from './k5_center.js?v=0.9.16';

export { K5_STEP, K5_N };
export const K5_EDGE_ID = 'k5', K5_ROUTE_INDEX = 40;
export const K5_LEN = (K5_N - 1) * K5_STEP;
export const K5_NAME = '神奈川5号大黒線', K5_EXIT = '大黒', K5_HUD = '大黒方面';
export const K5_SPEED = 60; // 実値（全線）
export const K5_GORE_S = 11543.8; // K1（routes[35]）上の生麦JCT分岐ゴア s
export const k5Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k1Ground と同じ

export function buildK5Route() {
  const N = K5_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K5_STEP; X[i] = K5_X[i]; Z[i] = K5_Z[i]; Y[i] = K5_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K5_X[b] - K5_X[a], K5_Z[b] - K5_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K5_STEP });
}

// 路面＋標識。大黒は接続点（ランプ H/I 経由で湾岸線へ。N10u-b S2 で終端壁・終端標識を撤去）。生麦側はランプE/F/G経由のため nearRi=35（K1）・nearRi2=11（湾岸線）で接続部判定
export function drawK5(w) {
  const near = drawEdgeDeck(w, K5_ROUTE_INDEX, K5_STEP, k5Ground(), { nearRi: 35, nearRi2: 11 });
  const R = w.routes[K5_ROUTE_INDEX];
  drawRouteSign(w, R, 300, ['大黒方面']);
  drawRouteSign(w, R, 3600, ['大黒JCT', '湾岸線方面', '1km']); // N10u-b S2：大黒JCT 1km 予告（S1 の 4200 とは 600m 離れる）
  drawRouteSign(w, R, 4200, ['大黒JCT', '湾岸線方面']);
  drawRouteSign(w, R, 4600, ['大黒PA', '大黒JCT']); // 大黒PAは通過点扱い（海ほたるPA標識の前例どおり。施設は作らない）
  drawRouteSignRev(w, R, 800, ['生麦JCT', '神奈川1号横羽線方面']);
  return { nearSpine: near };
}

// 生麦JCT予告（K1=routes[35] 上、dir+1 向け）。ゴア手前 1000m・350m
export function drawK5Signs(w) {
  drawRouteSign(w, w.routes[35], K5_GORE_S - 1000, ['生麦JCT', '神奈川5号大黒線 大黒方面', '1km']);
  drawRouteSign(w, w.routes[35], K5_GORE_S - 350, ['生麦JCT', '神奈川5号大黒線 大黒方面', '350m']);
}
