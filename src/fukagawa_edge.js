// N2-b: 9号深川線エッジ（routes[2]）の構築（データのみ。描画・LongDrive 対応は次セッション N2-c）。
// 中心線データは fukagawa_center.js（gen_fukagawa_center.py が n2a_fukagawa_blended.npy から生成）。
// 縦断は暫定で一定高さ（接続点 y=11.93）、地面も暫定の一定高さ（fukagawaGround）。
import { Route } from './route.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.22';
import { FUKAGAWA_X, FUKAGAWA_Z, FUKAGAWA_STEP, FUKAGAWA_Y, FUKAGAWA_N } from './fukagawa_center.js?v=0.9.22';

export { FUKAGAWA_STEP, FUKAGAWA_N };
export const FUKAGAWA_EDGE_ID = 'fukagawa', FUKAGAWA_ROUTE_INDEX = 2;
export const FUKAGAWA_JOIN_S = 13841; // 接続点（背骨 s）
export const fukagawaGround = () => groundAt(FUKAGAWA_JOIN_S);
export const FUKAGAWA_LEN = (FUKAGAWA_N - 1) * FUKAGAWA_STEP; // 全長（ゲームm。7547.3）
export const FUKAGAWA_SPEED = 60; // 暫定・要確認
export const FUKAGAWA_NAME = '9号深川線', FUKAGAWA_EXIT = '辰巳';

export function buildFukagawaRoute() {
  const N = FUKAGAWA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * FUKAGAWA_STEP; X[i] = FUKAGAWA_X[i]; Z[i] = FUKAGAWA_Z[i]; Y[i] = FUKAGAWA_Y;
    // 方位：両隣の点を結ぶ弦（buildUenoRoute と同じ。2π を巻き戻して連続に）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(FUKAGAWA_X[b] - FUKAGAWA_X[a], FUKAGAWA_Z[b] - FUKAGAWA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: FUKAGAWA_STEP });
}

// N2-b 第2: 描画。路面・区画線・分離帯・ガードレール・橋脚・壁は上野線と共通（ueno_edge.js drawEdgeDeck）。
// 端点は辰巳JCT：終端壁は無く、湾岸線（routes[11]）へ通り抜ける形（案内標識のみ）。
export const FUKAGAWA_END_TRIG = 8; // 終端の手前この距離で到着（旧・出口終端用。通り抜け化後は未使用の可能性あり）
export function drawFukagawa(w) {
  const near = drawEdgeDeck(w, FUKAGAWA_ROUTE_INDEX, FUKAGAWA_STEP, fukagawaGround());
  const R = w.routes[FUKAGAWA_ROUTE_INDEX];
  drawRouteSign(w, R, FUKAGAWA_LEN - 1000, ['辰巳JCT', '湾岸線・有明 大井方面', '1km']);
  drawRouteSign(w, R, FUKAGAWA_LEN - 350, ['辰巳JCT', '湾岸線・有明 大井方面', '350m']);
  // PLATEAU 建物は R4-1 で ld_world.js の窓分割 edge ユニット（plateau_fukagawa_koto.js、drawPlateauLod2 の枝対応）へ移した。旧辰巳660棟（plateau_draw.js／plateau_tatsumi.js）は全面差し替えで未参照
  return { nearSpine: near };
}
