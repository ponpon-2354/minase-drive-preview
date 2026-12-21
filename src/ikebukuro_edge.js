// N6-b: 5号池袋線エッジ（routes[6]。C1北半分 c1north の edge s=7338 から分岐 → 熊野町）の構築・路面。
// 中心線データは ikebukuro_center.js（gen_ikebukuro_center.py 生成）。縦断は全点 12.00（暫定）。
// 接続相手は背骨ではなく枝エッジ c1north（routes[5]）なので、drawEdgeDeck には nearRi:5 を渡す。
import { Route } from './route.js?v=0.9.16';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.16';
import { c1northGround } from './c1north_edge.js?v=0.9.16';
import { IKE_X, IKE_Z, IKE_Y, IKE_STEP, IKE_N, IKE_CONN_S } from './ikebukuro_center.js?v=0.9.16';

export { IKE_STEP, IKE_N };
export const IKE_EDGE_ID = 'ikebukuro', IKE_ROUTE_INDEX = 6;
export const IKE_HOST_ROUTE = 5;     // 接続相手の routes index（c1north）
export const IKE_HOST_JOIN_S = 7338; // 接続点（c1north edge s）
export const IKE_CONN_LEN = IKE_CONN_S; // コネクタ長（ゲームm。588.4）
export const IKE_LEN = (IKE_N - 1) * IKE_STEP; // 全長（ゲームm。11230.1）
export const IKE_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const IKE_NAME = '5号池袋線', IKE_EXIT = '熊野町', IKE_HUD = '池袋方面';
export const ikebukuroGround = c1northGround; // 暫定：c1north と同じ（谷町側の接地高）

export function buildIkebukuroRoute() {
  const N = IKE_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * IKE_STEP; X[i] = IKE_X[i]; Z[i] = IKE_Z[i]; Y[i] = IKE_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(IKE_X[b] - IKE_X[a], IKE_Z[b] - IKE_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: IKE_STEP });
}

// 描画：共通の drawEdgeDeck（接続部の判定は routes[5]＝c1north）＋終端は熊野町（板橋・美女木方面は未整備）
export function drawIkebukuro(w) {
  const near = drawEdgeDeck(w, IKE_ROUTE_INDEX, IKE_STEP, ikebukuroGround(), { nearRi: IKE_HOST_ROUTE });
  const R = w.routes[IKE_ROUTE_INDEX]; // 終端壁は撤去（N8c-b：熊野町M で c2e へ通り抜ける）。手前に案内標識のみ
  drawRouteSign(w, R, IKE_LEN - 700, ['熊野町JCT', '江北・堀切方面', '700m']);
  drawRouteSign(w, R, IKE_LEN - 300, ['熊野町JCT', '江北・堀切方面', '300m']);
  return { nearSpine: near };
}

// 竹橋の案内標識（c1north＝routes[5] 上、dir+1 向け。1km・300m 手前）。drawEdgeEnd の sign ヘルパーと同じ流儀（支柱＋橋＋パネル、法線は進行方向の逆向き）。
// dir-1 側（c1north を逆走）からの進入は単一コネクタの制約で未実装のため、標識も置かない。
export function drawIkebukuroSigns(w) {
  const R = w.routes[IKE_HOST_ROUTE];
  const sign = (s, lines) => { const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.1 });
    const sat = R.at(s); w.branchChunkAt(sat.x, sat.z).cmds.push(g => {
      const L0 = R.pos(s, 10.8), R0 = R.pos(s, 0.15), at2 = R.at(s), nn = [-Math.sin(at2.h), 0, -Math.cos(at2.h)], steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - .3, p[1], p[2] - .3, p[0] + .3, p[1] + 8.9, p[2] + .3, steel);
      g.s.beam([L0[0], L0[1] + 8.7, L0[2]], [R0[0], R0[1] + 8.7, R0[2]], 0.2, steel); g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
      const pa = R.pos(s, 10.6), pb = R.pos(s, .6); g.s.panel(pa[0], pa[2], pb[0], pb[2], pa[1] + 5.8, pa[1] + 11.8, 0.36, nn, { c: [1, 1, 1], mat: 16, lay }); }); };
  sign(IKE_HOST_JOIN_S - 1050, ['池袋・熊野町', IKE_NAME, '1km']);
  sign(IKE_HOST_JOIN_S - 330, ['池袋・熊野町', IKE_NAME, '300m']);
}
