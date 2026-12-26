// N10g-b s2: 5号池袋線延伸（板橋JCT→美女木JCT）エッジ（routes[17]）。中心線データは ikebukuro_north_center.js。
// 始端（edge s=0）は c2e（routes[10]）edge s=IKE_NORTH_JOIN_S の板橋分岐ノード。終端（美女木）は omiya（routes[18]）へ直通。
import { Route } from './route.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.22';
import { c2eGround } from './c2e_edge.js?v=0.9.22';
import { IKE_NORTH_X, IKE_NORTH_Z, IKE_NORTH_Y, IKE_NORTH_STEP, IKE_NORTH_N } from './ikebukuro_north_center.js?v=0.9.22';

export { IKE_NORTH_STEP, IKE_NORTH_N };
export const IKE_NORTH_EDGE_ID = 'ikebukuro_north', IKE_NORTH_ROUTE_INDEX = 17;
export const IKE_NORTH_JOIN_S = 761.9; // 接続点（c2e edge s）
export const IKE_NORTH_LEN = (IKE_NORTH_N - 1) * IKE_NORTH_STEP;
export const IKE_NORTH_SPEED = 60;
export const IKE_NORTH_NAME = '5号池袋線', IKE_NORTH_EXIT = '美女木', IKE_NORTH_HUD = '美女木方面';
export const ikebukuroNorthGround = () => c2eGround();

export function buildIkebukuroNorthRoute() {
  const N = IKE_NORTH_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * IKE_NORTH_STEP; X[i] = IKE_NORTH_X[i]; Z[i] = IKE_NORTH_Z[i]; Y[i] = IKE_NORTH_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(IKE_NORTH_X[b] - IKE_NORTH_X[a], IKE_NORTH_Z[b] - IKE_NORTH_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: IKE_NORTH_STEP });
}

// 路面＋美女木手前の案内標識（終端処理なし：美女木は omiya へ直通）
export function drawIkebukuroNorth(w) {
  const near = drawEdgeDeck(w, IKE_NORTH_ROUTE_INDEX, IKE_NORTH_STEP, ikebukuroNorthGround(), { nearRi: 10 });
  const R = w.routes[IKE_NORTH_ROUTE_INDEX];
  drawRouteSign(w, R, IKE_NORTH_LEN - 600, ['美女木JCT', '外環道・埼玉大宮線方面', '400m']);
  return { nearSpine: near };
}

// c2e（routes[10]）上、dir+1 向けの板橋分岐予告標識（350m 手前）
export function drawIkebukuroNorthSigns(w) {
  drawRouteSign(w, w.routes[10], IKE_NORTH_JOIN_S - 350, ['美女木・大宮方面', IKE_NORTH_NAME, '350m']);
}
