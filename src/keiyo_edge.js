// N10k-b S1: 7号小松川線・一之江以東（一之江→京葉道路接続地点）エッジ（routes[21]）。中心線データは keiyo_center.js（gen_keiyo_center.py 生成）。
// 始端（edge s=0）は背骨 s=0（一之江）。背骨 dir-1 の本線直通。終端（京葉道路接続地点）は N10r-b で京葉道路（routes[34]）への通過点になった。
import { Route } from './route.js?v=0.9.17';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.17';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.17';
import { groundAt } from './shuto_ground.js?v=0.9.17';
import { KEIYO_X, KEIYO_Z, KEIYO_Y, KEIYO_STEP, KEIYO_N } from './keiyo_center.js?v=0.9.17';

export { KEIYO_STEP, KEIYO_N };
export const KEIYO_EDGE_ID = 'keiyo', KEIYO_ROUTE_INDEX = 21;
export const KEIYO_LEN = (KEIYO_N - 1) * KEIYO_STEP;
export const KEIYO_SPEED = 60; // 暫定（要確認）
export const KEIYO_NAME = '7号小松川線', KEIYO_EXIT = '京葉道路';
export const KEIYO_HUD = '京葉道路方面';
export const keiyoGround = () => groundAt(0); // 暫定：背骨始点（一之江）付近の地面高の一定値

export function buildKeiyoRoute() {
  const N = KEIYO_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * KEIYO_STEP; X[i] = KEIYO_X[i]; Z[i] = KEIYO_Z[i]; Y[i] = KEIYO_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(KEIYO_X[b] - KEIYO_X[a], KEIYO_Z[b] - KEIYO_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: KEIYO_STEP });
}

// 路面＋終端処理。背骨との重なり区間（s≈0〜200）は drawEdgeDeck の接続部処理（背骨から離れる分だけ張る）に任せる（nearRi 既定＝背骨）
export function drawKeiyo(w) {
  const near = drawEdgeDeck(w, KEIYO_ROUTE_INDEX, KEIYO_STEP, keiyoGround());
  const R = w.routes[KEIYO_ROUTE_INDEX];
  // N10r-b: 終端壁・標識を削除（京葉道路へ直通するため、置くと道を塞ぐ。omiya_edge.js の N10n-b と同じ扱い）
  drawRouteSign(w, R, 400, ['京葉道路方面']);
  drawRouteSignRev(w, R, KEIYO_LEN - 400, ['両国方面']);
  return { nearSpine: near };
}

// 背骨 dir-1 側（東行き）走行者向けの予告標識
export function drawKeiyoSigns(w) { drawRouteSignRev(w, w.routes[0], 900, ['京葉道路方面']); }
