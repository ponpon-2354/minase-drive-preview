// 湾岸分岐線（昭和島〜東海）エッジ（N10z-b）。中心線は wangan_bunki_center.js。
import { Route } from './route.js?v=0.9.23';
import { BUNKI_X, BUNKI_Z, BUNKI_Y, BUNKI_STEP } from './wangan_bunki_center.js?v=0.9.23';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.23';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';
import { HANEDA_JOIN_S } from './haneda_edge.js?v=0.9.23';

export const BUNKI_ROUTE_INDEX = 61;
export const BUNKI_EDGE_ID = 'wangan_bunki';
export const BUNKI_LEN = (BUNKI_X.length - 1) * BUNKI_STEP;
export const BUNKI_SPEED = 60; // 実値（全線60km/h、N10z-a）
export const BUNKI_NAME = '首都高・湾岸分岐線（昭和島→東海）';
export const BUNKI_EXIT = '昭和島JCT';
export const BUNKI_HUD = { '1': '東海方面', '-1': '昭和島方面' };
export const BUNKI_JOIN_S = 8064.4;   // 昭和島分岐点の haneda_south(routes[59]) s
export const BUNKI_TOKAI_S = 13787.8; // 東海合流点の wangan(routes[11]) s

export const bunkiGround = () => groundAt(HANEDA_JOIN_S); // 暫定：羽田線南側と同じ

export function buildWanganBunkiRoute() {
  // 指示書の buildRoute は route.js に存在しないため、kk_edge.js と同じ Route 直接構築にした
  const N = BUNKI_X.length, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * BUNKI_STEP; X[i] = BUNKI_X[i]; Z[i] = BUNKI_Z[i]; Y[i] = BUNKI_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(BUNKI_X[b] - BUNKI_X[a], BUNKI_Z[b] - BUNKI_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: BUNKI_STEP });
}

export function drawWanganBunki(w) {
  // nearRi=59（昭和島側の接続相手）、nearRi2=11（東海側）。全線橋梁・トンネルなし
  drawEdgeDeck(w, BUNKI_ROUTE_INDEX, BUNKI_STEP, bunkiGround(), { nearRi: 59, nearRi2: 11 });
}

export function drawWanganBunkiSigns(w) {
  const R = w.routes[BUNKI_ROUTE_INDEX];
  drawRouteSign(w, R, 500, ['東海方面']);                    // dir+1（昭和島→東海）
  drawRouteSignRev(w, R, BUNKI_LEN - 500, ['昭和島・羽田方面']); // dir-1（東海→昭和島）
  // 昭和島分岐予告：羽田線南側 dir-1 進行用（Rev、ゴア s=8064.4 の手前＝s の大側）
  drawRouteSignRev(w, w.routes[59], BUNKI_JOIN_S + 1000, ['昭和島JCT', '湾岸分岐線 東海方面', '1km']);
  drawRouteSignRev(w, w.routes[59], BUNKI_JOIN_S + 350, ['昭和島JCT', '湾岸分岐線 東海方面', '350m']);
  // 東海分岐予告：湾岸線 dir+1 進行用（ゴア s=13787.8 の手前）
  drawRouteSign(w, w.routes[11], BUNKI_TOKAI_S - 1000, ['東海JCT', '湾岸分岐線 羽田方面', '1km']);
  drawRouteSign(w, w.routes[11], BUNKI_TOKAI_S - 350, ['東海JCT', '湾岸分岐線 羽田方面', '350m']);
}
