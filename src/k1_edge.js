// N10s-b: K1神奈川1号横羽線エッジ（routes[35]。大師JCT〜石川町JCT手前）の構築・路面・トンネル・標識。
// 中心線は k1_center.js（統括生成）。縦断は Y=11.93 一定（中心線データのまま）。大師の接続は独立ランプC/D（daishi_ramp_edge.js）。
import { Route } from './route.js?v=0.9.24';
import { L } from './textures.js?v=0.9.24';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.24';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.24';
import { groundAt } from './shuto_ground.js?v=0.9.24';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.24';
import { K6_LEN } from './k6_edge.js?v=0.9.24';
import { K1_X, K1_Z, K1_Y, K1_STEP, K1_N } from './k1_center.js?v=0.9.24';

export { K1_STEP, K1_N };
export const K1_EDGE_ID = 'k1', K1_ROUTE_INDEX = 35;
export const K1_LEN = (K1_N - 1) * K1_STEP;
export const K1_NAME = '神奈川1号横羽線', K1_EXIT = '石川町', K1_HUD = '横浜方面';
export const K1_SPEED = 60, K1_SLOW_S = 24167; // s<24167 で60、以降50
export const K1_TUN = [22331, 24581];  // 桜木町トンネル区間（edge s。枝終端まで）
export const k1Ground = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：k6Ground と同じ

export function buildK1Route() {
  const N = K1_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * K1_STEP; X[i] = K1_X[i]; Z[i] = K1_Z[i]; Y[i] = K1_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(K1_X[b] - K1_X[a], K1_Z[b] - K1_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: K1_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。c2s_edge.js の drawC2STunnel と同じ実装。坑口フェイスなし。
function drawK1Tunnel(w, R) {
  const st = K1_STEP, PER = 7, i0t = Math.ceil(K1_TUN[0] / st), i1t = Math.min(K1_N - 1, Math.floor(K1_TUN[1] / st));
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

// 路面＋トンネル＋標識＋終端。大師側はランプC/D経由のため nearRi=31（K6）で接続部判定
export function drawK1(w) {
  const near = drawEdgeDeck(w, K1_ROUTE_INDEX, K1_STEP, k1Ground(), { nearRi: 31, pierSkip: [K1_TUN] });
  const R = w.routes[K1_ROUTE_INDEX];
  drawK1Tunnel(w, R);
  drawRouteSign(w, R, 3000, ['横浜方面']);
  drawRouteSign(w, R, 21000, ['石川町JCT', '狩場線・本牧方面']);
  drawRouteSignRev(w, R, 2500, ['大師JCT', '神奈川6号川崎線方面']);
  // N10t-b: 石川町は終端でなく K3狩場線への通過点になったため終端壁・終端標識を置かない（omiya_edge.js の N10n-b 前例と同じ扱い）。
  return { nearSpine: near };
}

// 大師JCT予告（K6=routes[31] 上、dir+1 向け）
export function drawK1Signs(w) {
  drawRouteSign(w, w.routes[31], K6_LEN - 1000, ['大師JCT', '神奈川1号横羽線 横浜方面', '1km']);
  drawRouteSign(w, w.routes[31], K6_LEN - 350, ['大師JCT', '神奈川1号横羽線 横浜方面', '350m']);
}
