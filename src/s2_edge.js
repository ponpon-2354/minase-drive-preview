// N10n-b: S2埼玉新都心線エッジ（routes[30]。omiya（routes[18]）終端＝与野JCT（edge s=OMIYA_LEN）から さいたま見沼 まで）の構築・路面・トンネル・標識。
// 中心線データは s2_center.js（gen_s2_center.py 生成）。縦断は S2_Y をそのまま使う（可変）。与野JCTは終端ではなく通過点。
import { Route } from './route.js?v=0.9.17';
import { L } from './textures.js?v=0.9.17';
import { drawEdgeDeck, drawRouteSign, drawEdgeEnd } from './ueno_edge.js?v=0.9.17';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.17';
import { omiyaGround, OMIYA_LEN } from './omiya_edge.js?v=0.9.17';
import { S2_X, S2_Z, S2_Y, S2_STEP, S2_N } from './s2_center.js?v=0.9.17';

export { S2_STEP, S2_N };
export const S2_EDGE_ID = 's2', S2_ROUTE_INDEX = 30;
export const S2_HOST_ROUTE = 18;       // 接続相手の routes index（omiya）
export const S2_JOIN_S = OMIYA_LEN;    // 与野JCT（omiya edge s）
export const S2_LEN = (S2_N - 1) * S2_STEP;
export const S2_SPEED = 60;            // 実値（全線）
export const S2_NAME = '埼玉新都心線', S2_EXIT = 'さいたま見沼', S2_HUD = 'さいたま見沼方面';
export const S2_TUN = [1588, 5741];    // 新都心トンネル区間（edge s）
export const s2Ground = omiyaGround;

export function buildS2Route() {
  const N = S2_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * S2_STEP; X[i] = S2_X[i]; Z[i] = S2_Z[i]; Y[i] = S2_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(S2_X[b] - S2_X[a], S2_Z[b] - S2_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: S2_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2s_edge.js の drawC2STunnel と同じ実装。坑口フェイスなし。
function drawS2Tunnel(w, R) {
  const st = S2_STEP, PER = 7, i0t = Math.ceil(S2_TUN[0] / st), i1t = Math.min(S2_N - 1, Math.floor(S2_TUN[1] / st));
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

// 路面（forceFull＝ループ部の路面欠け防止／pierSkip＝与野ループ交差部[0,80]とトンネル区間に橋脚なし）＋トンネル＋標識＋終端
export function drawS2(w) {
  const near = drawEdgeDeck(w, S2_ROUTE_INDEX, S2_STEP, s2Ground(), { nearRi: S2_HOST_ROUTE, pierSkip: [[0, 80], S2_TUN], forceFull: [150, 950] });
  const R = w.routes[S2_ROUTE_INDEX];
  drawS2Tunnel(w, R);
  drawRouteSign(w, R, 1100, ['さいたま見沼方面']);
  drawRouteSignRev(w, R, S2_LEN - 400, ['与野・大宮方面']);
  drawEdgeEnd(w, R, S2_LEN, [['さいたま見沼', '第二産業道路方面', '400m'], ['さいたま見沼', '出口', '150m']]);
  return { nearSpine: near };
}

// 与野JCT手前の S2 案内標識（omiya＝routes[18] 上、dir+1 向け。1km・300m 手前）
export function drawS2Signs(w) {
  const R = w.routes[S2_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(OMIYA_LEN - 1050, ['さいたま見沼', S2_NAME, '1km']);
  sign(OMIYA_LEN - 330, ['さいたま見沼', S2_NAME, '300m']);
}
