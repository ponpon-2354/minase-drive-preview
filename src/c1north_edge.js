// N5-b: C1都心環状線・北半分エッジ（routes[5]。谷町→江戸橋・外回り）の構築・路面。
// 中心線データは c1north_center.js（gen_c1north_center.py 生成）。縦断は点ごとの高さ C1N_Y（谷町の立体交差部で 16.20 に上がる）。
// 両端とも背骨へ合流するので、終端の壁・終点標識（drawEdgeEnd）は置かない。
import { Route } from './route.js?v=0.9.20';
import { groundAt } from './shuto_ground.js?v=0.9.20';
import { drawEdgeDeck } from './ueno_edge.js?v=0.9.20';
import { C1N_X, C1N_Z, C1N_Y, C1N_STEP, C1N_N } from './c1north_center.js?v=0.9.20';

export { C1N_STEP, C1N_N };
export const C1N_EDGE_ID = 'c1north', C1N_ROUTE_INDEX = 5;
export const C1N_JOIN_T = 25590; // 谷町側の接続点（edge s=0 の背骨 s）
export const C1N_JOIN_E = 16073; // 江戸橋側の接続点（edge s=LEN の背骨 s）
export const C1N_LEN = (C1N_N - 1) * C1N_STEP; // 全長（ゲームm。11698.1）
export const C1N_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const C1N_NAME = '都心環状線', C1N_HUD_PLUS = '江戸橋方面', C1N_HUD_MINUS = '谷町方面';
export const c1northGround = () => groundAt(C1N_JOIN_T);

export function buildC1NorthRoute() {
  const N = C1N_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C1N_STEP; X[i] = C1N_X[i]; Z[i] = C1N_Z[i]; Y[i] = C1N_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C1N_X[b] - C1N_X[a], C1N_Z[b] - C1N_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C1N_STEP });
}

// 路面：共通の drawEdgeDeck。s=980〜1140 は谷町の立体交差部（背骨に近いが別の高さを走る）なので forceFull で全幅を張る
export function drawC1North(w) {
  const near = drawEdgeDeck(w, C1N_ROUTE_INDEX, C1N_STEP, c1northGround(), { forceFull: [980, 1140] });
  return { nearSpine: near };
}
