// N10f-b s2: 川口線（江北→川口JCT）エッジ（routes[16]）。中心線データは kawaguchi_center.js（gen_kawaguchi_center.py 生成）。
// 始端（edge s=0）は c2e（routes[10]）edge s=KAWAGUCHI_JOIN_S の合流ノード。終端は暫定ノードで未接続（drawEdgeEnd で閉じる）。
import { Route } from './route.js?v=0.9.20';
import { drawEdgeDeck, drawEdgeEnd } from './ueno_edge.js?v=0.9.20';
import { c2eGround } from './c2e_edge.js?v=0.9.20';
import { KAWAGUCHI_X, KAWAGUCHI_Z, KAWAGUCHI_Y, KAWAGUCHI_STEP, KAWAGUCHI_N } from './kawaguchi_center.js?v=0.9.20';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.20';

export { KAWAGUCHI_STEP, KAWAGUCHI_N };
export const KAWAGUCHI_EDGE_ID = 'kawaguchi', KAWAGUCHI_ROUTE_INDEX = 16;
export const KAWAGUCHI_JOIN_S = 10077.6; // 接続点（c2e edge s）
export const KAWAGUCHI_LEN = (KAWAGUCHI_N - 1) * KAWAGUCHI_STEP;
export const KAWAGUCHI_KAGA_S = 5750; // 制限速度の区間境界（加賀出入口 公式キロ程4.0km×1.4376 の枝s換算）。手前60、先80
export const KAWAGUCHI_SPEED_60 = 60, KAWAGUCHI_SPEED_80 = 80;
export const KAWAGUCHI_NAME = '川口線', KAWAGUCHI_EXIT = '川口', KAWAGUCHI_HUD = '川口方面';
export const kawaguchiGround = () => c2eGround();

export function buildKawaguchiRoute() {
  const N = KAWAGUCHI_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * KAWAGUCHI_STEP; X[i] = KAWAGUCHI_X[i]; Z[i] = KAWAGUCHI_Z[i]; Y[i] = KAWAGUCHI_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(KAWAGUCHI_X[b] - KAWAGUCHI_X[a], KAWAGUCHI_Z[b] - KAWAGUCHI_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: KAWAGUCHI_STEP });
}

// 路面＋終端処理（川口JCT手前の案内標識2枚・車止め）
export function drawKawaguchi(w) {
  const near = drawEdgeDeck(w, KAWAGUCHI_ROUTE_INDEX, KAWAGUCHI_STEP, kawaguchiGround(), { nearRi: 10 });
  const R = w.routes[KAWAGUCHI_ROUTE_INDEX];
  drawEdgeEnd(w, R, KAWAGUCHI_LEN, [['川口JCT', '東北道・外環道方面', '400m'], ['川口JCT', '出口', '150m']]);
  return { nearSpine: near };
}

// c2e（routes[10]）上、dir-1（内回り）走行者向けの川口線予告標識（1km・300m 手前。手前＝s が大きい側）
export function drawKawaguchiSigns(w) {
  const R = w.routes[10];
  drawRouteSignRev(w, R, KAWAGUCHI_JOIN_S + 1000, ['川口・東北道', KAWAGUCHI_NAME, '1km']);
  drawRouteSignRev(w, R, KAWAGUCHI_JOIN_S + 350, ['川口・東北道', KAWAGUCHI_NAME, '300m']);
}
