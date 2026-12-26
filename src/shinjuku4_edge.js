// N10d-b s1: 4号新宿線（shinjuku4。三宅坂〜西新宿）エッジ（routes[14]）の構築・路面・トンネル区間・案内標識。
// 中心線データは shinjuku4_center.js（gen_shinjuku4_center.py 生成）。始端（edge s=0）は c1north（routes[5]）edge s=3670、
// 終端は背骨 game s=40287。両端とも他エッジに接続するので drawEdgeEnd は置かない。
import { Route } from './route.js?v=0.9.21';
import { L } from './textures.js?v=0.9.21';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.21';
import { groundAt } from './shuto_ground.js?v=0.9.21';
import { SHINJUKU4_X, SHINJUKU4_Z, SHINJUKU4_Y, SHINJUKU4_STEP, SHINJUKU4_N } from './shinjuku4_center.js?v=0.9.21';

export { SHINJUKU4_STEP, SHINJUKU4_N };
export const SHINJUKU4_EDGE_ID = 'shinjuku4', SHINJUKU4_ROUTE_INDEX = 14;
export const SHINJUKU4_JOIN_C = 3670;  // 接続点（c1north edge s）
export const SHINJUKU4_JOIN_W = 40287; // 接続点（背骨 game s）
export const SHINJUKU4_LEN = (SHINJUKU4_N - 1) * SHINJUKU4_STEP;
export const SHINJUKU4_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const SHINJUKU4_NAME = '4号新宿線', SHINJUKU4_HUD_PLUS = '西新宿方面', SHINJUKU4_HUD_MINUS = '三宅坂方面';
// 赤坂トンネル・信濃町トンネル。OSM の tunnel way 範囲を実s×1.4971 で換算した暫定値
export const SHINJUKU4_TUN = [[2687, 3369], [4300, 4463]];
export const shinjuku4Ground = () => groundAt(SHINJUKU4_JOIN_W);

export function buildShinjuku4Route() {
  const N = SHINJUKU4_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * SHINJUKU4_STEP; X[i] = SHINJUKU4_X[i]; Z[i] = SHINJUKU4_Z[i]; Y[i] = SHINJUKU4_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(SHINJUKU4_X[b] - SHINJUKU4_X[a], SHINJUKU4_Z[b] - SHINJUKU4_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: SHINJUKU4_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2s_edge.js の drawC2STunnel と同じ実装。坑口フェイスなし。
function drawShinjuku4Tunnel(w, R) {
  const st = SHINJUKU4_STEP, PER = 7, wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (const [t0, t1] of SHINJUKU4_TUN) {
    const i0t = Math.ceil(t0 / st), i1t = Math.min(SHINJUKU4_N - 1, Math.floor(t1 / st));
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

// 路面（接続相手：始端＝c1north=routes[5]、終端＝背骨=routes[0]）＋トンネル＋終端手前の案内標識
export function drawShinjuku4(w) {
  const R = w.routes[SHINJUKU4_ROUTE_INDEX];
  const near = drawEdgeDeck(w, SHINJUKU4_ROUTE_INDEX, SHINJUKU4_STEP, shinjuku4Ground(), { nearRi: 5, nearRi2: 0 });
  drawShinjuku4Tunnel(w, R);
  drawRouteSign(w, R, SHINJUKU4_LEN - 1000, ['西新宿JCT', '高井戸・中央道方面', '1km']);
  drawRouteSign(w, R, SHINJUKU4_LEN - 350, ['西新宿JCT', '高井戸・中央道方面', '350m']);
  return { nearSpine: near };
}

// c1north（routes[5]）上、dir+1 向けの案内標識（1km・300m 手前）。ikebukuro_edge.js の drawIkebukuroSigns と同じ門型ヘルパー。
export function drawShinjuku4Signs(w) {
  const R = w.routes[5];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(SHINJUKU4_JOIN_C - 1050, ['西新宿・高井戸', SHINJUKU4_NAME, '1km']);
  sign(SHINJUKU4_JOIN_C - 330, ['西新宿・高井戸', SHINJUKU4_NAME, '300m']);
}
