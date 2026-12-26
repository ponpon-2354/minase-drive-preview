// 長距離ドライブモードの進行管理：時刻（現実45分＝ゲーム内24時間）・走行距離・疲労度と連続運転時間・休憩・到着・HUD・ナビ・交通・セーブ
// 第6章の疲労度：連続運転4時間で90%（休憩が必要）に達するよう、運転中は 90%/240分 の割合で上がり、それ以降も上がり続ける（操作は奪わない）
import { LongWorld, SEASONS, LANE_U, FAC_KM } from './ld_world.js?v=0.9.23';
import { plateauGeoPump } from './plateau_geo.js?v=0.9.23';
import { MODELS, pickColor, plateClass, isCommercial } from './carmodels.js?v=0.9.23';
import { rng, clamp, lerp } from './math.js?v=0.9.23';
import { GB } from './geo.js?v=0.9.23';
import { saveLD, clearLD, addClear } from './save.js?v=0.9.23';
import { SEASON_NAMES, AGE_OPTS, OUTFIT_OPTS, SEAT_OPTS, driverChar } from './passengers.js?v=0.9.23';
import { LDEvents } from './ld_events.js?v=0.9.23';
import { UENO_JOIN_S, UENO_LEN, UENO_EXIT, UENO_NAME } from './ueno_edge.js?v=0.9.23';
import { FUKAGAWA_JOIN_S, FUKAGAWA_LEN, FUKAGAWA_EXIT, FUKAGAWA_NAME } from './fukagawa_edge.js?v=0.9.23';
import { HANEDA_JOIN_S, HANEDA_LEN, HANEDA_EXIT, HANEDA_NAME, HANEDA_HUD } from './haneda_edge.js?v=0.9.23';
import { HANEDA_SOUTH_LEN, HANEDA_SOUTH_EXIT, HANEDA_SOUTH_NAME, HANEDA_SOUTH_HUD } from './haneda_south_edge.js?v=0.9.23';
import { YASHIO_LEN, YASHIO_JOIN_S, YASHIO_NAME } from './yashio_ramp_edge.js?v=0.9.23';
import { BUNKI_LEN, BUNKI_TOKAI_S, BUNKI_NAME, BUNKI_EXIT, BUNKI_HUD } from './wangan_bunki_edge.js?v=0.9.23';
import { DAIBA_JOIN_S, DAIBA_LEN, DAIBA_EXIT, DAIBA_NAME } from './daiba_edge.js?v=0.9.23';
import { C1N_JOIN_T, C1N_JOIN_E, C1N_LEN, C1N_NAME, C1N_HUD_PLUS, C1N_HUD_MINUS } from './c1north_edge.js?v=0.9.23';
import { IKE_HOST_JOIN_S, IKE_LEN, IKE_EXIT, IKE_NAME, IKE_HUD } from './ikebukuro_edge.js?v=0.9.23';
import { YOGA_JOIN_S, YOGA_LEN, YOGA_EXIT, YOGA_NAME, YOGA_HUD } from './yoga_edge.js?v=0.9.23';
import { MEG_JOIN_S, MEG_LEN, MEG_EXIT, MEG_NAME, MEG_HUD } from './meguro_edge.js?v=0.9.23';
import { C2NW_JOIN_S, C2NW_LEN, C2NW_EXIT, C2NW_NAME, C2NW_HUD } from './c2nw_edge.js?v=0.9.23';
import { MUKOJIMA_JOIN_S, MUKOJIMA_LEN, MUKOJIMA_EXIT, MUKOJIMA_NAME } from './mukojima_edge.js?v=0.9.23';
import { WANGAN_EAST_LEN, WANGAN_EAST_EXIT, WANGAN_EAST_NAME, WANGAN_EAST_HUD } from './wangan_east_edge.js?v=0.9.23';
import { WANGAN_LEN, WANGAN_EXIT, WANGAN_NAME, WANGAN_HUD, WANGAN_OI_S, WANGAN_UKISHIMA_EXIT, WANGAN_DAIKOKU_EXIT } from './wangan_edge.js?v=0.9.23';
import { C2S_LEN, C2S_NAME, C2S_HUD_PLUS, C2S_HUD_MINUS, C2S_JOIN_S } from './c2s_edge.js?v=0.9.23';
import { SHINJUKU4_LEN, SHINJUKU4_JOIN_C, SHINJUKU4_JOIN_W, SHINJUKU4_NAME, SHINJUKU4_HUD_PLUS, SHINJUKU4_HUD_MINUS } from './shinjuku4_edge.js?v=0.9.23';
import { MISATO_JOIN_S, MISATO_LEN, MISATO_EXIT, MISATO_NAME, MISATO_HUD } from './misato_edge.js?v=0.9.23';
import { KAWAGUCHI_JOIN_S, KAWAGUCHI_LEN, KAWAGUCHI_EXIT, KAWAGUCHI_NAME, KAWAGUCHI_HUD } from './kawaguchi_edge.js?v=0.9.23';
import { IKE_NORTH_JOIN_S, IKE_NORTH_LEN, IKE_NORTH_EXIT, IKE_NORTH_NAME, IKE_NORTH_HUD } from './ikebukuro_north_edge.js?v=0.9.23';
import { OMIYA_LEN, OMIYA_EXIT, OMIYA_NAME, OMIYA_HUD } from './omiya_edge.js?v=0.9.23';
import { C2E_LEN, C2E_NAME, C2E_HUD_PLUS, C2E_HUD_MINUS } from './c2e_edge.js?v=0.9.23';
import { HARUMI_LEN, HARUMI_EXIT, HARUMI_NAME, HARUMI_HUD } from './harumi_edge.js?v=0.9.23';
import { KEIYO_LEN, KEIYO_EXIT } from './keiyo_edge.js?v=0.9.23';
import { KEIYODOURO_LEN, KEIYODOURO_EXIT, KEIYODOURO_NAME, KEIYODOURO_HUD } from './keiyodouro_edge.js?v=0.9.23';
import { HIN_E_LEN, HIN_W_LEN, HOUT_E_LEN, HOUT_W_LEN, HARUMI_RAMP_NAME } from './harumi_ramp_edge.js?v=0.9.23';
import { S2_LEN, S2_EXIT, S2_NAME, S2_HUD } from './s2_edge.js?v=0.9.23';
import { K6_LEN, K6_EXIT, K6_NAME, K6_HUD, K6_JOIN_S } from './k6_edge.js?v=0.9.23';
import { K1_LEN, K1_NAME, K1_EXIT, K1_HUD } from './k1_edge.js?v=0.9.23';
import { K3_LEN, K3_NAME, K3_EXIT, K3_HUD } from './k3_edge.js?v=0.9.23';
import { RAMPE_LEN, ISHIKAWACHO_RAMP_NAME } from './ishikawacho_ramp_edge.js?v=0.9.23';
import { K5_LEN, K5_NAME, K5_EXIT } from './k5_edge.js?v=0.9.23';
import { K5RE_LEN, K5RF_LEN, K5RG_LEN, K5RH_LEN, K5RI_LEN, K5RJ_LEN, K5RK_LEN, K5_RAMP_NAME, K5_DAIKOKU_RAMP_NAME } from './k5_ramp_edge.js?v=0.9.23';
import { K7_LEN, K7_NAME, K7_EXIT } from './k7_edge.js?v=0.9.23';
import { K2_LEN, K2_NAME, K2_EXIT } from './k2_edge.js?v=0.9.23';
import { KK_LEN, KK_EXIT, KK_NAME, KK_JOIN_S } from './kk_edge.js?v=0.9.23';
import { K2RP_LEN, K2RQ_LEN, K2RR_LEN, K2_RAMP_NAME } from './k2_ramp_edge.js?v=0.9.23';
import { K7RL_LEN, K7RM1_LEN, K7RM2_LEN, K7RN_LEN, K7RO_LEN, K7_RAMP_NAME } from './k7_ramp_edge.js?v=0.9.23';
import { RAMPC_LEN, RAMPD_LEN, DAISHI_RAMP_NAME } from './daishi_ramp_edge.js?v=0.9.23';
import { TOUKANTO_LEN, TOUKANTO_EXIT, TOUKANTO_NAME, TOUKANTO_HUD } from './toukanto_edge.js?v=0.9.23';
import { AQUA_LEN, AQUA_EXIT, AQUA_NAME, AQUA_HUD, AQUA_JOIN_S } from './aqua_edge.js?v=0.9.23';
import { YAESU_JOIN_S, YAESU_LEN, YAESU_EXIT, YAESU_HUD, YAESU_NAME } from './yaesu_edge.js?v=0.9.23';
import { RAMPA_LEN, RAMPB_LEN } from './komatsugawa_ramp_edge.js?v=0.9.23';
import { C2K_LEN, C2K_NAME, C2K_HUD_PLUS, C2K_HUD_MINUS, C2K_JOIN_W } from './c2kasai_edge.js?v=0.9.23';
// 枝エッジ（route=routes の index）ごとの情報：接続点（背骨 s）・全長・行き先・到着種別。route=1 上野線、2 深川線（辰巳JCT）
const EDGES = { 1: { join: UENO_JOIN_S, len: UENO_LEN, exit: UENO_EXIT, name: UENO_NAME, endAt: 'iriya' }, 2: { join: FUKAGAWA_JOIN_S, len: FUKAGAWA_LEN, exit: FUKAGAWA_EXIT + 'JCT', hud: FUKAGAWA_EXIT + '方面', name: FUKAGAWA_NAME }, 3: { join: MUKOJIMA_JOIN_S, len: MUKOJIMA_LEN, exit: MUKOJIMA_EXIT + 'JCT', hud: MUKOJIMA_EXIT + '方面', name: MUKOJIMA_NAME }, 4: { join: DAIBA_JOIN_S, len: DAIBA_LEN, exit: DAIBA_EXIT + 'JCT', hud: '台場方面', name: DAIBA_NAME },
  5: { loop: true, joinIn: { 1: C1N_JOIN_T, '-1': C1N_JOIN_E }, joinOut: { 1: C1N_JOIN_E, '-1': C1N_JOIN_T }, len: C1N_LEN, name: C1N_NAME, hudDir: { 1: C1N_HUD_PLUS, '-1': C1N_HUD_MINUS } }, 6: { host: 5, join: IKE_HOST_JOIN_S, len: IKE_LEN, exit: IKE_EXIT + 'JCT', hud: IKE_HUD, name: IKE_NAME }, 7: { join: MEG_JOIN_S, len: MEG_LEN, exit: MEG_EXIT, hud: MEG_HUD, name: MEG_NAME, endAt: 'togoshi' }, 8: { join: YOGA_JOIN_S, len: YOGA_LEN, exit: YOGA_EXIT, hud: YOGA_HUD, name: YOGA_NAME, endAt: 'yoga' }, 9: { join: C2NW_JOIN_S, len: C2NW_LEN, exit: C2NW_EXIT + 'JCT', hud: C2NW_HUD, name: C2NW_NAME },
  10: { loop: true, joinIn: { 1: C2NW_JOIN_S, '-1': MUKOJIMA_JOIN_S }, joinOut: { 1: MUKOJIMA_JOIN_S, '-1': C2NW_JOIN_S }, len: C2E_LEN, name: C2E_NAME, hudDir: { 1: C2E_HUD_PLUS, '-1': C2E_HUD_MINUS }, via: { 1: MUKOJIMA_LEN, '-1': C2NW_LEN } },
  19: { host: 2, join: FUKAGAWA_LEN, len: WANGAN_EAST_LEN, exit: WANGAN_EAST_EXIT + 'JCT', hud: WANGAN_EAST_HUD, name: WANGAN_EAST_NAME }, // N10i-b: 湾岸線東（辰巳→高谷）。N10q-b: 高谷JCTは終端でなく東関東自動車道（EDGES[33]）への通過点になったため endAt:'takaya' を削除（旧セーブ互換のため到着レコードの 'takaya' 分岐は残す）
  11: { host: 2, join: FUKAGAWA_LEN, len: WANGAN_LEN, exit: WANGAN_DAIKOKU_EXIT + 'JCT', hud: WANGAN_HUD, name: WANGAN_NAME, endAt: 'daikoku' }, // 11：湾岸線（host=2 深川線の先に連なる。大井（WANGAN_OI_S）・川崎浮島は通過点で、到着は延伸先の大黒側暫定終端（N10u2-b）。N9-b で辰巳・有明は終端ではなく接続点になり、2・4 の endAt を外した）。10：C2東側（熊野町M〜堀切D）。loop型＝両端が他エッジに接続する閉合セグメント（5と同型）。3・6・9 は N8c-b で endAt を外した（堀切・熊野町は終端ではなく C2 への接続点になったため）。
  // 15：6号三郷線（小菅→三郷）。host=10（c2e）
  15: { host: 10, join: MISATO_JOIN_S, len: MISATO_LEN, exit: MISATO_EXIT + 'JCT', hud: MISATO_HUD, name: MISATO_NAME, endAt: 'misato' },
  // 16：S1川口線（江北→川口）。host=10（c2e）
  16: { host: 10, join: KAWAGUCHI_JOIN_S, len: KAWAGUCHI_LEN, exit: KAWAGUCHI_EXIT + 'JCT', hud: KAWAGUCHI_HUD, name: KAWAGUCHI_NAME, endAt: 'kawaguchi' },
  // 17：5号池袋線延伸（板橋→美女木）。endAt なし（美女木は通過点で 18 へ直通）。host は c2e(10)：spineFreezeOf は host を1段だけ解決し EDGES[10] の joinIn（背骨座標）を返すため
  17: { host: 10, join: IKE_NORTH_JOIN_S, len: IKE_NORTH_LEN, exit: IKE_NORTH_EXIT + 'JCT', hud: IKE_NORTH_HUD, name: IKE_NORTH_NAME },
  // 18：S5埼玉大宮線（美女木→与野）。host を 17 にすると凍結位置が c2e 座標系になって壊れるため 10 にする（15/16 と同じ理由）
  // 18：埼玉大宮線。N10n-b: 与野JCTは終端でなく S2埼玉新都心線（EDGES[30]）への通過点になったため endAt:'yono' を削除（旧セーブ互換のため到着レコードの 'yono' 分岐は残す）
  18: { host: 10, join: IKE_NORTH_LEN, len: OMIYA_LEN, exit: OMIYA_EXIT + 'JCT', hud: OMIYA_HUD, name: OMIYA_NAME },
  // 12：羽田線（浜崎橋→大井）。大井は終端ではなく routes[59]（羽田線南側セグメント）への通過点。len は HANEDA_LEN（6893.54）に自動追随。両端接続のため endAt なし。remain は枝終端＝湾岸線ゴアまでの距離
  12: { join: HANEDA_JOIN_S, len: HANEDA_LEN, exit: HANEDA_EXIT + 'JCT', hud: HANEDA_HUD, name: HANEDA_NAME },
  // 13：C2品川線（大井⇄大橋）。loop型。dir+1 は湾岸線経由で入るため凍結位置は深川線接続点（FUKAGAWA_JOIN_S）、dir-1 は大橋（C2S_JOIN_S）から入る。
  // via：dir-1 の残距離は、大井から湾岸線・深川線を逆走して背骨へ戻る分（WANGAN_OI_S+FUKAGAWA_LEN）を含む。
  13: { loop: true, joinIn: { 1: FUKAGAWA_JOIN_S, '-1': C2S_JOIN_S }, joinOut: { 1: C2S_JOIN_S, '-1': FUKAGAWA_JOIN_S }, len: C2S_LEN, name: C2S_NAME, hudDir: { 1: C2S_HUD_PLUS, '-1': C2S_HUD_MINUS }, via: { 1: 0, '-1': WANGAN_OI_S + FUKAGAWA_LEN } },
  // 14：4号新宿線・都心側（三宅坂⇄西新宿）。loop型。dir+1 は c1north 三宅坂（c1north edge s=SHINJUKU4_JOIN_C）から入り西新宿で背骨へ合流し、dir-1 は背骨・西新宿から入り三宅坂で c1north へ合流する。
  // joinIn：dir+1 の凍結位置は c1north 在線時と同じ C1N_JOIN_T、dir-1 は背骨 SHINJUKU4_JOIN_W。joinOut：dir+1 は背骨 SHINJUKU4_JOIN_W、dir-1 は c1north を抜けて背骨へ戻る江戸橋 C1N_JOIN_E。via の dir-1 は三宅坂から江戸橋までの c1north 区間（SHINJUKU4_JOIN_C）。
  14: { loop: true, joinIn: { 1: C1N_JOIN_T, '-1': SHINJUKU4_JOIN_W }, joinOut: { 1: SHINJUKU4_JOIN_W, '-1': C1N_JOIN_E }, len: SHINJUKU4_LEN, name: SHINJUKU4_NAME, hudDir: { 1: SHINJUKU4_HUD_PLUS, '-1': SHINJUKU4_HUD_MINUS }, via: { 1: 0, '-1': SHINJUKU4_JOIN_C } },
  // 20：C2・堀切〜葛西。loop型。dir+1 は堀切から入り葛西で湾岸線東へ出る（背骨への再合流は葛西から湾岸線東を辰巳へ戻り深川線経由。via[1] はその実走距離＝葛西ノードまでの湾岸線東区間＋深川線全長）、dir-1 は葛西から入り堀切で c2e へ出て熊野町・西新宿経由で背骨へ戻る（via[-1]＝c2e全長＋c2nw全長）。endAt なし（両端とも接続点）。joinIn/joinOut は背骨座標。
  20: { loop: true, joinIn: { 1: C2NW_JOIN_S, '-1': FUKAGAWA_JOIN_S }, joinOut: { 1: FUKAGAWA_JOIN_S, '-1': C2NW_JOIN_S }, len: C2K_LEN, name: C2K_NAME, hudDir: { 1: C2K_HUD_PLUS, '-1': C2K_HUD_MINUS }, via: { 1: C2K_JOIN_W + FUKAGAWA_LEN, '-1': C2E_LEN + C2NW_LEN } },
  // 21：7号小松川線・一之江以東（一之江→京葉道路）。背骨始点から dir-1 で続く本線直通。join=0（背骨 s=0）
  21: { join: 0, len: KEIYO_LEN, exit: KEIYO_EXIT, hud: '京葉道路方面', hudDir: { '1': '両国方面', '-1': '京葉道路方面' }, name: '7号小松川線' }, // N10r-b: 京葉道路接続点は終端でなく京葉道路（EDGES[34]）への通過点になったため endAt:'keiyo' を削除（旧セーブ互換のため到着レコードの 'keiyo' 分岐は残す）
  // 22・23：小松川JCTランプ（N10k-b S2）。22＝ランプA（背骨 s=2230→C2葛西）、23＝ランプB（C2葛西→背骨 s=2649）。endAt なし。
  22: { join: 2230, len: RAMPA_LEN, exit: '中央環状線 内回り', hudDir: { '1': '中央環状線 内回り方面', '-1': '京葉道路方面' }, name: '小松川JCTランプ' },
  // 24：10号晴海線・本線（東雲→晴海、N10l-b S1）。host=2（深川線）：spineFreezeOf は host を1段だけ解決するため、湾岸線(11)を host にすると凍結位置が湾岸線座標になって壊れる（EDGES[18] と同じ理由）。2 なら凍結位置は FUKAGAWA_JOIN_S（背骨座標）。join は接続先（湾岸線）の記録値＝東雲ノード射影 s=2742.8
  24: { host: 2, join: 2742.8, len: HARUMI_LEN, exit: HARUMI_EXIT, hud: HARUMI_HUD, name: HARUMI_NAME, endAt: 'harumi' },
  // 25〜28：東雲JCTランプ（N10l-b S2）。25＝入口・湾岸線東行き(s=3501.9)→晴海線、26＝入口・湾岸線西行き(s=1833.6)→晴海線、27＝出口・晴海線→湾岸線東行き(s=1894.4、辰巳方面)、28＝出口・晴海線→湾岸線西行き(s=3706.2、大井方面)。endAt なし。
  // host=2（深川線）：24 と同じ理由（spineFreezeOf は host を1段だけ解決するため、湾岸線(11)を host にすると凍結位置が湾岸線座標になって壊れる）。join は接続先（湾岸線）の記録値。hudDir は小松川ランプ流のコース方向キー。
  25: { host: 2, join: 3501.9, len: HIN_E_LEN, exit: '晴海方面', hudDir: { '1': '晴海方面', '-1': '湾岸線 辰巳方面' }, name: HARUMI_RAMP_NAME },
  26: { host: 2, join: 1833.6, len: HIN_W_LEN, exit: '晴海方面', hudDir: { '1': '晴海方面', '-1': '湾岸線 大井方面' }, name: HARUMI_RAMP_NAME },
  27: { host: 2, join: 1894.4, len: HOUT_E_LEN, exit: '湾岸線 辰巳方面', hudDir: { '1': '湾岸線 辰巳方面', '-1': '晴海線 東雲方面' }, name: HARUMI_RAMP_NAME },
  28: { host: 2, join: 3706.2, len: HOUT_W_LEN, exit: '湾岸線 大井方面', hudDir: { '1': '湾岸線 大井方面', '-1': '晴海線 東雲方面' }, name: HARUMI_RAMP_NAME },
  // 29：八重洲線（N10m-b。神田橋ゴア＝c1north edge s=8850.3 → 西銀座JCT）。host=5 は池袋線 EDGES[6] と同型
  // 30：S2埼玉新都心線（N10n-b。与野JCT＝omiya 終端 → さいたま見沼）。host=10 なのは spineFreezeOf が host を1段だけ解決するため（18 を host にすると凍結位置が壊れる。EDGES[18] と同じ理由）
  30: { host: 10, join: OMIYA_LEN, len: S2_LEN, exit: S2_EXIT, hud: S2_HUD, name: S2_NAME, endAt: 'saitama_minuma' },
  // 31：K6神奈川6号川崎線（N10o-b。川崎浮島＝湾岸線 edge s=K6_JOIN_S で分岐 → 大師）。host=2 なのは spineFreezeOf が host を1段だけ解決するため（湾岸線(11)を host にすると凍結位置が湾岸線座標になって壊れる。EDGES[24] と同じ理由）
  31: { host: 2, join: K6_JOIN_S, len: K6_LEN, exit: K6_EXIT, hud: K6_HUD, name: K6_NAME },
  // N10s-b: 大師は終端でなく大師ランプC（36）経由で K1横羽線への通過点になったため endAt を削除（到着レコードの 'daishi' 分岐は旧セーブ互換のため残す）
  // 32：東京湾アクアライン（N10p-b。川崎浮島＝湾岸線 edge s=AQUA_JOIN_S で分岐 → 木更津金田）。host=2 なのは spineFreezeOf が host を1段だけ解決するため（湾岸線(11)を host にすると凍結位置が湾岸線座標になって壊れる。EDGES[31] と同じ理由）
  32: { host: 2, join: AQUA_JOIN_S, len: AQUA_LEN, exit: AQUA_EXIT, hud: AQUA_HUD, name: AQUA_NAME, endAt: 'kisarazu_kaneda' },
  // 33：東関東自動車道（N10q-b。高谷JCT＝湾岸線東 edge 終端 → 宮野木）。host=2 なのは spineFreezeOf が host を1段だけ解決するため（湾岸線東(19)を host にすると凍結位置が湾岸線東座標になって壊れる。EDGES[19] と同じ理由）
  33: { host: 2, join: WANGAN_EAST_LEN, len: TOUKANTO_LEN, exit: TOUKANTO_EXIT + 'JCT', hud: TOUKANTO_HUD, name: TOUKANTO_NAME, endAt: 'miyanoki' },
  34: { host: 21, join: KEIYO_LEN, len: KEIYODOURO_LEN, exit: KEIYODOURO_EXIT + 'JCT', hud: KEIYODOURO_HUD, hudDir: { '1': '篠崎方面', '-1': '蘇我方面' }, name: KEIYODOURO_NAME, endAt: 'miyanoki_keiyo' }, // N10r-b: 京葉道路（京葉口→宮野木）。宮野木では東関東道（33）と切り替えない
  // N10x-b: 西銀座は終端でなく KK線（EDGES[58]）への通過点になったため endAt を削除（旧セーブ互換のため到着レコードの 'nishiginza' 分岐は残す）
  29: { host: 5, join: YAESU_JOIN_S, len: YAESU_LEN, exit: YAESU_EXIT, hud: YAESU_HUD, name: YAESU_NAME },
  // 58：東京高速道路KK線（N10x-b。西銀座〜汐留）。両端とも接続点で endAt なし。join は背骨 game s（汐留合流ゴア）
  58: { join: KK_JOIN_S, len: KK_LEN, exit: KK_EXIT, hudDir: { '1': '汐留方面', '-1': '西銀座方面' }, name: KK_NAME },
  23: { join: 2649, len: RAMPB_LEN, exit: '7号小松川線', hudDir: { '1': '中央環状線 外回り方面', '-1': '京葉道路方面' }, name: '小松川JCTランプ' },
  // 35：K1神奈川1号横羽線（N10s-b。大師JCT→石川町）。36・37：大師JCTランプC（K6→K1）・D（K1→K6）。host=2 は K6(31) と同じ理由
  35: { host: 2, join: K6_JOIN_S, len: K1_LEN, exit: K1_EXIT + 'JCT', hud: K1_HUD, hudDir: { '1': '横浜方面', '-1': '大師方面' }, name: K1_NAME }, // N10t-b: 石川町は終端でなく K3狩場線（EDGES[38]）への通過点になったため endAt を削除（旧セーブ互換のため到着レコードの 'ishikawacho' 分岐は残す）
  36: { host: 2, join: K6_JOIN_S, len: RAMPC_LEN, exit: '横羽線 横浜方面', hudDir: { '1': '横浜方面', '-1': '川崎線 大師方面' }, name: DAISHI_RAMP_NAME },
  37: { host: 2, join: K6_JOIN_S, len: RAMPD_LEN, exit: '川崎線 浮島方面', hudDir: { '1': '川崎線 浮島方面', '-1': '横羽線 横浜方面' }, name: DAISHI_RAMP_NAME },
  // 38：K3神奈川3号狩場線（N10t-b。石川町JCT→狩場JCT）。39：石川町JCTランプ（K3上り→K1上り）。host=2 は 35 と同じ理由
  38: { host: 2, join: K1_LEN, len: K3_LEN, exit: K3_EXIT + 'JCT', hud: K3_HUD, hudDir: { '1': '狩場方面', '-1': '石川町方面' }, name: K3_NAME, endAt: 'kariba' },
  39: { host: 2, join: K1_LEN, len: RAMPE_LEN, exit: '横羽線 東京方面', hudDir: { '1': '横羽線 東京方面', '-1': '狩場線 狩場方面' }, name: ISHIKAWACHO_RAMP_NAME },
  // 40〜43：K5神奈川5号大黒線（N10u-b S1。生麦JCT＝K1 edge s=11543.8 で分岐 → 大黒JCT）と生麦JCTランプ E(41)=K1下り→K5・F(42)=K5→K1上り・G(43)=K5上り→K1下りループ。host=2 は EDGES[31] K6 と同じ理由（spineFreezeOf が host を1段だけ解決するため、K1(35) を host にすると凍結位置が K1 座標になって壊れる）。
  // 40 の endAt:'daikoku_k5' は S1 暫定だったが、S2（大黒JCTランプ H/I/J/K＝44〜47 接続）で撤去。K5 は両端とも接続点。到着レコードの 'daikoku_k5' 分岐は旧セーブ互換のため残す（K6 の 'daishi' と同じ扱い）。
  40: { host: 2, join: 11543.8, len: K5_LEN, exit: K5_EXIT + 'JCT', hudDir: { '1': '大黒方面', '-1': '生麦方面' }, name: K5_NAME },
  41: { host: 2, join: 11543.8, len: K5RE_LEN, exit: '大黒線 大黒方面', hudDir: { '1': '大黒方面', '-1': '横羽線 横浜方面' }, name: K5_RAMP_NAME },
  42: { host: 2, join: 11303.9, len: K5RF_LEN, exit: '横羽線 東京方面', hudDir: { '1': '横羽線 東京方面', '-1': '大黒線 大黒方面' }, name: K5_RAMP_NAME },
  43: { host: 2, join: 12940.3, len: K5RG_LEN, exit: '横羽線 横浜方面', hudDir: { '1': '横羽線 横浜方面', '-1': '大黒線 大黒方面' }, name: K5_RAMP_NAME },
  // 44〜47：大黒JCTランプ（N10u-b S2）。H=K5→湾岸線東行き、I=K5→湾岸線西行き、J=湾岸線西行き→K5、K=湾岸線東行き→K5。host=2・join は湾岸線 routes[11] の s（EDGES[11] と同じ host=2 基準）
  44: { host: 2, join: 42715.9, len: K5RH_LEN, exit: '湾岸線 辰巳方面', hudDir: { '1': '湾岸線 辰巳方面', '-1': '大黒線 生麦方面' }, name: K5_DAIKOKU_RAMP_NAME },
  45: { host: 2, join: 44334.9, len: K5RI_LEN, exit: '湾岸線 大黒方面', hudDir: { '1': '湾岸線 大黒方面', '-1': '大黒線 生麦方面' }, name: K5_DAIKOKU_RAMP_NAME },
  46: { host: 2, join: 42963.2, len: K5RJ_LEN, exit: '大黒線 生麦方面', hudDir: { '1': '大黒線 生麦方面', '-1': '湾岸線 大黒方面' }, name: K5_DAIKOKU_RAMP_NAME },
  47: { host: 2, join: 44543.9, len: K5RK_LEN, exit: '大黒線 生麦方面', hudDir: { '1': '大黒線 生麦方面', '-1': '湾岸線 辰巳方面' }, name: K5_DAIKOKU_RAMP_NAME },
  48: { host: 2, join: 11543.8, len: K7_LEN, exit: K7_EXIT + 'JCT', hudDir: { '1': '横浜港北方面', '-1': '生麦方面' }, name: K7_NAME, endAt: 'yokohama_kohoku' },
  49: { host: 2, join: 11304.9, len: K7RL_LEN, exit: '横浜北線 横浜港北方面', hudDir: { '1': '横浜港北方面', '-1': '横羽線 横浜方面' }, name: K7_RAMP_NAME },
  50: { host: 2, join: 12845.6, len: K7RM1_LEN, exit: '横浜北線 横浜港北方面', hudDir: { '1': '横浜港北方面', '-1': '横羽線 東京方面' }, name: K7_RAMP_NAME },
  51: { host: 2, join: 12845.6, len: K7RM2_LEN, exit: '大黒線 大黒方面', hudDir: { '1': '大黒方面', '-1': '横羽線 東京方面' }, name: K7_RAMP_NAME },
  52: { host: 2, join: 11303.9, len: K7RN_LEN, exit: '横羽線 東京方面', hudDir: { '1': '横羽線 東京方面', '-1': '横浜北線 生麦方面' }, name: K7_RAMP_NAME },
  53: { host: 2, join: 12940.3, len: K7RO_LEN, exit: '横羽線 横浜方面', hudDir: { '1': '横羽線 横浜方面', '-1': '横浜北線 生麦方面' }, name: K7_RAMP_NAME },
  // N10w-b: K2三ツ沢線とランプ。host=2 は EDGES[40] と同じ理由（spineFreezeOf が host を1段だけ解決するため、K1(35) を host にすると凍結位置が K1 座標になって壊れる）。
  54: { host: 2, join: 19111.6, len: K2_LEN, exit: K2_EXIT + 'JCT', hudDir: { '1': '三ツ沢方面', '-1': '金港方面' }, name: K2_NAME, endAt: 'mitsuzawa' },
  55: { host: 2, join: 19944.9, len: K2RP_LEN, exit: '三ツ沢線 三ツ沢方面', hudDir: { '1': '三ツ沢方面', '-1': '横羽線 東京方面' }, name: K2_RAMP_NAME },
  56: { host: 2, join: 19184.8, len: K2RQ_LEN, exit: '横羽線 東京方面', hudDir: { '1': '横羽線 東京方面', '-1': '三ツ沢線 三ツ沢方面' }, name: K2_RAMP_NAME },
  57: { host: 2, join: 20051.5, len: K2RR_LEN, exit: '横羽線 横浜方面', hudDir: { '1': '横羽線 横浜方面', '-1': '三ツ沢線 三ツ沢方面' }, name: K2_RAMP_NAME },
  // 59：1号羽田線南側セグメント（N10y-b。大井＝羽田線(12)終端 → 大師）。host=12 なのは spineFreezeOf が EDGES[12].join（背骨座標）を返すため。両端とも接続点のため endAt なし
  59: { host: 12, join: HANEDA_LEN, len: HANEDA_SOUTH_LEN, exit: HANEDA_SOUTH_EXIT + 'JCT', hud: HANEDA_SOUTH_HUD, hudDir: { '1': '羽田・横浜方面', '-1': '大井・浜崎橋方面' }, name: HANEDA_SOUTH_NAME },
  // 60：八潮連結路（N10y-b。大井JCT: 湾岸線 dir-1 → 羽田線 dir-1）。host=2 は EDGES[31] と同じ理由（spineFreezeOf は host を1段だけ解決する）。join は湾岸線フレームのゴア s
  60: { host: 2, join: YASHIO_JOIN_S, len: YASHIO_LEN, exit: '羽田線 浜崎橋方面', hudDir: { '1': '浜崎橋方面', '-1': '湾岸線 大井方面' }, name: YASHIO_NAME },
  61: { host: 2, join: BUNKI_TOKAI_S, len: BUNKI_LEN, exit: BUNKI_EXIT, hudDir: BUNKI_HUD, name: BUNKI_NAME } };
