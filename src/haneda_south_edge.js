// N10y-b: 1号羽田線南側セグメント（routes[59]。大井JCT南縁〜大師橋北詰）の構築・路面・トンネル・標識。
// 中心線は haneda_south_center.js（生成物・手編集禁止）。縦断は生成Y配列。両端とも他エッジへ接続するため drawEdgeEnd は付けない。
import { Route } from './route.js?v=0.9.23';
import { L } from './textures.js?v=0.9.23';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.23';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';
import { HANEDA_JOIN_S } from './haneda_edge.js?v=0.9.23';
import { HANEDA_SOUTH_X, HANEDA_SOUTH_Z, HANEDA_SOUTH_Y, HANEDA_SOUTH_STEP, HANEDA_SOUTH_N, HANEDA_SOUTH_CONN_S } from './haneda_south_center.js?v=0.9.23';

export { HANEDA_SOUTH_STEP, HANEDA_SOUTH_N, HANEDA_SOUTH_CONN_S };
export const HANEDA_SOUTH_EDGE_ID = 'haneda_south', HANEDA_SOUTH_ROUTE_INDEX = 59;
export const HANEDA_SOUTH_LEN = (HANEDA_SOUTH_N - 1) * HANEDA_SOUTH_STEP;
export const HANEDA_SOUTH_NAME = '1号羽田線', HANEDA_SOUTH_EXIT = '大師', HANEDA_SOUTH_HUD = '羽田・横浜方面';
export const HANEDA_SOUTH_SPEED = 60; // 実値（全線）
export const HANEDA_SOUTH_TUN = [[9024, 9717]]; // 羽田トンネル（ゲームs）
// 通過点記録のみ（[名称, ゲームs]）。枝実s（NETWORK_N10YA_REPORT §2.1）×1.4528。施設は作らない。
// 下り側: 勝島（出口ゴア 2440）・平和島（出口106ゴア 3506）・昭和島JCT（湾岸分岐線合流 5551）・羽田（出口150ゴア 7803）。
// 上り側のみ（記録のみ・未登録）: 鈴ヶ森（104）・空港西（107）。
export const HANEDA_SOUTH_EXITS = [['勝島', 3545], ['平和島', 5093], ['昭和島JCT', 8065], ['羽田', 11336]];
export const hanedaSouthGround = () => groundAt(HANEDA_JOIN_S);

export function buildHanedaSouthRoute() {
  const N = HANEDA_SOUTH_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * HANEDA_SOUTH_STEP; X[i] = HANEDA_SOUTH_X[i]; Z[i] = HANEDA_SOUTH_Z[i]; Y[i] = HANEDA_SOUTH_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(HANEDA_SOUTH_X[b] - HANEDA_SOUTH_X[a], HANEDA_SOUTH_Z[b] - HANEDA_SOUTH_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: HANEDA_SOUTH_STEP });
}

// トンネル区間の側壁（高さ6.2）＋天井＋側壁灯。drawK7Tunnel を HANEDA_SOUTH_TUN へ一般化。
function drawHanedaSouthTunnel(w, R) {
  const st = HANEDA_SOUTH_STEP, PER = 7;
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (const [ta, tb] of HANEDA_SOUTH_TUN) {
    const i0t = Math.ceil(ta / st), i1t = Math.min(HANEDA_SOUTH_N - 1, Math.floor(tb / st));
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

export function drawHanedaSouth(w) {
  const near = drawEdgeDeck(w, HANEDA_SOUTH_ROUTE_INDEX, HANEDA_SOUTH_STEP, hanedaSouthGround(), { nearRi: 12, nearRi2: 35, nearRi3: 31, pierSkip: HANEDA_SOUTH_TUN });
  const R = w.routes[HANEDA_SOUTH_ROUTE_INDEX];
  drawHanedaSouthTunnel(w, R);
  drawRouteSign(w, R, 300, ['羽田・大師橋方面']);
  drawRouteSign(w, R, 11500, ['大師橋', '神奈川1号横羽線 横浜方面']);
  drawRouteSign(w, R, HANEDA_SOUTH_CONN_S + 600, ['神奈川1号横羽線', '横浜方面']);
  drawRouteSignRev(w, R, 1200, ['大井JCT', '湾岸線・都心方面']);
  drawRouteSignRev(w, R, 600, ['大井・浜崎橋方面']);
  return { nearSpine: near };
}
