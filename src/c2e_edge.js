// N8c-b s2: C2中央環状線・東側エッジ（routes[10]）。始点＝熊野町M（c2nw/池袋線の終点）、終点＝堀切D（向島線 H→D コネクタの終点）。
// 中心線データは c2e_center.js（gen_c2e_center.py 生成）。両端とも他エッジに接続するため終端処理（drawEdgeEnd）は付けない。
import { Route } from './route.js?v=0.9.18';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.18';
import { groundAt } from './shuto_ground.js?v=0.9.18';
import { MUKOJIMA_JOIN_S } from './mukojima_edge.js?v=0.9.18';
import { C2E_X, C2E_Z, C2E_Y, C2E_STEP, C2E_N } from './c2e_center.js?v=0.9.18';

export { C2E_STEP, C2E_N };
export const C2E_EDGE_ID = 'c2e', C2E_ROUTE_INDEX = 10;
export const C2E_LEN = (C2E_N - 1) * C2E_STEP; // 全長（ゲームm）
export const C2E_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const C2E_NAME = '中央環状線', C2E_EXIT = '堀切';
export const C2E_HUD_PLUS = '堀切方面', C2E_HUD_MINUS = '熊野町方面';
export const c2eGround = () => groundAt(MUKOJIMA_JOIN_S); // 堀切側の接地高を暫定流用

export function buildC2EastRoute() {
  const N = C2E_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C2E_STEP; X[i] = C2E_X[i]; Z[i] = C2E_Z[i]; Y[i] = C2E_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C2E_X[b] - C2E_X[a], C2E_Z[b] - C2E_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C2E_STEP });
}

// 路面＋案内標識（終端処理なし）
export function drawC2East(w) {
  const near = drawEdgeDeck(w, C2E_ROUTE_INDEX, C2E_STEP, c2eGround(), { nearRi2: 3 });
  const R = w.routes[C2E_ROUTE_INDEX];
  drawRouteSign(w, R, 250, ['板橋JCT', '江北・堀切方面', '500m']);
  drawRouteSign(w, R, C2E_LEN - 1000, ['堀切JCT', '6号向島線 銀座方面', '1km']);
  drawRouteSign(w, R, C2E_LEN - 350, ['堀切JCT', '6号向島線 銀座方面', '350m']);
  return { nearSpine: near };
}
