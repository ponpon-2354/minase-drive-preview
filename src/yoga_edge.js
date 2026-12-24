// N7c-b: 3号渋谷線・用賀延伸エッジ（routes[8]）の構築・路面。
// 中心線データは yoga_center.js（gen_yoga_center.py が n7c_yoga_blended.npy から生成）。縦断は点ごとの高さ YOG_Y（暫定設計・実測縦断は未入手）。
// 大橋で背骨（west s=32768）から分岐し、用賀で終わる形（東名・環八方面は未整備）。
import { Route } from './route.js?v=0.9.19';
import { groundAt } from './shuto_ground.js?v=0.9.19';
import { drawEdgeDeck, drawEdgeEnd } from './ueno_edge.js?v=0.9.19';
import { YOG_X, YOG_Z, YOG_Y, YOG_STEP, YOG_N } from './yoga_center.js?v=0.9.19';

export { YOG_STEP, YOG_N };
export const YOGA_EDGE_ID = 'yoga', YOGA_ROUTE_INDEX = 8;
export const YOGA_JOIN_S = 32768; // 接続点（背骨 s）
export const yogaGround = () => groundAt(YOGA_JOIN_S);
export const YOGA_LEN = (YOG_N - 1) * YOG_STEP; // 全長（ゲームm。9370.56）
export const YOGA_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const YOGA_NAME = '3号渋谷線', YOGA_EXIT = '用賀', YOGA_HUD = '用賀方面';

export function buildYogaRoute() {
  const N = YOG_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * YOG_STEP; X[i] = YOG_X[i]; Z[i] = YOG_Z[i]; Y[i] = YOG_Y[i]; // Y は点ごとの縦断（一律値ではない）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(YOG_X[b] - YOG_X[a], YOG_Z[b] - YOG_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: YOG_STEP });
}

// 路面：共通の drawEdgeDeck。枝 s≈1162 で山手トンネル（背骨 s≈35518、Y≈-25）と平面交差し高低差約44mの立体交差になるため、
// その前後は forceFull で全幅を張る（C1北半分の前例）。範囲は末尾の実測で確認済み（下記 FORCE_FULL のコメント参照）。
const FORCE_FULL = [1100, 1240];
export function drawYoga(w) {
  const near = drawEdgeDeck(w, YOGA_ROUTE_INDEX, YOG_STEP, yogaGround(), { forceFull: FORCE_FULL });
  drawEdgeEnd(w, w.routes[YOGA_ROUTE_INDEX], YOGA_LEN, [[YOGA_EXIT, '東名高速・環八通り', '400m'], [YOGA_EXIT, '終点', '150m']]);
  return { nearSpine: near };
}
