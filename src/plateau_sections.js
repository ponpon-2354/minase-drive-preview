// 案2：近景は PLATEAU 実データのみ。実データを投入した区間では、ランダム生成の建物（shuto_town / shuto_infill）を
// 遠景シルエット専用に格下げする（路線中心から NEAR_REAL 以内には置かない／infill は区間内では置かない）。
// NEAR_REAL は暫定値。数値1つで調整できる。
export const NEAR_REAL = 300; // [m] 路線中心からこの距離以内はランダム建物を置かない（暫定）
// [背骨 s 開始, 終了, 区間名]。中央区の実データ帰属範囲 10,848–23,044 を丸めたもの。
export const REAL_SECTIONS = [[-150, 6000, 'edogawa'], [5980, 10885, 'koto'], [10870, 10910, 'sumida'], [10800, 23050, 'chuo'], [22900, 32250, 'minato'], [30150, 44950, 'shibuya'], [41550, 52550, 'suginami'], [51100, 56450, 'mitaka'], [56050, 58050, 'chofu']];
export const inRealSection = s => REAL_SECTIONS.some(([a, b]) => s >= a && s < b);

// ---- 枝路線（routes[ri]）の案2ゲート（R4）。背骨の REAL_SECTIONS／inRealSection は上のまま不変 ----
// [路線 index]: [[路線弧長 s 開始, 終了, 区間名]]。範囲はデータの実在範囲（深川線 routes[2]：s 668〜7,547）。
// 湾岸線（西）routes[11]（R4-2）：データの実在範囲＝600m 超の空き（東京港トンネル沖・羽田空港）で区切った 3 区間（江東区〜港区〜品川区／品川区〜大田区／大田区）。川崎市・横浜市（s>約24,340）は未投入。
// C2東側 routes[10]（R4-3）：データの実在範囲 s 0〜19,078（板橋〜北〜荒川〜足立〜葛飾）。最大の空きは s8,976〜9,549（573m、北区〜足立区の境）で 600m 未満のため1区間。
// 台場線 routes[4]（R4-4）：港区のみ（江東区は dedup 後 0 棟）。データの実在範囲 s 449〜6,553。東京港連絡橋（海上）で s2,696〜4,565 の 1,869m の空きがあるため 2 区間に分ける。
export const BRANCH_REAL = { 18: [[90, 11796, 'omiya']], 30: [[0, 8633, 's2']], 2: [[668, 7550, 'fukagawa_koto']], 4: [[449, 2700, 'daiba_shibaura'], [4560, 6560, 'daiba_odaiba']], 10: [[0, 19080, 'c2e']], 11: [[232, 7380, 'wangan_koto'], [8770, 17520, 'wangan_minato_shinagawa'], [18990, 24340, 'wangan_ota'], [26520, 27880, 'wangan_kawasaki_a'], [29800, 38990, 'wangan_kawasaki_b'], [39920, 40330, 'wangan_yokohama_a'], [41895, 44800, 'wangan_yokohama_b'], [46400, 46420, 'wangan_yokohama_end']],
  // 湾岸線神奈川区間 routes[11]（R4-16：川崎市・横浜市。データ実在 s 26,524〜46,417。600m 超の空き 27,877〜29,801／38,987〜39,921／40,325〜41,898／44,796〜46,417 で区切り。多摩川トンネル 24,340〜26,520 は建物なし）／横羽線 routes[35]（川崎市・横浜市。データ実在 s 0〜24,581、最大の空きは 290m(10,979〜11,269) で 600m 未満のため1区間）
  35: [[0, 24585, 'yokohane']],
  // 羽田線 routes[12]（R4-5：港区・品川区。データ実在 s 0〜6,894、最大の空きは 408m(1,251〜1,659)で 600m 未満のため1区間）／羽田線南側 routes[59]（品川区・大田区。実在 s 98〜12,911、空きなし）
  12: [[0, 6900, 'haneda_minato_shinagawa']], 59: [[90, 12920, 'haneda_south_shinagawa_ota']],
  // C1北半分 routes[5]（R4-6：港区・千代田区・中央区。データ実在 s 718〜11,698、最大の空きは 471m(3,733〜4,204)で 600m 未満のため1区間）
  5: [[718, 11700, 'c1north']],
  // 池袋線 routes[6]（R4-7：千代田・新宿・文京・豊島・板橋・北。データ実在 s 251〜11,743、空きなし）／池袋線延伸 routes[17]（板橋・戸田。実在 s 18〜18,020、空きなし）
  6: [[250, 11745, 'ikebukuro']], 17: [[15, 18025, 'ikebukuro_north']],
  // 向島線 routes[3]（R4-8：墨田・台東・荒川。データ実在 s 0〜9,363、空きなし）／上野線 routes[1]（台東・千代田・中央。実在 s 0〜6,450、先頭 0〜276 は中央区7棟のみのため 250 から）
  3: [[0, 9365, 'mukojima']], 1: [[250, 6452, 'ueno']],
  // 三郷線 routes[15]（R4-9：足立区・八潮市・三郷市。データ実在 s 0〜15,001、空きは s12,815〜13,158 の 343m のみで 600m 未満のため1区間）／川口線 routes[16]（足立区・川口市。実在 s 464〜17,977、空きなし）
  15: [[0, 15003, 'misato']], 16: [[464, 17980, 'kawaguchi']],
  // 晴海線 routes[24]（R4-10：江東区。データ実在 s 0〜2,717、空き 496m(610〜1,106)は600m未満・872m(1,771〜2,643)は600m超のため2区間）／C2葛西区間 routes[20]（葛飾区・江戸川区。実在 s 40〜16,761、空き 634m(8,672〜9,306)は600m超のため2区間）／小松川線接続区間 routes[21]（江戸川区。実在 s 0〜2,742、空きなし）
  24: [[0, 1775, 'harumi'], [2640, 2720, 'harumi_end']], 20: [[40, 8675, 'c2kasai_katsushika_edogawa'], [9305, 16765, 'c2kasai_edogawa']], 21: [[0, 2745, 'keiyo']],
  // 京葉道路 routes[34]（R4-11：江戸川区のみ。データ実在 s 122〜1,711、空きなし）。東関東道 routes[33] は投入0棟（市川・船橋・習志野は PLATEAU 提供なし、千葉市2024は回廊外）のためゲートに入れない
  34: [[120, 1715, 'keiyodouro_edogawa']],
  // C2西側 routes[9]（R4-12：渋谷・新宿・中野・豊島・板橋。データ実在 s 0〜12,218、最大の空きは 305m(1,104〜1,409) で 600m 未満のため1区間）
  9: [[0, 12220, 'c2nw']],
  // C2品川線 routes[13]（R4-13：品川区・目黒区・渋谷区。データ実在 s 414〜14,317、空きは 281m(1,419〜1,700)・527m(2,738〜3,265) で 600m 未満のため1区間）
  13: [[410, 14320, 'c2s']],
  // 目黒線 routes[7]（R4-13：港区・目黒区・品川区。データ実在 s 22〜8,601、最大の空きは 221m(7,249〜7,470) で 600m 未満のため1区間）
  7: [[20, 8605, 'meguro']],
  // 4号新宿線都心側 routes[14]（R4-14：千代田区・港区・新宿区。データ実在 s 384〜9,060、空きは 301m(416〜717)・368m(8,583〜8,951) で 600m 未満のため1区間）
  14: [[380, 9065, 'shinjuku4']],
  // 八重洲線 routes[29]（R4-14：千代田区（中央区は全棟が千代田区・C1北のデータと重複で0棟）。データ実在 s 0〜2,993、空きなし）
  29: [[0, 2995, 'yaesu']],
  // KK線 routes[58]（R4-14：千代田区・中央区。データ実在 s 192〜2,794、空きは 350m(2,425〜2,775) のみで 600m 未満のため1区間）
  58: [[190, 2800, 'kk']],
  // 用賀延伸 routes[8]（R4-14：世田谷区・渋谷区。データ実在 s 0〜9,371、空きなし）
  8: [[0, 9375, 'yoga']],
  // 神奈川本線群（R4-17）：K6川崎線 routes[31]（川崎市。実在 s 0〜7,809、先頭の空き 392m は 600m 未満のため1区間。大田区は回廊内 0 棟）／K3狩場線 [38]（横浜市。s 0〜9,705、空きなし）／K5大黒線 [40]（横浜市。s 169〜5,165、空き 672m(3,350〜4,022) で 2 区間）／
  // K7横浜北線 [48]（横浜市。s 421〜11,775、空きなし。トンネル区間上の地上建物も実在のため通し）／K2三ツ沢線 [54]（横浜市。s 58〜3,458、空き 331m のみで1区間）／湾岸分岐線 [61]（大田区。s 0〜3,344 の 111 棟、空き 629m(1,270〜1,899)・860m(2,352〜3,212) で 3 区間）
  31: [[0, 7812, 'k6_kawasaki']], 38: [[0, 9708, 'k3_yokohama']], 40: [[165, 3355, 'k5_yokohama_a'], [4018, 5168, 'k5_yokohama_b']], 48: [[420, 11778, 'k7_yokohama']], 54: [[55, 3460, 'k2_yokohama']],
  61: [[0, 1275, 'bunki_ota_a'], [1895, 2357, 'bunki_ota_b'], [3208, 3347, 'bunki_ota_c']],
  // 東京湾アクアライン routes[32]（R4-18：木更津市。川崎側は回廊内の新規0棟＝BRANCH_REAL に入れない。木更津側 s 20,804〜21,872 の 112 棟）
  32: [[20800, 21880, 'aqua_kisarazu']] };
