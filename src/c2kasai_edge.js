// N10j-b: C2中央環状線・堀切〜葛西エッジ（routes[20]）。始点＝c2e 終端 D（堀切）、終点＝湾岸線東の葛西ノード点（枝 s=5294.7）へ接線合流。
// 中心線は c2kasai_center.js（生成物）。終点は他エッジへ接続するため終端処理（drawEdgeEnd）は付けない。
import { Route } from './route.js?v=0.9.20';
import { C2K_X, C2K_Z, C2K_STEP, C2K_N, C2K_CONN_S, C2K_KASAI_S } from './c2kasai_center.js?v=0.9.20';
import { c2eGround, C2E_LEN } from './c2e_edge.js?v=0.9.20';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.20';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.20';
import { WANGAN_EAST_KASAI_S } from './wangan_east_edge.js?v=0.9.20';

export { C2K_STEP, C2K_N };
export const C2K_EDGE_ID = 'c2kasai', C2K_ROUTE_INDEX = 20;
export const C2K_LEN = C2K_KASAI_S;
export const C2K_SPEED = 60; // OSM本線maxspeedは60主体だが区間境界は未確認のため暫定60（要確認）
export const C2K_NAME = '中央環状線', C2K_EXIT = '葛西';
export const C2K_HUD_PLUS = '葛西方面', C2K_HUD_MINUS = '堀切方面';
export const C2K_JOIN_W = WANGAN_EAST_KASAI_S;
export const c2kGround = () => c2eGround(); // 暫定（三郷線・川口線の前例）

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildC2KasaiRoute() {
  const N = C2K_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C2K_STEP; X[i] = C2K_X[i]; Z[i] = C2K_Z[i];
    // 縦断は暫定: 本線は c2e と同高 12.00、葛西コネクタで湾岸線東と同高 11.93 へ滑らかに降下
    Y[i] = S[i] <= C2K_CONN_S ? 12.00 : 12.00 - 0.07 * smooth((S[i] - C2K_CONN_S) / (C2K_LEN - C2K_CONN_S));
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C2K_X[b] - C2K_X[a], C2K_Z[b] - C2K_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C2K_STEP });
}

// 路面＋枝内標識（終端処理なし）
export function drawC2Kasai(w) {
  const near = drawEdgeDeck(w, C2K_ROUTE_INDEX, C2K_STEP, c2kGround());
  const R = w.routes[C2K_ROUTE_INDEX];
  drawRouteSign(w, R, C2K_LEN - 8000, ['葛西JCT', '湾岸線方面', '8km']);
  drawRouteSign(w, R, C2K_LEN - 1000, ['葛西JCT', '湾岸線', '1km']);
  drawRouteSign(w, R, C2K_LEN - 350, ['葛西JCT', '湾岸線', '350m']);
  return { nearSpine: near };
}

// 接続側の予告標識（堀切手前＝c2e 上 dir+1 向け、葛西手前＝湾岸線東 上 dir-1 向け）
export function drawC2KasaiSigns(w) {
  const E = w.routes[10], W = w.routes[19];
  drawRouteSign(w, E, C2E_LEN - 1500, ['堀切JCT', '中央環状線 葛西方面', '1.5km']);
  drawRouteSign(w, E, C2E_LEN - 600, ['堀切JCT', '中央環状線 葛西方面', '600m']);
  drawRouteSignRev(w, W, WANGAN_EAST_KASAI_S + 1000, ['葛西JCT', '中央環状線 堀切方面', '1km']);
  drawRouteSignRev(w, W, WANGAN_EAST_KASAI_S + 350, ['葛西JCT', '中央環状線 堀切方面', '350m']);
}
