// N10e-b s2: 6号三郷線（小菅→三郷JCT）エッジ（routes[15]）。中心線データは misato_center.js（gen_misato_center.py 生成）。
// 始端（edge s=0）は c2e（routes[10]）edge s=MISATO_JOIN_S の合流ノードA。終端は暫定ノードで未接続（drawEdgeEnd で閉じる）。
import { Route } from './route.js?v=0.9.20';
import { drawEdgeDeck, drawEdgeEnd } from './ueno_edge.js?v=0.9.20';
import { c2eGround } from './c2e_edge.js?v=0.9.20';
import { MISATO_X, MISATO_Z, MISATO_Y, MISATO_STEP, MISATO_N } from './misato_center.js?v=0.9.20';

export { MISATO_STEP, MISATO_N };
export const MISATO_EDGE_ID = 'misato', MISATO_ROUTE_INDEX = 15;
export const MISATO_JOIN_S = 18221.6; // 接続点（c2e edge s）
export const MISATO_LEN = (MISATO_N - 1) * MISATO_STEP;
export const MISATO_KAHEI_S = 3163; // 制限速度の区間境界（加平出入口の枝s換算）。小菅〜加平60、加平〜三郷80
export const MISATO_SPEED_60 = 60, MISATO_SPEED_80 = 80;
export const MISATO_NAME = '6号三郷線', MISATO_EXIT = '三郷', MISATO_HUD = '三郷方面';
export const misatoGround = () => c2eGround();

export function buildMisatoRoute() {
  const N = MISATO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * MISATO_STEP; X[i] = MISATO_X[i]; Z[i] = MISATO_Z[i]; Y[i] = MISATO_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(MISATO_X[b] - MISATO_X[a], MISATO_Z[b] - MISATO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: MISATO_STEP });
}

// 路面＋終端処理（三郷JCT手前の案内標識2枚・車止め）
export function drawMisato(w) {
  const near = drawEdgeDeck(w, MISATO_ROUTE_INDEX, MISATO_STEP, misatoGround(), { nearRi: 10 });
  const R = w.routes[MISATO_ROUTE_INDEX];
  drawEdgeEnd(w, R, MISATO_LEN, [['三郷JCT', '常磐道・外環道方面', '400m'], ['三郷JCT', '出口', '150m']]);
  return { nearSpine: near };
}

// drawRouteSign の鏡像：dir-1（s 減少方向）走行者向け。支柱・パネルは u<0 側、法線は +h 方向
export function drawRouteSignRev(w, R, s, lines) {
  const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.0 });
  const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
    const L0 = R.pos(s, -10.8), R0 = R.pos(s, -0.15), at2 = R.at(s), nn = [Math.sin(at2.h), 0, Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
    for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
    g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
    const pa = R.pos(s, -10.6), pb = R.pos(s, -.6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); });
}

// c2e（routes[10]）上、dir-1（内回り）走行者向けの三郷線予告標識（1km・300m 手前。手前＝s が大きい側）
export function drawMisatoSigns(w) {
  const R = w.routes[10];
  drawRouteSignRev(w, R, MISATO_JOIN_S + 1000, ['三郷・常磐道', MISATO_NAME, '1km']);
  drawRouteSignRev(w, R, MISATO_JOIN_S + 350, ['三郷・常磐道', MISATO_NAME, '300m']);
}
