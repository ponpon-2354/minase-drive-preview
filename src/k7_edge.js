// N10v-b: K7神奈川7号横浜北線エッジ（routes[48]。生麦JCT〜横浜港北JCT）の構築・路面・トンネル・標識。
// 中心線は k7_center.js（統括生成）。縦断は Y=11.93 一定（暫定）。生麦JCTの接続は独立ランプ（k7_ramp_edge.js）。
import { Route } from './route.js?v=0.9.19';
import { L } from './textures.js?v=0.9.19';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.19';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.19';
import { groundAt } from './shuto_ground.js?v=0.9.19';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.19';
import { K7_X, K7_Z, K7_Y, K7_STEP, K7_N } from './k7_center.js?v=0.9.19';

export { K7_STEP, K7_N };
export const K7_EDGE_ID = 'k7', K7_ROUTE_INDEX = 48;
export const K7_LEN = (K7_N - 1) * K7_STEP;
export const K7_NAME = '神奈川7号横浜北線', K7_EXIT = '横浜港北', K7_HUD = '横浜港北方面';
export const K7_SPEED = 60; // 実値（全線）
export const K7_TUN = [[1707, 10351]]; // 横浜北トンネル（ゲームs）
export const K7_GORE_L_S = 11304.9; // K1下り→K7 分岐ゴア（routes[35] 上 s）
export const K7_GORE_M_S = 12845.6; // K1上り→K7/K5方面 分岐ゴア（routes[35] 上 s）
// 出入口の通過点記録のみ（[名称, ゲームs]）。施設は作らない。
export const K7_EXITS = [['岸谷生麦', 1017], ['馬場', 4736], ['新横浜', 10046]];
export const k7Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k5Ground と同じ

export function buildK7Route() {
  const N = K7_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K7_STEP; X[i] = K7_X[i]; Z[i] = K7_Z[i]; Y[i] = K7_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K7_X[b] - K7_X[a], K7_Z[b] - K7_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K7_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。drawK3Tunnel を K7_TUN へ一般化。
function drawK7Tunnel(w, R) {
  const st = K7_STEP, PER = 7;
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (const [ta, tb] of K7_TUN) {
    const i0t = Math.ceil(ta / st), i1t = Math.min(K7_N - 1, Math.floor(tb / st));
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

export function drawK7(w) {
  const near = drawEdgeDeck(w, K7_ROUTE_INDEX, K7_STEP, k7Ground(), { nearRi: 40, nearRi2: 35, pierSkip: K7_TUN });
  const R = w.routes[K7_ROUTE_INDEX];
  drawK7Tunnel(w, R);
  drawRouteSign(w, R, 300, ['横浜港北方面']);
  drawRouteSign(w, R, 10500, ['横浜港北JCT', '第三京浜方面']);
  drawRouteSignRev(w, R, 1200, ['生麦JCT', '神奈川1号横羽線方面']);
  drawRouteSignRev(w, R, 800, ['生麦JCT', '神奈川5号大黒線方面']);
  drawEdgeEnd(w, R, K7_LEN, [['横浜港北JCT', '第三京浜方面', '400m'], ['横浜港北JCT', '終点', '150m']]);
  return { nearSpine: near };
}

// 生麦JCT予告（他路線上）
export function drawK7Signs(w) {
  drawRouteSign(w, w.routes[35], K7_GORE_L_S - 1000, ['生麦JCT', '神奈川7号横浜北線 横浜港北方面', '1km']); // K1 dir+1
  drawRouteSign(w, w.routes[35], K7_GORE_L_S - 350, ['生麦JCT', '神奈川7号横浜北線 横浜港北方面', '350m']);
  drawRouteSignRev(w, w.routes[35], K7_GORE_M_S + 1000, ['生麦JCT', '神奈川7号横浜北線方面', '1km']); // K1 上り
  drawRouteSignRev(w, w.routes[40], 1600, ['生麦JCT', '神奈川7号横浜北線方面']); // K5 dir=-1
}
