// N10w-b: K2神奈川2号三ツ沢線エッジ（routes[54]。金港JCT〜三ツ沢JCT）の構築・路面・トンネル・標識。
// 中心線は k2_center.js（統括生成）。縦断は Y=11.93 一定（暫定）。始端は K1（routes[35]）上の金港ゴア点（game s=19111.6）。
// ランプ3本（P/Q/R）は k2_ramp_edge.js（routes[55〜57]）。トンネルは南軽井沢・三ツ沢の2区間。
import { Route } from './route.js?v=0.9.22';
import { L } from './textures.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.22';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.22';
import { K2_X, K2_Z, K2_Y, K2_STEP, K2_N } from './k2_center.js?v=0.9.22';
import { K2_GORE_P_S } from './k2_ramp_center.js?v=0.9.22';

export { K2_STEP, K2_N };
export const K2_EDGE_ID = 'k2', K2_ROUTE_INDEX = 54, K2_HOST_ROUTE = 35, K2_JOIN_S = 19111.6;
export const K2_LEN = (K2_N - 1) * K2_STEP;
export const K2_NAME = '神奈川2号三ツ沢線', K2_EXIT = '三ツ沢', K2_HUD = '三ツ沢方面';
export const K2_SPEED = 60; // 全線実値
export const K2_TUN = [[1889, 2114], [2593, 3116]]; // 南軽井沢・三ツ沢トンネル（edge s）
export const k2Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k3Ground と同じ

export function buildK2Route() {
  const N = K2_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K2_STEP; X[i] = K2_X[i]; Z[i] = K2_Z[i]; Y[i] = K2_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K2_X[b] - K2_X[a], K2_Z[b] - K2_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K2_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。drawK3Tunnel と同実装を K2_TUN の2区間へ。
function drawK2Tunnel(w, R) {
  const st = K2_STEP, PER = 7;
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (const [ta, tb] of K2_TUN) {
    const i0t = Math.ceil(ta / st), i1t = Math.min(K2_N - 1, Math.floor(tb / st));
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
}

export function drawK2(w) {
  const near = drawEdgeDeck(w, K2_ROUTE_INDEX, K2_STEP, k2Ground(), { nearRi: K2_HOST_ROUTE, pierSkip: K2_TUN });
  const R = w.routes[K2_ROUTE_INDEX];
  drawK2Tunnel(w, R);
  drawRouteSign(w, R, 900, ['三ツ沢方面']);
  drawRouteSignRev(w, R, K2_LEN - 600, ['金港JCT', '横羽線 東京方面']);
  drawEdgeEnd(w, R, K2_LEN, [['三ツ沢JCT', '第三京浜道路方面', '400m'], ['三ツ沢JCT', '終点', '150m']]);
  return { nearSpine: near };
}

// 金港JCT予告（K1=routes[35] 上。dir+1 向け2枚、dir-1 向け Rev 2枚）
export function drawK2Signs(w) {
  drawRouteSign(w, w.routes[K2_HOST_ROUTE], K2_JOIN_S - 1000, ['金港JCT', '神奈川2号三ツ沢線 三ツ沢方面', '1km']);
  drawRouteSign(w, w.routes[K2_HOST_ROUTE], K2_JOIN_S - 350, ['金港JCT', '神奈川2号三ツ沢線 三ツ沢方面', '350m']);
  drawRouteSignRev(w, w.routes[K2_HOST_ROUTE], K2_GORE_P_S + 1000, ['金港JCT', '神奈川2号三ツ沢線方面', '1km']);
  drawRouteSignRev(w, w.routes[K2_HOST_ROUTE], K2_GORE_P_S + 350, ['金港JCT', '神奈川2号三ツ沢線方面', '350m']);
}
