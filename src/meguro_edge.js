// N7-b: 2号目黒線エッジ（routes[7]。背骨 s=25100 の A0 から設計コネクタで分岐 → 戸越）の構築・路面。
// 中心線データは meguro_center.js（gen_meguro_center.py 生成。コネクタ363.2m＋本体）。接続相手は背骨（nearRi 既定0）。
import { Route } from './route.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { drawEdgeDeck, drawEdgeEnd } from './ueno_edge.js?v=0.9.22';
import { MEG_X, MEG_Z, MEG_Y, MEG_STEP, MEG_N, MEG_CONN_S } from './meguro_center.js?v=0.9.22';

export { MEG_STEP, MEG_N };
export const MEG_EDGE_ID = 'meguro', MEG_ROUTE_INDEX = 7;
export const MEG_JOIN_S = 25100; // 接続点 A0（背骨 s）
export const meguroGround = () => groundAt(MEG_JOIN_S);
export const MEG_LEN = (MEG_N - 1) * MEG_STEP; // 全長（ゲームm。約8600.6）
export const MEG_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const MEG_NAME = '2号目黒線', MEG_EXIT = '戸越', MEG_HUD = '目黒方面';
export const MEG_CONN_LEN = MEG_CONN_S;

export function buildMeguroRoute() {
  const N = MEG_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * MEG_STEP; X[i] = MEG_X[i]; Z[i] = MEG_Z[i]; Y[i] = MEG_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(MEG_X[b] - MEG_X[a], MEG_Z[b] - MEG_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: MEG_STEP });
}

export function drawMeguro(w) {
  const near = drawEdgeDeck(w, MEG_ROUTE_INDEX, MEG_STEP, meguroGround());
  drawEdgeEnd(w, w.routes[MEG_ROUTE_INDEX], MEG_LEN, [['戸越', '第二京浜・国道1号', '400m'], ['戸越', '終点', '150m']]);
  return { nearSpine: near };
}
