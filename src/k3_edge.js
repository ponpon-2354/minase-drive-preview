// N10t-b: K3神奈川3号狩場線エッジ（routes[38]。石川町JCT〜狩場JCT）の構築・路面・トンネル・標識。
// 中心線は k3_center.js（統括生成）。縦断は Y=11.93 一定（暫定）。K1終端（石川町）から本線直通。
import { Route } from './route.js?v=0.9.22';
import { L } from './textures.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.22';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.22';
import { K1_LEN } from './k1_edge.js?v=0.9.22';
import { K3_X, K3_Z, K3_Y, K3_STEP, K3_N } from './k3_center.js?v=0.9.22';

export { K3_STEP, K3_N };
export const K3_EDGE_ID = 'k3', K3_ROUTE_INDEX = 38, K3_HOST_ROUTE = 35, K3_JOIN_S = K1_LEN;
export const K3_LEN = (K3_N - 1) * K3_STEP;
export const K3_NAME = '神奈川3号狩場線', K3_EXIT = '狩場', K3_HUD = '狩場方面';
export const K3_SLOW_E = 5046; // s<5046 で50km/h、以降60km/h（枝実s 3,473×1.4528。要確認）
export const K3_TUN = [[0, 263], [5767, 5998], [7359, 7422], [7626, 7676], [7766, 7829], [8390, 8510], [8791, 8813]]; // トンネル区間（edge s）
export const k3Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k1Ground と同じ

export function buildK3Route() {
  const N = K3_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K3_STEP; X[i] = K3_X[i]; Z[i] = K3_Z[i]; Y[i] = K3_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K3_X[b] - K3_X[a], K3_Z[b] - K3_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K3_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。drawK1Tunnel と同実装を K3_TUN の複数区間へ一般化。
function drawK3Tunnel(w, R) {
  const st = K3_STEP, PER = 7;
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (const [ta, tb] of K3_TUN) {
    const i0t = Math.ceil(ta / st), i1t = Math.min(K3_N - 1, Math.floor(tb / st));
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

export function drawK3(w) {
  const near = drawEdgeDeck(w, K3_ROUTE_INDEX, K3_STEP, k3Ground(), { nearRi: K3_HOST_ROUTE, pierSkip: K3_TUN });
  const R = w.routes[K3_ROUTE_INDEX];
  drawK3Tunnel(w, R);
  drawRouteSign(w, R, 1600, ['狩場方面']);
  drawRouteSignRev(w, R, K3_LEN - 600, ['石川町JCT', '横羽線 東京方面']);
  drawEdgeEnd(w, R, K3_LEN, [['狩場JCT', '横浜新道・横浜横須賀道路方面', '400m'], ['狩場JCT', '終点', '150m']]);
  return { nearSpine: near };
}

// 石川町JCT予告（K1=routes[35] 上、dir+1 向け）
export function drawK3Signs(w) {
  drawRouteSign(w, w.routes[K3_HOST_ROUTE], K1_LEN - 1000, ['石川町JCT', '神奈川3号狩場線 狩場方面', '1km']);
  drawRouteSign(w, w.routes[K3_HOST_ROUTE], K1_LEN - 350, ['石川町JCT', '神奈川3号狩場線 狩場方面', '350m']);
}
