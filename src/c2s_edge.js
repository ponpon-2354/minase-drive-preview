// N10c-b s2: C2品川線（c2s）エッジ（routes[13]）の構築・路面・山手トンネル区間の側壁＋天井。
// 中心線データは c2s_center.js（gen_c2s_center.py 生成）。始端（edge s=0）は湾岸線（routes[11]）s=10637 の中心線上、
// 終端は背骨 s=35744（大橋接触点）。両端とも他エッジに接続するので drawEdgeEnd は置かない。
// 接続相手：大橋側＝背骨（nearRi 既定0）、大井側＝湾岸線（nearRi2=11）。
import { Route } from './route.js?v=0.9.23';
import { L } from './textures.js?v=0.9.23';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.23';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';
import { WANGAN_OI_S } from './wangan_edge.js?v=0.9.23';
import { C2S_X, C2S_Z, C2S_Y, C2S_STEP, C2S_N, C2S_CONN_S } from './c2s_center.js?v=0.9.23';

export { C2S_STEP, C2S_N, C2S_CONN_S };
export const C2S_EDGE_ID = 'c2s', C2S_ROUTE_INDEX = 13;
export const C2S_JOIN_S = 35744; // 背骨 s（大橋接触点）
export const C2S_JOIN_W = 10637; // 湾岸線 s（コネクタ始点）
export const C2S_LEN = (C2S_N - 1) * C2S_STEP;
export const C2S_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const C2S_NAME = '中央環状線', C2S_HUD_PLUS = '大橋方面', C2S_HUD_MINUS = '大井方面';
export const C2S_TUN = [C2S_CONN_S + 1758, C2S_CONN_S + 12814]; // トンネル区間（edge s）
export const c2sGround = () => groundAt(FUKAGAWA_JOIN_S); // 湾岸線と同じ暫定地面

export function buildC2SRoute() {
  const N = C2S_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C2S_STEP; X[i] = C2S_X[i]; Z[i] = C2S_Z[i]; Y[i] = C2S_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C2S_X[b] - C2S_X[a], C2S_Z[b] - C2S_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  // 始点方位は設計接線＝湾岸線 s=10637 の方位 1.5239（gen_c2s_center.py の H）。弦方位だとコネクタ初動の曲率で 0.032rad ずれる
  Hd[0] = 1.5239;
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C2S_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2nw_edge.js の drawC2NWTunnel と同じ実装。坑口フェイスなし。
function drawC2STunnel(w, R) {
  const st = C2S_STEP, PER = 7, i0t = Math.ceil(C2S_TUN[0] / st), i1t = Math.min(C2S_N - 1, Math.floor(C2S_TUN[1] / st));
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (let i0 = i0t; i0 < i1t; i0 += PER) {
    const i1 = Math.min(i1t, i0 + PER), mid = R.at((i0 + i1) / 2 * st);
    w.branchChunkAt(mid.x, mid.z).cmds.push(g => {
      for (let i = i0; i < i1; i++) {
        const s = i * st, e = s + st;
        for (const side of [1, -1]) {
          const p = R.pos(s, side * 10.4), q = R.pos(e, side * 10.4), h = R.at(s + st / 2).h, n = [Math.cos(h) * -side, 0, -Math.sin(h) * -side];
          g.s.quadN([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + 6.2, q[2]], [p[0], p[1] + 6.2, p[2]], n, wallC);
          const l0 = R.pos(s + 1.5, side * 10.3, 5), l1 = R.pos(s + 4.5, side * 10.3, 5); g.det.beam(l0, l1, 0.12, { c: [1, 0.85, 0.6], mat: 8 });
        }
        const c0 = R.pos(s, -10.4, 6.2), c1 = R.pos(s, 10.4, 6.2), d0 = R.pos(e, -10.4, 6.2), d1 = R.pos(e, 10.4, 6.2);
        g.s.quadN(c1, c0, d0, d1, [0, -1, 0], { c: [0.5, 0.5, 0.5] });
      }
    });
  }
}

export function drawC2S(w) {
  const R = w.routes[C2S_ROUTE_INDEX], RW = w.routes[11];
  const near = drawEdgeDeck(w, C2S_ROUTE_INDEX, C2S_STEP, c2sGround(), { nearRi2: 11, pierSkip: C2S_TUN });
  drawC2STunnel(w, R);
  drawRouteSign(w, RW, WANGAN_OI_S - 1000, ['大井JCT', '中央環状線 大橋方面', '1km']);
  drawRouteSign(w, RW, WANGAN_OI_S - 600, ['大井JCT', '中央環状線 大橋方面', '600m']);
  drawRouteSign(w, R, C2S_LEN - 1000, ['大橋JCT', '山手トンネル・3号方面', '1km']);
  drawRouteSign(w, R, C2S_LEN - 350, ['大橋JCT', '山手トンネル・3号方面', '350m']);
  return { nearSpine: near };
}
