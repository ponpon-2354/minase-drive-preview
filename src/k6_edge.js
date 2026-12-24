// N10o-b: K6神奈川6号川崎線エッジ（routes[31]。湾岸線（routes[11]）の川崎浮島（edge s=26660.4）で分岐し 大師 まで）の構築・路面・トンネル・標識。
// 中心線データは k6_center.js（gen_k6_center.py 生成）。縦断は K6_Y をそのまま使う（可変）。接続は JCT 内リンクを接続点1点へ集約（独立ランプエッジなし）。
import { Route } from './route.js?v=0.9.19';
import { L } from './textures.js?v=0.9.19';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.19';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.19';
import { groundAt } from './shuto_ground.js?v=0.9.19';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.19';
import { K6_X, K6_Z, K6_Y, K6_STEP, K6_N } from './k6_center.js?v=0.9.19';

export { K6_STEP, K6_N };
export const K6_EDGE_ID = 'k6', K6_ROUTE_INDEX = 31;
export const K6_HOST_ROUTE = 11;       // 接続相手の routes index（湾岸線）
export const K6_JOIN_S = 26660.4;      // 川崎浮島（湾岸線 edge s＝枝始点の射影。分岐ゴア実測26947.5／合流ゴア実測27948.2は記録のみ）
export const K6_LEN = (K6_N - 1) * K6_STEP;
export const K6_SPEED = 80;            // 実値（全線）
export const K6_NAME = '神奈川6号川崎線', K6_EXIT = '大師', K6_HUD = '大師方面';
export const K6_TUN = [6863, 7809];    // 大師側トンネル区間（edge s。終端まで）
export const k6Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：辰巳接続点の地面を流用（wanganGround と同じ）

export function buildK6Route() {
  const N = K6_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K6_STEP; X[i] = K6_X[i]; Z[i] = K6_Z[i]; Y[i] = K6_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K6_X[b] - K6_X[a], K6_Z[b] - K6_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K6_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2s_edge.js の drawC2STunnel と同じ実装。坑口フェイスなし。
function drawK6Tunnel(w, R) {
  const st = K6_STEP, PER = 7, i0t = Math.ceil(K6_TUN[0] / st), i1t = Math.min(K6_N - 1, Math.floor(K6_TUN[1] / st));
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

// 路面（pierSkip＝トンネル区間に橋脚なし。nearRi＝接続部の抑制判定は湾岸線に対して行う）＋トンネル＋標識（終端は大師ランプCへ直通・N10s-b）
export function drawK6(w) {
  const near = drawEdgeDeck(w, K6_ROUTE_INDEX, K6_STEP, k6Ground(), { nearRi: K6_HOST_ROUTE, pierSkip: [K6_TUN] });
  const R = w.routes[K6_ROUTE_INDEX];
  drawK6Tunnel(w, R);
  drawRouteSign(w, R, 1200, ['大師方面']);
  drawRouteSignRev(w, R, K6_LEN - 400, ['川崎浮島・湾岸線方面']);
  // 終端は大師ランプCへ直通（N10s-b）
  return { nearSpine: near };
}

// 川崎浮島手前の K6 案内標識（湾岸線＝routes[11] 上、dir+1 向け。1km・350m 手前）
export function drawK6Signs(w) {
  const R = w.routes[K6_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(K6_JOIN_S - 1000, ['川崎浮島JCT', '神奈川6号川崎線 大師方面', '1km']);
  sign(K6_JOIN_S - 350, ['川崎浮島JCT', '神奈川6号川崎線 大師方面', '350m']);
}
