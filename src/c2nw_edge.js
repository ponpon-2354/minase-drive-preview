// N8-b s2: C2中央環状線・西新宿〜熊野町エッジ（routes[9]）の構築・路面・山手トンネル区間の側壁＋天井。
// 中心線データは c2nw_center.js（gen_c2nw_center.py 生成）。始端（edge s=0）は背骨 s=C2NW_JOIN_S（西新宿）から分岐、
// 終端（M＝熊野町）は池袋線（routes[6]）の延伸終点と同点。接続相手が背骨と池袋線の2本なので drawEdgeDeck には nearRi:0 / nearRi2:6 を渡す。
import { Route } from './route.js?v=0.9.22';
import { L } from './textures.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.22';
import { C2NW_X, C2NW_Z, C2NW_Y, C2NW_STEP, C2NW_N, C2NW_CONN_S } from './c2nw_center.js?v=0.9.22';

export { C2NW_STEP, C2NW_N, C2NW_CONN_S };
export const C2NW_EDGE_ID = 'c2nw', C2NW_ROUTE_INDEX = 9;
export const C2NW_JOIN_S = 39617; // 接続点（背骨 s。西新宿）
export const C2NW_LEN = (C2NW_N - 1) * C2NW_STEP; // 全長（ゲームm。≒12217.6）
export const C2NW_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const C2NW_NAME = '中央環状線', C2NW_EXIT = '熊野町', C2NW_HUD = '熊野町方面';
export const C2NW_END_AT = 'kumanocho_c2'; // longdrive の EDGES[9].endAt 用（次セッションで接続）
// コネクタ部（edge s 0〜377）も山手トンネル内。150 は背骨中心線から約21m離れ、路盤が背骨と分離しきった位置。
export const C2NW_TUNNEL_S0 = 150;
export const C2NW_TUN = [C2NW_TUNNEL_S0, C2NW_CONN_S + 10750]; // 山手トンネル内の edge s 範囲（暫定）
export const c2nwGround = () => groundAt(C2NW_JOIN_S);

export function buildC2NWRoute() {
  const N = C2NW_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C2NW_STEP; X[i] = C2NW_X[i]; Z[i] = C2NW_Z[i]; Y[i] = C2NW_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C2NW_X[b] - C2NW_X[a], C2NW_Z[b] - C2NW_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C2NW_STEP });
}

// 山手トンネル区間の側壁（高さ6.2）＋天井。背骨の segment() のトンネル壁と同じ色・テクスチャ（L.TUNNELWALL）。坑口フェイスは作らない（暫定）。
function drawC2NWTunnel(w, R) {
  const st = C2NW_STEP, PER = 7, i0t = Math.ceil(C2NW_TUN[0] / st), i1t = Math.min(C2NW_N - 1, Math.floor(C2NW_TUN[1] / st));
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

// 描画：共通の drawEdgeDeck（接続判定は背骨＋池袋線）。トンネル内は橋脚なし。終端は熊野町JCT（始端側は背骨に接続するので終端処理しない）
export function drawC2NW(w) {
  const R = w.routes[C2NW_ROUTE_INDEX];
  const near = drawEdgeDeck(w, C2NW_ROUTE_INDEX, C2NW_STEP, c2nwGround(), { nearRi: 0, nearRi2: 6, pierSkip: C2NW_TUN });
  drawC2NWTunnel(w, R);
  drawRouteSign(w, R, C2NW_LEN - 700, ['熊野町JCT', '江北・堀切方面', '700m']); // 終端壁は撤去（N8c-b）
  drawRouteSign(w, R, C2NW_LEN - 300, ['熊野町JCT', '江北・堀切方面', '300m']);
  return { nearSpine: near };
}
