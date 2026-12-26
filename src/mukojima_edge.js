// N3-b: 6号向島線エッジ（routes[3]）の構築（データのみ。描画・LongDrive 対応は次セッション）。
// 中心線データは mukojima_center.js（gen_mukojima_center.py が n3a_mukojima_blended.npy から生成）。
// 縦断は暫定で一定高さ（接続点 y=12.00）、地面も暫定の一定高さ（mukojimaGround）。
import { Route } from './route.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.23';
import { MUKOJIMA_X, MUKOJIMA_Z, MUKOJIMA_STEP, MUKOJIMA_Y, MUKOJIMA_N } from './mukojima_center.js?v=0.9.23';

export { MUKOJIMA_STEP, MUKOJIMA_N };
export const MUKOJIMA_EDGE_ID = 'mukojima', MUKOJIMA_ROUTE_INDEX = 3;
export const MUKOJIMA_JOIN_S = 12442; // 接続点（背骨 s）
export const mukojimaGround = () => groundAt(MUKOJIMA_JOIN_S);
export const MUKOJIMA_LEN = (MUKOJIMA_N - 1) * MUKOJIMA_STEP; // 全長（ゲームm。9363.3）
export const MUKOJIMA_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const MUKOJIMA_NAME = '6号向島線', MUKOJIMA_EXIT = '堀切';

export function buildMukojimaRoute() {
  const N = MUKOJIMA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * MUKOJIMA_STEP; X[i] = MUKOJIMA_X[i]; Z[i] = MUKOJIMA_Z[i]; Y[i] = MUKOJIMA_Y;
    // 方位：両隣の点を結ぶ弦（buildUenoRoute と同じ。2π を巻き戻して連続に）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(MUKOJIMA_X[b] - MUKOJIMA_X[a], MUKOJIMA_Z[b] - MUKOJIMA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: MUKOJIMA_STEP });
}

// N3-b: 描画。路面・区画線・分離帯・ガードレール・橋脚・壁は上野線と共通（ueno_edge.js drawEdgeDeck）。
// 端点は堀切JCT付近（中央環状線エッジ未整備）：上野線入谷と同じ「出口で終わる形」。終端（=net_graph の horikiri ノード位置）の先 14m に壁。
// 将来の中央環状線エッジは終端ノードから出るので、その時にこの壁・出口標識を外せばよい（位置は矛盾しない）。
export const MUKOJIMA_END_TRIG = 8; // 終端の手前この距離で到着
export function drawMukojima(w) {
  const near = drawEdgeDeck(w, MUKOJIMA_ROUTE_INDEX, MUKOJIMA_STEP, mukojimaGround());
  const R = w.routes[MUKOJIMA_ROUTE_INDEX], H_S = 9363.3; // 旧終点 H（終端壁は撤去。N8c-b：H→D コネクタ経由で c2e へ通り抜ける）
  drawRouteSign(w, R, H_S - 600, ['堀切JCT', '中央環状線 江北方面', '400m']);
  drawRouteSign(w, R, H_S - 250, ['堀切JCT', '中央環状線 江北方面', '150m']);
  return { nearSpine: near };
}
