// N10l-b S2: 東雲JCT のランプ4本（routes[25]〜[28]）。25=入口・湾岸線東行き→晴海線、26=入口・湾岸線西行き→晴海線、27=出口・晴海線→湾岸線東行き(辰巳方面)、28=出口・晴海線→湾岸線西行き(大井方面)。
// 中心線は harumi_ramp_center.js（gen_harumi_ramps.py 生成。OSM ランプ way の実形状を弧長再サンプリング）。両端とも他エッジへ接続するため drawEdgeEnd は付けない。縦断は Y=11.93 一定（両端ホストと同高）。
import { Route } from './route.js?v=0.9.24';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.24';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.24';
import { harumiGround } from './harumi_edge.js?v=0.9.24';
import { HARUMI_RAMP_Y, HIN_E_X, HIN_E_Z, HIN_E_STEP, HIN_E_N, HIN_W_X, HIN_W_Z, HIN_W_STEP, HIN_W_N, HOUT_E_X, HOUT_E_Z, HOUT_E_STEP, HOUT_E_N, HOUT_W_X, HOUT_W_Z, HOUT_W_STEP, HOUT_W_N } from './harumi_ramp_center.js?v=0.9.24';

export { HIN_E_STEP, HIN_E_N, HIN_W_STEP, HIN_W_N, HOUT_E_STEP, HOUT_E_N, HOUT_W_STEP, HOUT_W_N };
export const HIN_E_ROUTE_INDEX = 25, HIN_W_ROUTE_INDEX = 26, HOUT_E_ROUTE_INDEX = 27, HOUT_W_ROUTE_INDEX = 28;
export const HIN_E_LEN = (HIN_E_N - 1) * HIN_E_STEP, HIN_W_LEN = (HIN_W_N - 1) * HIN_W_STEP, HOUT_E_LEN = (HOUT_E_N - 1) * HOUT_E_STEP, HOUT_W_LEN = (HOUT_W_N - 1) * HOUT_W_STEP;
export const HARUMI_RAMP_SPEED = 40; // 暫定（要確認。小松川ランプの前例）
export const HARUMI_RAMP_NAME = '東雲JCTランプ';
export const harumiRampGround = () => harumiGround(); // harumiGround（辰巳接続点の地面）と同じ流用

function buildRamp(X_, Z_, STEP, N) {
  const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * STEP; X[i] = X_[i]; Z[i] = Z_[i]; Y[i] = HARUMI_RAMP_Y;
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(X_[b] - X_[a], Z_[b] - Z_[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: STEP });
}
export const buildHarumiInEastRoute = () => buildRamp(HIN_E_X, HIN_E_Z, HIN_E_STEP, HIN_E_N);
export const buildHarumiInWestRoute = () => buildRamp(HIN_W_X, HIN_W_Z, HIN_W_STEP, HIN_W_N);
export const buildHarumiOutEastRoute = () => buildRamp(HOUT_E_X, HOUT_E_Z, HOUT_E_STEP, HOUT_E_N);
export const buildHarumiOutWestRoute = () => buildRamp(HOUT_W_X, HOUT_W_Z, HOUT_W_STEP, HOUT_W_N);

// 路面。nearRi=11（湾岸線）・nearRi2=24（晴海線本線）：ホスト路盤と重なる区間は接続部扱い。forceFull は gen/測定（進捗メモ「距離プロファイル」）に基づく独立区間。
// N10l-b S3: ゴア部をベジェコネクタ化し湾岸線中心線上へ接続したため区間を再実測（5m 間隔、d11/d24<22 を接続部扱い）: 25=独立[60,1045]→[65,1040]、26=[850,1270]→[851,1265]（不変）、27=[25,1050]→[30,1048]、28=[25,460]→[30,455]。下記旧記述（S2）の数値は履歴。
// forceFull（ホスト距離 d11=湾岸線中心線・d24=本線中心線までの最短距離を 20m 間隔で実測。d<約22m（2×HW+1）は接続部扱い）:
//  入口東(25): 始点は湾岸線から横 30m（s=0 で d11=30）離れた独立構造。終端 s≈1035 以降だけ本線（d24<22）に重なる → forceFull [0,1030]。
//  入口西(26): s<~850 は湾岸線と並走・交差（d11≤22、s≈807 で交差 d11=0）→接続部扱い。s=851〜1265 は独立（d11>22 かつ d24>29）→ forceFull [851,1265]。
//  出口東(27): 始点〜s≈40 は本線の先頭 39m 接続区間（d24<22）。s≥40 は本線・湾岸線とも 31m 超離れる独立構造 → forceFull [40,LEN]（終端 d11≈28〜31、横ずれの注記は進捗メモ）。
//  出口西(28): s≈44〜500 は独立（d11 447→17）。s≥500 以降は湾岸線と並走（d11≤12、末端で合流）→接続部扱い → forceFull [40,500]。
export function drawHarumiInEast(w) { return { nearSpine: drawEdgeDeck(w, HIN_E_ROUTE_INDEX, HIN_E_STEP, harumiRampGround(), { nearRi: 11, nearRi2: 24, forceFull: [65, 1040] }) }; }
export function drawHarumiInWest(w) { return { nearSpine: drawEdgeDeck(w, HIN_W_ROUTE_INDEX, HIN_W_STEP, harumiRampGround(), { nearRi: 11, nearRi2: 24, forceFull: [851, 1265] }) }; }
export function drawHarumiOutEast(w) { return { nearSpine: drawEdgeDeck(w, HOUT_E_ROUTE_INDEX, HOUT_E_STEP, harumiRampGround(), { nearRi: 11, nearRi2: 24, forceFull: [30, 1048] }) }; }
export function drawHarumiOutWest(w) { return { nearSpine: drawEdgeDeck(w, HOUT_W_ROUTE_INDEX, HOUT_W_STEP, harumiRampGround(), { nearRi: 11, nearRi2: 24, forceFull: [30, 455] }) }; }
// 東雲JCT 予告標識（湾岸線 routes[11] 上。西行き dir+1 は分岐ゴア s=1833.6 の手前、東行き dir-1 は分岐ゴア s=3501.9 の手前＝s 大側）
export function drawHarumiJctSigns(w) {
  const T = ['東雲JCT', '10号晴海線 晴海方面'];
  drawRouteSign(w, w.routes[11], 833, [...T, '1km']);
  drawRouteSign(w, w.routes[11], 1483, [...T, '350m']);
  drawRouteSignRev(w, w.routes[11], 4501.9, [...T, '1km']);
  drawRouteSignRev(w, w.routes[11], 3851.9, [...T, '350m']);
}