export const inRealBranch = (ri, s) => (BRANCH_REAL[ri] || []).some(([a, b]) => s >= a && s < b);
// 空間判定：実データを持つ枝路線の中心線サンプル（50m 刻み（指示書は250m。取りこぼし回避のため細かくした）・実在区間内）から NEAR_REAL 以内なら true。
// 枝路線の中心線は各 *_center.js から読む（深川線＝fukagawa_center.js）。サンプルは初回呼び出し時に作る。
import { FUKAGAWA_X, FUKAGAWA_Z, FUKAGAWA_STEP, FUKAGAWA_N } from './fukagawa_center.js?v=0.9.23';
import { WANGAN_X, WANGAN_Z, WANGAN_STEP, WANGAN_N } from './wangan_center.js?v=0.9.23';
import { DAIBA_X, DAIBA_Z, DAIBA_STEP, DAIBA_N } from './daiba_center.js?v=0.9.23';
import { C2E_X, C2E_Z, C2E_STEP, C2E_N } from './c2e_center.js?v=0.9.23';
import { C2NW_X, C2NW_Z, C2NW_STEP, C2NW_N } from './c2nw_center.js?v=0.9.23';
import { C2S_X, C2S_Z, C2S_STEP, C2S_N } from './c2s_center.js?v=0.9.23';
import { MEG_X, MEG_Z, MEG_STEP, MEG_N } from './meguro_center.js?v=0.9.23';
import { YOG_X, YOG_Z, YOG_STEP } from './yoga_center.js?v=0.9.23';
import { KK_X, KK_Z, KK_STEP, KK_N } from './kk_center.js?v=0.9.23';
import { YAESU_X, YAESU_Z, YAESU_STEP, YAESU_N } from './yaesu_center.js?v=0.9.23';
import { SHINJUKU4_X, SHINJUKU4_Z, SHINJUKU4_STEP, SHINJUKU4_N } from './shinjuku4_center.js?v=0.9.23';
import { OMIYA_X, OMIYA_Z, OMIYA_STEP, OMIYA_N } from './omiya_center.js?v=0.9.23';
import { S2_X, S2_Z, S2_STEP, S2_N } from './s2_center.js?v=0.9.23';
import { HANEDA_X, HANEDA_Z, HANEDA_STEP, HANEDA_N } from './haneda_center.js?v=0.9.23';
import { HANEDA_SOUTH_X, HANEDA_SOUTH_Z, HANEDA_SOUTH_STEP, HANEDA_SOUTH_N } from './haneda_south_center.js?v=0.9.23';
import { C1N_X, C1N_Z, C1N_STEP, C1N_N } from './c1north_center.js?v=0.9.23';
import { IKE_X, IKE_Z, IKE_STEP } from './ikebukuro_center.js?v=0.9.23';
import { MUKOJIMA_X, MUKOJIMA_Z, MUKOJIMA_STEP } from './mukojima_center.js?v=0.9.23';
import { UENO_X, UENO_Z, UENO_STEP } from './ueno_center.js?v=0.9.23';
import { MISATO_X, MISATO_Z, MISATO_STEP } from './misato_center.js?v=0.9.23';
import { KAWAGUCHI_X, KAWAGUCHI_Z, KAWAGUCHI_STEP } from './kawaguchi_center.js?v=0.9.23';
import { IKE_NORTH_X, IKE_NORTH_Z, IKE_NORTH_STEP } from './ikebukuro_north_center.js?v=0.9.23';
import { HARUMI_X, HARUMI_Z, HARUMI_STEP } from './harumi_center.js?v=0.9.23';
import { C2K_X, C2K_Z, C2K_STEP } from './c2kasai_center.js?v=0.9.23';
import { KEIYO_X, KEIYO_Z, KEIYO_STEP } from './keiyo_center.js?v=0.9.23';
import { KEIYODOURO_X, KEIYODOURO_Z, KEIYODOURO_STEP } from './keiyodouro_center.js?v=0.9.23';
import { K1_X, K1_Z, K1_STEP, K1_N } from './k1_center.js?v=0.9.23';
import { K6_X, K6_Z, K6_STEP } from './k6_center.js?v=0.9.23';
import { K3_X, K3_Z, K3_STEP } from './k3_center.js?v=0.9.23';
import { K5_X, K5_Z, K5_STEP } from './k5_center.js?v=0.9.23';
import { K7_X, K7_Z, K7_STEP } from './k7_center.js?v=0.9.23';
import { K2_X, K2_Z, K2_STEP } from './k2_center.js?v=0.9.23';
import { BUNKI_X, BUNKI_Z, BUNKI_STEP } from './wangan_bunki_center.js?v=0.9.23';
import { AQUA_X, AQUA_Z, AQUA_STEP } from './aqua_center.js?v=0.9.23';
const BRANCH_CENTER = { 35: { X: K1_X, Z: K1_Z, STEP: K1_STEP, N: K1_N }, 18: { X: OMIYA_X, Z: OMIYA_Z, STEP: OMIYA_STEP, N: OMIYA_N }, 30: { X: S2_X, Z: S2_Z, STEP: S2_STEP, N: S2_N }, 8: { X: YOG_X, Z: YOG_Z, STEP: YOG_STEP, N: YOG_X.length }, 58: { X: KK_X, Z: KK_Z, STEP: KK_STEP, N: KK_N }, 29: { X: YAESU_X, Z: YAESU_Z, STEP: YAESU_STEP, N: YAESU_N }, 14: { X: SHINJUKU4_X, Z: SHINJUKU4_Z, STEP: SHINJUKU4_STEP, N: SHINJUKU4_N }, 7: { X: MEG_X, Z: MEG_Z, STEP: MEG_STEP, N: MEG_N }, 13: { X: C2S_X, Z: C2S_Z, STEP: C2S_STEP, N: C2S_N }, 9: { X: C2NW_X, Z: C2NW_Z, STEP: C2NW_STEP, N: C2NW_N }, 34: { X: KEIYODOURO_X, Z: KEIYODOURO_Z, STEP: KEIYODOURO_STEP, N: KEIYODOURO_X.length }, 24: { X: HARUMI_X, Z: HARUMI_Z, STEP: HARUMI_STEP, N: HARUMI_X.length }, 20: { X: C2K_X, Z: C2K_Z, STEP: C2K_STEP, N: C2K_X.length }, 21: { X: KEIYO_X, Z: KEIYO_Z, STEP: KEIYO_STEP, N: KEIYO_X.length }, 15: { X: MISATO_X, Z: MISATO_Z, STEP: MISATO_STEP, N: MISATO_X.length }, 16: { X: KAWAGUCHI_X, Z: KAWAGUCHI_Z, STEP: KAWAGUCHI_STEP, N: KAWAGUCHI_X.length }, 3: { X: MUKOJIMA_X, Z: MUKOJIMA_Z, STEP: MUKOJIMA_STEP, N: MUKOJIMA_X.length }, 1: { X: UENO_X, Z: UENO_Z, STEP: UENO_STEP, N: UENO_X.length }, 6: { X: IKE_X, Z: IKE_Z, STEP: IKE_STEP, N: IKE_X.length }, 17: { X: IKE_NORTH_X, Z: IKE_NORTH_Z, STEP: IKE_NORTH_STEP, N: IKE_NORTH_X.length }, 4: { X: DAIBA_X, Z: DAIBA_Z, STEP: DAIBA_STEP, N: DAIBA_N }, 2: { X: FUKAGAWA_X, Z: FUKAGAWA_Z, STEP: FUKAGAWA_STEP, N: FUKAGAWA_N }, 10: { X: C2E_X, Z: C2E_Z, STEP: C2E_STEP, N: C2E_N }, 11: { X: WANGAN_X, Z: WANGAN_Z, STEP: WANGAN_STEP, N: WANGAN_N }, 12: { X: HANEDA_X, Z: HANEDA_Z, STEP: HANEDA_STEP, N: HANEDA_N }, 59: { X: HANEDA_SOUTH_X, Z: HANEDA_SOUTH_Z, STEP: HANEDA_SOUTH_STEP, N: HANEDA_SOUTH_N }, 5: { X: C1N_X, Z: C1N_Z, STEP: C1N_STEP, N: C1N_N }, 31: { X: K6_X, Z: K6_Z, STEP: K6_STEP, N: K6_X.length }, 38: { X: K3_X, Z: K3_Z, STEP: K3_STEP, N: K3_X.length }, 40: { X: K5_X, Z: K5_Z, STEP: K5_STEP, N: K5_X.length }, 48: { X: K7_X, Z: K7_Z, STEP: K7_STEP, N: K7_X.length }, 54: { X: K2_X, Z: K2_Z, STEP: K2_STEP, N: K2_X.length }, 61: { X: BUNKI_X, Z: BUNKI_Z, STEP: BUNKI_STEP, N: BUNKI_X.length }, 32: { X: AQUA_X, Z: AQUA_Z, STEP: AQUA_STEP, N: AQUA_X.length } };
let _samples = null;
const branchSamples = () => _samples || (_samples = (() => {
  const o = [], SP = 50; // 指示書は250m刻みだが、300m 判定の取りこぼし（刻み間の横方向）を避けるため50m刻みにしている（抑制範囲は指示以上）
  for (const ri in BRANCH_REAL) { const c = BRANCH_CENTER[ri]; if (!c) continue;
    for (const [a, b] of BRANCH_REAL[ri]) { const k = Math.max(1, Math.round(SP / c.STEP));
      for (let i = 0; i < c.N; i += k) { const s = i * c.STEP; if (s >= a && s < b) o.push(c.X[i], c.Z[i]); } } }
  return o;
})());
export const nearRealBranch = (x, z) => {
  const p = branchSamples(), r2 = NEAR_REAL * NEAR_REAL;
  for (let i = 0; i < p.length; i += 2) { const dx = p[i] - x, dz = p[i + 1] - z; if (dx * dx + dz * dz < r2) return true; }
  return false;
};
