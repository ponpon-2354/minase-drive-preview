// N10m-b: 八重洲線エッジ（routes[29]。C1北半分 c1north（routes[5]）の edge s=8850.3 の分岐ゴア → 八重洲トンネル → 西銀座JCT）の構築・路面・トンネル・標識。
// 中心線データは yaesu_center.js（gen_yaesu_center.py 生成）。縦断はトンネル区間を地下（y=-4）に置く暫定設計。
// 接続相手は枝エッジ c1north（routes[5]）なので、drawEdgeDeck には nearRi:5 を渡す。西銀座は東京高速道路（KK線・routes[58]）への接続点（N10x-b で通過点化）。
import { Route } from './route.js?v=0.9.24';
import { L } from './textures.js?v=0.9.24';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.24';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.24';
import { c1northGround } from './c1north_edge.js?v=0.9.24';
import { YAESU_X, YAESU_Z, YAESU_Y, YAESU_STEP, YAESU_N } from './yaesu_center.js?v=0.9.24';

export { YAESU_STEP, YAESU_N };
export const YAESU_EDGE_ID = 'yaesu', YAESU_ROUTE_INDEX = 29;
export const YAESU_HOST_ROUTE = 5;     // 接続相手の routes index（c1north）
export const YAESU_JOIN_S = 8850.3;    // 分岐ゴア（c1north edge s）
export const YAESU_LEN = (YAESU_N - 1) * YAESU_STEP;
export const YAESU_SPEED = 40;         // 実値（八重洲線・KK線の規制速度）
export const YAESU_NAME = '八重洲線', YAESU_EXIT = '西銀座', YAESU_HUD = '西銀座方面';
export const YAESU_TUN = [467, 2551];  // 八重洲トンネル区間（edge s）
export const yaesuGround = c1northGround;

export function buildYaesuRoute() {
  const N = YAESU_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * YAESU_STEP; X[i] = YAESU_X[i]; Z[i] = YAESU_Z[i]; Y[i] = YAESU_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(YAESU_X[b] - YAESU_X[a], YAESU_Z[b] - YAESU_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: YAESU_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2s_edge.js の drawC2STunnel と同じ実装。坑口フェイスなし。
function drawYaesuTunnel(w, R) {
  const st = YAESU_STEP, PER = 7, i0t = Math.ceil(YAESU_TUN[0] / st), i1t = Math.min(YAESU_N - 1, Math.floor(YAESU_TUN[1] / st));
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

// 路面（forceFull＝京橋近接部で路面が欠けない／pierSkip＝トンネル区間に橋脚なし）＋トンネル＋標識
export function drawYaesu(w) {
  const near = drawEdgeDeck(w, YAESU_ROUTE_INDEX, YAESU_STEP, yaesuGround(), { nearRi: YAESU_HOST_ROUTE, pierSkip: [YAESU_TUN], forceFull: YAESU_TUN });
  const R = w.routes[YAESU_ROUTE_INDEX];
  drawYaesuTunnel(w, R);
  drawRouteSign(w, R, 400, ['西銀座方面']);
  drawRouteSignRev(w, R, YAESU_LEN - 400, ['神田橋方面']);
  return { nearSpine: near };
}

// 神田橋の八重洲線案内標識（c1north＝routes[5] 上、dir+1 向け。1km・300m 手前）。drawIkebukuroSigns と同じ流儀
export function drawYaesuSigns(w) {
  const R = w.routes[YAESU_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(YAESU_JOIN_S - 1050, ['八重洲・西銀座', YAESU_NAME, '1km']);
  sign(YAESU_JOIN_S - 330, ['八重洲・西銀座', YAESU_NAME, '300m']);
}
