// N10i-b: 湾岸線東延伸エッジ（routes[19]、辰巳→葛西→高谷、東行き）の構築と描画。
// 設計要点: 始点＝深川線終端ノード（辰巳で深川線・湾岸線西と3方向接続）。縦断は暫定で Y=11.93 一定、地面も暫定（wanganGround と同じ）。
// 葛西JCTは通過点（枝は N10i-a 実測 s=5294.7）、高谷は通過点（N10q-b で東関東道へ直通）。制限速度は OSM maxspeed 実測（60→80）。
import { Route } from './route.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.23';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.23';
import { WANGAN_EAST_X, WANGAN_EAST_Z, WANGAN_EAST_STEP, WANGAN_EAST_Y, WANGAN_EAST_N } from './wangan_east_center.js?v=0.9.23';

export { WANGAN_EAST_STEP, WANGAN_EAST_N };
export const WANGAN_EAST_EDGE_ID = 'wangan_east', WANGAN_EAST_ROUTE_INDEX = 19;
export const WANGAN_EAST_LEN = (WANGAN_EAST_N - 1) * WANGAN_EAST_STEP; // 全長（ゲームm。23564.4）
export const WANGAN_EAST_KASAI_S = 5294.7; // 葛西JCTの枝 game s（N10i-a 実測）
export const WANGAN_EAST_SLOW_S = 1380; // 制限速度 60→80 の境界 game s（実s≈950×1.4528）
export const WANGAN_EAST_SPEED1 = 60, WANGAN_EAST_SPEED2 = 80; // OSM maxspeed 実測
export const WANGAN_EAST_NAME = '湾岸線', WANGAN_EAST_EXIT = '高谷', WANGAN_EAST_HUD = '高谷方面', WANGAN_EAST_END_AT = 'takaya';
export const wanganEastGround = () => groundAt(FUKAGAWA_JOIN_S); // 暫定（湾岸線西行きの wanganGround と同じ）

export function buildWanganEastRoute() {
  const N = WANGAN_EAST_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * WANGAN_EAST_STEP; X[i] = WANGAN_EAST_X[i]; Z[i] = WANGAN_EAST_Z[i]; Y[i] = WANGAN_EAST_Y;
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(WANGAN_EAST_X[b] - WANGAN_EAST_X[a], WANGAN_EAST_Z[b] - WANGAN_EAST_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: WANGAN_EAST_STEP });
}

export function drawWanganEast(w) {
  const near = drawEdgeDeck(w, WANGAN_EAST_ROUTE_INDEX, WANGAN_EAST_STEP, wanganEastGround());
  const R = w.routes[WANGAN_EAST_ROUTE_INDEX];
  drawRouteSign(w, R, WANGAN_EAST_KASAI_S - 1000, ['葛西JCT', '中央環状線方面', '1km']);
  drawRouteSign(w, R, WANGAN_EAST_KASAI_S - 350, ['葛西JCT', '中央環状線方面', '350m']);
  return { nearSpine: near };
}
