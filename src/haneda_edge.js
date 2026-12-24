// N10-b: 1号羽田線エッジ（routes[12]）の構築・路面。浜崎橋JCT（背骨 s=21206）から大井JCT方面へ。
// 中心線データは haneda_center.js（gen_haneda_center.py / gen_haneda_conn.py が n10a_haneda_raw.npy ＋縦断設計から生成。確定済み）。
// 実現ターン：浜崎橋2件（背骨→羽田線の分岐・合流）／芝浦2件（芝浦JCT 台場線との分合流。ゴアは羽田線 s=1117、台場線ゴア点から 6.95m）／大井1件（湾岸線への合流）。
// 先送りターン：上記以外（逆向き・他線との乗り換えなど）は未実装。
// 大井方面の構成：主線は切断点（s=6893.54）で羽田線南側セグメント routes[59] へ直通する。
//   旧・大井コネクタ曲線は独立ランプ「八潮連結路」routes[60] として、湾岸線 dir-1 → 羽田線 dir-1 を担う。
// 縦断（HANEDA_Y）は暫定設計（11.15→11.28 を smoothstep、以後平坦）。地面は暫定の一定高さ（hanedaGround）。
// 両端（背骨・湾岸線）とも接続済みなので終端描画（drawEdgeEnd）は置かない。
import { Route } from './route.js?v=0.9.18';
import { groundAt } from './shuto_ground.js?v=0.9.18';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.18';
import { HANEDA_X, HANEDA_Z, HANEDA_Y, HANEDA_N, HANEDA_STEP } from './haneda_center.js?v=0.9.18';

export { HANEDA_STEP, HANEDA_N };
export const HANEDA_EDGE_ID = 'haneda', HANEDA_ROUTE_INDEX = 12;
export const HANEDA_JOIN_S = 21206; // 接続点（背骨 s）
export const hanedaGround = () => groundAt(HANEDA_JOIN_S);
export const HANEDA_LEN = (HANEDA_N - 1) * HANEDA_STEP; // 全長（ゲームm。6893.54、主線のみ）
export const HANEDA_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const HANEDA_NAME = '1号羽田線', HANEDA_EXIT = '大井', HANEDA_HUD = '羽田方面';
export const HANEDA_GORE_S = 1117; // 芝浦ゴア（羽田線 s=1117.1。台場線ゴア点から 6.95m）

export function buildHanedaRoute() {
  const N = HANEDA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * HANEDA_STEP; X[i] = HANEDA_X[i]; Z[i] = HANEDA_Z[i]; Y[i] = HANEDA_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(HANEDA_X[b] - HANEDA_X[a], HANEDA_Z[b] - HANEDA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: HANEDA_STEP });
}

// 描画：路面・区画線・分離帯・ガードレール・壁は共通（drawEdgeDeck）。接続相手との重なりを抑える。
export function drawHaneda(w) {
  const R = w.routes[HANEDA_ROUTE_INDEX];
  const near = drawEdgeDeck(w, HANEDA_ROUTE_INDEX, HANEDA_STEP, hanedaGround(), { nearRi2: 4, nearRi3: 59 }); // 台場線（芝浦）・羽田線南側セグメント直通部（routes[59]）
  drawRouteSign(w, R, HANEDA_GORE_S - 700, ['芝浦JCT', '11号台場線 台場方面', '700m']);
  drawRouteSign(w, R, HANEDA_GORE_S - 350, ['芝浦JCT', '11号台場線 台場方面', '350m']);
  drawRouteSign(w, R, HANEDA_LEN - 1000, ['大井JCT', '1号羽田線 羽田・横浜方面', '1km']);
  drawRouteSign(w, R, HANEDA_LEN - 350, ['大井JCT', '1号羽田線 羽田・横浜方面', '350m']);
  return { nearSpine: near };
}