// 5：都心環状線・北半分（周回エッジ：背骨の谷町⇄江戸橋をつなぐ。endAt なし＝エンディングしない）
const edgeOf = r => EDGES[r] || EDGES[1];
const spineFreezeOf = (rt, dir) => { const E = edgeOf(rt); return E.host ? joinInOf(edgeOf(E.host), dir) : joinInOf(E, dir); }; // 背骨座標系の凍結位置（host を持つ枝は接続相手の枝の joinIn）
const joinInOf = (E, dir) => E.joinIn ? E.joinIn[dir] : E.join, joinOutOf = (E, dir) => E.joinOut ? E.joinOut[dir] : E.join;
const UENO_END_TRIG = 8, SAFE_BACK = 400; // 入谷：終端の手前この距離で到着（出口で終わる）／セーブ・救出で上野線から背骨へ戻す距離

export const FLOW = 32 / 60; // ゲーム内の分 / 現実の秒（32分/60秒）
export const REST_MIN = 45, START_MIN = 9 * 60;
export const FATIGUE_STAGES = [[0, '通常', '#7fe08a'], [30, '軽い疲労', '#d8e070'], [50, '疲労', '#ffc04a'], [70, '強い疲労', '#ff8a3a'], [90, '休憩が必要', '#ff4b3a']];
export function fatigueStage(f) { let s = FATIGUE_STAGES[0]; for (const q of FATIGUE_STAGES) if (f >= q[0]) s = q; return s; }
export const hhmm = m => { m = Math.round(m); const h = Math.floor(m / 60), mm = m % 60; return `${String(h % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
export const dur = m => { m = Math.round(m); return `${Math.floor(m / 60)}時間${String(m % 60).padStart(2, '0')}分`; };

// ---- 長距離用の交通（本線の上下線を走る車。休憩施設の駐車車両は景観に焼き込み済み） ----
class LDTraffic {
  constructor(world) { this.w = world; this.cars = []; this.R = rng(5); this.stats = { parkedNow: 0 }; this.events = []; this.target = world.season === 'shutoko' ? 20 : 14; this.zoneTarget = this.target; this.moving = 0; this.base = 1; this.perfK = 1; this.wet = 0; this.drawDist = world.ROUTE_LEN * world.DIST_SCALE / 1000; this.zone = 'byp';
    this.pool = MODELS.filter(m => !m.semi && m.L < 12 && m.cat !== 'bike'); }
  carL(c, lN) { return [lN, c.brake ? 1 : 0, 0, 0]; }
  remove(c) { const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); }
  // 修正105：車線ごとの速度帯。走行車線（lane 0）は 75〜90km/h（大型車・トラックは下限寄り 75〜80km/h）、追越車線（lane 1）は 95〜130km/h。
  // 修正150：首都高コースは千葉の指定で全区間 走行車線70〜90km/h（大型は70〜80）、追越車線95〜105km/h に変更。
  // 個体ごとに両方の車線の巡航速度を持ち、車線を移ったらその車線の速度帯で走る（大型車は追越車線へ出ない）
  laneV(c, lane) { return (lane === 1 ? c.vF : c.vS) / 3.6; }
  spawn(ps, ahead) {
    const R = this.R, dir = R() < 0.5 ? 1 : -1, m = this.pool[(R() * this.pool.length) | 0], big = isCommercial(m) && m.L > 6;
    // 走行車線6：追越車線4の割合。自車より後ろから出す車は追越車線を多めにして、80km/hの自車を自然に追い抜いていくようにする
    const lane = big ? 0 : R() < (ahead ? 0.55 : 0.4) ? 0 : 1, u = dir * LANE_U[lane];
    let s = ps + (ahead ? 1 : -1) * (350 + R() * 300); if (s < 20 || s > this.w.ROUTE_LEN - 60) return;
    if (this.cars.some(c => c.dir === dir && c.lane === lane && Math.abs(c.s - s) < 60)) return;
    const col = pickColor(m, R), urban = this.w.season === 'shutoko', vS = big ? (urban ? 70 + R() * 10 : 75 + R() * 5) : (urban ? 70 + R() * 20 : 75 + R() * 15), vF = urban ? 95 + R() * 10 : 95 + R() * 35;
    const c = { s, u, dir, lane, vS, vF, big, m, tint: col.rgb, plate: { cls: plateClass(m), i: (R() * 64) | 0 }, x: 0, z: 0, y: 0, yaw: 0, slope: 0, brake: false, laneT: 0 };
    c.v = c.v0 = this.laneV(c, lane); this.cars.push(c);
  }
  // 修正105：開発用の実測。車線の中心を走っていて（車線変更中でない）、前が詰まっていない車の速度（km/h）を車線ごとに集計
  sample() { const out = { slow: [], fast: [] }; for (const c of this.cars) { if (Math.abs(Math.abs(c.u) - LANE_U[c.lane]) > 0.2 || c.follow || c.laneT > 0) continue; /* 車線変更の直後（4〜6秒、その車線の速度帯へ加減速中）は除く */ (c.lane ? out.fast : out.slow).push(c.v * 3.6); } return out; }
  update(dt, T, hour, player, opt) {
    const w = this.w, pp = w.project(player.x, player.z, player.y), ps = pp.s;
    if (pp.route) { this.cars.length = 0; this.moving = 0; return; } // 上野線上：交通は背骨のみ（上野線は交通ゼロ。N1-b）
    this.cars = this.cars.filter(c => Math.abs(c.s - ps) < 800 && c.s > 5 && c.s < this.w.ROUTE_LEN - 40);
    const N = Math.round(this.target * (this.base || 1));
    let tries = 0; while (this.cars.length < N && tries++ < 4) this.spawn(ps, this.R() < 0.6);
    this.moving = 0;
    const facs = w.fac || [];
    for (const c of this.cars) {
      // 前の車（同じ向き・同じ車線）と自車に追いつかないように
      let gap = 1e9, lead = null; for (const o of this.cars) if (o !== c && o.dir === c.dir && o.lane === c.lane) { const d = (o.s - c.s) * c.dir; if (d > 0 && d < gap) { gap = d; lead = o; } }
      const pd = (ps - c.s) * c.dir; if (pd > 0 && Math.abs(pp.u - c.u) < 2.2 && pd < gap) { gap = pd; lead = { v: Math.max(0, player.vx) * (c.dir > 0 ? 1 : -1) * c.dir }; }
      // 休憩施設の減速車線・加速車線（合流）の付近：走行車線の車は速度帯の下限（75km/h）まで落とし、加速車線から合流してくる自車には道を譲る
      const nearFac = c.dir === w.dir && c.lane === 0 && facs.some(f => f.side === c.dir && c.dir * (c.s - f.s) > -200 && c.dir * (c.s - f.s) < 440);
      if (nearFac && pp.u * c.dir > 7.6 && pp.u * c.dir < 14 && pd > -5 && pd < 70 && pd < gap) { gap = Math.max(pd, 1); lead = { v: Math.max(0, player.vx) }; }
      c.v0 = this.laneV(c, c.lane); if (nearFac) c.v0 = Math.min(c.v0, 75 / 3.6);
      let vt = c.v0 * (opt && opt.speedK || 1);
      // 車間距離：速度に応じて（約1.6秒）。詰まったら前の車の速度へなめらかに合わせる
      const safe = 18 + c.v * 1.6; c.follow = !!(lead && gap < safe + 25);
      if (lead && gap < safe + 25) vt = Math.min(vt, Math.max(0, lead.v) + (gap - safe) * 0.12);
      // 走行車線で詰まったら追越車線へ（空いていれば）。大型車は追越車線へ出ない
      c.laneT -= dt;
      const free1 = !this.cars.some(o => o !== c && o.dir === c.dir && o.lane === 1 && ((o.s - c.s) * c.dir > -45 && (o.s - c.s) * c.dir < 40)) && !(Math.abs(pp.u - c.dir * LANE_U[1]) < 2 && (ps - c.s) * c.dir > -45 && (ps - c.s) * c.dir < 35);
      if (c.lane === 0 && !c.big && lead && gap < safe + 35 && lead.v < c.vS / 3.6 - 0.5 && c.laneT <= 0 && free1) { c.lane = 1; c.laneT = 4; }
      // 追越車線は追い越しが終わって前が空いていれば走行車線へ戻る（キープレフト）
      const free0 = !this.cars.some(o => o !== c && o.dir === c.dir && o.lane === 0 && ((o.s - c.s) * c.dir > -30 && (o.s - c.s) * c.dir < 60)) && !(Math.abs(pp.u - c.dir * LANE_U[0]) < 2 && (ps - c.s) * c.dir > -30 && (ps - c.s) * c.dir < 60);
      if (c.lane === 1 && (!lead || gap > 150) && c.laneT <= 0 && this.R() < dt * 0.04 && free0) { c.lane = 0; c.laneT = 6; }
      const ut = c.dir * LANE_U[c.lane]; c.u += clamp(ut - c.u, -1.2 * dt, 1.2 * dt);
      c.brake = vt < c.v - 0.3; c.v += clamp(vt - c.v, -4 * dt, 1.6 * dt);
      c.s += c.dir * c.v * dt; if (c.v > 0.5) this.moving++;
      const at = w.at(c.s), p = w.pos(c.s, c.u); c.x = p[0]; c.y = p[1]; c.z = p[2]; c.yaw = at.h + (c.dir < 0 ? Math.PI : 0) + (ut - c.u) * -0.04 * c.dir;
      c.slope = (w.roadY(c.s + c.dir * 2) - w.roadY(c.s - c.dir * 2)) / 4;
    }
  }
}

export class LongDrive {
  // ctx：{ R, toast, $, snd, getMin, setMin, player, onMovie(kind, info, done) }
  constructor(ctx, cfg, sv = null) {
    this.ctx = ctx; this.cfg = cfg; this.season = cfg.season; this.D = SEASONS[cfg.season];
    this.direction = cfg.direction === 'east' ? 'east' : 'west'; this.dir = this.direction === 'east' ? -1 : 1; this.world = new LongWorld(cfg.season, this.direction, { lazyReg: !!(cfg && cfg.lazyReg) }); this.D = this.world.D; this.city = this.world.W;
    this.traffic = new LDTraffic(this.world);
    this.peds = { list: [], update() { } };
    this.st = sv && sv.st ? sv.st : { totalKm: 0, driveMin: 0, contMin: 0, fatigue: 0, rests: 0, restedIds: [], restLog: [], phase: 'drive', startAt: Date.now(), maxS: 0, notice: 0 };
    this.avgV = 80; this.hudT = 0; this.saveT = 0; this.lastPos = null; this.lastMove = null; this.restLock = null;
    this.party = [{ ch: driverChar(cfg.driver, cfg.season), role: 'driver', name: 'あなた' }, ...cfg.passengers.map((p, i) => ({ ch: p.ch, seat: p.seat, role: 'p' + (i + 1), name: passengerLabel(p.ch) }))];
    this.ev = new LDEvents({ world: this.world, season: this.season, party: this.party, st: this.st }); // 修正109〜112
    this.nav = this.makeNav(); this.minimap();
  }
  get flow() { return this.world.TIME_SCALE / 60; }
  routeS(progress) { return this.dir > 0 ? progress : this.world.ROUTE_LEN - progress; }
  progressAtS(s) { return this.dir > 0 ? s : this.world.ROUTE_LEN - s; }
  startPose() { const km = Number(this.cfg.startKm) || 0, starts = [[0,0],[1.8,2034],[8.4,12204],[9.7,14093],[12.3,18524],[15.9,23173],[19.3,26587],[22.2,32253],[23.5,34142],[27.5,40244],[31.3,44821],[33.5,48671],[37.9,54482],[41.3,60000]], s = starts.find(q => q[0] === km)?.[1] ?? km * 1000 / this.world.DIST_SCALE, p = this.world.pos(s, this.dir * LANE_U[0]), at = this.world.at(s); return { x: p[0], z: p[2], yaw: at.h + (this.dir < 0 ? Math.PI : 0), y: p[1] }; }
  poseAtS(s, u = LANE_U[0]) { const p = this.world.pos(s, this.dir * u), at = this.world.at(s); return { x: p[0], z: p[2], yaw: at.h + (this.dir < 0 ? Math.PI : 0), y: p[1] }; }
  progressS(player) { const p = this.world.project(player.x, player.z, player.y); return p.route ? spineFreezeOf(p.route, this.dir) : p.s; }
  // 上野線（route=1）走行中の進行：背骨の進捗は接続点で凍結し（イベント・maxS・セーブが背骨前提のため）、上野線内 s を legS に持つ。
  // 累計走行距離 st.totalKm は実移動距離ベースなのでエッジ切替で跳ばない
  onUeno() { return !!this.route; }
  // 背骨の安全な位置（江戸橋の手前＝進行方向の手前 SAFE_BACK）。上野線上のセーブ・救出の戻し先
  spineSafePose() { return this.poseAtS(spineFreezeOf(this.route, this.dir) - this.dir * SAFE_BACK); }
  uenoPose(s, ri = 1) { const R = this.world.routes[ri], q = R.pos(s, LANE_U[0]), at = R.at(s); return { x: q[0], z: q[2], yaw: at.h, y: q[1] }; }
  // 大井では c2s の分岐路が終端直前から重なり位置で判別できないため、進行方向で判別する（N10c-b）。route=11 で進行方位が湾岸線の方位から 0.20rad 超ずれていれば c2s へ分岐中＝到着にしない
  oiDiverging(rt, p) {
    if (rt !== 11 || !this.lastMove || this.lastMove[2] <= 0.05) return false;
    const mv = this.lastMove, mh = Math.atan2(mv[0], mv[1]), wh = this.world.routes[11].at(Math.min(p.s, WANGAN_LEN)).h;
    let dh = Math.abs(mh - wh) % (2 * Math.PI); if (dh > Math.PI) dh = 2 * Math.PI - dh;
    return dh > 0.20;
  }
  // 毎フレーム（運転中）
  update(dt, player, gSpd) {
    const st = this.st, w = this.world, min = dt * this.flow;
    if (w.lazyReg) { // PERF-b1：遅延登録。0.5秒ごとに要否判定の中心（現在位置＋約4秒先）を更新し、毎フレーム 4ms 予算で登録
      this.regT = (this.regT || 0) - dt;
      if (this.regT <= 0 || !this.regC) { this.regT = 0.5; const sp = Math.min(40, Math.abs(player.vx || 0)); this.regC = [player.x, player.z, player.x + Math.sin(player.yaw || 0) * sp * 4, player.z + Math.cos(player.yaw || 0) * sp * 4]; }
      w.regPump(4, this.regC[0], this.regC[1], this.regC[2], this.regC[3]);
      this.memT = (this.memT || 0) - dt; // LDMEM-1：2秒ごとに遠方エリアの復号データ破棄・復帰を判定する
      if (this.memT <= 0) { this.memT = 2; plateauGeoPump(player.x, player.z); }
    }
    // 走行距離（表示km）：実際に移動した距離×32
    this.lastMove = null;
    if (this.lastPos) { const mx = player.x - this.lastPos[0], mz = player.z - this.lastPos[1], d = Math.hypot(mx, mz); this.lastMove = [mx, mz, d]; if (d < 30) st.totalKm += d * w.DIST_SCALE / 1000; }
    this.lastPos = [player.x, player.z];
    st.driveMin += min; st.contMin += min;
    st.fatigue = clamp(st.fatigue + min * (st.fatigue < 90 ? 90 / 240 : 10 / 60), 0, 100);
    const p = w.project(player.x, player.z, player.y), rt = p.route | 0; const progress = this.progressAtS(rt ? spineFreezeOf(rt, this.dir) : p.s); st.maxS = Math.max(st.maxS, progress); this.s = p.s; this.route = rt; this.legS = rt ? p.s : null; this.sB = rt ? spineFreezeOf(rt, this.dir) : p.s; this.progress = progress; this.u = p.u;
    this.avgV += (clamp(gSpd * 3.6, 30, 130) - this.avgV) * (1 - Math.exp(-dt / 25));
    // 4時間の前後で休憩を強く勧める（案内だけ。操作は奪わない）
    // 修正109〜112：同乗者のセリフ・ラジオ案内・天気の変化・エコ運転の採点（施設に入る判定より先に。字幕は main が poll() で出す）
    { const pi = player.input || {}; this.ev.update(dt, { s: progress, u: p.u, kmh: gSpd * 3.6, thr: pi.thr || 0, brk: pi.brk || 0, steer: pi.steer || 0, cruise: player.cruiseV != null, gear: player.gear, engineOn: player.engineOn !== false, gameMin: this.ctx.getMin(), inTunnel: !rt && w.inTunnelS(p.s) }); }
    const next = this.nextFac();
    if (st.contMin >= 210 && st.notice < 1) { st.notice = 1; this.ctx.toast(`連続運転がまもなく4時間です。${next ? next.name + ' で休憩しましょう' : '休憩しましょう'}`, 4000); this.ctx.snd && this.ctx.snd.stationBell(); }
    if (st.contMin >= 240 && st.notice < 2) { st.notice = 2; this.ctx.toast(`4時間連続で運転しました。休憩が必要です${next ? '（' + next.name + ' まで ' + this.kmTo(next.s).toFixed(0) + 'km）' : ''}`, 5000); this.ctx.snd && this.ctx.snd.stationBell(); }
    // 休憩施設の入口 → 休憩ムービー
    const f = rt ? null : w.facAt(p.s, p.u);
    if (f && p.u * f.side > 9.6 && this.dir * (p.s - f.s) > -6 && this.dir * (p.s - f.s) < 40) { if (this.restLock !== f.id) { this.restLock = f.id; this.startRest(f); return; } }
    else if (!f) this.restLock = null;
    // 目的地の駐車場 → エンディング
    // 入谷（上野線の端点＝出口で終わる形）：上野線 s が終端の手前に達したら背骨の終端と同じエンディングへ
    if (rt) { const E = edgeOf(rt); if (E.endAt && p.s > E.len - UENO_END_TRIG && Math.abs(p.u) < 14 && !this.oiDiverging(rt, p)) { st.endAt = E.endAt; this.startEnding(); return; } }
    else if ((this.dir > 0 ? p.s > w.ROUTE_LEN + 4 : p.s < -4) && Math.abs(p.u) < 45) { this.startEnding(); return; }
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.2; this.hud(player, gSpd); }
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 10; this.save(player); }
  }
  uenoRemainM() { const E = edgeOf(this.route); if (E.loop) { const s = this.s || 0; return Math.max(0, this.dir > 0 ? (E.len - s) + (E.via ? E.via[this.dir] : 0) + (this.world.ROUTE_LEN - joinOutOf(E, this.dir)) : s + joinOutOf(E, this.dir) + (E.via ? E.via[this.dir] : 0)); } return Math.max(0, E.len - (this.s || 0)); } // 入谷までの残り（ゲームm）。入谷へ向かう向き・江戸橋へ戻る向きのどちらでも入谷までの距離
  kmTo(s) { return Math.max(0, this.dir * (s - (this.s || 0))) * this.world.DIST_SCALE / 1000; }
  nextFac() { if (this.route) return undefined; const s = this.s || 0; return this.world.fac.find(f => this.dir * (f.s - s) > -20); }
  remainKm() { if (this.route) return this.uenoRemainM() * this.world.DIST_SCALE / 1000; const d = this.dir > 0 ? this.world.ROUTE_LEN - (this.s || 0) : (this.s || 0); return Math.max(0, d) * this.world.DIST_SCALE / 1000; }
  etaMin() { if (this.route) return this.ctx.getMin() + this.uenoRemainM() / Math.max(30, this.avgV) * 0.06; const d = this.dir > 0 ? this.world.ROUTE_LEN - (this.s || 0) : (this.s || 0); return this.ctx.getMin() + Math.max(0, d) / Math.max(30, this.avgV) * 0.06; }
  hud(player, gSpd) {
    const $ = this.ctx.$, st = this.st, fs = fatigueStage(st.fatigue), next = this.nextFac(), el = $('ldhud'); if (!el) return;
    $('ldTime').textContent = hhmm(this.ctx.getMin());
    $('ldWhere').textContent = this.world.sectionName(this.s || 0, this.route | 0);
    $('ldDest').textContent = this.route ? (edgeOf(this.route).hudDir ? edgeOf(this.route).hudDir[this.dir] : (edgeOf(this.route).hud || edgeOf(this.route).exit)) : this.D.dest;
    $('ldRemain').textContent = `${this.remainKm().toFixed(0)}km`;
    $('ldEta').textContent = hhmm(this.etaMin());
    $('ldCont').textContent = dur(st.contMin);
    $('ldFatBar').style.width = st.fatigue.toFixed(0) + '%'; $('ldFatBar').style.background = fs[2];
    $('ldFat').textContent = `${st.fatigue.toFixed(0)}% ${fs[1]}`;
    $('ldNext').textContent = next ? `${next.name} ${this.kmTo(next.s).toFixed(0)}km` : '目的地まで休憩施設なし';
    el.classList.toggle('warn', st.fatigue >= 70 || st.contMin >= 240);
    el.classList.toggle('alert', st.fatigue >= 90);
  }
  // ---- 休憩 ----
  startRest(f) {
    this.st.restEnterS = this.s || f.s; // 施設内（入口→出口）を走ったぶんの距離を、休憩後に総走行距離へ足す
    const st = this.st; st.phase = 'rest'; st.restFac = f.id; this.saveNow();
    const from = this.ctx.getMin(), meal = this.ev.restStart(f); // 修正115：ムービーで食べるもの＝会話で「さっき食べたもの」
    this.ctx.onMovie('rest', { fac: f, party: this.party, season: this.world.ambienceSeason, from, to: from + REST_MIN, tod: LDEvents.tod(from), meal }, () => this.finishRest(f));
  }
  finishRest(f) {
    const st = this.st, from = this.ctx.getMin();
    this.ctx.setMin(from + REST_MIN);
    st.contMin = 0; st.fatigue = Math.max(0, st.fatigue - 75); st.rests++; st.restedIds.push(f.id); st.restLog.push({ id: f.id, name: f.name, at: hhmm(from), to: hhmm(from + REST_MIN) }); st.notice = 0; st.phase = 'drive'; st.restFac = null;
    st.totalKm += Math.max(0, this.dir * (f.s + this.dir * 250 - (st.restEnterS ?? f.s))) * this.world.DIST_SCALE / 1000; st.restEnterS = null;
    this.restLock = f.id;
    // 出口付近（加速車線の手前）に置いて本線へ
    const exitS = f.s + this.dir * 250, pl = this.ctx.player, ex = this.world.pos(exitS, this.dir * 11.7), at = this.world.at(exitS);
    pl.reset(ex[0], ex[2], at.h + (this.dir < 0 ? Math.PI : 0), f.y + 1); pl.parked = false; this.lastPos = null;
    this.ev.restEnd(f);
    this.ctx.toast(`${f.name}で45分休憩しました（${hhmm(from)}〜${hhmm(from + REST_MIN)}）。連続運転時間をリセット`, 4200);
    this.saveNow();
  }
  // ---- 到着 ----
  startEnding() {
    const st = this.st; st.phase = 'ending'; st.arriveMin = this.ctx.getMin(); this.saveNow();
    if (this.season === 'shutoko') { this.finishEnding(); return; } // 実在ルートでは架空の城のお花見ムービーを流さず、そのまま結果へ
    this.ctx.onMovie('ending', { party: this.party, season: this.world.ambienceSeason, dest: this.D.dest, tod: LDEvents.tod(st.arriveMin) }, () => this.finishEnding()); // 修正111：到着時刻で昼／夕方／夜の版
  }
  finishEnding() {
    const st = this.st; st.phase = 'clear';
    const rec = { season: this.season, seasonName: st.endAt === 'mitsuzawa' ? '首都高・神奈川2号三ツ沢線（金港→三ツ沢）' : st.endAt === 'yokohama_kohoku' ? '首都高・神奈川7号横浜北線（生麦→横浜港北）' : st.endAt === 'daikoku_k5' ? '首都高・神奈川5号大黒線（生麦→大黒）' : st.endAt === 'miyanoki_keiyo' ? '京葉道路（京葉口→宮野木）' : st.endAt === 'miyanoki' ? '東関東自動車道（高谷→宮野木）' : st.endAt === 'kisarazu_kaneda' ? '東京湾アクアライン（川崎浮島→木更津金田）' : st.endAt === 'kariba' ? '首都高・神奈川3号狩場線（石川町→狩場）' : st.endAt === 'ishikawacho' ? '首都高・神奈川1号横羽線（大師→石川町）' : st.endAt === 'daishi' ? '首都高・神奈川6号川崎線（川崎浮島→大師）' : st.endAt === 'saitama_minuma' ? '首都高・S2埼玉新都心線（与野→さいたま見沼）' : st.endAt === 'nishiginza' ? '首都高・八重洲線（神田橋→西銀座）' : st.endAt === 'harumi' ? '首都高・10号晴海線（東雲→晴海）' : st.endAt === 'keiyo' ? '首都高・7号小松川線（一之江→京葉道路）' : st.endAt === 'yono' ? '首都高・S5埼玉大宮線（美女木→与野JCT）' : st.endAt === 'kawaguchi' ? '首都高・S1川口線（江北→川口JCT）' : st.endAt === 'misato' ? '首都高・6号三郷線（小菅→三郷JCT）' : st.endAt === 'takaya' ? '首都高・湾岸線（箱崎→高谷）' : st.endAt === 'daikoku' ? '首都高・湾岸線（箱崎→大黒）' : st.endAt === 'ukishima' ? '首都高・湾岸線（箱崎→川崎浮島）' : st.endAt === 'oi' ? '首都高・湾岸線（箱崎→大井）' : st.endAt === 'yoga' ? '首都高・3号渋谷線（大橋→用賀）' : st.endAt === 'togoshi' ? '首都高・2号目黒線（一ノ橋→戸越）' : st.endAt === 'kumanocho_c2' ? '首都高・中央環状線（西新宿→熊野町JCT）' : st.endAt === 'kumanocho' ? '首都高・5号池袋線（竹橋→熊野町JCT）' : st.endAt === 'ariake' ? '首都高・11号台場線（浜崎橋→有明JCT）' : st.endAt === 'horikiri' ? '首都高・6号向島線（両国→堀切JCT）' : st.endAt === 'tatsumi' ? '首都高・9号深川線（箱崎→辰巳JCT）' : this.direction === 'east' ? (st.endAt === 'iriya' ? '首都高・東行き（調布→入谷・上野線）' : '首都高・東行き（調布→一之江）') : SEASON_NAMES[this.season], dest: st.endAt === 'mitsuzawa' ? K2_EXIT + 'JCT' : st.endAt === 'yokohama_kohoku' ? K7_EXIT + 'JCT' : st.endAt === 'daikoku_k5' ? K5_EXIT + 'JCT' : st.endAt === 'miyanoki_keiyo' ? KEIYODOURO_EXIT + 'JCT' : st.endAt === 'miyanoki' ? TOUKANTO_EXIT + 'JCT' : st.endAt === 'kisarazu_kaneda' ? AQUA_EXIT + 'IC' : st.endAt === 'kariba' ? K3_EXIT + 'JCT' : st.endAt === 'ishikawacho' ? K1_EXIT + 'JCT' : st.endAt === 'daishi' ? K6_EXIT + 'JCT' : st.endAt === 'saitama_minuma' ? S2_EXIT : st.endAt === 'nishiginza' ? YAESU_EXIT + 'JCT' : st.endAt === 'harumi' ? HARUMI_EXIT : st.endAt === 'keiyo' ? '京葉道路接続地点' : st.endAt === 'yono' ? OMIYA_EXIT + 'JCT' : st.endAt === 'kawaguchi' ? KAWAGUCHI_EXIT + 'JCT' : st.endAt === 'misato' ? MISATO_EXIT + 'JCT' : st.endAt === 'takaya' ? WANGAN_EAST_EXIT + 'JCT' : st.endAt === 'daikoku' ? WANGAN_DAIKOKU_EXIT + 'JCT' : st.endAt === 'ukishima' ? WANGAN_UKISHIMA_EXIT + 'JCT' : st.endAt === 'oi' ? WANGAN_EXIT + 'JCT' : st.endAt === 'yoga' ? '用賀' : st.endAt === 'togoshi' ? '戸越' : st.endAt === 'kumanocho_c2' ? C2NW_EXIT + 'JCT' : st.endAt === 'kumanocho' ? IKE_EXIT + 'JCT' : st.endAt === 'ariake' ? DAIBA_EXIT + 'JCT' : st.endAt === 'horikiri' ? MUKOJIMA_EXIT + 'JCT' : st.endAt === 'iriya' ? UENO_EXIT : st.endAt === 'tatsumi' ? FUKAGAWA_EXIT + 'JCT' : this.D.dest, km: st.totalKm, driveMin: st.driveMin, totalMin: (st.arriveMin || this.ctx.getMin()) - START_MIN, rests: st.rests, people: this.party.length, restLog: st.restLog, at: Date.now(), eco: this.ev.ecoResult(), tod: LDEvents.tod(st.arriveMin ?? this.ctx.getMin()), arrive: hhmm(st.arriveMin ?? this.ctx.getMin()) }; // 修正110・111
    addClear(rec); clearLD(); this.clearRec = rec;
    this.ctx.onClear(rec);
  }
  rescue(player) { const p = this.world.project(player.x, player.z, player.y); if (p.route) { const q = this.uenoPose(clamp(p.s, 10, edgeOf(p.route).len - 20), p.route); player.reset(q.x, q.z, q.yaw, q.y + 1); return; } const s = clamp(p.s, 10, this.world.ROUTE_LEN - 10), q = this.poseAtS(s); player.reset(q.x, q.z, q.yaw, q.y + 1); }
  // ---- セーブ（市街地のセーブとは別のキー） ----
  // 上野線走行中のセーブは旧形式（背骨前提）を壊さないよう、再開位置を背骨の江戸橋手前へ戻す（上野線上の位置は保存しない）
  savePos(player) { if (this.route) { const q = this.spineSafePose(); return { x: q.x, z: q.z, yaw: q.yaw, y: q.y + 1 }; } return { x: player.x, z: player.z, yaw: player.yaw, y: player.y }; }
  saveData(player) { return { v: 1, geo: 2, mode: 'longdrive', cfg: this.cfg, st: this.st, pos: player ? this.savePos(player) : null, min: this.ctx.getMin(), at: Date.now() }; }
  save(player) { return saveLD(this.saveData(player || this.ctx.player)); }
  saveNow() { return this.save(this.ctx.player); }
  // ---- ナビ（地図ボタン：路線全体と施設、目的地まで案内） ----
  makeNav() {
    const self = this;
    return {
      update() { }, clear() { }, close() { },
      drawMini(c, X, Z, k) { const d = self.world.dest; if (d) { c.fillStyle = '#ff4b3a'; c.beginPath(); c.arc(X(d.x), Z(d.z), 6 / k, 0, 7); c.fill(); } for (const f of self.world.fac) { const p = self.world.pos(f.s + 100, 60); c.fillStyle = f.type === 'MICHI' ? '#5fd35f' : '#4aa3ff'; c.fillRect(X(p[0]) - 4 / k, Z(p[2]) - 4 / k, 8 / k, 8 / k); } },
      open(MM) { const cv = self.ctx.$('mapC'); if (!cv) return; const r = cv.getBoundingClientRect(), dpr = devicePixelRatio; cv.width = r.width * dpr; cv.height = r.height * dpr; const c = cv.getContext('2d'), b = self.world.bb, sc = Math.min(cv.width / (b.x1 - b.x0), cv.height / (b.z1 - b.z0)) * 0.95, ox = (cv.width - (b.x1 - b.x0) * sc) / 2, oz = (cv.height - (b.z1 - b.z0) * sc) / 2, X = x => ox + (x - b.x0) * sc, Z = z => oz + (z - b.z0) * sc;
        c.fillStyle = '#1a2418'; c.fillRect(0, 0, cv.width, cv.height); c.strokeStyle = '#e8d8a8'; c.lineWidth = 4 * dpr; c.beginPath(); for (let s = 0; s <= self.world.ROUTE_LEN; s += 50) { const p = self.world.pos(s, 0); s ? c.lineTo(X(p[0]), Z(p[2])) : c.moveTo(X(p[0]), Z(p[2])); } c.stroke();
        c.font = `800 ${15 * dpr}px sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
        const lab = (x, z, t, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(x), Z(z), 6 * dpr, 0, 7); c.fill(); c.lineWidth = 4 * dpr; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(t, X(x) + 10 * dpr, Z(z)); c.fillStyle = '#fff'; c.fillText(t, X(x) + 10 * dpr, Z(z)); };
        const s0 = self.world.pos(self.dir > 0 ? 0 : self.world.ROUTE_LEN, 0); lab(s0[0], s0[2], self.world.startName() + '（出発）', '#ffb63a');
        for (const f of self.world.fac) { const p = self.world.pos(f.s, 0); lab(p[0], p[2], `${f.name}（${f.km}km）`, f.type === 'MICHI' ? '#5fd35f' : '#4aa3ff'); }
        const d = self.world.dest; lab(d.x, d.z, `${self.D.dest}（${Math.round(self.world.ROUTE_LEN * self.world.DIST_SCALE / 1000)}km）`, '#ff4b3a');
        const pl = self.ctx.player; c.fillStyle = '#ffb63a'; c.beginPath(); c.arc(X(pl.x), Z(pl.z), 9 * dpr, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.font = `700 ${13 * dpr}px sans-serif`; c.fillText(`目的地まで ${self.remainKm().toFixed(0)}km ／ 到着予想 ${hhmm(self.etaMin())}`, 12 * dpr, cv.height - 20 * dpr); }
    };
  }
  // ミニマップの下地（路線・施設）
  minimap() {
    const b = this.world.bb, S = 0.12, cv = document.createElement('canvas'); cv.width = Math.ceil((b.x1 - b.x0) * S); cv.height = Math.ceil((b.z1 - b.z0) * S);
    const c = cv.getContext('2d'), X = x => (x - b.x0) * S, Z = z => (z - b.z0) * S;
    c.fillStyle = this.season === 'winter' ? '#6f7680' : this.season === 'autumn' ? '#4a3a25' : '#2c3b27'; c.fillRect(0, 0, cv.width, cv.height);
    if (this.season === 'summer') { c.fillStyle = '#2d5a86'; for (let s = 1200; s < 7000; s += 60) { const z = this.world.zoneW(s, -1); if ((z.sea || 0) + (z.bay || 0) + (z.harbor || 0) < 0.3) continue; const p = this.world.pos(s, -300); c.beginPath(); c.arc(X(p[0]), Z(p[2]), 300 * S, 0, 7); c.fill(); } }
    c.strokeStyle = '#c9c4b5'; c.lineWidth = 21 * S + 2; c.lineCap = 'round'; c.beginPath(); for (let s = -150; s <= this.world.ROUTE_LEN + 60; s += 20) { const p = this.world.pos(s, 0); s > -150 ? c.lineTo(X(p[0]), Z(p[2])) : c.moveTo(X(p[0]), Z(p[2])); } c.stroke();
    c.fillStyle = '#9a9690'; for (const f of this.world.fac) { for (let lz = 0; lz < 220; lz += 10) { const p = this.world.pos(f.s + lz, 60); c.fillRect(X(p[0]) - 50 * S, Z(p[2]) - 50 * S, 100 * S, 100 * S); } }
    this.mm = { canvas: cv, x0: b.x0, z0: b.z0, s: S, labels: [...this.world.fac.map(f => { const p = this.world.pos(f.s + 100, 70); return [f.name, p[0], p[2]]; }), [this.D.dest, this.world.dest.x, this.world.dest.z], [this.world.startName(), this.world.pos(this.dir > 0 ? 0 : this.world.ROUTE_LEN, 0)[0], this.world.pos(this.dir > 0 ? 0 : this.world.ROUTE_LEN, 0)[2]]] };
  }
  // ---- 季節の演出（雪・花びら・湯けむり）：main の描画の最後に呼ぶ ----
  extraDraw(r, cam, T, M4, meshes) {
    const se = this.season;
    if (!this.fx) { this.fx = []; const R = rng(3); for (let i = 0; i < 160; i++) this.fx.push([R() * 60 - 30, R() * 24, R() * 60 - 30, R()]);
      const g = new GB(), col = se === 'winter' ? [1, 1, 1] : [1, 0.72, 0.84]; g.quadN([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 1], { c: col, mat: 5 }); g.quadN([-1, -1, 0], [-1, 1, 0], [1, 1, 0], [1, -1, 0], [0, 0, -1], { c: col, mat: 5 }); this.fxMesh = r.mesh(g.build()); }
    r.blend('alpha'); r.gl.depthMask(false);
    if (se === 'winter' || se === 'spring') { // 雪・桜の花びら（カメラの周りを回して使う）
      const fall = se === 'winter' ? 2.2 : 1.1, near = this.world.zoneW(this.sB ?? this.s ?? 0, 1);
      const amt = se === 'winter' ? 1 : Math.min(1, (near.sakura || 0) + (near.sakuraT || 0) + (near.town || 0) + (near.river || 0) * 0.5);
      if (amt > 0.05) { r.alpha(0.85 * amt);
        for (const [x0, y0, z0, ph] of this.fx) { const y = ((y0 - T * fall * (0.7 + ph * 0.6)) % 24 + 24) % 24, x = cam.p[0] + ((x0 + Math.sin(T * 0.7 + ph * 9) * 1.5 + 30 - cam.p[0] % 60 + 120) % 60) - 30, z = cam.p[2] + ((z0 + 30 - cam.p[2] % 60 + 120) % 60) - 30; const m = M4.trs(x, cam.p[1] - 8 + y, z, T * (1 + ph) + ph * 6, ph * 3, 0); const s = se === 'winter' ? 0.06 : 0.07; for (const k of [0, 1, 2]) { m[k] *= s; m[4 + k] *= s; m[8 + k] *= s; } r.draw(this.fxMesh, m); } }
    }
    for (const q of this.world.steam || []) { if (!q) continue; const dx = q[0] - cam.p[0], dz = q[2] - cam.p[2]; if (dx * dx + dz * dz > 250 * 250) continue;
      for (let k = 0; k < 5; k++) { const ph = (T * 0.15 + k / 5) % 1, s = 1.5 + ph * 5; r.alpha(0.45 * (1 - ph)); const m = M4.trs(q[0] + ph * 2, q[1] + ph * 9, q[2], Math.atan2(cam.p[0] - q[0], cam.p[2] - q[2]), 0, 0); for (const i of [0, 1, 2]) { m[i] *= s; m[4 + i] *= s; m[8 + i] *= s; } r.draw(meshes.puff, m); } }
    // 修正111：雨上がりの虹（進行方向の前方の景色として。手前の地形・木には隠れる）と、夏の入道雲の発達
    const fx = this.ev.fx(), s0 = this.sB ?? this.s ?? 0;
    if (fx.rainbow > 0.01) {
      if (!this.rbMesh) { const g = new GB(), cols = [[1, 0.25, 0.2], [1, 0.6, 0.15], [1, 0.95, 0.3], [0.35, 0.9, 0.35], [0.3, 0.6, 1], [0.35, 0.35, 0.9], [0.65, 0.35, 0.9]], N = 40;
        cols.forEach((c, i) => { const r0 = 1 - i * 0.018, r1 = r0 - 0.018; for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI, a1 = (k + 1) / N * Math.PI, P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r, 0];
          for (const sgn of [1, -1]) { const A = P(r0, a0), B = P(r0, a1), C = P(r1, a1), D = P(r1, a0); if (sgn > 0) g.quadN(A, B, C, D, [0, 0, 1], { c, mat: 24 }); else g.quadN(A, D, C, B, [0, 0, -1], { c, mat: 24 }); } } });
        this.rbMesh = r.mesh(g.build()); }
      const sa = Math.min(this.world.ROUTE_LEN + 300, s0 + 1300), at = this.world.at(sa), q = this.world.pos(sa, -120), m = M4.trs(q[0], at.y - 60, q[2], at.h, 0, 0);
      for (const i of [0, 1, 2]) { m[i] *= 650; m[4 + i] *= 650; m[8 + i] *= 650; }
      r.blend('alpha'); r.gl.depthMask(false); r.alpha(0.32 * fx.rainbow); r.draw(this.rbMesh, m); r.gl.depthMask(true); r.alpha(1); r.blend(null);
    }
    if (fx.cumulus > 0.01 && meshes.puff) {
      r.blend('alpha'); r.gl.depthMask(false);
      const base = this.world.pos(Math.min(this.world.ROUTE_LEN, s0 + 2200), 900), k = fx.cumulus, yaw = Math.atan2(cam.p[0] - base[0], cam.p[2] - base[2]);
      for (let i = 0; i < 7; i++) { const h = (i < 3 ? 120 : i < 5 ? 260 : 400) * (0.35 + 0.65 * k), sx = (i % 3 - 1) * 170 * (i < 5 ? 1 : 0.5), sc = (i < 3 ? 230 : i < 5 ? 200 : 160) * (0.5 + 0.5 * k);
        const m = M4.trs(base[0] + Math.cos(yaw) * sx, base[1] + 80 + h, base[2] - Math.sin(yaw) * sx, yaw, 0, 0); for (const j of [0, 1, 2]) { m[j] *= sc; m[4 + j] *= sc; m[8 + j] *= sc; } r.alpha(0.95 * Math.min(1, k * 1.5)); r.draw(meshes.puff, m); }
      r.gl.depthMask(true); r.alpha(1); r.blend(null);
    }
  }
}
export function passengerLabel(ch) { const a = (AGE_OPTS.find(q => q[0] === ch.age) || [0, ''])[1].replace('（約9歳）', ''); return ch.age === 'child' ? (ch.sex ? '女の子' : '男の子') : `${a}${ch.sex ? '女性' : '男性'}`; }
export function outfitName(id) { return (OUTFIT_OPTS.find(o => o[0] === id) || [0, id])[1]; }
export function seatName(id) { return (SEAT_OPTS.find(o => o[0] === id) || [0, id])[1]; }
export { FAC_KM, SEASONS };
