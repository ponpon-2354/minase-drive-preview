// 長距離ドライブモード：専用マップ（季節ごとに別の道路・地形・景観・休憩施設・目的地）
// 市街地散策モードの City とは独立したデータ。チャンク管理・当たり判定・壁の処理は City の仕組みをそのまま使う
//
// 距離と時間の約束（第5章）：ゲーム内の時間は現実の32倍（現実45分＝ゲーム内24時間）。
// 道路の実距離も 1/32 に縮めて作り、表示する距離は「実距離×32」。時速80kmで走ると表示上も時速80kmで、
// 本線12,500m（表示400km）を5時間（現実9分22秒）で走り切り、09:00出発なら14:00に着く。
import { GB } from './geo.js?v=0.9.20';
import { L, FONT, DYN_COURSE } from './textures.js?v=0.9.20';
import { City, CH } from './city.js?v=0.9.20';
import { rng, clamp, lerp } from './math.js?v=0.9.20';
import { Route, projectMulti, makeRouteState } from './route.js?v=0.9.20';
import { groundAt, buildGround, farGround, wetAt, trenchAt, HOLE_U } from './shuto_ground.js?v=0.9.20';
import { buildC1, reservedC1 } from './shuto_c1.js?v=0.9.20';
import { buildArakawa, reservedArakawa } from './shuto_arakawa.js?v=0.9.20';
import { buildShibuya, reservedShibuya } from './shuto_shibuya.js?v=0.9.20';
import { buildWest, reservedWest, forkOpen } from './shuto_west.js?v=0.9.20';
import { buildRyogoku, reservedRyogoku, openRail } from './shuto_ryogoku.js?v=0.9.20';
import { headingAt } from './shuto_line.js?v=0.9.20';
import { buildJct, curveChevrons, jctMidS, closedBranches } from './shuto_jct.js?v=0.9.20';
import { mainPiers, drawPier } from './shuto_pier.js?v=0.9.20';
import { buildToll, plazaEdge, tollMarked } from './shuto_toll.js?v=0.9.20';
import { buildTakaido } from './shuto_takaido.js?v=0.9.20';
import { buildS6, rampGap } from './shuto_s6.js?v=0.9.20';
import { buildTown } from './shuto_town.js?v=0.9.20';
import { buildDeco, takaidoOpen, wallH as wallH0 } from './shuto_deco.js?v=0.9.20';
import { buildStreet, rampBlocked } from './shuto_street.js?v=0.9.20';
import { buildHakozaki, inHakozaki } from './shuto_hako.js?v=0.9.20';
import { MODELS, pickColor, isCommercial, plateClass } from './carmodels.js?v=0.9.20';
import { buildInfill } from './shuto_infill.js?v=0.9.20';
import { PLATEAU_CHUO } from './plateau_chuo.js?v=0.9.20';
import { PLATEAU_MINATO } from './plateau_minato.js?v=0.9.20';
import { PLATEAU_SHIBUYA } from './plateau_shibuya.js?v=0.9.20';
import { PLATEAU_SUGINAMI } from './plateau_suginami.js?v=0.9.20';
import { PLATEAU_EDOGAWA } from './plateau_edogawa.js?v=0.9.20';
import { PLATEAU_KOTO } from './plateau_koto.js?v=0.9.20';
import { PLATEAU_SUMIDA } from './plateau_sumida.js?v=0.9.20';
import { PLATEAU_MITAKA } from './plateau_mitaka.js?v=0.9.20';
import { PLATEAU_CHOFU } from './plateau_chofu.js?v=0.9.20';
import { PLATEAU_FUKAGAWA_KOTO } from './plateau_fukagawa_koto.js?v=0.9.20';
import { PLATEAU_DAIBA_MINATO } from './plateau_daiba_minato.js?v=0.9.20';
import { PLATEAU_WANGAN_KOTO } from './plateau_wangan_koto.js?v=0.9.20';
import { PLATEAU_WANGAN_MINATO } from './plateau_wangan_minato.js?v=0.9.20';
import { PLATEAU_WANGAN_SHINAGAWA } from './plateau_wangan_shinagawa.js?v=0.9.20';
import { PLATEAU_WANGAN_OTA } from './plateau_wangan_ota.js?v=0.9.20';
import { PLATEAU_HANEDA_MINATO } from './plateau_haneda_minato.js?v=0.9.20';
import { PLATEAU_HANEDA_SHINAGAWA } from './plateau_haneda_shinagawa.js?v=0.9.20';
import { PLATEAU_HANEDA_SOUTH_SHINAGAWA } from './plateau_haneda_south_shinagawa.js?v=0.9.20';
import { PLATEAU_HANEDA_SOUTH_OTA } from './plateau_haneda_south_ota.js?v=0.9.20';
import { PLATEAU_C1N_CHIYODA } from './plateau_c1n_chiyoda.js?v=0.9.20';
import { PLATEAU_C1N_CHUO } from './plateau_c1n_chuo.js?v=0.9.20';
import { PLATEAU_C1N_MINATO } from './plateau_c1n_minato.js?v=0.9.20';
import { PLATEAU_C2E_ITABASHI } from './plateau_c2e_itabashi.js?v=0.9.20';
import { PLATEAU_C2E_KITA } from './plateau_c2e_kita.js?v=0.9.20';
import { PLATEAU_C2E_ARAKAWA } from './plateau_c2e_arakawa.js?v=0.9.20';
import { PLATEAU_C2E_ADACHI } from './plateau_c2e_adachi.js?v=0.9.20';
import { PLATEAU_C2E_KATSUSHIKA } from './plateau_c2e_katsushika.js?v=0.9.20';
import { PLATEAU_C2NW_SHINJUKU } from './plateau_c2nw_shinjuku.js?v=0.9.20';
import { PLATEAU_C2NW_NAKANO } from './plateau_c2nw_nakano.js?v=0.9.20';
import { PLATEAU_C2NW_TOSHIMA } from './plateau_c2nw_toshima.js?v=0.9.20';
import { PLATEAU_C2NW_ITABASHI } from './plateau_c2nw_itabashi.js?v=0.9.20';
import { PLATEAU_C2NW_SHIBUYA } from './plateau_c2nw_shibuya.js?v=0.9.20';
import { PLATEAU_C2S_SHIBUYA } from './plateau_c2s_shibuya.js?v=0.9.20';
import { PLATEAU_C2S_MEGURO } from './plateau_c2s_meguro.js?v=0.9.20';
import { PLATEAU_C2S_SHINAGAWA } from './plateau_c2s_shinagawa.js?v=0.9.20';
import { PLATEAU_MEGURO_MINATO } from './plateau_meguro_minato.js?v=0.9.20';
import { PLATEAU_MEGURO_SHINAGAWA } from './plateau_meguro_shinagawa.js?v=0.9.20';
import { PLATEAU_MEGURO_MEGURO } from './plateau_meguro_meguro.js?v=0.9.20';
import { PLATEAU_SHINJUKU4_CHIYODA } from './plateau_shinjuku4_chiyoda.js?v=0.9.20';
import { PLATEAU_SHINJUKU4_MINATO } from './plateau_shinjuku4_minato.js?v=0.9.20';
import { PLATEAU_SHINJUKU4_SHINJUKU } from './plateau_shinjuku4_shinjuku.js?v=0.9.20';
import { PLATEAU_YAESU_CHIYODA } from './plateau_yaesu_chiyoda.js?v=0.9.20';
import { PLATEAU_KK_CHIYODA } from './plateau_kk_chiyoda.js?v=0.9.20';
import { PLATEAU_KK_CHUO } from './plateau_kk_chuo.js?v=0.9.20';
import { PLATEAU_YOGA_SETAGAYA } from './plateau_yoga_setagaya.js?v=0.9.20';
import { PLATEAU_YOGA_SHIBUYA } from './plateau_yoga_shibuya.js?v=0.9.20';
import { PLATEAU_OMIYA_TODA } from './plateau_omiya_toda.js?v=0.9.20';
import { PLATEAU_OMIYA_SAITAMA } from './plateau_omiya_saitama.js?v=0.9.20';
import { PLATEAU_S2_SAITAMA } from './plateau_s2_saitama.js?v=0.9.20';
import { PLATEAU_YOKOHANE_KAWASAKI } from './plateau_yokohane_kawasaki.js?v=0.9.20';
import { PLATEAU_YOKOHANE_YOKOHAMA } from './plateau_yokohane_yokohama.js?v=0.9.20';
import { PLATEAU_WANGAN_KAWASAKI } from './plateau_wangan_kawasaki.js?v=0.9.20';
import { PLATEAU_WANGAN_YOKOHAMA } from './plateau_wangan_yokohama.js?v=0.9.20';
import { PLATEAU_K6_KAWASAKI } from './plateau_k6_kawasaki.js?v=0.9.20';
import { PLATEAU_K3_YOKOHAMA } from './plateau_k3_yokohama.js?v=0.9.20';
import { PLATEAU_K5_YOKOHAMA } from './plateau_k5_yokohama.js?v=0.9.20';
import { PLATEAU_AQUA_KISARAZU } from './plateau_aqua_kisarazu.js?v=0.9.20';
import { PLATEAU_K7_YOKOHAMA } from './plateau_k7_yokohama.js?v=0.9.20';
import { PLATEAU_K2_YOKOHAMA } from './plateau_k2_yokohama.js?v=0.9.20';
import { PLATEAU_BUNKI_OTA } from './plateau_bunki_ota.js?v=0.9.20';
import { PLATEAU_IKE_CHIYODA } from './plateau_ike_chiyoda.js?v=0.9.20';
import { PLATEAU_IKE_SHINJUKU } from './plateau_ike_shinjuku.js?v=0.9.20';
import { PLATEAU_IKE_BUNKYO } from './plateau_ike_bunkyo.js?v=0.9.20';
import { PLATEAU_IKE_TOSHIMA } from './plateau_ike_toshima.js?v=0.9.20';
import { PLATEAU_IKE_ITABASHI } from './plateau_ike_itabashi.js?v=0.9.20';
import { PLATEAU_IKE_KITA } from './plateau_ike_kita.js?v=0.9.20';
import { PLATEAU_IKN_ITABASHI } from './plateau_ikn_itabashi.js?v=0.9.20';
import { PLATEAU_IKN_TODA } from './plateau_ikn_toda.js?v=0.9.20';
import { PLATEAU_MUKO_SUMIDA } from './plateau_muko_sumida.js?v=0.9.20';
import { PLATEAU_MUKO_TAITO } from './plateau_muko_taito.js?v=0.9.20';
import { PLATEAU_MUKO_ARAKAWA } from './plateau_muko_arakawa.js?v=0.9.20';
import { PLATEAU_UENO_TAITO } from './plateau_ueno_taito.js?v=0.9.20';
import { PLATEAU_UENO_CHIYODA } from './plateau_ueno_chiyoda.js?v=0.9.20';
import { PLATEAU_UENO_CHUO } from './plateau_ueno_chuo.js?v=0.9.20';
import { PLATEAU_MISATO_ADACHI } from './plateau_misato_adachi.js?v=0.9.20';
import { PLATEAU_MISATO_YASHIO } from './plateau_misato_yashio.js?v=0.9.20';
import { PLATEAU_MISATO_MISATO } from './plateau_misato_misato.js?v=0.9.20';
import { PLATEAU_KAWAGUCHI_ADACHI } from './plateau_kawaguchi_adachi.js?v=0.9.20';
import { PLATEAU_KAWAGUCHI_KAWAGUCHI } from './plateau_kawaguchi_kawaguchi.js?v=0.9.20';
import { PLATEAU_HARUMI_KOTO } from './plateau_harumi_koto.js?v=0.9.20';
import { PLATEAU_C2KASAI_KATSUSHIKA } from './plateau_c2kasai_katsushika.js?v=0.9.20';
import { PLATEAU_C2KASAI_EDOGAWA } from './plateau_c2kasai_edogawa.js?v=0.9.20';
import { PLATEAU_KEIYO_EDOGAWA } from './plateau_keiyo_edogawa.js?v=0.9.20';
import { PLATEAU_KEIYODOURO_EDOGAWA } from './plateau_keiyodouro_edogawa.js?v=0.9.20';
import { inRealSection } from './plateau_sections.js?v=0.9.20';
import { drawPlateauLod2, resetPlateauChunkInfo } from './plateau_draw_lod2.js?v=0.9.20';
import { buildMukojimaRoute, drawMukojima, mukojimaGround, MUKOJIMA_EDGE_ID, MUKOJIMA_SPEED, MUKOJIMA_NAME, MUKOJIMA_JOIN_S, MUKOJIMA_LEN } from './mukojima_edge.js?v=0.9.20';
import { buildHanedaRoute, drawHaneda, hanedaGround, HANEDA_EDGE_ID, HANEDA_SPEED, HANEDA_NAME, HANEDA_JOIN_S, HANEDA_LEN } from './haneda_edge.js?v=0.9.20';
import { buildDaibaRoute, drawDaiba, daibaGround, DAIBA_EDGE_ID, DAIBA_SPEED, DAIBA_NAME, DAIBA_JOIN_S, DAIBA_LEN } from './daiba_edge.js?v=0.9.20';
import { buildC1NorthRoute, drawC1North, c1northGround, C1N_EDGE_ID, C1N_SPEED, C1N_NAME, C1N_LEN, C1N_JOIN_T, C1N_JOIN_E } from './c1north_edge.js?v=0.9.20';
import { buildYogaRoute, drawYoga, yogaGround, YOGA_EDGE_ID, YOGA_SPEED, YOGA_NAME, YOGA_LEN, YOGA_JOIN_S } from './yoga_edge.js?v=0.9.20';
import { buildMeguroRoute, drawMeguro, meguroGround, MEG_EDGE_ID, MEG_SPEED, MEG_NAME, MEG_LEN, MEG_JOIN_S } from './meguro_edge.js?v=0.9.20';
import { buildIkebukuroRoute, drawIkebukuro, drawIkebukuroSigns, ikebukuroGround, IKE_EDGE_ID, IKE_SPEED, IKE_NAME, IKE_LEN } from './ikebukuro_edge.js?v=0.9.20';
import { buildC2NWRoute, drawC2NW, c2nwGround, C2NW_EDGE_ID, C2NW_SPEED, C2NW_NAME, C2NW_LEN, C2NW_JOIN_S } from './c2nw_edge.js?v=0.9.20';
import { buildC2EastRoute, drawC2East, c2eGround, C2E_EDGE_ID, C2E_SPEED, C2E_NAME, C2E_LEN } from './c2e_edge.js?v=0.9.20';
import { buildC2SRoute, drawC2S, c2sGround, C2S_EDGE_ID, C2S_SPEED, C2S_NAME, C2S_LEN, C2S_JOIN_S } from './c2s_edge.js?v=0.9.20';
import { buildMisatoRoute, drawMisato, drawMisatoSigns, misatoGround, MISATO_EDGE_ID, MISATO_NAME, MISATO_LEN, MISATO_KAHEI_S } from './misato_edge.js?v=0.9.20';
import { buildKawaguchiRoute, drawKawaguchi, drawKawaguchiSigns, kawaguchiGround, KAWAGUCHI_EDGE_ID, KAWAGUCHI_NAME, KAWAGUCHI_LEN, KAWAGUCHI_KAGA_S } from './kawaguchi_edge.js?v=0.9.20';
import { buildIkebukuroNorthRoute, drawIkebukuroNorth, drawIkebukuroNorthSigns, ikebukuroNorthGround, IKE_NORTH_EDGE_ID, IKE_NORTH_NAME, IKE_NORTH_SPEED, IKE_NORTH_LEN } from './ikebukuro_north_edge.js?v=0.9.20';
import { buildOmiyaRoute, drawOmiya, omiyaGround, OMIYA_EDGE_ID, OMIYA_NAME, OMIYA_SPEED, OMIYA_LEN } from './omiya_edge.js?v=0.9.20';
import { buildS2Route, drawS2, drawS2Signs, s2Ground, S2_EDGE_ID, S2_NAME, S2_SPEED, S2_LEN } from './s2_edge.js?v=0.9.20';
import { buildAquaRoute, drawAqua, drawAquaSigns, aquaGround, AQUA_EDGE_ID, AQUA_NAME, AQUA_SPEED, AQUA_LEN, AQUA_JOIN_S } from './aqua_edge.js?v=0.9.20';
import { buildK1Route, drawK1, drawK1Signs, k1Ground, K1_EDGE_ID, K1_NAME, K1_LEN, K1_SLOW_S } from './k1_edge.js?v=0.9.20';
import { buildK3Route, drawK3, drawK3Signs, k3Ground, K3_EDGE_ID, K3_NAME, K3_LEN, K3_SLOW_E } from './k3_edge.js?v=0.9.20';
import { buildRampERoute, drawRampE, ishikawachoRampGround, RAMPE_LEN, K3_RAMP_SPEED, ISHIKAWACHO_RAMP_NAME } from './ishikawacho_ramp_edge.js?v=0.9.20';
import { RAMPE_GORE_S } from './ishikawacho_ramp_center.js?v=0.9.20';
import { buildRampCRoute, buildRampDRoute, drawRampC, drawRampD, daishiRampGround, RAMPC_LEN, RAMPD_LEN, DAISHI_RAMP_SPEED, DAISHI_RAMP_NAME } from './daishi_ramp_edge.js?v=0.9.20';
import { buildK5Route, drawK5, drawK5Signs, k5Ground, K5_EDGE_ID, K5_NAME, K5_SPEED, K5_GORE_S, K5_LEN } from './k5_edge.js?v=0.9.20';
import { buildK5RampERoute, buildK5RampFRoute, buildK5RampGRoute, buildK5RampHRoute, buildK5RampIRoute, buildK5RampJRoute, buildK5RampKRoute, drawK5RampE, drawK5RampF, drawK5RampG, drawK5RampH, drawK5RampI, drawK5RampJ, drawK5RampK, k5RampGround, K5RE_LEN, K5RF_LEN, K5RG_LEN, K5RH_LEN, K5RI_LEN, K5RJ_LEN, K5RK_LEN, K5_RAMP_SPEED, K5_RAMP_NAME, K5_DAIKOKU_RAMP_NAME } from './k5_ramp_edge.js?v=0.9.20';
import { buildK7Route, drawK7, drawK7Signs, k7Ground, K7_EDGE_ID, K7_NAME, K7_SPEED, K7_GORE_L_S, K7_GORE_M_S, K7_LEN } from './k7_edge.js?v=0.9.20';
import { buildK2Route, drawK2, drawK2Signs, k2Ground, K2_EDGE_ID, K2_NAME, K2_SPEED } from './k2_edge.js?v=0.9.20';
import { buildK2RampPRoute, buildK2RampQRoute, buildK2RampRRoute, drawK2RampP, drawK2RampQ, drawK2RampR, k2RampGround, K2_RAMP_NAME, K2_RAMP_SPEED, K2RP_LEN, K2RQ_LEN, K2RR_LEN } from './k2_ramp_edge.js?v=0.9.20';
import { K2_GORE_P_S, K2_GORE_QR_S } from './k2_ramp_center.js?v=0.9.20';
import { buildK7RampLRoute, buildK7RampM1Route, buildK7RampM2Route, buildK7RampNRoute, buildK7RampORoute, drawK7RampL, drawK7RampM1, drawK7RampM2, drawK7RampN, drawK7RampO, k7RampGround, K7RL_LEN, K7RM1_LEN, K7RM2_LEN, K7RN_LEN, K7RO_LEN, K7_RAMP_SPEED, K7_RAMP_NAME } from './k7_ramp_edge.js?v=0.9.20';
import { buildK6Route, drawK6, drawK6Signs, k6Ground, K6_EDGE_ID, K6_NAME, K6_SPEED, K6_LEN, K6_JOIN_S } from './k6_edge.js?v=0.9.20';
import { buildShinjuku4Route, drawShinjuku4, drawShinjuku4Signs, shinjuku4Ground, SHINJUKU4_EDGE_ID, SHINJUKU4_SPEED, SHINJUKU4_NAME, SHINJUKU4_LEN, SHINJUKU4_JOIN_W} from './shinjuku4_edge.js?v=0.9.20';
import { buildKeiyodouroRoute, drawKeiyodouro, keiyodouroGround, drawKeiyodouroSigns, KEIYODOURO_EDGE_ID, KEIYODOURO_NAME, KEIYODOURO_SPEED, KEIYODOURO_FAST_S, KEIYODOURO_FAST_E } from './keiyodouro_edge.js?v=0.9.20';
import { buildToukantoRoute, drawToukanto, drawToukantoSigns, toukantoGround, TOUKANTO_EDGE_ID, TOUKANTO_NAME, TOUKANTO_SPEED, TOUKANTO_LEN } from './toukanto_edge.js?v=0.9.20';
import { WANGAN_EAST_LEN, WANGAN_EAST_EDGE_ID, WANGAN_EAST_NAME, WANGAN_EAST_SLOW_S, WANGAN_EAST_SPEED1, WANGAN_EAST_SPEED2, wanganEastGround, buildWanganEastRoute, drawWanganEast } from './wangan_east_edge.js?v=0.9.20';
import { buildRampARoute, buildRampBRoute, drawRampA, drawRampB, drawKomatsugawaSigns, rampGround, RAMPA_LEN, RAMPB_LEN, RAMP_SPEED, RAMP_NAME } from './komatsugawa_ramp_edge.js?v=0.9.20';
import { buildYaesuRoute, drawYaesu, drawYaesuSigns, yaesuGround, YAESU_EDGE_ID, YAESU_SPEED, YAESU_NAME, YAESU_LEN } from './yaesu_edge.js?v=0.9.20';
import { buildKKRoute, drawKK, drawKKSigns, kkGround, KK_EDGE_ID, KK_SPEED, KK_NAME, KK_LEN, KK_JOIN_S } from './kk_edge.js?v=0.9.20';
import { buildHanedaSouthRoute, drawHanedaSouth, hanedaSouthGround, HANEDA_SOUTH_EDGE_ID, HANEDA_SOUTH_SPEED, HANEDA_SOUTH_NAME, HANEDA_SOUTH_LEN } from './haneda_south_edge.js?v=0.9.20';
import { buildWanganBunkiRoute, drawWanganBunki, drawWanganBunkiSigns, bunkiGround, BUNKI_EDGE_ID, BUNKI_SPEED, BUNKI_LEN, BUNKI_TOKAI_S } from './wangan_bunki_edge.js?v=0.9.20';
import { buildYashioRampRoute, drawYashioRamp, yashioRampGround, YASHIO_SPEED, YASHIO_NAME, YASHIO_LEN } from './yashio_ramp_edge.js?v=0.9.20';
import { buildHarumiInEastRoute, buildHarumiInWestRoute, buildHarumiOutEastRoute, buildHarumiOutWestRoute, drawHarumiInEast, drawHarumiInWest, drawHarumiOutEast, drawHarumiOutWest, drawHarumiJctSigns, harumiRampGround, HIN_E_LEN, HIN_W_LEN, HOUT_E_LEN, HOUT_W_LEN, HARUMI_RAMP_SPEED, HARUMI_RAMP_NAME } from './harumi_ramp_edge.js?v=0.9.20';
import { buildHarumiRoute, drawHarumi, harumiGround, HARUMI_EDGE_ID, HARUMI_SPEED, HARUMI_NAME } from './harumi_edge.js?v=0.9.20';
import { buildKeiyoRoute, drawKeiyo, drawKeiyoSigns, keiyoGround, KEIYO_EDGE_ID, KEIYO_SPEED, KEIYO_NAME, KEIYO_LEN } from './keiyo_edge.js?v=0.9.20';
import { buildC2KasaiRoute, drawC2Kasai, drawC2KasaiSigns, c2kGround, C2K_EDGE_ID, C2K_LEN, C2K_SPEED, C2K_NAME } from './c2kasai_edge.js?v=0.9.20';
import { buildWanganRoute, drawWangan, wanganGround, WANGAN_EDGE_ID, WANGAN_SPEED, WANGAN_NAME, WANGAN_LEN, WANGAN_OI_S, WANGAN_WEST_SPEED } from './wangan_edge.js?v=0.9.20';
import { buildFukagawaRoute, drawFukagawa, fukagawaGround, FUKAGAWA_EDGE_ID, FUKAGAWA_SPEED, FUKAGAWA_NAME, FUKAGAWA_JOIN_S, FUKAGAWA_LEN } from './fukagawa_edge.js?v=0.9.20';
import { buildUenoRoute, drawUeno, uenoGround, UENO_EDGE_ID, UENO_SPEED, UENO_NAME, UENO_JOIN_S } from './ueno_edge.js?v=0.9.20';
// R5W-3：PLATEAU データ配列 → エリア名（app/<エリア名>/appearance.json のフォルダ名＝データファイルのベース名）
const PLATEAU_AREA = new Map([
  [PLATEAU_CHUO, 'plateau_chuo'],
  [PLATEAU_MINATO, 'plateau_minato'],
  [PLATEAU_SHIBUYA, 'plateau_shibuya'],
  [PLATEAU_SUGINAMI, 'plateau_suginami'],
  [PLATEAU_EDOGAWA, 'plateau_edogawa'],
  [PLATEAU_KOTO, 'plateau_koto'],
  [PLATEAU_SUMIDA, 'plateau_sumida'],
  [PLATEAU_MITAKA, 'plateau_mitaka'],
  [PLATEAU_CHOFU, 'plateau_chofu'],
  [PLATEAU_FUKAGAWA_KOTO, 'plateau_fukagawa_koto'],
  [PLATEAU_DAIBA_MINATO, 'plateau_daiba_minato'],
  [PLATEAU_WANGAN_KOTO, 'plateau_wangan_koto'],
  [PLATEAU_WANGAN_MINATO, 'plateau_wangan_minato'],
  [PLATEAU_WANGAN_SHINAGAWA, 'plateau_wangan_shinagawa'],
  [PLATEAU_WANGAN_OTA, 'plateau_wangan_ota'],
  [PLATEAU_HANEDA_MINATO, 'plateau_haneda_minato'],
  [PLATEAU_HANEDA_SHINAGAWA, 'plateau_haneda_shinagawa'],
  [PLATEAU_HANEDA_SOUTH_SHINAGAWA, 'plateau_haneda_south_shinagawa'],
  [PLATEAU_HANEDA_SOUTH_OTA, 'plateau_haneda_south_ota'],
  [PLATEAU_C1N_CHIYODA, 'plateau_c1n_chiyoda'],
  [PLATEAU_C1N_CHUO, 'plateau_c1n_chuo'],
  [PLATEAU_C1N_MINATO, 'plateau_c1n_minato'],
  [PLATEAU_C2E_ITABASHI, 'plateau_c2e_itabashi'],
  [PLATEAU_C2E_KITA, 'plateau_c2e_kita'],
  [PLATEAU_C2E_ARAKAWA, 'plateau_c2e_arakawa'],
  [PLATEAU_C2E_ADACHI, 'plateau_c2e_adachi'],
  [PLATEAU_C2E_KATSUSHIKA, 'plateau_c2e_katsushika'],
  [PLATEAU_C2NW_SHINJUKU, 'plateau_c2nw_shinjuku'],
  [PLATEAU_C2NW_NAKANO, 'plateau_c2nw_nakano'],
  [PLATEAU_C2NW_TOSHIMA, 'plateau_c2nw_toshima'],
  [PLATEAU_C2NW_ITABASHI, 'plateau_c2nw_itabashi'],
  [PLATEAU_C2NW_SHIBUYA, 'plateau_c2nw_shibuya'],
  [PLATEAU_C2S_SHIBUYA, 'plateau_c2s_shibuya'],
  [PLATEAU_C2S_MEGURO, 'plateau_c2s_meguro'],
  [PLATEAU_C2S_SHINAGAWA, 'plateau_c2s_shinagawa'],
  [PLATEAU_MEGURO_MINATO, 'plateau_meguro_minato'],
  [PLATEAU_MEGURO_SHINAGAWA, 'plateau_meguro_shinagawa'],
  [PLATEAU_MEGURO_MEGURO, 'plateau_meguro_meguro'],
  [PLATEAU_SHINJUKU4_CHIYODA, 'plateau_shinjuku4_chiyoda'],
  [PLATEAU_SHINJUKU4_MINATO, 'plateau_shinjuku4_minato'],
  [PLATEAU_SHINJUKU4_SHINJUKU, 'plateau_shinjuku4_shinjuku'],
  [PLATEAU_YAESU_CHIYODA, 'plateau_yaesu_chiyoda'],
  [PLATEAU_KK_CHIYODA, 'plateau_kk_chiyoda'],
  [PLATEAU_KK_CHUO, 'plateau_kk_chuo'],
  [PLATEAU_YOGA_SETAGAYA, 'plateau_yoga_setagaya'],
  [PLATEAU_YOGA_SHIBUYA, 'plateau_yoga_shibuya'],
  [PLATEAU_OMIYA_TODA, 'plateau_omiya_toda'],
  [PLATEAU_OMIYA_SAITAMA, 'plateau_omiya_saitama'],
  [PLATEAU_S2_SAITAMA, 'plateau_s2_saitama'],
  [PLATEAU_YOKOHANE_KAWASAKI, 'plateau_yokohane_kawasaki'],
  [PLATEAU_YOKOHANE_YOKOHAMA, 'plateau_yokohane_yokohama'],
  [PLATEAU_WANGAN_KAWASAKI, 'plateau_wangan_kawasaki'],
  [PLATEAU_WANGAN_YOKOHAMA, 'plateau_wangan_yokohama'],
  [PLATEAU_K6_KAWASAKI, 'plateau_k6_kawasaki'],
  [PLATEAU_K3_YOKOHAMA, 'plateau_k3_yokohama'],
  [PLATEAU_K5_YOKOHAMA, 'plateau_k5_yokohama'],
  [PLATEAU_AQUA_KISARAZU, 'plateau_aqua_kisarazu'],
  [PLATEAU_K7_YOKOHAMA, 'plateau_k7_yokohama'],
  [PLATEAU_K2_YOKOHAMA, 'plateau_k2_yokohama'],
  [PLATEAU_BUNKI_OTA, 'plateau_bunki_ota'],
  [PLATEAU_IKE_CHIYODA, 'plateau_ike_chiyoda'],
  [PLATEAU_IKE_SHINJUKU, 'plateau_ike_shinjuku'],
  [PLATEAU_IKE_BUNKYO, 'plateau_ike_bunkyo'],
  [PLATEAU_IKE_TOSHIMA, 'plateau_ike_toshima'],
  [PLATEAU_IKE_ITABASHI, 'plateau_ike_itabashi'],
  [PLATEAU_IKE_KITA, 'plateau_ike_kita'],
  [PLATEAU_IKN_ITABASHI, 'plateau_ikn_itabashi'],
  [PLATEAU_IKN_TODA, 'plateau_ikn_toda'],
  [PLATEAU_MUKO_SUMIDA, 'plateau_muko_sumida'],
  [PLATEAU_MUKO_TAITO, 'plateau_muko_taito'],
  [PLATEAU_MUKO_ARAKAWA, 'plateau_muko_arakawa'],
  [PLATEAU_UENO_TAITO, 'plateau_ueno_taito'],
  [PLATEAU_UENO_CHIYODA, 'plateau_ueno_chiyoda'],
  [PLATEAU_UENO_CHUO, 'plateau_ueno_chuo'],
  [PLATEAU_MISATO_ADACHI, 'plateau_misato_adachi'],
  [PLATEAU_MISATO_YASHIO, 'plateau_misato_yashio'],
  [PLATEAU_MISATO_MISATO, 'plateau_misato_misato'],
  [PLATEAU_KAWAGUCHI_ADACHI, 'plateau_kawaguchi_adachi'],
  [PLATEAU_KAWAGUCHI_KAWAGUCHI, 'plateau_kawaguchi_kawaguchi'],
  [PLATEAU_HARUMI_KOTO, 'plateau_harumi_koto'],
  [PLATEAU_C2KASAI_KATSUSHIKA, 'plateau_c2kasai_katsushika'],
  [PLATEAU_C2KASAI_EDOGAWA, 'plateau_c2kasai_edogawa'],
  [PLATEAU_KEIYO_EDOGAWA, 'plateau_keiyo_edogawa'],
  [PLATEAU_KEIYODOURO_EDOGAWA, 'plateau_keiyodouro_edogawa'],
]);


export const DIST_SCALE = 32, TIME_SCALE = 32; // 通常コース。首都高のみ SEASONS.shutoko.distScale を使用
export const ROUTE_LEN = 12500;   // 出発点 s=0 から目的地の駐車場入口まで（表示400km）
const S_START = -150, S_END = ROUTE_LEN + 100, STEP = 2;
// 休憩施設（表示km：110km・200km・290km）。時速80kmなら出発から1時間23分・2時間30分・3時間38分（どれも4時間より前）
export const FAC_KM = [['pa', 'PA', 110], ['sa', 'SA', 200], ['michi', 'MICHI', 290]];
export const ambienceSeason = season => season === 'shutoko' ? 'spring' : season;
// 道路の横断面（u は進行方向の左が正）：中央分離帯 |u|<0.45、上り（進行方向）は追越車線 u=2.6・走行車線 u=6.1、路肩〜7.85〜9.9、ガードレール 9.95
export const LANE_U = [6.1, 2.6], EDGE_U = 9.9, ROAD_HW = 10.5;

export const SEASONS = {
  spring: {
    name: '春', dest: '桜ヶ丘城', destLot: '桜ヶ丘城公園 駐車場', weather: 'clear', fac: ['花見坂PA', '桜川SA', '道の駅 はなさき'],
    grass: [0.55, 0.78, 0.38], far: [0.45, 0.62, 0.42], tree: 'sakura',
    curves: [[300, 900, 12], [1300, 2100, -18], [2400, 3000, 10], [4000, 4700, -15], [5200, 5800, 20], [7000, 7800, -25], [8150, 8750, 15], [9700, 10500, -20], [11000, 11800, 14], [12100, 12450, -8]],
    elev: [[-150, 0], [2000, 4], [2700, 6], [2850, 6], [4000, 10], [6250, 14], [7600, 30], [8150, 55], [8650, 42], [9062, 42], [10500, 32], [11800, 38], [12650, 40]],
    zones: [[-150, 1400, 'farm', 'farm'], [1400, 2650, 'river', 'farm'], [2650, 2950, 'valley', 'valley'], [2950, 3950, 'farm', 'farm'], [3950, 5300, 'sakura', 'sakura'], [5300, 6900, 'hills', 'farm'], [6900, 7500, 'sakuraT', 'sakuraT'], [7500, 7900, 'hills', 'hills'], [7900, 8400, 'mount', 'mount'], [8400, 10300, 'hills', 'farm'], [10300, 12700, 'town', 'town']],
    tunnels: [[8000, 8300, '桜峠トンネル']], bridges: [[2730, 2870, '花咲大橋']],
    sections: [[-150, '水瀬東IC'], [600, '水瀬平野'], [1400, '桜川沿い'], [2650, '花咲大橋'], [2950, '春の田園'], [3950, '桜並木の道'], [5300, '丘陵地帯'], [6900, '桜のトンネル'], [7900, '桜峠'], [8400, 'はなさき盆地'], [10300, '桜ヶ丘城下町']]
  },
  summer: {
    name: '夏', dest: '青凪高原リゾート', destLot: '青凪高原リゾート 駐車場', weather: 'clear', fac: ['潮騒PA', '青凪浜SA', '道の駅 たかはら'],
    grass: [0.36, 0.62, 0.28], far: [0.3, 0.5, 0.34], tree: 'green',
    curves: [[200, 800, -15], [1500, 2200, 12], [3000, 3200, -14], [4300, 5000, 18], [5300, 5900, -10], [7000, 7700, 30], [8000, 8700, -28], [9600, 10200, 25], [10600, 11200, -30], [11500, 12200, 20]],
    elev: [[-150, 6], [1400, 6], [2500, 5], [2650, 9], [2950, 9], [3100, 6], [3900, 8], [4300, 8], [5600, 6], [6250, 8], [7300, 30], [7900, 55], [8300, 72], [9062, 95], [9900, 135], [10800, 172], [11800, 210], [12650, 222]],
    zones: [[-150, 1400, 'hills', 'town'], [1400, 2600, 'cliff', 'sea'], [2600, 2950, 'bay', 'bay'], [2950, 3900, 'cliff', 'sea'], [3900, 4300, 'mount', 'mount'], [4300, 5000, 'cliff', 'sea'], [5000, 5800, 'hills', 'harbor'], [5800, 6700, 'hills', 'sea'], [6700, 8000, 'mount', 'hills'], [8000, 12700, 'plateau', 'plateau']],
    tunnels: [[3950, 4250, '潮見トンネル']], bridges: [[2620, 2930, '青凪ベイブリッジ']],
    sections: [[-150, '水瀬東IC'], [1400, '海岸バイパス'], [2600, '青凪ベイブリッジ'], [2950, '潮騒海岸'], [3900, '潮見トンネル'], [5000, '港町・汐見'], [5800, '青凪浜'], [6700, '青凪山地'], [8000, '青凪高原']]
  },
  autumn: {
    name: '秋', dest: '楓見山荘', destLot: '楓見山荘 駐車場', weather: 'clear', fac: ['紅葉台PA', '楓川SA', '道の駅 もみじ谷'],
    grass: [0.62, 0.58, 0.32], far: [0.62, 0.36, 0.2], tree: 'maple',
    curves: [[300, 800, 20], [1100, 1600, -25], [2000, 2500, 35], [2650, 3150, -30], [4000, 4400, 30], [4600, 5000, -35], [5200, 5600, 25], [5700, 6000, -15], [6800, 7200, 30], [7300, 7700, -30], [7900, 8300, 25], [8350, 8800, -20], [9600, 10000, 30], [10100, 10500, -35], [10700, 11100, 30], [11200, 11700, -25], [11900, 12400, 15]],
    elev: [[-150, 20], [1000, 35], [2000, 70], [3000, 100], [3437, 108], [4300, 132], [5000, 140], [5600, 152], [6250, 165], [7400, 192], [7900, 215], [8400, 232], [9062, 240], [9800, 255], [10600, 272], [11400, 285], [12650, 292]],
    zones: [[-150, 2000, 'hills', 'hills'], [2000, 3200, 'mount', 'mount'], [3200, 3900, 'hills', 'hills'], [3900, 4950, 'mount', 'gorge'], [4950, 5150, 'valley', 'valley'], [5150, 5950, 'mount', 'gorge'], [5950, 6700, 'hills', 'hills'], [6700, 7150, 'mount', 'mount'], [7150, 7700, 'mapleT', 'mapleT'], [7700, 8150, 'mount', 'gorge'], [8150, 8350, 'valley', 'valley'], [8350, 9700, 'hills', 'gorge'], [9700, 10400, 'village', 'village'], [10400, 12700, 'mount', 'mount']],
    tunnels: [[2600, 2900, '紅葉台トンネル'], [6820, 7000, '楓トンネル']], bridges: [[4990, 5110, 'もみじ渓谷橋'], [8190, 8310, '楓川橋']],
    sections: [[-150, '水瀬東IC'], [1000, '紅葉の丘'], [2000, '紅葉台'], [3900, 'もみじ渓谷'], [5950, '楓の森'], [7150, '紅葉のトンネル'], [7700, '楓川渓谷'], [9700, '山あいの集落・楓見'], [10400, '楓見山']]
  },
  winter: {
    name: '冬', dest: '雪灯温泉郷', destLot: '雪灯温泉郷 駐車場', weather: 'cloudy', fac: ['白樺PA', '雪見野SA', '道の駅 ゆきあかり'],
    grass: [0.93, 0.95, 0.98], far: [0.88, 0.9, 0.95], tree: 'snowpine',
    curves: [[400, 1200, 15], [1800, 2400, -12], [4000, 4600, 10], [5000, 5700, -25], [7000, 7600, 25], [7800, 8500, -25], [9700, 10300, 30], [10600, 11300, -25], [11600, 12200, 18]],
    elev: [[-150, 30], [1500, 35], [2400, 40], [3400, 45], [4200, 60], [4800, 80], [5300, 90], [5450, 90], [6250, 100], [7600, 128], [8400, 155], [9062, 165], [10000, 185], [11000, 198], [12650, 204]],
    zones: [[-150, 2300, 'snowfield', 'snowfield'], [2300, 3200, 'lake', 'snowfield'], [3200, 4100, 'snowfield', 'hills'], [4100, 4800, 'mount', 'mount'], [4800, 5250, 'hills', 'hills'], [5250, 5500, 'valley', 'valley'], [5500, 11200, 'snowwall', 'snowwall'], [11200, 12700, 'onsen', 'onsen']],
    tunnels: [[4250, 4650, '雪見トンネル']], bridges: [[5300, 5450, '白銀橋']],
    sections: [[-150, '水瀬東IC'], [800, '白銀の雪原'], [2300, '氷鏡湖'], [3200, '雪見野'], [4100, '雪見トンネル'], [5250, '白銀橋'], [5500, '雪の山道'], [11200, '雪灯温泉郷']]
  },
  shutoko: {
    name: '首都高', dest: '調布IC', destLot: '調布IC・出口広場 駐車場', weather: 'clear', fac: ['箱崎PA'],
    routeLen: 60000, distScale: 41300 / 60000, timeScale: 1, facKm: [['hakozaki','pa',9.7]],
    grass: [0.46,0.5,0.48], far: [0.52,0.56,0.58], tree: 'green',
    limits: [[0,12204,60],[12204,14093,60],[14093,15255,40],[15255,21502,40],[21502,34142,60],[34142,35600,40],[35600,39954,60],[39954,48671,60],[48671,60000,80]],
    curves: [], heading: headingAt, // 線形は実形の道路中心線の方位表（shuto_line.js）
    // 縦断：銀座は掘割へ下る(11.2〜14.2km)／青山で地表へ下りる／大橋の周回で約44m下る／西新宿の先で地上へ
    elev: [[-150,0],[0,0],[12204,12],[14093,12],[15700,11],[17000,-14.6],[19600,-14.6],[20900,11],[26587,12],[28800,12],[30200,1],[30700,1],[31900,14],[34142,22],[36300,-45],[39000,-45],[39954,-12],[40700,10],[48671,5],[54482,5],[60003,0],[60100,0]],
    zones: [[-150,2034,'cityLo','cityLo'],[2034,12204,'cityLo','cityLo'],[12204,15255,'river','cityMix'],[15255,17580,'cityCore','cityCore'],[17580,20195,'cityCore','cityCore'],[20195,30365,'cityCore','cityCore'],[30365,34142,'park','cityCore'],[34142,39954,'tunnel','tunnel'],[39954,44821,'cityLo','suburb'],[44821,48671,'suburb','suburb'],[48671,60003,'suburb','suburb']],
    tunnels: [[30340,30500,'青山トンネル（1）'],[30700,30830,'青山トンネル（2）'],[34142,39954,'山手トンネル']],
    bridges: [[2615,3560,'荒川大橋'],[8572,12204,'竪川高架'],[12204,13366,'隅田川橋'],[15255,15546,'日本橋川の高架']],
    sections: [[0,'一之江入口'], [2034,'小松川出入口'], [2615,'小松川JCT'], [2900,'荒川大橋'], [3600,'平井・亀戸'], [8572,'錦糸町出入口'], [9298,'錦糸町本線料金所'], [12204,'両国JCT'], [13440,'清洲橋・浜町'], [14093,'箱崎JCT・箱崎PA'], [15255,'江戸橋JCT・日本橋'], [16417,'宝町'], [16708,'京橋JCT'], [18524,'銀座'], [19904,'汐留'], [20195,'汐留JCT'], [21502,'浜崎橋JCT'], [23173,'芝公園'], [24844,'一ノ橋JCT'], [25716,'飯倉'], [26587,'谷町JCT'], [29348,'高樹町・六本木'], [30340,'青山トンネル'], [30500,'青山通り（開放区間）'], [30700,'青山トンネル'], [30830,'青山通り'], [31500,'渋谷'], [34142,'大橋JCT'], [37048,'富ヶ谷'], [38354,'初台南'], [39372,'西新宿JCT'], [39954,'山手トンネル出口'], [40244,'初台'], [40680,'幡ヶ谷'], [44821,'永福'], [48671,'高井戸IC・中央道'], [54482,'三鷹本線料金所'], [57388,'深大寺BS'], [59350,'調布IC出口'], [60003,'調布IC']],
    landmarks: [['東京スカイツリー',5660,-1,118],['東京タワー',23753,-1,105],['六本木ヒルズ',28185,1,80],['東京都庁',40680,-1,90]]
  }
};

const smooth = t => t * t * (3 - 2 * t);
// 修正104：遠くからも見える目印（mat+100：霧のかかり方だけ変える。renderer.js 参照）
const LM = o => ({ ...o, mat: (o.mat || 0) + 100 });
const markLM = (gb, n0) => { const a = gb.a; for (let i = n0 + 11; i < a.length; i += 13) if (a[i] < 100) a[i] += 100; }; // GB の頂点（13要素。12番目が mat）
export class LongWorld {
  constructor(season, direction = 'west', opts = {}) {
    const W = Object.create(City.prototype); // City の当たり判定・チャンク・壁の処理を流用（市街地の生成は行わない）
    Object.assign(W, { nodes: [], edges: [], lots: [], aabbs: [], hash: new Map(), walls: [], whash: new Map(), chunks: [], sigHeads: [], pedHeads: [], surfaces: [], tunnels: [], driveways: [], dhash: new Map(), stats: {}, mm: { blds: [], lots: [], lanes: [], polys: [], water: [], green: [] }, global: new GB(), globalDecal: new GB(), mountains: new GB(), dyn: [], bridges: [] });
    this.W = W; this.season = season; this.direction = direction; this.dir = direction === 'east' ? -1 : 1; this.ambienceSeason = ambienceSeason(season); this.D = this.direction === 'east' ? { ...SEASONS[season], name: '首都高・東行き（調布→一之江）', dest: '一之江入口', destLot: '一之江入口', fac: ['箱崎PA', '永福PA'] } : SEASONS[season]; this.ROUTE_LEN = this.D.routeLen || ROUTE_LEN; this.DIST_SCALE = this.D.distScale || DIST_SCALE; this.TIME_SCALE = this.D.timeScale || TIME_SCALE; this.FAC_KM = this.direction === 'east' ? [['eifuku','pa',31]] : (this.D.facKm || FAC_KM); this.R = rng({ spring: 11, summer: 22, autumn: 33, winter: 44, shutoko: 55 }[season]);
    this.lazyReg = !!(opts && opts.lazyReg);
    this.spineOnly = true; // 景観の生成中は project を背骨だけで行う（背骨側の生成結果を N1-b 前と同一に保つ）。完了後に解除
    this.buildRoute(); this.buildChunks(); this.facilities(); this.populate();
    this.spineOnly = false;
    // City と同じ名前で呼ばれるメソッド（main.js・player.js から使われる）を W に生やす
    const self = this;
    Object.assign(W, {
      ld: this, chunkAt: (x, z) => self.chunkAt(x, z), groundY: (x, z, cy) => self.groundY(x, z, cy), terrainY: (x, z) => self.groundY(x, z, 0),
      surfaceAt: (x, z, y) => self.surfaceAt(x, z, y), limitAt: (x, z) => self.limitAt(x, z), shopCarsOn: () => false, allowed: () => true,
      zoneClass: () => (season === 'winter' || season === 'autumn' ? 'mtn' : 'farm'), district: (x, z) => { const q = self.project(x, z); return self.sectionName(q.s, q.route); },
      inTunnelXZ: (x, z, y = null) => { const p = self.project(x, z, y); return !p.route && Math.abs(p.u) < ROAD_HW && self.inTunnelS(p.s); },
      coveredXZ: (x, z, y = null) => { const p = self.project(x, z, y); return !p.route && Math.abs(p.u) < 12 && self.coveredS(p.s); }, mtnRoadAt: (x, z) => Math.abs(self.project(x, z).u) < ROAD_HW ? {} : null,
      sig: () => 'g', lanePos: () => [0, 0], headAt: () => 0, yAt: () => 0, shopCarsOn2: null
    });
  }
  startName() { return this.season !== 'shutoko' ? '水瀬東IC' : this.direction === 'east' ? '調布IC' : '一之江入口'; }
  limitAt(x, z) { const p = x == null ? { s: 0 } : this.project(x, z); if (p.route) return { lim: p.route === 59 ? HANEDA_SOUTH_SPEED : p.route === 61 ? BUNKI_SPEED : p.route === 60 ? YASHIO_SPEED : p.route === 58 ? KK_SPEED : p.route === 54 ? K2_SPEED : (p.route >= 55 && p.route <= 57) ? K2_RAMP_SPEED : p.route === 48 ? K7_SPEED : (p.route >= 49 && p.route <= 53) ? K7_RAMP_SPEED : p.route === 40 ? K5_SPEED : (p.route >= 41 && p.route <= 47) ? K5_RAMP_SPEED : p.route === 38 ? (p.s < K3_SLOW_E ? 50 : 60) : p.route === 39 ? K3_RAMP_SPEED : p.route === 35 ? (p.s < K1_SLOW_S ? 60 : 50) : (p.route === 36 || p.route === 37) ? DAISHI_RAMP_SPEED : p.route === 34 ? (p.s < KEIYODOURO_FAST_S || p.s >= KEIYODOURO_FAST_E ? KEIYODOURO_SPEED : 80) : p.route === 33 ? TOUKANTO_SPEED : p.route === 32 ? AQUA_SPEED : p.route === 31 ? K6_SPEED : p.route === 30 ? S2_SPEED : p.route === 29 ? YAESU_SPEED : p.route >= 25 && p.route <= 28 ? HARUMI_RAMP_SPEED : p.route === 24 ? HARUMI_SPEED : (p.route === 22 || p.route === 23) ? RAMP_SPEED : p.route === 21 ? KEIYO_SPEED : p.route === 20 ? C2K_SPEED : p.route === 19 ? (p.s < WANGAN_EAST_SLOW_S ? WANGAN_EAST_SPEED1 : WANGAN_EAST_SPEED2) : p.route === 18 ? OMIYA_SPEED : p.route === 17 ? IKE_NORTH_SPEED : p.route === 16 ? (p.s < KAWAGUCHI_KAGA_S ? 60 : 80) : p.route === 15 ? (p.s < MISATO_KAHEI_S ? 60 : 80) : p.route === 13 ? C2S_SPEED : p.route === 12 ? HANEDA_SPEED : p.route === 11 ? (p.s < WANGAN_OI_S ? WANGAN_SPEED : WANGAN_WEST_SPEED) : p.route === 10 ? C2E_SPEED : p.route === 9 ? C2NW_SPEED : p.route === 8 ? YOGA_SPEED : p.route === 7 ? MEG_SPEED : p.route === 6 ? IKE_SPEED : p.route === 5 ? C1N_SPEED : p.route === 4 ? DAIBA_SPEED : p.route === 3 ? MUKOJIMA_SPEED : p.route === 2 ? FUKAGAWA_SPEED : UENO_SPEED, kind: 'byp' }; /* 上野線は暫定60km/h（要確認） */ const row = (this.D.limits || [[0, this.ROUTE_LEN, 80]]).find(([a,b]) => p.s >= a && p.s < b); return { lim: row ? row[2] : 80, kind: 'byp' }; }
  // ---------- 路線（中心線） ----------
  buildRoute() {
    const D = this.D, N = Math.floor((this.ROUTE_LEN + 100 - S_START) / STEP) + 1;
    const facS = this.FAC_KM.map(f => f[2] * 1000 / this.DIST_SCALE); this.facS = facS;
    const straight = s => facS.some(f => s > f - 260 && s < f + 480) || s < 120 || s > this.ROUTE_LEN - 150;
    const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
    let x = 0, z = 0, h = 0;
    for (let i = 0; i < N; i++) {
      const s = S_START + i * STEP; S[i] = s;
      let k = 0; for (const [a, b, deg] of D.curves) if (s >= a && s < b) k += deg * Math.PI / 180 / (b - a) * (1 - Math.cos((s - a) / (b - a) * 2 * Math.PI)); // 緩和曲線つき（曲率は両端で0）
      if (straight(s)) k = 0;
      if (D.heading) { // 首都高：方位表から直接。PAの前後も実形のまま
        h = D.heading(s); const hm = D.heading(s + STEP / 2); X[i] = x; Z[i] = z; Hd[i] = h; x += Math.sin(hm) * STEP; z += Math.cos(hm) * STEP; continue; }
      X[i] = x; Z[i] = z; Hd[i] = h;
      h += k * STEP; x += Math.sin(h) * STEP; z += Math.cos(h) * STEP;
    }
    // 縦断（高さ）：キーフレームをなめらかにつなぎ、休憩施設の前後は平らにする
    const E0 = D.elev, y0At = s => { let i = 0; while (i < E0.length - 2 && E0[i + 1][0] < s) i++; const [s0, y0] = E0[i], [s1, y1] = E0[i + 1], t = clamp((s - s0) / (s1 - s0), 0, 1); return y0 + (y1 - y0) * t; };
    // 休憩施設の前後（入口の手前300m〜出口の先520m）は平らにする：その区間の両端にキーフレームを足して、間のキーフレームは除く
    let E = E0.filter(([s]) => !facS.some(f => s > f - 650 && s < f + 870));
    for (const f of facS) { const yf = y0At(f + 110); E.push([f - 300, yf], [f + 520, yf]); }
    E.sort((a, b) => a[0] - b[0]);
    // 単調な3次補間（Fritsch–Carlson）：キーフレーム間の勾配が平均に近く、行き過ぎない
    const n = E.length, dl = [], m = [];
    for (let i = 0; i < n - 1; i++) dl.push((E[i + 1][1] - E[i][1]) / (E[i + 1][0] - E[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? dl[0] : i === n - 1 ? dl[n - 2] : dl[i - 1] * dl[i] <= 0 ? 0 : (dl[i - 1] + dl[i]) / 2);
    for (let i = 0; i < n - 1; i++) { if (dl[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / dl[i], b = m[i + 1] / dl[i], h2 = a * a + b * b; if (h2 > 9) { const t = 3 / Math.sqrt(h2); m[i] = t * a * dl[i]; m[i + 1] = t * b * dl[i]; } }
    const yAt = s => { let i = 0; while (i < n - 2 && E[i + 1][0] < s) i++; const h = E[i + 1][0] - E[i][0], t = clamp((s - E[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * E[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * E[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
    for (let i = 0; i < N; i++) Y[i] = yAt(S[i]);
    // 背骨 = routes[0]。this.S/X/Z/Y/Hd/N/hash/bb は同じ参照のエイリアス（lastI は accessor）
    const R = new Route({ S, X, Z, Y, Hd, N, sStart: S_START, step: STEP });
    this.routes = [R];
    Object.assign(this, { S, X, Z, Y, Hd, N, hash: R.hash, bb: R.bb });
    // N1-b: 1号上野線 = routes[1]（首都高のみ。他シーズンは routes=[背骨] のまま）
    if (this.season === 'shutoko') { this.routes.push(buildUenoRoute()); this.routes.push(buildFukagawaRoute()); this.routes.push(buildMukojimaRoute()); this.routes.push(buildDaibaRoute()); this.routes.push(buildC1NorthRoute()); this.routes.push(buildIkebukuroRoute()); this.routes.push(buildMeguroRoute()); this.routes.push(buildYogaRoute()); this.routes.push(buildC2NWRoute()); this.routes.push(buildC2EastRoute()); this.routes.push(buildWanganRoute()); this.routes.push(buildHanedaRoute()); /* routes[12]=1号羽田線（N10-b） */ this.routes.push(buildC2SRoute()); /* routes[13]=C2中央環状品川線（N10c-b） */ this.routes.push(buildShinjuku4Route()); /* routes[14]=4号新宿線・都心側（N10d-b） */ this.routes.push(buildMisatoRoute()); /* routes[15]=6号三郷線（N10e-b） */ this.routes.push(buildKawaguchiRoute()); /* routes[16]=S1川口線（N10f-b） */ this.routes.push(buildIkebukuroNorthRoute()); /* routes[17]=5号池袋線延伸（N10g-b） */ this.routes.push(buildOmiyaRoute()); /* routes[18]=埼玉大宮線（N10g-b） */ this.routes.push(buildWanganEastRoute()); /* routes[19]=湾岸線東（N10i-b） */ this.routes.push(buildC2KasaiRoute()); /* routes[20]=C2・堀切〜葛西（N10j-b） */ this.routes.push(buildKeiyoRoute()); /* routes[21]=7号小松川線・一之江以東（N10k-b） */ this.routes.push(buildRampARoute()); /* routes[22]=小松川JCTランプA 背骨→C2葛西（N10k-b S2） */ this.routes.push(buildRampBRoute()); /* routes[23]=小松川JCTランプB C2葛西→背骨（N10k-b S2） */ this.routes.push(buildHarumiRoute()); /* routes[24]=10号晴海線・本線（N10l-b S1） */ this.routes.push(buildHarumiInEastRoute()); /* routes[25]=東雲JCTランプ 入口・湾岸線東行き→晴海線（N10l-b S2） */ this.routes.push(buildHarumiInWestRoute()); /* routes[26]=東雲JCTランプ 入口・湾岸線西行き→晴海線 */ this.routes.push(buildHarumiOutEastRoute()); /* routes[27]=東雲JCTランプ 出口・晴海線→湾岸線東行き */ this.routes.push(buildHarumiOutWestRoute()); /* routes[28]=東雲JCTランプ 出口・晴海線→湾岸線西行き */ this.routes.push(buildYaesuRoute()); this.routes.push(buildS2Route()); /* routes[30]=S2埼玉新都心線（N10n-b） */ this.routes.push(buildK6Route()); this.routes.push(buildAquaRoute()); /* routes[32]=東京湾アクアライン（N10p-b） */ this.routes.push(buildToukantoRoute()); /* routes[33]=東関東自動車道（N10q-b） */ this.routes.push(buildKeiyodouroRoute()); /* routes[34]=京葉道路（N10r-b） */ this.routes.push(buildK1Route()); /* routes[35]=K1横羽線（N10s-b） */ this.routes.push(buildRampCRoute()); /* routes[36]=大師ランプC K6→K1 */ this.routes.push(buildRampDRoute()); /* routes[37]=大師ランプD K1→K6 */ this.routes.push(buildK3Route()); /* routes[38]=K3狩場線（N10t-b） */ this.routes.push(buildRampERoute()); /* routes[39]=石川町ランプ K3上り→K1上り */ this.routes.push(buildK5Route()); /* routes[40]=K5大黒線（N10u-b S1） */ this.routes.push(buildK5RampERoute()); /* routes[41]=生麦JCTランプE K1下り→K5 */ this.routes.push(buildK5RampFRoute()); /* routes[42]=ランプF K5→K1上り */ this.routes.push(buildK5RampGRoute()); /* routes[43]=ランプG K5上り→K1下りループ */ this.routes.push(buildK5RampHRoute()); /* routes[44]=大黒JCTランプH K5→湾岸線東行き（N10u-b S2） */ this.routes.push(buildK5RampIRoute()); /* routes[45]=ランプI K5→湾岸線西行き */ this.routes.push(buildK5RampJRoute()); /* routes[46]=ランプJ 湾岸線西行き→K5 */ this.routes.push(buildK5RampKRoute()); this.routes.push(buildK7Route()); /* routes[48]=K7横浜北線（N10v-b） */ this.routes.push(buildK7RampLRoute()); /* routes[49]=生麦ランプL K1下り→K7 */ this.routes.push(buildK7RampM1Route()); /* routes[50]=ランプM1 K1上り→K7 */ this.routes.push(buildK7RampM2Route()); /* routes[51]=ランプM2 K1上り→K5方面 */ this.routes.push(buildK7RampNRoute()); /* routes[52]=ランプN K7→K1上り */ this.routes.push(buildK7RampORoute()); /* routes[53]=ランプO K7→K1下りループ */ this.routes.push(buildK2Route()); /* routes[54]=K2三ツ沢線（N10w-b） */ this.routes.push(buildK2RampPRoute()); /* routes[55]=金港ランプP K1上り→K2 */ this.routes.push(buildK2RampQRoute()); /* routes[56]=ランプQ K2→K1上り */ this.routes.push(buildK2RampRRoute()); /* routes[57]=ランプR K2→K1下り */ this.routes.push(buildKKRoute()); /* routes[58]=東京高速道路KK線（N10x-b） */ this.routes.push(buildHanedaSouthRoute()); /* routes[59]=1号羽田線南側（N10y-b） */ this.routes.push(buildYashioRampRoute()); this.routes.push(buildWanganBunkiRoute()); /* routes[60]=八潮連結路 湾岸線dir-1→羽田線dir-1（N10y-b） */ /* routes[47]=ランプK 湾岸線東行き→K5 */ /* routes[31]=K6川崎線（N10o-b） */ /* routes[29]=八重洲線（N10m-b） */ /* routes[58]=KK線（N10x-b） */ } // routes[11]=湾岸線（N9-b）、routes[10]=C2東側（N8c-b）、routes[9]=中央環状線・西新宿〜熊野町（N8-b s2）、[8]=3号渋谷線・用賀延伸（N7c-b）、[7]=2号目黒線（N7-b）、[1]=上野線、[2]=深川線、[3]=向島線、[4]=台場線、[5]=都心環状線北半分、[6]=5号池袋線（登録順厳守）
    // 大橋JCTの周回（同じ円の上を高さを変えて約2周する）の中心と半径
    if (D.heading) { const a = Math.round((34190 - S_START) / STEP), b = Math.round((35280 - S_START) / STEP); let cx = 0, cz = 0; for (let i = a; i < b; i++) { cx += X[i]; cz += Z[i]; } cx /= b - a; cz /= b - a; let r = 0; for (let i = a; i < b; i++) r += Math.hypot(X[i] - cx, Z[i] - cz); this.loop = { x: cx, z: cz, r: r / (b - a) }; }
  }
  // 周回の円の内側＋margin に線分が掛かるか（地面・街路・汎用の建物を置かない）
  hitsLoop(ax, az, bx = ax, bz = az, margin = 20) {
    const L = this.loop; if (!L) return false;
    const dx = bx - ax, dz = bz - az, t = clamp(((L.x - ax) * dx + (L.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(ax + dx * t - L.x, az + dz * t - L.z) < L.r + margin;
  }
  // 四角形 A-B-C-D の板が、どこかの車道の上 0.35〜5.2m を横切るか（首都高の段違いの交差用）
  cutsRoad(A, B, C, D) {
    if (!this.D.heading) return false;
    const n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[2] - A[2]) / 6)), m = Math.max(1, Math.ceil(Math.hypot(D[0] - A[0], D[2] - A[2]) / 5));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, v = j / m, q = k => lerp(lerp(A[k], B[k], t), lerp(D[k], C[k], t), v), y = q(1);
      if (this.roadNear(q(0), q(2), y, y - .55, 10.4)) return true; }
    return false;
  }
  // (x,z) の周り min 以内に、高さ y0〜y1 の範囲と重なる車道があるか（重なり・交差する道路も全部見る）
  roadNear(x, z, y0, y1, min = 11.3) {
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
    for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) { const a = this.hash.get(ix * 100003 + iz); if (!a) continue;
      for (const i of a) { const j = Math.min(i + 2, this.N - 1), X = this.X, Z = this.Z, dx = X[j] - X[i], dz = Z[j] - Z[i], t = clamp(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(x - X[i] - dx * t, z - Z[i] - dz * t) >= min) continue; const ry = this.Y[i]; if (y1 > ry - 0.2 && y0 < ry + 5.2) return true; } }
    return false;
  }
  get lastI() { return this.routes[0].lastI; }
  set lastI(v) { this.routes[0].lastI = v; }
  idx(s) { return this.routes[0].idx(s); }
  at(s) { return this.routes[0].at(s); }
  roadY(s) { return this.routes[0].roadY(s); }
  pos(s, u, dy = 0) { return this.routes[0].pos(s, u, dy); }
  // 世界座標 → (s, u)。前回の結果の近くから探す（自車の連続した問い合わせを速くする）
  // 戻り {route,s,u}。route=routes の index（背骨=0）。routes が1本のときは Route.project をそのまま使う（数値不変）
  project(x, z, y = null) {
    if (this.routes.length === 1 || this.spineOnly) { const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    const st = this.routeState || (this.routeState = makeRouteState());
    if (st.namamugiThru > 0) st.namamugiThru--; // N10v-b 追加修正: 生麦直通の切替直後予算（呼び出し回数）を消費
    if (st.cur === 0) { // 現在背骨で、他エッジの範囲（bb）の外なら背骨だけ（projectMulti と同じ結果。探索コストの節約）
      let inAny = false; for (let k = 1; k < this.routes.length; k++) { const b = this.routes[k].bb; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) { inAny = true; break; } }
      if (!inAny) { st.cool++; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; } }
    const prevCur = st.cur;
    const m = projectMulti(this.routes, st, x, z, y);
    // N10x-b 追加修正: 背骨上の移動方向（汐留分岐の方向判定用）。同位置の連続呼び出しでは ds=0 で変化しない
    if (m.route === 0) { if (st.kkRefS == null) st.kkRefS = m.s; else { const ds = m.s - st.kkRefS; if (ds <= -3) { st.kkDirSgn = -1; st.kkRefS = m.s; } else if (ds >= 3) { st.kkDirSgn = 1; st.kkRefS = m.s; } } }
    // 都心環状線北半分は両端が背骨へ合流する。合流点（edge s=0 / s=LEN）を過ぎた位置は背骨上の状態なので、背骨の結果を返して route を戻す
    // （edge の端を越えた外挿 s で route=5 のまま残ると、背骨へ戻れず LongDrive の経路追従が壊れる）
    if (m.route === 5 && (m.s < -2 || m.s > C1N_LEN + 2)) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    // 5号池袋線のコネクタを逆走して始端（c1north edge s=IKE_HOST_JOIN_S）を越えた位置は c1north 上の状態なので、c1north の結果を返して route を 5 へ戻す
    if (m.route === 6 && m.s < -2) { st.cur = 5; st.cool = 0; const r = this.routes[5].project(x, z, y); return { route: 5, s: r.s, u: r.u }; }
    // 2号目黒線のコネクタを逆走して始端（背骨 s=MEG_JOIN_S）を越えた位置は背骨上の状態なので、背骨の結果を返して route を 0 へ戻す
    if (m.route === 7 && m.s < -2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    // 3号渋谷線・用賀延伸を逆走して始端（背骨 s=YOGA_JOIN_S）を越えた位置も背骨の結果を返して route を 0 へ戻す
    if (m.route === 8 && m.s < -2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    // 中央環状線（西新宿〜熊野町）：始端（背骨 s=C2NW_JOIN_S）を逆走で越えたら背骨、終端（熊野町）を越えたら池袋線の結果へ戻す。池袋線の延伸終点を越えて逆走する側は中央環状線へ
    if (m.route === 9 && m.s < -2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    // N8c-b: 熊野町M を越えた先は c2e。c2e の始点を逆走で越えたら c2nw（池袋線側は projectMulti の候補比較）。終点D を越えた先は向島線を逆走、向島線のH→Dコネクタ終端を越えたら c2e を逆走
    if (m.route === 9 && m.s > C2NW_LEN + 2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; }
    if (m.route === 6 && m.s > IKE_LEN + 2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; }
    if (m.route === 10 && m.s < -2) { st.cur = 9; st.cool = 0; const r = this.routes[9].project(x, z, y); return { route: 9, s: r.s, u: r.u }; }
    // N10j-b: c2e 終端D は向島線(3)と葛西線(20)へ分岐（c2kasai は D から本線直通型）→行き先候補へ射影し |u| 小を選ぶ
    const pickT = (a, b) => { const pa = this.routes[a].project(x, z, y), pb = this.routes[b].project(x, z, y); return Math.abs(pa.u) <= Math.abs(pb.u) ? [a, pa] : [b, pb]; };
    if (m.route === 10 && m.s > C2E_LEN + 2) { const t = pickT(3, 20); st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; }
    if (m.route === 3 && m.s > MUKOJIMA_LEN + 2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; }
    if (m.route === 20 && m.s < -2) { const t = pickT(10, 3); st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; }
    if (m.route === 20 && m.s > C2K_LEN + 2) { st.cur = 19; st.cool = 0; const r = this.routes[19].project(x, z, y); return { route: 19, s: r.s, u: r.u }; }
    // N9-b: 深川線・台場線の終端を越えた先は湾岸線（辰巳・有明は終端ではなく接続点）。湾岸線の始点を逆走で越えたら深川線へ
    // N10i-b 辰巳3方向: 深川線2・湾岸線西11・湾岸線東19 は辰巳で同一点を共有するため、行き先候補へ実際に射影し中心線への横ずれ |u| が小さい方を選ぶ
    if (m.route === 2 && m.s > FUKAGAWA_LEN + 2) { const t = pickT(11, 19); st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; }
    if (m.route === 11 && m.s < -2) { const t = pickT(2, 19); st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; }
    if (m.route === 19 && m.s < -2) { const t = pickT(2, 11); st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; }
    if (m.route === 12 && m.s < -2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    if (m.route === 12 && m.s > HANEDA_LEN + 2) { st.cur = 59; st.cool = 0; const r = this.routes[59].project(x, z, y); return { route: 59, s: r.s, u: r.u }; }
    // N10y-b: 羽田線 主線(12)↔南側(59) 直通、南側終端→K1(35)
    if (m.route === 59 && m.s < -2) { st.cur = 12; st.cool = 0; const r = this.routes[12].project(x, z, y); return { route: 12, s: r.s, u: r.u }; }
    if (m.route === 59 && m.s > HANEDA_SOUTH_LEN + 2) { st.cur = 35; st.cool = 0; const r = this.routes[35].project(x, z, y); return { route: 35, s: r.s, u: r.u }; }
    // N10c-b: 品川線は始点を逆走で越えたら湾岸線、終点を越えたら背骨へ
    if (m.route === 13 && m.s < -2) { st.cur = 11; st.cool = 0; const r = this.routes[11].project(x, z, y); return { route: 11, s: r.s, u: r.u }; }
    if (m.route === 13 && m.s > C2S_LEN + 2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; }
    // N10d-b: 4号新宿線は始端（三宅坂）を逆走で越えたら c1north、終端（西新宿）を越えたら背骨へ
    if (m.route === 14 && m.s < -2) { st.cur = 5; st.cool = 0; const r = this.routes[5].project(x, z, y); return { route: 5, s: r.s, u: r.u};}
    if (m.route === 14 && m.s > SHINJUKU4_LEN + 2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u};}
    // N10g-b: 池袋線延伸は始端（板橋）を逆走で越えたら c2e へ、終端（美女木）を越えたら埼玉大宮線へ。大宮線は始端を逆走で越えたら池袋線延伸へ
    if (m.route === 17 && m.s < -2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; }
    if (m.route === 17 && m.s > IKE_NORTH_LEN + 2) { st.cur = 18; st.cool = 0; const r = this.routes[18].project(x, z, y); return { route: 18, s: r.s, u: r.u }; }
    // N10n-b: 与野JCTは通過点。埼玉大宮線の終端を越えたら S2埼玉新都心線へ、S2 の始端を逆走で越えたら埼玉大宮線へ
    if (m.route === 18 && m.s > OMIYA_LEN + 2) { st.cur = 30; st.cool = 0; const r = this.routes[30].project(x, z, y); return { route: 30, s: r.s, u: r.u }; }
    if (m.route === 30 && m.s < -2) { st.cur = 18; st.cool = 0; const r = this.routes[18].project(x, z, y); return { route: 18, s: r.s, u: r.u }; }
    // N10q-b: 高谷JCTは通過点。湾岸線東の終端を越えたら東関東道へ、東関東道の始端を逆走で越えたら湾岸線東へ
    if (m.route === 19 && m.s > WANGAN_EAST_LEN + 2) { st.cur = 33; st.cool = 0; const r = this.routes[33].project(x, z, y); return { route: 33, s: r.s, u: r.u }; }
    if (m.route === 33 && m.s < -2) { st.cur = 19; st.cool = 0; const r = this.routes[19].project(x, z, y); return { route: 19, s: r.s, u: r.u }; }
    // N10r-b: 京葉道路接続点は通過点。keiyo の終端を越えたら京葉道路へ、京葉道路の始端を逆走で越えたら keiyo へ。
    // 宮野木JCT では 33（東関東道）と切り替えない（共有点で可能な切替が、登録上不可の東京方面同士に一致するため）。
    if (m.route === 21 && m.s > KEIYO_LEN + 2) { st.cur = 34; st.cool = 0; const r = this.routes[34].project(x, z, y); return { route: 34, s: r.s, u: r.u }; }
    if (m.route === 34 && m.s < -2) { st.cur = 21; st.cool = 0; const r = this.routes[21].project(x, z, y); return { route: 21, s: r.s, u: r.u }; }
    if (m.route === 18 && m.s < -2) { st.cur = 17; st.cool = 0; const r = this.routes[17].project(x, z, y); return { route: 17, s: r.s, u: r.u }; }
    if (m.route === 29 && m.s > YAESU_LEN + 2) { st.cur = 58; st.cool = 0; const r = this.routes[58].project(x, z, y); return { route: 58, s: r.s, u: r.u }; } // N10x-b: 西銀座直通（八重洲線→KK線）
    if (m.route === 58 && m.s < -2) { st.cur = 29; st.cool = 0; const r = this.routes[29].project(x, z, y); return { route: 29, s: r.s, u: r.u }; }
    if (m.route === 58 && m.s > KK_LEN + 2) { st.cur = 0; st.cool = 0; const r = this.routes[0].project(x, z, y); return { route: 0, s: r.s, u: r.u }; } // 汐留合流
    if (m.route === 58 && prevCur !== 58) { const r0 = this.routes[0].project(x, z, y); if (r0.u !== 9999 && Math.abs(r0.u) <= 10.5 && r0.s > KK_JOIN_S - 800 && r0.s < KK_JOIN_S + 100 && Math.abs(r0.u) <= Math.abs(m.u) + 2) { st.cur = 0; st.cool = 0; return { route: 0, s: r0.s, u: r0.u }; } } // 汐留ウェッジ: 背骨路盤内の点は背骨優先（KK 帰属中は除く）
    if (m.route === 0 && st.kkDirSgn === -1 && m.s > KK_JOIN_S - 100 && m.s < KK_JOIN_S + 700) { const r = this.routes[58].project(x, z, y); if (r.u !== 9999 && r.s > KK_LEN - 700 && r.s < KK_LEN + 2 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u)) { st.cur = 58; st.cool = 0; return { route: 58, s: r.s, u: r.u }; } } // 汐留分岐（背骨 dir-1 → KK）
    if (m.route === 29 && m.s < -2) { st.cur = 5; st.cool = 0; const r = this.routes[5].project(x, z, y); return { route: 5, s: r.s, u: r.u }; } // N10m-b: 八重洲線は始端（神田橋ゴア）を逆走で越えたら c1north へ戻る
    if (m.route === 16 && m.s < -2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; } // N10f-b: 川口線は始端（江北）を逆走で越えたら c2e へ戻る
    // N10e-b: 三郷線は始端（小菅）を逆走で越えたら c2e へ戻る
    if (m.route === 15 && m.s < -2) { st.cur = 10; st.cool = 0; const r = this.routes[10].project(x, z, y); return { route: 10, s: r.s, u: r.u }; }
    // N10k-b: 背骨始点（一之江）を dir-1 で越えたら keiyo、keiyo 始端を逆走で越えたら背骨
    if (m.route === 0 && m.s < -2) { const r = this.routes[21].project(x, z, y); if (r.u !== 9999) { st.cur = 21; st.cool = 0; return { route: 21, s: r.s, u: r.u }; } }
    if (m.route === 21 && m.s < -2) { const r = this.routes[0].project(x, z, y); if (r.u !== 9999) { st.cur = 0; st.cool = 0; return { route: 0, s: r.s, u: r.u }; } }
    // N10s-b: 大師JCT。K6終端→ランプC(36)→K1(35)。逆向きは K1始端逆走→ランプD(37)→K6(31)。
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 31 && m.s > K6_LEN + 2) { const r = back(36); if (r) return r; }
      if (m.route === 36 && m.s > RAMPC_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 36 && m.s < -20) { const r = back(31); if (r) return r; }
      if (m.route === 35 && m.s < -2) { const r59 = this.routes[59].project(x, z, y), r37 = this.routes[37].project(x, z, y), v59 = r59.u !== 9999, v37 = r37.u !== 9999; if (v59 || v37) { const pick59 = v59 && (!v37 || Math.abs(r59.u) <= Math.abs(r37.u)), ri = pick59 ? 59 : 37, r = pick59 ? r59 : r37; st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } const r = back(37); if (r) return r; } // N10y-b: K1始端逆走は羽田線南側(59)と大師ランプD(37)の |u| 比較（同点は59）
      if (m.route === 37 && m.s > RAMPD_LEN + 20) { const r = back(31); if (r) return r; }
      if (m.route === 37 && m.s < -20) { const r = back(35); if (r) return r; } }
    // N10t-b: 石川町JCT。K1終端→K3(38)直通、K3始端逆走→K1。K3上りゴア付近からランプ(39)へ（|u|比較）。ランプ端は back で接続先へ。
    if (m.route === 35 && m.s > K1_LEN + 2) { st.cur = 38; st.cool = 0; const r = this.routes[38].project(x, z, y); return { route: 38, s: r.s, u: r.u }; }
    if (m.route === 38 && m.s < -2) { st.cur = 35; st.cool = 0; const r = this.routes[35].project(x, z, y); return { route: 35, s: r.s, u: r.u }; }
    if (m.route === 38 && m.s < RAMPE_GORE_S + 300 && m.s > RAMPE_GORE_S - 200) { const r = this.routes[39].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < RAMPE_LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u)) { st.cur = 39; st.cool = 0; return { route: 39, s: r.s, u: r.u }; } }
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 39 && m.s > RAMPE_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 39 && m.s < -20) { const r = back(38); if (r) return r; } }
    // N10u-b S2 追加修正: 生麦ゴア帰属ちらつき対策。E 中心線は分岐直後 K1 レーン0 の軌跡とほぼ重なるため、E s<250 で K1 路面内（|u|<=10.4）なら K1(35) へ戻す（E 本来の入口切替は中心線が路面外へ離れる s≈230 以降）。
    if (m.route === 41 && m.s < 250) { const r = this.routes[35].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 35; st.cool = 0; return { route: 35, s: r.s, u: r.u }; } }
    // N10u-b S1: 生麦JCT。K1下り→E(41)→K5(40)、K5 dir-1 →F(42)/G(43)→K1(35)。ランプ端は back で接続先へ。K5 始端超過は F 経由で K1上りへ戻す（K6 の s<-2 ルールの前例）。
    if (m.route === 35 && m.s > K5_GORE_S - 200 && m.s < K5_GORE_S + 300) { const r = this.routes[41].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < K5RE_LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && !(r.s < 250 && Math.abs(m.u) <= 10.4)) { st.cur = 41; st.cool = 0; return { route: 41, s: r.s, u: r.u }; } }
    // N10v-b 追加修正: 生麦直通（K7→K5）直後に projectMulti が F/G を返したら K5 へ戻す
    if ((m.route === 42 || m.route === 43) && st.namamugiThru > 0) { const to = st.namamugiThruTo || 40; const r = this.routes[to].project(x, z, y); if (r.u !== 9999) { st.cur = to; st.cool = 0; return { route: to, s: r.s, u: r.u }; } } // 追加修正: 戻し先は直通方向の行き先（K5/K7）
    if (m.route === 40 && m.s > -2 && m.s < 900 && !(st.namamugiThru > 0)) { let best = null; // N10v-b 追加修正: 直通直後はF/G入口規則を発動しない
      for (const [ri, LEN] of [[42, K5RF_LEN], [43, K5RG_LEN]]) { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && (!best || Math.abs(r.u) < Math.abs(best.u))) best = { route: ri, s: r.s, u: r.u }; }
      if (best) { st.cur = best.route; st.cool = 0; return best; } }
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 40 && m.s < -2) { const r48 = this.routes[48].project(x, z, y); if (r48.u !== 9999 && r48.s > -2 && r48.s < 300 && Math.abs(r48.u) <= 16) { st.cur = 48; st.cool = 0; st.namamugiThru = 200; st.namamugiThruTo = 48; return { route: 48, s: r48.s, u: r48.u }; } const r = back(42); if (r) return r; }
      if (m.route === 48 && m.s < -2) { const r = back(40); if (r) { st.namamugiThru = 200; st.namamugiThruTo = 40; return r; } } // N10v-b 追加修正: 切替成功で直通予算をセット
      if (m.route === 41 && m.s > K5RE_LEN + 20) { const r = back(40); if (r) return r; }
      if (m.route === 41 && m.s < -20) { const r = back(35); if (r) return r; }
      if (m.route === 42 && m.s > K5RF_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 42 && m.s < -20) { const r = back(40); if (r) return r; }
      if (m.route === 43 && m.s > K5RG_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 43 && m.s < -20) { const r = back(40); if (r) return r; } }
    const WANGAN_SURF_U = 10.4;
    // N10u-b S2: 大黒JCT。K5終端→H(44)/I(45)（|u| 小を選ぶ）、湾岸線→J(46)/K(47)。ランプ端は back で接続先へ。
    if (m.route === 40 && m.s > K5_LEN + 2) { const t = pickT(44, 45); if (t[1].u !== 9999) { st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; } }
    for (const [ri, LEN, J, W0, W1] of [[46, K5RJ_LEN, 42963.2, 200, 300], [47, K5RK_LEN, 44543.9, 300, 300]]) {
      if (m.route === 11 && m.s > J - W0 && m.s < J + W1) { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && Math.abs(m.u) > WANGAN_SURF_U) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } } } // 湾岸線レーン走行(|u|=6.1)で J/K 中心線へ誤帰属しないよう、湾岸線路面内(|u|<=WANGAN_SURF_U)の間は湾岸線のまま（生麦E の K1 カウンタールールと同趣旨）
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 44 && m.s > K5RH_LEN + 20) { const r = back(11); if (r) return r; }
      if (m.route === 44 && m.s < -20) { const r = back(40); if (r) return r; }
      if (m.route === 45 && m.s > K5RI_LEN + 20) { const r = back(11); if (r) return r; }
      if (m.route === 45 && m.s < -20) { const r = back(40); if (r) return r; }
      if (m.route === 46 && m.s > K5RJ_LEN + 20) { const r = back(40); if (r) return r; }
      if (m.route === 46 && m.s < -20) { const r = back(11); if (r) return r; }
      if (m.route === 47 && m.s > K5RK_LEN + 20) { const r = back(40); if (r) return r; }
      if (m.route === 47 && m.s < -20) { const r = back(11); if (r) return r; } }
    // N10v-b: 生麦JCT（K7横浜北線）。L(49)=K1下り→K7、M1(50)/M2(51)=K1上り→K7/K5方面、N(52)=K7→K1上り、O(53)=K7→K1下りループ。入口は |u| 比較（E・石川町ランプの前例）、M1/M2 は分岐部（s 540〜820）で相互比較、ランプ端は back で接続先へ。
    if (m.route === 35 && m.s > K7_GORE_L_S - 200 && m.s < K7_GORE_L_S + 300) { const r = this.routes[49].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < K7RL_LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && !(r.s < 250 && Math.abs(m.u) <= 10.4)) { st.cur = 49; st.cool = 0; return { route: 49, s: r.s, u: r.u }; } }
    if (m.route === 49 && m.s < 250) { const r = this.routes[35].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 35; st.cool = 0; return { route: 35, s: r.s, u: r.u }; } }
    if (m.route === 35 && m.s > K7_GORE_M_S - 200 && m.s < K7_GORE_M_S + 300) { const r = this.routes[50].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < K7RM1_LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && !(r.s < 250 && Math.abs(m.u) <= 10.4)) { st.cur = 50; st.cool = 0; return { route: 50, s: r.s, u: r.u }; } }
    if (m.route === 50 && m.s < 250) { const r = this.routes[35].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 35; st.cool = 0; return { route: 35, s: r.s, u: r.u }; } }
    if ((m.route === 50 || m.route === 51) && m.s > 540 && m.s < 820) { const o = m.route === 50 ? 51 : 50; const r = this.routes[o].project(x, z, y); if (r.u !== 9999 && r.s > 400 && r.s < 900 && Math.abs(r.u) + 2 < Math.abs(m.u)) { st.cur = o; st.cool = 0; return { route: o, s: r.s, u: r.u }; } }
    if (m.route === 48 && m.s > 380 && m.s < 900) { let best = null;
      for (const [ri, LEN] of [[52, K7RN_LEN], [53, K7RO_LEN]]) { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && (!best || Math.abs(r.u) < Math.abs(best.u))) best = { route: ri, s: r.s, u: r.u }; }
      if (best) { st.cur = best.route; st.cool = 0; return best; } }
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 49 && m.s > K7RL_LEN + 20) { const r = back(48); if (r) return r; }
      if (m.route === 49 && m.s < -20) { const r = back(35); if (r) return r; }
      if (m.route === 50 && m.s > K7RM1_LEN + 20) { const r = back(48); if (r) return r; }
      if (m.route === 50 && m.s < -20) { const r = back(35); if (r) return r; }
      if (m.route === 51 && m.s > K7RM2_LEN + 20) { const r = back(48); if (r) return r; }
      if (m.route === 51 && m.s < -20) { const r = back(35); if (r) return r; }
      if (m.route === 52 && m.s > K7RN_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 52 && m.s < -20) { const r = back(48); if (r) return r; }
      if (m.route === 53 && m.s > K7RO_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 53 && m.s < -20) { const r = back(48); if (r) return r; } }
    // N10w-b: 金港JCT（K2三ツ沢線）。P(55)=K1上り→K2、Q(56)=K2→K1上り、R(57)=K2→K1下り。入口は |u| 比較（K7 の前例）、ランプ端は back で接続先へ。
    if (m.route === 54 && m.s < -2) { st.cur = 35; st.cool = 0; const r = this.routes[35].project(x, z, y); return { route: 35, s: r.s, u: r.u }; }
    if (m.route === 35 && m.s > K2_GORE_P_S - 200 && m.s < K2_GORE_P_S + 300) { const r = this.routes[55].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < K2RP_LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && !(r.s < 250 && Math.abs(m.u) <= 10.4)) { st.cur = 55; st.cool = 0; return { route: 55, s: r.s, u: r.u }; } }
    if (m.route === 55 && m.s < 250) { const r = this.routes[35].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 35; st.cool = 0; return { route: 35, s: r.s, u: r.u }; } }
    if (m.route === 54 && m.s > K2_GORE_QR_S - 200 && m.s < K2_GORE_QR_S + 300) { let best = null; for (const [ri, LEN] of [[56, K2RQ_LEN], [57, K2RR_LEN]]) { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999 && r.s > -2 && r.s < LEN && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && (!best || Math.abs(r.u) < Math.abs(best.u))) best = { route: ri, s: r.s, u: r.u }; } if (best) { st.cur = best.route; st.cool = 0; return best; } }
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 55 && m.s > K2RP_LEN + 20) { const r = back(54); if (r) return r; }
      if (m.route === 55 && m.s < -20) { const r = back(35); if (r) return r; }
      if (m.route === 56 && m.s > K2RQ_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 56 && m.s < -20) { const r = back(54); if (r) return r; }
      if (m.route === 57 && m.s > K2RR_LEN + 20) { const r = back(35); if (r) return r; }
      if (m.route === 57 && m.s < -20) { const r = back(54); if (r) return r; } }
    // N10k-b S2: 小松川ランプ。A(22)=背骨→c2kasai、B(23)=c2kasai→背骨。端を越えたら接続先ホストへ再射影（有効＝u!==9999 のときだけ）
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 22 && m.s > RAMPA_LEN + 20) { const r = back(20); if (r) return r; }
      if (m.route === 22 && m.s < -20) { const r = back(0); if (r) return r; }
      if (m.route === 23 && m.s > RAMPB_LEN + 20) { const r = back(0); if (r) return r; }
      if (m.route === 23 && m.s < -20) { const r = back(20); if (r) return r; } }
    // N10l-b S2: 東雲JCTランプ。25/26(入口)＝終端超過→本線24、始端逆走→湾岸線11。27/28(出口)＝終端超過→湾岸線11、始端逆走→本線24。本線24 始端逆走→出口ランプ27/28（|u| 小を選ぶ）
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if ((m.route === 25 && m.s > HIN_E_LEN + 20) || (m.route === 26 && m.s > HIN_W_LEN + 20)) { const r = back(24); if (r) return r; }
      if ((m.route === 25 || m.route === 26) && m.s < -20) { const r = back(11); if (r) return r; }
      if (m.route === 24 && m.s < -2) { const t = pickT(27, 28); if (t[1].u !== 9999) { st.cur = t[0]; st.cool = 0; return { route: t[0], s: t[1].s, u: t[1].u }; } }
      if ((m.route === 27 && m.s > HOUT_E_LEN + 20) || (m.route === 28 && m.s > HOUT_W_LEN + 20)) { const r = back(11); if (r) return r; }
      if ((m.route === 27 || m.route === 28) && m.s < -20) { const r = back(24); if (r) return r; } }
    // N10o-b: 川崎浮島JCT（湾岸線 s=K6_JOIN_S）で K6川崎線へ分岐・合流（JCT内リンクを接続点1点へ集約）。|u| 比較で切替（マージン+2は交差点での点滅防止）
    if (m.route === 31 && m.s < 300) { const r = this.routes[11].project(x, z, y), a = this.routes[32].project(x, z, y);
      const ok11 = r.u !== 9999 && r.s > K6_JOIN_S - 400 && r.s < K6_JOIN_S + 400 && Math.abs(r.u) + 2 < Math.abs(m.u);
      const ok32 = a.u !== 9999 && a.s > -2 && a.s < AQUA_LEN + 2 && Math.abs(a.u) <= 13 && Math.abs(a.u) + 2 < Math.abs(m.u); // N10p-b ターンe: K6 dir-1 → アクアライン dir+1
      if (ok32 && (!ok11 || Math.abs(a.u) < Math.abs(r.u))) { st.cur = 32; st.cool = 0; return { route: 32, s: a.s, u: a.u }; }
      if (ok11) { st.cur = 11; st.cool = 0; return { route: 11, s: r.s, u: r.u }; } }
    // N10p-b (d): K6 始端の超過。アクアライン候補が有効（|u|<=13）で湾岸線候補より |u| が小さければ 32、それ以外は従来どおり 11
    if (m.route === 31 && m.s < -2) { const r = this.routes[11].project(x, z, y), a = this.routes[32].project(x, z, y);
      if (a.u !== 9999 && Math.abs(a.u) <= 13 && Math.abs(a.u) < Math.abs(r.u)) { st.cur = 32; st.cool = 0; return { route: 32, s: a.s, u: a.u }; }
      st.cur = 11; st.cool = 0; return { route: 11, s: r.s, u: r.u }; }
    if (m.route === 11) { const r = this.routes[31].project(x, z, y); if (r.u !== 9999 && r.s > 20 && r.s < K6_LEN + 2 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u)) { st.cur = 31; st.cool = 0; return { route: 31, s: r.s, u: r.u }; } }
    // N10p-b (e): 湾岸線 dir+1 → アクアライン dir+1（ターンc）。r.s>20 は湾岸線中心線上の車（始点射影 s≈0・|u|≈13.9）の誤切替防止
    if (m.route === 11) { const r = this.routes[32].project(x, z, y); if (r.u !== 9999 && r.s > 20 && r.s < AQUA_LEN + 2 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u)) { st.cur = 32; st.cool = 0; return { route: 32, s: r.s, u: r.u }; } }
    // N10p-b (a)(b): アクアライン始端付近から湾岸線（ターンd）/ K6（ターンf）へ。|u| の小さい方
    if (m.route === 32 && m.s < 300) { const c = [], r1 = this.routes[11].project(x, z, y), r2 = this.routes[31].project(x, z, y);
      if (r1.u !== 9999 && r1.s > AQUA_JOIN_S - 400 && r1.s < AQUA_JOIN_S + 400 && Math.abs(r1.u) + 2 < Math.abs(m.u)) c.push([11, r1]);
      if (r2.u !== 9999 && r2.s > -2 && r2.s < 400 && Math.abs(r2.u) + 2 < Math.abs(m.u)) c.push([31, r2]);
      if (c.length) { c.sort((p, q) => Math.abs(p[1].u) - Math.abs(q[1].u)); const [ri, r] = c[0]; st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } }
    if (m.route === 32 && m.s < -2) { const r1 = this.routes[11].project(x, z, y), r2 = this.routes[31].project(x, z, y);
      const v1 = r1.u !== 9999 && r1.s > AQUA_JOIN_S - 400 && r1.s < AQUA_JOIN_S + 400, v2 = r2.u !== 9999 && r2.s > -2 && r2.s < 400;
      const pick11 = v1 && (!v2 || Math.abs(r1.u) < Math.abs(r2.u)), r = pick11 ? r1 : r2, ri = pick11 ? 11 : 31; st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; }
    // N10y-b: 八潮連結路(60)。湾岸線dir-1→羽田線dir-1。入口は路面内ガード付き、出口は back、カウンタ規則で誤帰属を防ぐ。
    { const back = (ri) => { const r = this.routes[ri].project(x, z, y); if (r.u !== 9999) { st.cur = ri; st.cool = 0; return { route: ri, s: r.s, u: r.u }; } return null; };
      if (m.route === 11) { const r = this.routes[60].project(x, z, y); if (r.u !== 9999 && r.s > 20 && r.s < YASHIO_LEN + 2 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && Math.abs(m.u) > WANGAN_SURF_U) { st.cur = 60; st.cool = 0; return { route: 60, s: r.s, u: r.u }; } }
      if (m.route === 60 && m.s > YASHIO_LEN + 20) { const r = back(12); if (r) return r; }
      if (m.route === 60 && m.s < -20) { const r = back(11); if (r) return r; }
      if (m.route === 60 && m.s < 250) { const r = this.routes[11].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 11; st.cool = 0; return { route: 11, s: r.s, u: r.u }; } }
      if (m.route === 60 && m.s > YASHIO_LEN - 250) { const r = this.routes[59].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 10.4) { st.cur = 59; st.cool = 0; return { route: 59, s: r.s, u: r.u }; } } }
    // 湾岸分岐線（routes[61]、N10z-b）：昭和島＝羽田線南側（59）dir-1 からの分岐／東海＝湾岸線（11）への合流と
    // その逆向き（湾岸線 dir+1 からの分岐／羽田線南側 dir+1 への合流）。単一中心線の逆走（KK線方式）。
    // 昭和島分岐（59 dir-1 → 61 dir+1、K6方式：枝始端付近の射影が本線射影より明確に近い場合だけ切り替える）
    if (m.route === 59) { const r = this.routes[61].project(x, z, y); if (r.u !== 9999 && r.s > 60 && r.s < 700 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && Math.abs(this.routes[61].roadY(r.s) - y) < 4) { st.cur = 61; st.cool = 0; return { route: 61, s: r.s, u: r.u }; } }
    // 昭和島合流（61 dir-1 → 59 dir+1、行き過ぎ射影）
    if (m.route === 61 && m.s < -2) { const r = this.routes[59].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 14) { st.cur = 59; st.cool = 0; return { route: 59, s: r.s, u: r.u }; } }
    // 東海合流（61 dir+1 → 11 dir-1、行き過ぎ射影）
    if (m.route === 61 && m.s > BUNKI_LEN + 2) { const r = this.routes[11].project(x, z, y); if (r.u !== 9999 && Math.abs(r.u) <= 14) { st.cur = 11; st.cool = 0; return { route: 11, s: r.s, u: r.u }; } }
    // 東海分岐（11 dir+1 → 61 dir-1、八潮方式：枝終端付近の射影＋本線路盤外ガード）
    if (m.route === 11 && m.s > BUNKI_TOKAI_S - 400 && m.s < BUNKI_TOKAI_S + 900) { const r = this.routes[61].project(x, z, y); if (r.u !== 9999 && r.s > BUNKI_LEN - 900 && r.s < BUNKI_LEN + 2 && Math.abs(r.u) <= 13 && Math.abs(r.u) + 2 < Math.abs(m.u) && Math.abs(m.u) > WANGAN_SURF_U) { st.cur = 61; st.cool = 0; return { route: 61, s: r.s, u: r.u }; } }
    if (m.route === 4 && m.s > DAIBA_LEN + 2) { st.cur = 11; st.cool = 0; const r = this.routes[11].project(x, z, y); return { route: 11, s: r.s, u: r.u }; }
    return m;
  }
  // エッジ id → Route。'spine' は背骨、'ueno' は上野線（無ければ null）
  edgeRoute(id) { return id === BUNKI_EDGE_ID ? this.routes[61] || null :  id === HANEDA_SOUTH_EDGE_ID ? this.routes[59] || null : id === KK_EDGE_ID ? this.routes[58] || null : id === 'spine' ? this.routes[0] : id === UENO_EDGE_ID ? this.routes[1] || null : id === FUKAGAWA_EDGE_ID ? this.routes[2] || null : id === MUKOJIMA_EDGE_ID ? this.routes[3] || null : id === DAIBA_EDGE_ID ? this.routes[4] || null : id === C1N_EDGE_ID ? this.routes[5] || null : id === IKE_EDGE_ID ? this.routes[6] || null : id === MEG_EDGE_ID ? this.routes[7] || null : id === YOGA_EDGE_ID ? this.routes[8] || null : id === C2NW_EDGE_ID ? this.routes[9] || null : id === C2E_EDGE_ID ? this.routes[10] || null : id === WANGAN_EDGE_ID ? this.routes[11] || null : id === HANEDA_EDGE_ID ? this.routes[12] || null : id === C2S_EDGE_ID ? this.routes[13] || null : id === SHINJUKU4_EDGE_ID? this.routes[14] || null: id === MISATO_EDGE_ID ? this.routes[15] || null : id === KAWAGUCHI_EDGE_ID ? this.routes[16] || null : id === IKE_NORTH_EDGE_ID ? this.routes[17] || null : id === OMIYA_EDGE_ID ? this.routes[18] || null : id === WANGAN_EAST_EDGE_ID ? this.routes[19] || null : id === C2K_EDGE_ID ? this.routes[20] || null : id === KEIYO_EDGE_ID ? this.routes[21] || null : id === HARUMI_EDGE_ID ? this.routes[24] || null : id === TOUKANTO_EDGE_ID ? this.routes[33] || null : id === KEIYODOURO_EDGE_ID ? this.routes[34] || null : id === AQUA_EDGE_ID ? this.routes[32] || null : id === K2_EDGE_ID ? this.routes[54] || null : id === K7_EDGE_ID ? this.routes[48] || null : id === K5_EDGE_ID ? this.routes[40] || null : id === K3_EDGE_ID ? this.routes[38] || null : id === K1_EDGE_ID ? this.routes[35] || null : id === K6_EDGE_ID ? this.routes[31] || null : id === S2_EDGE_ID ? this.routes[30] || null : id === YAESU_EDGE_ID ? this.routes[29] || null : null; }
  get currentRoute() { return this.routeState ? this.routeState.cur : 0; }
  inTunnelS(s) { return this.D.tunnels.some(([a, b]) => s > a && s < b); }
  // 雨が降り込まない所：トンネルと、首都高の蓋掛け・覆い
  coveredS(s) { const km = s * 41.3 / 60000; return this.inTunnelS(s) || (this.season === 'shutoko' && [[9.98, 10.28], [13.5, 13.8], [18.45, 18.8], [34.66, 34.95]].some(([a, b]) => km > a && km < b)); }
  inBridgeS(s) { return this.D.bridges.some(([a, b]) => s > a && s < b); }
  // 対象地点の前後50mにある道路中心線ポリラインからの最小距離。
  pointRoadClearance(x, z, s, span = 50) {
    let best2 = Infinity;
    for (let q = Math.max(S_START, s - span); q < Math.min(this.ROUTE_LEN + 100, s + span); q += 2) {
      const a = this.at(q), b = this.at(q + 2), dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const ex = x - (a.x + dx * t), ez = z - (a.z + dz * t), d2 = ex * ex + ez * ez;
      if (d2 < best2) best2 = d2;
    }
    return Math.sqrt(best2);
  }
  footprintClear(corners, s, clearance = 13) {
    if (this.season === 'shutoko' && corners.some(([x, z]) => { const p = this.project(x, z); return inHakozaki(p.s, p.u) || rampBlocked(this, x, z, s); })) return false; // 接地した街路・分岐桁の下・箱崎のビル
    return corners.every(([x, z]) => this.pointRoadClearance(x, z, s) >= clearance);
  }
  sectionName(s, route = 0) { if (route) return route === 61 ? '湾岸分岐線' : route === 59 ? HANEDA_SOUTH_NAME : route === 60 ? YASHIO_NAME : route === 58 ? KK_NAME : route === 54 ? K2_NAME : (route >= 55 && route <= 57) ? K2_RAMP_NAME : route === 48 ? K7_NAME : (route >= 49 && route <= 53) ? K7_RAMP_NAME : route === 40 ? K5_NAME : (route >= 41 && route <= 43) ? K5_RAMP_NAME : (route >= 44 && route <= 47) ? K5_DAIKOKU_RAMP_NAME : route === 38 ? K3_NAME : route === 39 ? ISHIKAWACHO_RAMP_NAME : route === 35 ? K1_NAME : (route === 36 || route === 37) ? DAISHI_RAMP_NAME : route === 34 ? KEIYODOURO_NAME : route === 33 ? TOUKANTO_NAME : route === 32 ? AQUA_NAME : route === 31 ? K6_NAME : route === 30 ? S2_NAME : route === 29 ? YAESU_NAME : route >= 25 && route <= 28 ? HARUMI_RAMP_NAME : route === 24 ? HARUMI_NAME : (route === 22 || route === 23) ? RAMP_NAME : route === 21 ? KEIYO_NAME : route === 20 ? C2K_NAME : route === 19 ? WANGAN_EAST_NAME : route === 18 ? OMIYA_NAME : route === 17 ? IKE_NORTH_NAME : route === 16 ? KAWAGUCHI_NAME : route === 15 ? MISATO_NAME : route === 14? SHINJUKU4_NAME: route === 13 ? C2S_NAME : route === 12 ? HANEDA_NAME : route === 11 ? WANGAN_NAME : route === 10 ? C2E_NAME : route === 9 ? C2NW_NAME : route === 8 ? YOGA_NAME : route === 7 ? MEG_NAME : route === 6 ? IKE_NAME : route === 5 ? C1N_NAME : route === 4 ? DAIBA_NAME : route === 3 ? MUKOJIMA_NAME : route === 2 ? FUKAGAWA_NAME : UENO_NAME; let n = this.D.sections[0][1]; for (const [a, nm] of this.D.sections) if (s >= a) n = nm; return n; }
  // ---------- 地形 ----------
  zoneW(s, side) { // 片側の地形タイプの重み（境目は120mでなめらかに切り替え）
    const out = {}; for (const z of this.D.zones) { const a = z[0], b = z[1], t = side > 0 ? z[2] : z[3]; const w = clamp(Math.min(s - a + 60, b - s + 60) / 120, 0, 1); if (w > 0) out[t] = (out[t] || 0) + w; }
    let tot = 0; for (const k in out) tot += out[k]; if (!tot) return { hills: 1 }; for (const k in out) out[k] /= tot; return out;
  }
  noise(s, u) { return Math.sin(s * 0.013 + u * 0.021) * Math.cos(s * 0.007 - u * 0.017) + 0.5 * Math.sin(s * 0.031 + u * 0.043 + 1.3); }
  typeH(t, s, a, ry) { // a = |u|（道路中心からの距離）。返すのは絶対高さ
    const n = this.noise(s, a), e = Math.max(0, a - 12);
    switch (t) {
      case 'farm': case 'snowfield': case 'town': case 'onsen': case 'village': case 'harbor': return ry - 0.6 + Math.min(e * 0.02, 2) + n * Math.min(1, e / 60) * 1.5 + (a > 260 ? (a - 260) * 0.25 : 0);
      case 'park': return ry - 9 + n * Math.min(1, e / 80) * 0.3;
      case 'city': case 'cityCore': case 'cityMix': case 'cityLo': case 'suburb': case 'cityground': return ry - 9 + Math.min(e * 0.005, 0.8) + n * Math.min(1, e / 80) * 0.25 + (a > 180 ? (a - 180) * 0.12 : 0);
      case 'plateau': return ry - 0.5 + n * Math.min(1, e / 40) * 3 + Math.max(0, a - 180) * 0.2;
      case 'river': return a < 40 ? ry - 0.6 - e * 0.03 : a < 95 ? ry - 4.5 : ry - 0.6 + Math.min((a - 95) * 0.05, 3) + n * 1.5;
      case 'lake': return a < 25 ? ry - 0.6 - e * 0.08 : ry - 2.2;
      case 'hills': return ry - 0.4 + e * 0.12 + n * Math.min(1, e / 50) * 6 + Math.max(0, a - 160) * 0.25;
      case 'mount': return ry + Math.min(e * 0.7, 9) + e * 0.35 + n * Math.min(1, e / 30) * 10;
      case 'snowwall': return ry + Math.min(e * 0.5, 4) + Math.max(0, e - 10) * 0.32 + n * Math.min(1, e / 40) * 8;
      case 'cliff': return ry + Math.min(e * 0.8, 12) + e * 0.25 + n * Math.min(1, e / 30) * 8;
      case 'sea': return a < 16 ? ry - 0.8 - e * 0.8 : a < 45 ? Math.max(1.2, ry - 4 - (a - 16) * 0.06) - (a - 16) * 0.03 : -1.5 - (a - 45) * 0.1;
      case 'bay': return Math.min(ry - 3, -1.5 - e * 0.15);
      case 'gorge': return a < 22 ? ry - 0.8 - e * 0.5 : ry - 38 + Math.max(0, a - 70) * 0.5 + n * 3;
      case 'valley': return ry - 22 + Math.max(0, a - 120) * 0.3 + n * 2;
      case 'sakura': case 'sakuraT': return ry - 0.6 + Math.min(e * 0.02, 1.5) + n * Math.min(1, e / 60) + (a > 220 ? (a - 220) * 0.2 : 0);
      case 'mapleT': return ry + Math.min(e * 0.3, 6) + e * 0.2 + n * Math.min(1, e / 30) * 5;
      default: return ry;
    }
  }
  terrainH(s, u) {
    if (this.season === 'shutoko') return groundAt(s); // 地面は本線の高さに追随しない（shuto_ground.js）
    const ry = this.roadY(s), a = Math.abs(u), side = u >= 0 ? 1 : -1;
    // 休憩施設の敷地（左側 u=10〜135）と、出発地・目的地の広場は平ら
    for (const f of this.fac || []) { const ls = (s - f.s) * this.dir; if (f.side * u > 9 && f.side * u < 135 && ls > -230 && ls < 450) { const d = Math.max(0, f.side * u - 120, -200 - ls, ls - 420); return f.y - 0.05 + d * 0.3; }
    }
    if (s > this.ROUTE_LEN - 20 || s < -100) return ry - 0.05;
    const w = this.zoneW(s, side); let h = 0; for (const t in w) h += w[t] * this.typeH(t, s, a, ry);
    // 修正104：休憩施設の手前 600m は、施設側の山・雪の壁を少しずつ低くして、遠くから建物と看板が見えるようにする（崖や雪の壁で隠れてポップインしない）
    for (const f of this.fac || []) if (f.side * u > 12 && f.side * u < 260 && s > f.s - 600 && s <= f.s - 230) { const t = smooth(clamp((s - (f.s - 600)) / 300, 0, 1)), flat = Math.min(h, ry - 0.4 + Math.max(0, f.side * u - 150) * 0.08); h = lerp(h, flat, t); }
    // 道路の肩（|u| 10.5〜13）は道路の高さから地形へなめらかに
    if (a < 13) h = lerp(ry - 0.05, h, smooth(clamp((a - ROAD_HW) / 2.5, 0, 1)));
    return h;
  }
  // 首都高で本線が地面より高い所（床版と橋脚で立つ）
  elevated(s) {
    return this.season === 'shutoko' && s > 0 && s < this.ROUTE_LEN - 20 && !this.inTunnelS(s) && this.roadY(s) - groundAt(s) > 2.5;
  }
  groundKind(s, u) {
    const a = Math.abs(u), w = this.zoneW(s, u >= 0 ? 1 : -1), season = this.season; let best = 'hills', bw = 0; for (const t in w) if (w[t] > bw) { bw = w[t]; best = t; }
    if (season === 'shutoko' && best !== 'tunnel' && (best !== 'river' || s > 13750)) return 'cityground'; // 9.46km より先の箱崎は市街地（芝にしない）
    if (season === 'winter') return best === 'lake' && a > 25 ? 'ice' : 'snow';
    if ((best === 'sea' && a > 16) || best === 'bay') return 'sand';
    if (best === 'gorge' && a > 22) return 'rock';
    if ((best === 'farm' || best === 'sakura') && a > 25 && a < 240) return (Math.floor(s / 60) + Math.floor(a / 45)) % 3 === 0 ? 'field' : 'paddy';
    if (best === 'mount' || best === 'cliff' || best === 'mapleT' || (best === 'hills' && a > 60)) return 'forest';
    return 'grass';
  }
  // ---------- 接地・路面 ----------
  groundY(x, z, cy) {
    const p = this.project(x, z, cy || null), a = Math.abs(p.u);
    if (p.route) return a <= ROAD_HW ? this.routes[p.route].roadY(p.s) : (p.route === 61 ? bunkiGround() : p.route === 59 ? hanedaSouthGround() : p.route === 60 ? yashioRampGround() : p.route === 58 ? kkGround() : p.route === 54 ? k2Ground() : (p.route >= 55 && p.route <= 57) ? k2RampGround() : p.route === 48 ? k7Ground() : (p.route >= 49 && p.route <= 53) ? k7RampGround() : p.route === 40 ? k5Ground() : (p.route >= 41 && p.route <= 47) ? k5RampGround() : p.route === 38 ? k3Ground() : (p.route === 39) ? ishikawachoRampGround() : p.route === 35 ? k1Ground() : (p.route === 36 || p.route === 37) ? daishiRampGround() : p.route === 34 ? keiyodouroGround() : p.route === 33 ? toukantoGround() : p.route === 32 ? aquaGround() : p.route === 31 ? k6Ground() : p.route === 30 ? s2Ground() : p.route === 29 ? yaesuGround() : p.route >= 25 && p.route <= 28 ? harumiRampGround() : p.route === 24 ? harumiGround() : (p.route === 22 || p.route === 23) ? rampGround() : p.route === 21 ? keiyoGround() : p.route === 20 ? c2kGround() : p.route === 19 ? wanganEastGround() : p.route === 18 ? omiyaGround() : p.route === 17 ? ikebukuroNorthGround() : p.route === 16 ? kawaguchiGround() : p.route === 15 ? misatoGround() : p.route === 14? shinjuku4Ground(): p.route === 13 ? c2sGround() : p.route === 12 ? hanedaGround() : p.route === 11 ? wanganGround() : p.route === 10 ? c2eGround() : p.route === 9 ? c2nwGround() : p.route === 8 ? yogaGround() : p.route === 7 ? meguroGround() : p.route === 6 ? ikebukuroGround() : p.route === 5 ? c1northGround() : p.route === 4 ? daibaGround() : p.route === 3 ? mukojimaGround() : p.route === 2 ? fukagawaGround() : uenoGround()); // 枝（上野線・深川線）：路面か、暫定の一定地面
    const f = this.facAt(p.s, p.u); if (f) return f.y;
    if (p.s > this.ROUTE_LEN - 10 && p.s < this.ROUTE_LEN + 120 && a < 60) return this.endY;
    if (a <= ROAD_HW) return this.roadY(p.s);
    // 首都高の地面は路面の下にあるので、路肩・料金所広場・休憩施設の進入／合流車線は路面の高さで接地する
    if (this.season === 'shutoko' && a <= (this.facLane(p.s, p.u >= 0 ? 1 : -1) ? 21 : Math.max(13.6, plazaEdge(p.s, p.u >= 0 ? 1 : -1) + 1))) return this.roadY(p.s);
    return this.terrainH(p.s, p.u);
  }
  surfaceAt(x, z, y) {
    const p = this.project(x, z, y ?? null), a = Math.abs(p.u);
    if (p.route) return a <= EDGE_U ? 1 : 0; // 枝（上野線）
    if (this.facAt(p.s, p.u)) return 1;
    if (p.s > this.ROUTE_LEN - 10 && p.s < this.ROUTE_LEN + 120 && a < 50) return 1;
    if (a <= 7.9) return 1;
    if (a <= EDGE_U) return this.season === 'winter' ? 3 : 1; // 冬は路肩が圧雪（少し滑る）
    return 0;
  }
  // 首都高の休憩施設の進入・合流車線がある区間
  facLane(s, side) { return this.fac.some(f => side === f.side && (s - f.s) * this.dir > -230 && (s - f.s) * this.dir < 450); }
  // 休憩施設の舗装の範囲（減速車線・駐車場・加速車線）にいれば施設を返す
  facAt(s, u) {
    for (const f of this.fac || []) { const lz = (s - f.s) * this.dir, lx = u * f.side;
      if (this.season === 'shutoko') { if (lz > -35 && lz < 75 && lx > 9 && lx < 21) return f; }
      else if (lz > -170 && lz < 420 && lx > 9.0 && lx < 13.6) { if (lz > -60 && lz < 290) return f; const t = lz < 0 ? (lz + 170) / 110 : (420 - lz) / 130; if (lx < 9.9 + 3.6 * clamp(t, 0, 1)) return f; }
      if (this.season !== 'shutoko' && lz > -5 && lz < 225 && lx >= 13.6 && lx < 112) return f; }
    return null;
  }
  // ---------- チャンク ----------
  buildChunks() {
    const b = this.bb, nx = Math.ceil((b.x1 - b.x0) / CH), nz = Math.ceil((b.z1 - b.z0) / CH);
    Object.assign(this, { cx0: b.x0, cz0: b.z0, ncx: nx, ncz: nz });
    for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) this.W.chunks.push({ cx, cz, x: b.x0 + cx * CH + CH / 2, z: b.z0 + cz * CH + CH / 2, cmds: [], m: null });
    this.W.chunkAt = (x, z) => this.chunkAt(x, z);
  }
  chunkAt(x, z) { const cx = clamp(Math.floor((x - this.cx0) / CH), 0, this.ncx - 1), cz = clamp(Math.floor((z - this.cz0) / CH), 0, this.ncz - 1); return this.W.chunks[cz * this.ncx + cx]; }
  // 枝（上野線）用のチャンク：背骨のグリッド内なら同じチャンク。外側は枝専用チャンクを足す（背骨の chunkAt の clamp 挙動を変えないため）
  branchChunkAt(x, z) {
    const fx = Math.floor((x - this.cx0) / CH), fz = Math.floor((z - this.cz0) / CH);
    if (fx >= 0 && fx < this.ncx && fz >= 0 && fz < this.ncz) return this.W.chunks[fz * this.ncx + fx];
    const m = this.extChunks || (this.extChunks = new Map()), key = fx + ',' + fz; let c = m.get(key);
    if (!c) { c = { cx: fx, cz: fz, x: this.cx0 + fx * CH + CH / 2, z: this.cz0 + fz * CH + CH / 2, cmds: [], m: null }; m.set(key, c); this.W.chunks.push(c); }
    return c;
  }
  add(s, fn) { const p = this.at(s); this.W.add(p.x, p.z, fn); }
  // 緑の案内標識などの文字テクスチャ（動的レイヤー）
  newDyn(draw) { this.dynReq = (this.dynReq || 0) + 1; const k = this.W.dyn.length; if (k >= DYN_COURSE) return L.WHITE; const lay = L['DYN' + k]; this.W.dyn.push({ lay, draw, u: this._dynU || null }); return lay; }
  // PERF-b4：未描画 dyn 層を近接優先（優先度0）→登録順（優先度1）で最大 max 件返す。エントリは変更しない
  dynPlan(max, x, z, r) {
    const p0 = [], p1 = [], r2 = r * r;
    for (const e of this.W.dyn) {
      if (e.drew) continue;
      const u = e.u; let near = !u || u.kind === 'always';
      if (!near) { let pts = null; try { pts = u.pts; } catch (_) { pts = null; } if (pts && pts.length) { for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - x, dz = pts[i + 1] - z; if (dx * dx + dz * dz <= r2) { near = true; break; } } } }
      (near ? p0 : p1).push(e);
      if (p0.length >= max) break;
    }
    return p0.concat(p1).slice(0, max);
  }
  greenSign(lines, opt = {}) { // 同じ内容の看板はテクスチャを使い回す（枚数に上限があるため）
    const c = this.signCache || (this.signCache = new Map()), key = JSON.stringify([lines, opt.bg, opt.scale]);
    if (!c.has(key)) c.set(key, this.drawSign(lines, opt));
    return c.get(key);
  }
  drawSign(lines, opt) {
    return this.newDyn(ctx => { ctx.fillStyle = opt.bg || '#0b6b3a'; ctx.fillRect(0, 0, 256, 256); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 244, 244);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const n = lines.length;
      lines.forEach((t, i) => { let sz = (i === 0 && n > 1 ? 54 : 46) * (opt.scale || 1); ctx.font = `800 ${sz}px ${FONT}`; const w = ctx.measureText(t).width; if (w > 225) { sz *= 225 / w; ctx.font = `800 ${sz}px ${FONT}`; } ctx.fillText(t, 128, 256 / (n + 1) * (i + 1)); }); });
  }
  // ---------- 生成 ----------
  facilities() {
    const D = this.D; this.fac = this.FAC_KM.map(([id, type, km], i) => { const baseS = km * 1000 / this.DIST_SCALE, eastPA = id === 'eifuku', s = baseS; return { id, type, km, s, side: eastPA ? -1 : 1, name: eastPA ? '永福PA' : D.fac[i], y: this.roadY(s + 110) }; });
    this.endY = this.roadY(this.direction === 'east' ? 0 : this.ROUTE_LEN);
  }
  // 登録ユニット列（PERF-b1）：populate の処理列を、現行の実行順序のまま隣接呼び出しごとに区切ったもの。
  // 同期モードは全ユニットを元の順で即実行（現行と同一）。遅延モードは always だけ実行し、残りは regPump / regEnsure / 初期集合で実行する。
  populate() {
    resetPlateauChunkInfo(); // R5W-3：ワールド再生成時に要求記録（チャンク強参照）を捨てる
    const season = this.season, units = this.regUnits = [];
    const BAND = 2500, BRANCH_WIN = 2500, S1 = this.ROUTE_LEN + 100;
    const spinePts = (a, b) => { const o = []; for (let s = a; s < b; s += 250) { const p = this.at(s); o.push(p.x, p.z); } const p = this.at(Math.min(b, S1)); o.push(p.x, p.z); return o; };
    const routePts = ri => { const R = this.routes[ri], o = []; let lx = 0, lz = 0, acc = 1e9; for (let i = 0; i < R.N; i++) { if (i > 0) acc += Math.hypot(R.X[i] - lx, R.Z[i] - lz); lx = R.X[i]; lz = R.Z[i]; if (acc >= 250 || i === R.N - 1 || i === 0) { o.push(lx, lz); acc = 0; } } return o; };
    const U = (kind, run, o = {}) => { const u = { done: false, kind, s0: o.s0, s1: o.s1, route: o.route, pts: o.pts || null, run };
      if (o.ptsFn) { let v = null; Object.defineProperty(u, 'pts', { get: () => v || (v = o.ptsFn()), enumerable: true, configurable: true }); } // 点列は最初に近さを判定するときまで作らない（分岐データの構築を起動直後に払わない）
      units.push(u); return u; };
    // PERF-b2：背骨のバンド列ユニット。窓 {s0,s1} は半開区間（最初は s0=-Infinity、最後は s1=Infinity で端の取りこぼしを防ぐ）
    const bandWin = (a, b) => ({ s0: a <= S_START ? -Infinity : a, s1: b >= S1 ? Infinity : b });
    const bandUnits = (run, o = {}) => { const out = []; for (let a = S_START; a < S1; a += BAND) { const b = Math.min(S1, a + BAND), win = bandWin(a, b), k = out.length;
      out.push(U('band', () => run(win, k), { s0: a, s1: b, ...(o.ptsFn ? { ptsFn: () => o.ptsFn(win, a, b) } : { pts: spinePts(a, b) }) })); } return out; };
    const E = (route, run) => U('edge', run, { route }); // pts は全ユニット登録後に作る
    // 背骨 s バンド：区間（50m）と壁（8m）
    for (let a = S_START; a < S1; a += BAND) { const b = Math.min(S1, a + BAND);
      U('band', () => { for (let s = a; s < b; s += 50) { const s0 = s, s1 = Math.min(S1, s + 50); this.add((s0 + s1) / 2, g => this.segment(g, s0, s1)); } }, { s0: a, s1: b, pts: spinePts(a, b) }); }
    for (let a = S_START; a < S1; a += BAND) { const b = Math.min(S1, a + BAND);
      U('band', () => { for (let s = S_START + 8 * Math.ceil((a - S_START) / 8); s < b && s < this.ROUTE_LEN + 5; s += 8) this.wallStep(s, season); }, { s0: a, s1: b, pts: spinePts(a, b) }); }
    // 出発地の奥（s=-150）の壁
    U('always', () => { const a = this.pos(S_START + 1, -10), b = this.pos(S_START + 1, 10); this.W.addWall(a[0], a[2], b[0], b[2], -50, 500); });
    U('always', () => { for (const f of this.fac) this.facility(f); });
    U('always', () => { this.startArea(); this.destination(); this.destFar(); this.signs(); });
    if (season === 'shutoko') {
      U('always', () => { this.farT = new Map(); this.GB = GB; }); // farT（遠景の粗い地形）はチャンク単位の GB。複数バンドが同じチャンクの GB を共有する
      U('global', () => { this.farMountains(); });
      bandUnits(win => this.farStrip(win));
    } else U('global', () => { this.farView(); });
    U('always', () => { this.feats = this.buildFeats(); });
    if (season === 'shutoko') {
      const east = this.direction === 'east';
      // 門型標識の位置は Roadside のバンド登録より前に確定させておく（Guides・Jct の「近くに既にある」判定が窓の実行順に依らない）
      U('global', () => { this.shutokoLandmarks(); this.shutokoJcts(); const gs = this.gantryS || (this.gantryS = []); gs.push(18.92 * 1000 / this.DIST_SCALE, 27.1 * 1000 / this.DIST_SCALE); });
      const roadU = bandUnits(win => this.shutokoRoadside(win));
      if (!east) U('global', () => { this.shutokoGuides(); this.shutokoSigns(); });
      // 背骨の景観 builder（相対順序は従来と同じ：Jct → C1 … S6 → Town → Street/Deco/Hakozaki → Ground → Infill）。
      // 窓化できるもの（Jct / Town / Ground / Infill）はバンド列、残り（C1〜S6、Street/Deco/Hakozaki ＝ 合計 約0.3秒）は eager の global。
      let jBand = null; // バンドごとの分岐の世界座標点（最初に必要になったときに1度だけ作る）。バンドの点列＝背骨サンプル＋そのバンドに属する分岐（平均 s）の点
      const jctPts = (a, b) => { if (!jBand) { jBand = Array.from({ length: Math.ceil((S1 - S_START) / BAND) }, () => []); for (const [, pts] of closedBranches(this)) { const m = jctMidS(pts); let kk = 0; while (kk < jBand.length - 1 && m >= S_START + (kk + 1) * BAND) kk++; for (const q of pts) { const p = this.pos(...q); jBand[kk].push(p[0], p[2]); } } } return spinePts(a, b).concat(jBand[Math.round((a - S_START) / BAND)]); };
      const jctU = bandUnits(win => buildJct(this, win), { ptsFn: (win, a, b) => jctPts(a, b) });
      U('global', () => { buildC1(this); buildRyogoku(this); buildArakawa(this); buildShibuya(this); buildWest(this); buildToll(this); buildTakaido(this); buildS6(this); });
      const townU = bandUnits(win => buildTown(this, win));
      U('global', () => { buildStreet(this); buildDeco(this); buildHakozaki(this); });
      const groundU = bandUnits(win => buildGround(this, win));
      const plateauU = bandUnits(win => drawPlateauLod2(this, PLATEAU_CHUO.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_CHUO) }));
      const plateauMinatoU = bandUnits(win => drawPlateauLod2(this, PLATEAU_MINATO.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_MINATO) }));
      const plateauShibuyaU = bandUnits(win => drawPlateauLod2(this, PLATEAU_SHIBUYA.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_SHIBUYA) }));
      const plateauSuginamiU = bandUnits(win => drawPlateauLod2(this, PLATEAU_SUGINAMI.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_SUGINAMI) }));
      const plateauEdogawaU = bandUnits(win => drawPlateauLod2(this, PLATEAU_EDOGAWA.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_EDOGAWA) }));
      const plateauKotoU = bandUnits(win => drawPlateauLod2(this, PLATEAU_KOTO.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_KOTO) }));
      const plateauSumidaU = bandUnits(win => drawPlateauLod2(this, PLATEAU_SUMIDA.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_SUMIDA) }));
      const plateauMitakaU = bandUnits(win => drawPlateauLod2(this, PLATEAU_MITAKA.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_MITAKA) }));
      const plateauChofuU = bandUnits(win => drawPlateauLod2(this, PLATEAU_CHOFU.filter(b => b.s >= win.s0 && b.s < win.s1), { app: PLATEAU_AREA.get(PLATEAU_CHOFU) }));
      // Infill は「空きを埋める」ので他の窓化 builder より後。遅延モードで隣のバンドの Town 等が後から追加されないよう、前後のバンドの前提ユニットを先に済ませる（同期モードでは全て実行済みで何も起きない）
      bandUnits((win, k) => { for (const d of [0, 1, -1]) for (const arr of [roadU, jctU, townU, groundU, plateauU, plateauMinatoU, plateauShibuyaU, plateauSuginamiU, plateauEdogawaU, plateauKotoU, plateauSumidaU, plateauMitakaU, plateauChofuU]) if (arr[k + d]) this.regRun(arr[k + d]); buildInfill(this, win); });
      // 枝関連標識：greenSign の動的レイヤー番号を背骨側の標識とずらさないよう、背骨の景観の構築後に置く（元の順序のまま）
      if (east) { E(1, () => this.shutokoUenoSigns()); E(3, () => this.shutokoMukojimaSigns()); E(5, () => this.shutokoC1NorthSignsE()); E(7, () => this.shutokoMeguroSigns()); E(13, () => this.shutokoC2SSigns()); E(14, () => this.shutokoShinjuku4Signs()); }
      else { E(2, () => this.shutokoFukagawaSigns()); E(4, () => this.shutokoDaibaSigns()); E(12, () => this.shutokoHanedaSigns()); E(5, () => this.shutokoC1NorthSignsW()); E(8, () => this.shutokoYogaSigns()); E(9, () => this.shutokoC2NWSigns()); }
      E(1, () => drawUeno(this)); E(2, () => drawFukagawa(this));
      // R4-1：深川線の PLATEAU（江東区）。路線弧長 s を 2,500m 窓に分けた edge ユニット（背骨 bandUnits の枝版）。pts は窓内の中心線サンプル（約250m）
      { const R2 = this.routes[2], lo = PLATEAU_FUKAGAWA_KOTO[0].s, hi = PLATEAU_FUKAGAWA_KOTO[PLATEAU_FUKAGAWA_KOTO.length - 1].s;
        for (let a = Math.floor(lo / BRANCH_WIN) * BRANCH_WIN; a <= hi; a += BRANCH_WIN) { const b = a + BRANCH_WIN, last = b > hi, pts = [];
          for (let s = a; s < b; s += 250) { const i = Math.min(R2.N - 1, Math.round(s / R2.step)); pts.push(R2.X[i], R2.Z[i]); }
          const ie = Math.min(R2.N - 1, Math.round(Math.min(b, hi) / R2.step)); pts.push(R2.X[ie], R2.Z[ie]);
          U('edge', () => drawPlateauLod2(this, PLATEAU_FUKAGAWA_KOTO.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(PLATEAU_FUKAGAWA_KOTO) }), { route: 2, s0: a, s1: b, pts }); } } E(3, () => drawMukojima(this)); E(4, () => drawDaiba(this));
      // R4-4：台場線 routes[4] の PLATEAU（港区。江東区は dedup 後 0 棟のためファイル無し）。深川線・湾岸線と同方式：路線弧長 s を 2,500m 窓に分けた edge ユニット。pts は窓内の中心線サンプル（約250m）
      { const R4 = this.routes[4];
        for (const DATA of [PLATEAU_DAIBA_MINATO]) { const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / BRANCH_WIN) * BRANCH_WIN; a <= hi; a += BRANCH_WIN) { const b = a + BRANCH_WIN, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(R4.N - 1, Math.round(s / R4.step)); pts.push(R4.X[i], R4.Z[i]); }
            const ie = Math.min(R4.N - 1, Math.round(Math.min(b, hi) / R4.step)); pts.push(R4.X[ie], R4.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: 4, s0: a, s1: b, pts }); } } }
      E(5, () => drawC1North(this));
      E(6, () => { drawIkebukuro(this); drawIkebukuroSigns(this); });
      E(7, () => drawMeguro(this)); E(8, () => drawYoga(this)); E(9, () => drawC2NW(this)); E(10, () => drawC2East(this)); /* R4-3：C2東側 routes[10] の PLATEAU（板橋区・北区・荒川区・足立区・葛飾区＝自治体ごと1ファイル）。深川線・湾岸線と同方式：路線弧長 s を 2,500m 窓に分けた edge ユニット */
      { const R10 = this.routes[10];
        for (const DATA of [PLATEAU_C2E_ITABASHI, PLATEAU_C2E_KITA, PLATEAU_C2E_ARAKAWA, PLATEAU_C2E_ADACHI, PLATEAU_C2E_KATSUSHIKA]) { const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / BRANCH_WIN) * BRANCH_WIN; a <= hi; a += BRANCH_WIN) { const b = a + BRANCH_WIN, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(R10.N - 1, Math.round(s / R10.step)); pts.push(R10.X[i], R10.Z[i]); }
            const ie = Math.min(R10.N - 1, Math.round(Math.min(b, hi) / R10.step)); pts.push(R10.X[ie], R10.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: 10, s0: a, s1: b, pts }); } } }
      E(11, () => drawWangan(this)); // R4-2：湾岸線（西）routes[11] の PLATEAU（江東区・港区・品川区・大田区＝自治体ごと1ファイル）。深川線と同方式：路線弧長 s を 2,500m 窓に分けた edge ユニット。pts は窓内の中心線サンプル（約250m）
      { const R11 = this.routes[11];
        for (const DATA of [PLATEAU_WANGAN_KOTO, PLATEAU_WANGAN_MINATO, PLATEAU_WANGAN_SHINAGAWA, PLATEAU_WANGAN_OTA]) { const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / BRANCH_WIN) * BRANCH_WIN; a <= hi; a += BRANCH_WIN) { const b = a + BRANCH_WIN, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(R11.N - 1, Math.round(s / R11.step)); pts.push(R11.X[i], R11.Z[i]); }
            const ie = Math.min(R11.N - 1, Math.round(Math.min(b, hi) / R11.step)); pts.push(R11.X[ie], R11.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: 11, s0: a, s1: b, pts }); } } }
      E(19, () => drawWanganEast(this)); E(20, () => drawC2Kasai(this)); E(12, () => drawHaneda(this)); E(13, () => drawC2S(this));
      // R4-5：羽田線 routes[12]（港区・品川区）と羽田線南側 routes[59]（品川区・大田区）の PLATEAU。2路線は別 route。自治体ごと1ファイル、路線弧長 s を 2,500m 窓に分けた edge ユニット（深川線・湾岸線と同方式）。pts は窓内の中心線サンプル（約250m）
      for (const [RI, FILES] of [[12, [PLATEAU_HANEDA_MINATO, PLATEAU_HANEDA_SHINAGAWA]], [59, [PLATEAU_HANEDA_SOUTH_SHINAGAWA, PLATEAU_HANEDA_SOUTH_OTA]]]) { const RR = this.routes[RI];
        for (const DATA of FILES) { const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / BRANCH_WIN) * BRANCH_WIN; a <= hi; a += BRANCH_WIN) { const b = a + BRANCH_WIN, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(RR.N - 1, Math.round(s / RR.step)); pts.push(RR.X[i], RR.Z[i]); }
            const ie = Math.min(RR.N - 1, Math.round(Math.min(b, hi) / RR.step)); pts.push(RR.X[ie], RR.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: RI, s0: a, s1: b, pts }); } } }
      // R4-6：C1北半分 routes[5]（千代田区・中央区・港区。自治体ごと1ファイル）の PLATEAU。路線弧長 s を窓に分けた edge ユニット（深川線・羽田線と同方式）。千代田区の丸の内〜大手町（s≈8,000〜10,500）が極端に密（窓2,500mだと1ユニット約36万頂点）なため、この路線だけ窓を 1,000m にして起動負荷を分散する（描画内容は不変）。pts は窓内の中心線サンプル（約250m）
      { const R5 = this.routes[5], W5 = 1000;
        for (const DATA of [PLATEAU_C1N_MINATO, PLATEAU_C1N_CHIYODA, PLATEAU_C1N_CHUO]) { const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / W5) * W5; a <= hi; a += W5) { const b = a + W5, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(R5.N - 1, Math.round(s / R5.step)); pts.push(R5.X[i], R5.Z[i]); }
            const ie = Math.min(R5.N - 1, Math.round(Math.min(b, hi) / R5.step)); pts.push(R5.X[ie], R5.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: 5, s0: a, s1: b, pts }); } } }
      // R4-7：5号池袋線 routes[6]（千代田区・新宿区・文京区・豊島区・板橋区・北区パッケージ）と池袋線延伸 routes[17]（板橋区・戸田市パッケージ）の PLATEAU。2路線は別 route。ファイル名＝select 順の初出パッケージ（mesh ファイルは区をまたいで同一建物を含む）。路線弧長 s を窓に分けた edge ユニット（C1北と同方式）。文京区〜豊島区（s≈7,000〜9,500）が密なため池袋線は窓 1,000m、延伸は 2,500m。pts は窓内の中心線サンプル（約250m）
      for (const [RI, W7, FILES] of [[6, 1000, [PLATEAU_IKE_CHIYODA, PLATEAU_IKE_SHINJUKU, PLATEAU_IKE_BUNKYO, PLATEAU_IKE_TOSHIMA, PLATEAU_IKE_ITABASHI, PLATEAU_IKE_KITA]], [17, 2500, [PLATEAU_IKN_ITABASHI, PLATEAU_IKN_TODA]]]) { const RR = this.routes[RI];
        for (const DATA of FILES) { if (!DATA.length) continue; const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / W7) * W7; a <= hi; a += W7) { const b = a + W7, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(RR.N - 1, Math.round(s / RR.step)); pts.push(RR.X[i], RR.Z[i]); }
            const ie = Math.min(RR.N - 1, Math.round(Math.min(b, hi) / RR.step)); pts.push(RR.X[ie], RR.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: RI, s0: a, s1: b, pts }); } } }
      // R4-8：6号向島線 routes[3]（墨田区・台東区・荒川区パッケージ）と1号上野線 routes[1]（台東区・千代田区・中央区パッケージ）の PLATEAU。ファイル名＝select 順の初出パッケージ（区の実帰属は buildingID）。路線弧長 s を窓 2,500m に分けた edge ユニット。pts は窓内の中心線サンプル（約250m）
      for (const [RI, W8, FILES] of [[3, 2500, [PLATEAU_MUKO_SUMIDA, PLATEAU_MUKO_TAITO, PLATEAU_MUKO_ARAKAWA]], [1, 2500, [PLATEAU_UENO_TAITO, PLATEAU_UENO_CHIYODA, PLATEAU_UENO_CHUO]]]) { const RR = this.routes[RI];
        for (const DATA of FILES) { if (!DATA.length) continue; const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / W8) * W8; a <= hi; a += W8) { const b = a + W8, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(RR.N - 1, Math.round(s / RR.step)); pts.push(RR.X[i], RR.Z[i]); }
            const ie = Math.min(RR.N - 1, Math.round(Math.min(b, hi) / RR.step)); pts.push(RR.X[ie], RR.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: RI, s0: a, s1: b, pts }); } } }
      // R4-9：6号三郷線 routes[15]（足立区・八潮市・三郷市パッケージ）と S1川口線 routes[16]（足立区・川口市パッケージ）の PLATEAU。2路線は別 route。八潮・三郷・川口は LOD1 のみ（元データの提供状況）。ファイル名＝select 順の初出パッケージ。路線弧長 s を窓 2,500m に分けた edge ユニット。pts は窓内の中心線サンプル（約250m）
      for (const [RI, W9, FILES] of [[15, 2500, [PLATEAU_MISATO_ADACHI, PLATEAU_MISATO_YASHIO, PLATEAU_MISATO_MISATO]], [16, 2500, [PLATEAU_KAWAGUCHI_ADACHI, PLATEAU_KAWAGUCHI_KAWAGUCHI]]]) { const RR = this.routes[RI];
        for (const DATA of FILES) { if (!DATA.length) continue; const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / W9) * W9; a <= hi; a += W9) { const b = a + W9, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(RR.N - 1, Math.round(s / RR.step)); pts.push(RR.X[i], RR.Z[i]); }
            const ie = Math.min(RR.N - 1, Math.round(Math.min(b, hi) / RR.step)); pts.push(RR.X[ie], RR.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: RI, s0: a, s1: b, pts }); } } }
      // R4-18：アクアライン routes[32]（木更津市 s 20,804〜21,872 の 112 棟）も同ループ。川崎側は新規0棟のため投入なし。
      // R4-17：神奈川本線群 K6川崎線 routes[31]（川崎市）・K3狩場線 [38]・K5大黒線 [40]・K7横浜北線 [48]・K2三ツ沢線 [54]（いずれも横浜市）・湾岸分岐線 [61]（大田区）も同ループ（窓 2,500m）。0棟の大田区(K6)・品川区(分岐線)は投入なし。
      // R4-14：用賀延伸 routes[8]（世田谷区・渋谷区、s 0〜9,371）も同ループ。
      // R4-14：KK線 routes[58]（千代田区・中央区、s 192〜2,794）も同ループ。
      // R4-14：八重洲線 routes[29]（千代田区、s 0〜2,993）も同ループ。
      // R4-14：4号新宿線都心側 routes[14]（千代田区・港区・新宿区の3ファイル、s 384〜9,060）も同ループ（窓 2,500m）。
      // R4-13：目黒線 routes[7]（港区・目黒区・品川区の3ファイル、s 22〜8,601）も同ループ（窓 2,500m）。
      // R4-13：C2品川線 routes[13]（品川区・目黒区・渋谷区の3ファイル、s 414〜14,317）も同ループ（窓 2,500m）。
      // R4-12：C2西側 routes[9]（渋谷・新宿・中野・豊島・板橋の5ファイル、s 0〜12,218）も同ループ（窓 2,500m）。
      // R4-11：京葉道路 routes[34]（江戸川区パッケージ、s 122〜1,711）も同ループ。東関東道 routes[33] は PLATEAU 提供なし／回廊外のため投入0棟（BRANCH_REAL にも入れない）。
      // R4-10：10号晴海線 routes[24]（江東区パッケージ）・C2葛西区間 routes[20]（葛飾区・江戸川区パッケージ）・7号小松川線接続区間 routes[21]（江戸川区パッケージ）の PLATEAU。3路線は別 route。ファイル名＝select 順の初出パッケージ。路線弧長 s を窓 2,500m に分けた edge ユニット。pts は窓内の中心線サンプル（約250m）
      for (const [RI, W10, FILES] of [[24, 2500, [PLATEAU_HARUMI_KOTO]], [20, 2500, [PLATEAU_C2KASAI_KATSUSHIKA, PLATEAU_C2KASAI_EDOGAWA]], [21, 2500, [PLATEAU_KEIYO_EDOGAWA]], [34, 2500, [PLATEAU_KEIYODOURO_EDOGAWA]], [9, 2500, [PLATEAU_C2NW_SHIBUYA, PLATEAU_C2NW_SHINJUKU, PLATEAU_C2NW_NAKANO, PLATEAU_C2NW_TOSHIMA, PLATEAU_C2NW_ITABASHI]], [13, 2500, [PLATEAU_C2S_SHINAGAWA, PLATEAU_C2S_MEGURO, PLATEAU_C2S_SHIBUYA]], [7, 2500, [PLATEAU_MEGURO_MINATO, PLATEAU_MEGURO_MEGURO, PLATEAU_MEGURO_SHINAGAWA]], [14, 2500, [PLATEAU_SHINJUKU4_CHIYODA, PLATEAU_SHINJUKU4_MINATO, PLATEAU_SHINJUKU4_SHINJUKU]], [29, 2500, [PLATEAU_YAESU_CHIYODA]], [58, 2500, [PLATEAU_KK_CHIYODA, PLATEAU_KK_CHUO]], [8, 2500, [PLATEAU_YOGA_SETAGAYA, PLATEAU_YOGA_SHIBUYA]], [18, 2500, [PLATEAU_OMIYA_TODA, PLATEAU_OMIYA_SAITAMA]], [30, 2500, [PLATEAU_S2_SAITAMA]], [35, 2500, [PLATEAU_YOKOHANE_KAWASAKI, PLATEAU_YOKOHANE_YOKOHAMA]], [11, 2500, [PLATEAU_WANGAN_KAWASAKI, PLATEAU_WANGAN_YOKOHAMA]], [31, 2500, [PLATEAU_K6_KAWASAKI]], [38, 2500, [PLATEAU_K3_YOKOHAMA]], [40, 2500, [PLATEAU_K5_YOKOHAMA]], [48, 2500, [PLATEAU_K7_YOKOHAMA]], [54, 2500, [PLATEAU_K2_YOKOHAMA]], [61, 2500, [PLATEAU_BUNKI_OTA]], [32, 2500, [PLATEAU_AQUA_KISARAZU]]]) { const RR = this.routes[RI];
        for (const DATA of FILES) { if (!DATA.length) continue; const lo = DATA[0].s, hi = DATA[DATA.length - 1].s;
          for (let a = Math.floor(lo / W10) * W10; a <= hi; a += W10) { const b = a + W10, last = b > hi, pts = [];
            for (let s = a; s < b; s += 250) { const i = Math.min(RR.N - 1, Math.round(s / RR.step)); pts.push(RR.X[i], RR.Z[i]); }
            const ie = Math.min(RR.N - 1, Math.round(Math.min(b, hi) / RR.step)); pts.push(RR.X[ie], RR.Z[ie]);
            U('edge', () => drawPlateauLod2(this, DATA.filter(q => q.s >= a && (last || q.s < b)), { branch: true, app: PLATEAU_AREA.get(DATA) }), { route: RI, s0: a, s1: b, pts }); } } }
      E(14, () => { drawShinjuku4(this); drawShinjuku4Signs(this); });
      E(15, () => { drawMisato(this); drawMisatoSigns(this); }); E(16, () => { drawKawaguchi(this); drawKawaguchiSigns(this); }); E(17, () => { drawIkebukuroNorth(this); drawIkebukuroNorthSigns(this); });
      E(20, () => drawC2KasaiSigns(this)); E(18, () => drawOmiya(this)); E(21, () => { drawKeiyo(this); drawKeiyoSigns(this); });
      E(22, () => drawRampA(this)); E(23, () => drawRampB(this)); E(22, () => drawKomatsugawaSigns(this));
      E(24, () => drawHarumi(this)); E(25, () => drawHarumiInEast(this)); E(26, () => drawHarumiInWest(this)); E(27, () => drawHarumiOutEast(this)); E(28, () => drawHarumiOutWest(this)); E(24, () => drawHarumiJctSigns(this));
      E(29, () => { drawYaesu(this); drawYaesuSigns(this); });
      E(30, () => { drawS2(this); drawS2Signs(this); });
      E(31, () => { drawK6(this); drawK6Signs(this); });
      E(32, () => { drawAqua(this); drawAquaSigns(this); });
      E(33, () => { drawToukanto(this); drawToukantoSigns(this); }); E(34, () => { drawKeiyodouro(this); drawKeiyodouroSigns(this); });
      E(35, () => { drawK1(this); drawK1Signs(this); }); E(38, () => { drawK3(this); drawK3Signs(this); }); E(39, () => drawRampE(this)); E(40, () => { drawK5(this); drawK5Signs(this); }); E(41, () => drawK5RampE(this)); E(42, () => drawK5RampF(this)); E(43, () => drawK5RampG(this)); E(44, () => drawK5RampH(this)); E(45, () => drawK5RampI(this)); E(46, () => drawK5RampJ(this)); E(47, () => drawK5RampK(this)); E(48, () => { drawK7(this); drawK7Signs(this); }); E(49, () => drawK7RampL(this)); E(50, () => drawK7RampM1(this)); E(51, () => drawK7RampM2(this)); E(52, () => drawK7RampN(this)); E(53, () => drawK7RampO(this)); E(54, () => { drawK2(this); drawK2Signs(this); }); E(55, () => drawK2RampP(this)); E(56, () => drawK2RampQ(this)); E(57, () => drawK2RampR(this)); E(58, () => { drawKK(this); drawKKSigns(this); }); E(59, () => drawHanedaSouth(this)); E(60, () => drawYashioRamp(this)); E(61, () => { drawWanganBunki(this); drawWanganBunkiSigns(this); }); E(36, () => drawRampC(this)); E(37, () => drawRampD(this));
      // 枝ユニットのサンプル点：当該路線の中心線（約250m）＋その始点・終点の近く（1,500m 以内）を通る他路線の点（標識が他路線上にあるため）
      const own = new Map(), all = this.routes.map((_, i) => routePts(i));
      for (const u of units) if (u.kind === 'edge' && !u.pts) { // pts を持つ窓分割ユニット（深川線 PLATEAU）はそのまま
        if (!own.has(u.route)) { const mine = all[u.route], pts = mine.slice(), ends = [[mine[0], mine[1]], [mine[mine.length - 2], mine[mine.length - 1]]];
          for (let ri = 0; ri < all.length; ri++) if (ri !== u.route) { const o = all[ri]; for (let i = 0; i < o.length; i += 2) if (ends.some(([ex, ez]) => Math.hypot(o[i] - ex, o[i + 1] - ez) < 1500)) pts.push(o[i], o[i + 1]); }
          own.set(u.route, pts); }
        u.pts = own.get(u.route);
      }
    }
    if (!this.lazyReg) for (const u of units) this.regRun(u);
    else for (const u of units) if (u.kind === 'always') this.regRun(u);
  }
  wallStep(s, season) {
    const a = this.pos(s, 0), b = this.pos(s + 8, 0), y0 = Math.min(a[1], b[1]) - 1.5, y1 = Math.max(a[1], b[1]) + 1.3;
    this.W.addWall(a[0], a[2], b[0], b[2], y0, y1); // 中央分離帯（反対車線へは出られない）
    for (const side of [1, -1]) { if (this.fac.some(f => { if (side !== f.side) return false; const d = season === 'shutoko' ? this.dir : 1, a = (s - f.s) * d, b = a + 8 * d; return Math.max(a, b) > -170 && Math.min(a, b) < 420; })) continue; // 施設の開口は進行方向基準
      const p = this.pos(s, side * 9.95), q = this.pos(s + 8, side * 9.95); this.W.addWall(p[0], p[2], q[0], q[2], y0, y1); }
  }
  // ユニットを1つ実行（登録中は背骨だけで project する。populate 時と同じ条件）
  regRun(u) {
    if (u.done) return; u.done = true; const so = this.spineOnly, du = this._dynU; this.spineOnly = true; this._dynU = u;
    try { u.run(); } finally { this.spineOnly = so; this._dynU = du; }
  }
  regPending() { let n = 0; for (const u of this.regUnits) if (!u.done) n++; return n; }
  regNear(u, cs, r) { const p = u.pts; if (!p) return false; const r2 = r * r; for (let i = 0; i < p.length; i += 2) for (let k = 0; k < cs.length; k += 2) { const dx = p[i] - cs[k], dz = p[i + 1] - cs[k + 1]; if (dx * dx + dz * dz <= r2) return true; } return false; }
  // 初期集合（未実行の global ＋ 中心点から半径 r 内の band/edge）。元の順序の部分列
  regInitial(x, z, px = x, pz = z, r = 1600) { const cs = [x, z, px, pz]; return this.regUnits.filter(u => !u.done && (u.kind === 'global' || ((u.kind === 'band' || u.kind === 'edge') && this.regNear(u, cs, r)))); }
  // list の先頭から予算内で実行（最低1つ）。戻り値＝実行した個数
  regTake(list, budgetMs, from = 0) { const t0 = performance.now(); let i = from; while (i < list.length) { this.regRun(list[i++]); if (performance.now() - t0 >= budgetMs) break; } return i - from; }
  regPump(budgetMs, x, z, px = x, pz = z, r = 1600) {
    const cs = [x, z, px, pz], t0 = performance.now(); let n = 0;
    for (const u of this.regUnits) { if (u.done || (u.kind !== 'band' && u.kind !== 'edge') || !this.regNear(u, cs, r)) continue; this.regRun(u); n++; if (performance.now() - t0 >= budgetMs) break; }
    return n;
  }
  regEnsure(x, z, r = 1600) { const cs = [x, z]; for (const u of this.regUnits) if (!u.done && (u.kind === 'band' || u.kind === 'edge') && this.regNear(u, cs, r)) this.regRun(u); }
  // win = { s0, s1 }（任意）：固定 s の項目はその s を含む窓でだけ、s ループは窓でクランプして登録する（PERF-b2）。省略時は全域
  shutokoRoadside(win) {
    const K = km => km * 1000 / this.DIST_SCALE, inW = s => !win || (s >= win.s0 && s < win.s1);
    // 実在する公園・緑地だけを道路脇の樹木の塊として配置する。
    const groves=[];
    for(const [km,side,len,width] of groves){const center=K(km),half=len/(2*this.DIST_SCALE);for(let ss=center-half;ss<center+half;ss+=34)if(inW(ss))this.add(ss,g=>{for(let i=0;i<3;i++){const s=ss+this.R()*28,u=side*(15+this.R()*width),p=this.pos(s,u),y=this.terrainH(s,u);if(wetAt(this,p[0],p[2],3))continue;this.tree(g.s,'green',p[0],y,p[2],1.6+this.R()*.8,this.R);}});}
    // 本線料金所は shuto_toll.js
    // 箱崎はビル3階のPA。対向側に見える永福PAは休憩施設データに含めない。
    { const s=K(9.7); if(inW(s)) this.add(s,g=>{ const q=this.pos(s,-30); g.s.box(q[0]-11,groundAt(s)-1,q[2]-20,q[0]+11,q[1]+9,q[2]+20,{c:[.62,.65,.67],side:{lay:L.OFFICE,tw:5,th:12}}); g.s.box(q[0]-12,q[1]+9,q[2]-21,q[0]+12,q[1]+10,q[2]+21,{c:[.38,.4,.42]}); g.s.box(q[0]-4,q[1]+10,q[2]-14,q[0]+4,q[1]+11,q[2]+14,{c:[.12,.42,.3]}); }); }
    // 7号左手の縦スリット入りコンクリート施設と、両国JCTの低い右側擁壁。
    const seven=K(1.55),sp=this.pos(seven,36),sf=[[sp[0]-8,sp[2]-24],[sp[0]+8,sp[2]-24],[sp[0]-8,sp[2]+24],[sp[0]+8,sp[2]+24]];if(inW(seven)&&this.footprintClear(sf,seven,13))this.add(seven,g=>{const p=this.pos(seven,36);g.s.box(p[0]-8,this.terrainH(seven,36),p[2]-24,p[0]+8,this.terrainH(seven,36)+18,p[2]+24,{c:[.65,.67,.67]});for(let z=-20;z<=20;z+=5)g.s.box(p[0]-8,this.terrainH(seven,36)+2,p[2]+z,p[0]-7.7,this.terrainH(seven,36)+16,p[2]+z+1.4,{c:[.38,.4,.41]});});
    // 永福PAは上り線専用。下り本線の反対側に遠景の建物と案内板だけ置く。
    const eif=K(30.85), ep=this.pos(eif,-17);
    if(this.direction!=='east'&&inW(eif)) this.add(eif,g=>{const q=this.pos(eif,-28);g.s.setXf(q[0],q[1],q[2],this.at(eif).h);g.s.box(-11,groundAt(eif)-q[1]-1,-20,11,10,20,{c:[.66,.67,.68],side:{lay:L.OFFICE,tw:4,th:9}});g.s.clearXf();const sign=this.greenSign(['永福PA','上り線'],{scale:.8}),a=this.pos(eif,-11),b=this.pos(eif,-16);g.s.panel(a[0],a[2],b[0],b[2],a[1]+10,a[1]+13,.05,[-Math.sin(this.at(eif).h),0,-Math.cos(this.at(eif).h)],{c:[1,1,1],mat:16,lay:sign});void ep;});
    // 谷町JCT直後の蓋掛けは shuto_shibuya.js
    if(inW(K(18.92))){const gateSign=this.greenSign(['3 東名・渋谷'],{bg:'#006b3c',scale:.9}); this.gantry(K(18.92),gateSign);}
    // 西新宿JCT標識は山手トンネル内の門型設備。
    if(inW(K(27.1))){const westSign=this.greenSign(['4 中央道・高井戸'],{bg:'#006b3c',scale:.9}); this.gantry(K(27.1),westSign);}
    for(let s0=K(22.75);s0<K(23.05);s0+=50)if(inW(s0))this.add(s0,g=>{const p=this.pos(s0,10.3,1.1),q=this.pos(s0+50,10.3,1.1),p2=this.pos(s0,10.3,5.5),q2=this.pos(s0+50,10.3,5.5);g.s.quadN(p,q,q2,p2,this.sideN(s0,-1),{c:[.78,.81,.82]});g.s.beam(p2,q2,.18,{c:[.18,.48,.31]});});
    if(inW(K(23.0))){const routePole=this.greenSign(['渋谷線 3'],{bg:'#006b3c',scale:.65});this.add(K(23.0),g=>{const s=K(23.0),p=this.pos(s,10.7),q=this.pos(s,11.5);g.s.box(p[0]-.12,p[1],p[2]-.12,p[0]+.12,p[1]+5,p[2]+.12,{c:[.62,.64,.64]});g.s.panel(p[0],p[2],q[0],q[2],p[1]+3.2,p[1]+4.5,.05,[-Math.sin(this.at(s).h),0,-Math.cos(this.at(s).h)],{c:[1,1,1],mat:16,lay:routePole});});}
    // 4号線高井戸出口の路面案内ペイント。
    const paintS=K(32.8); if(inW(paintS)) this.add(paintS,g=>{for(const u of [2.8,5.8]){const a=this.pos(paintS-3,u-1,.035),b=this.pos(paintS-3,u+1,.035),c=this.pos(paintS+7,u+1,.035),d=this.pos(paintS+7,u-1,.035);g.d2.quadN(a,b,c,d,[0,1,0],{c:[1,1,1]});}const p=this.pos(paintS,4.3,.04);g.s.setXf(p[0],p[1],p[2],this.at(paintS).h);g.s.box(-2,.01,-3,2,.04,3,{c:[1,1,1]});g.s.clearXf();});
    // 修正150：区間ごとの目印。既存のランドマークで不足する形状だけを補う。
    // 麻布台ヒルズ（右）：幅を変えた積層で波打つ上端を表現。
    { const s=K(17.78); if(inW(s)) this.add(s,g=>{
      const q=this.pos(s,-55),base=this.terrainH(s,-55);
      for(const [yy,w,d] of [[0,22,22],[24,20,20],[49,24,21],[76,19,19],[104,15,16],[126,12,13]])
        g.s.box(q[0]-w/2,base+yy,q[2]-d/2,q[0]+w/2,base+yy+([0,24,49,76,104,126].indexOf(yy)===5?14:26),q[2]+d/2,{c:[.63,.68,.7],side:{lay:L.OFFICE,tw:5,th:16}});
    }); }
  }
  shutokoLandmarks() {
    const make = (s, side, height, width, color) => {
      const at = this.at(s), gb = this.farGB(s + 300); gb.setXf(at.x, this.roadY(s) - 9, at.z, at.h);
      const offset=this.season==='shutoko'?20:32;
      gb.box(side * offset - width/2, 0, -width/2, side * offset + width/2, height, width/2, LM({ c: color }));
      gb.box(side * offset - width/2 - 1, height, -width/2 - 1, side * offset + width/2 + 1, height + 2, width/2 + 1, LM({ c: [0.34,0.4,0.44] })); gb.clearXf();
    };
    // スカイツリーと都庁は shutokoRoadside で近景ジオメトリとして配置する（farGBでは視認できなかったため、ここでは作らない）。
  }
  // 首都高専用の区間ファブリック。50mごとに両側の街並みを足し、区間の用途で密度・高さ・造形を変える。
  shutokoFabric(g,s0,s1,side,R) {
    const K=km=>km*1000/this.DIST_SCALE, s=(s0+s1)/2;
    let kind,lo,hi,density;
    if(s<K(1.8)){kind='residential';lo=5;hi=9;density=.95;}
    else if(s<K(8.4)){kind='residential';lo=side>0?6:5;hi=side>0?10:9;density=.96;}
    else if(s<K(9.7)){if(side>0)return;kind='residential';lo=6;hi=10;density=.9;}
    else if(s<K(16.4)){
      if(s>=K(13.55)&&s<K(14.05))return;
      kind='office';lo=side>0?15:25;hi=side>0?30:45;density=.96;
    }
    else if(s<K(23.5)){kind=side>0?'residential':'office';lo=side>0?6:15;hi=side>0?15:35;density=.94;if(side<0&&s>=K(21.5)&&s<K(22.5)){lo=28;hi=42;}}
    else if(s<K(27.5)) return;
    else if(s<K(33.5)){
      kind='residential';lo=5;hi=9;density=.96;
    }
    else if(s<K(41.3)){
      if((side<0&&((s>=K(34.0)&&s<K(34.4))||(s>=K(37.25)&&s<K(37.75))))||(side<0&&s>=K(39.8)&&s<K(40.35)))return;
      kind='residential';lo=5;hi=8;density=.98;
    }
    else return;
    if(plazaEdge(s,side)>11||(side>0&&s>K(40.93))||s<K(.19)||this.inTunnelS(s)||this.inBridgeS(s)||reservedC1(s,side)||reservedRyogoku(s,side)||reservedArakawa(s)||reservedShibuya(s,side)||reservedWest(s)||inRealSection(s))return;
    // 川・水路・公園の側は完全に空ける。
    const zw=this.zoneW(s,side), blocked=zw.river>.18||zw.park>.18||zw.tunnel>.18;
    if(blocked&&kind!=='farbank')return;
    if(kind==='farbank'){
      const a=this.pos(s0,-72),b=this.pos(s0,-91),c=this.pos(s1,-91),d=this.pos(s1,-72),y0=this.roadY(s0)-6,y1=this.roadY(s1)-6;
      g.s.quadN([a[0],y0,a[2]],[b[0],y0,b[2]],[c[0],y1,c[2]],[d[0],y1,d[2]],[0,1,0],{c:[.3,.58,.34],lay:L.FOREST});
    }
    // 特徴物の前後150m、同じ側はその高さを超える街並みを置かない。
    const landmarks=[[18.85,1,26],[19.05,1,22],[17.7,-1,140],[27.62,-1,165],[19.4,1,92],[23.5,1,0],[10.8,-1,22],[12.7,-1,30],[16.35,-1,60],[8.05,-1,13],[13.65,-1,98],[13.75,-1,118],[13.85,-1,106]];
    let cap=Infinity;
    for(const [km,ls,h] of landmarks)if(ls===side&&Math.abs(s-K(km))<150)cap=Math.min(cap,h);
    if(R()>density)return;
    const lowHomes=kind==='residential'&&(s<K(1.8)||(s>=K(1.8)&&s<K(8.4)&&side>0)||(s>=K(27.5)&&s<K(41.3)));
    const reps=kind==='residential'?2:1;
    for(let k=0;k<reps;k++){
    const ss=s0+4+(k+.5)/reps*Math.max(2,s1-s0-8)+R()*3, u=side*(kind==='farbank'?95+R()*20:kind==='residential'&&lowHomes?19+R()*9:kind==='residential'?18+R()*15:24+R()*30);
    const p=this.pos(ss,u),w=lowHomes?7+R()*6:kind==='warehouse'?12+R()*10:8+R()*11,d=lowHomes?7+R()*6:8+R()*13;
    let h=lo+R()*(hi-lo);if(side<0&&s>=K(14.9)&&s<K(16.4))h=lo=Math.min(lo,12+R()*5); // 東京タワーが手前から見える高さに抑える
    if(lowHomes)h=7+R()*5;if(kind==='farbank')h=12+R()*5;if(h>cap)h=Math.max(lo,cap-1);
    const corners=[[p[0]-w/2,p[2]-d/2],[p[0]+w/2,p[2]-d/2],[p[0]-w/2,p[2]+d/2],[p[0]+w/2,p[2]+d/2]];
    if(h<lo||!this.footprintClear(corners,ss,13))continue;
    if(corners.some(([x,z])=>wetAt(this,x,z,3))||this.hitsLoop(p[0],p[2],p[0],p[2],34)||corners.some(([x,z])=>this.roadNear(x,z,this.roadY(ss)-4,this.roadY(ss)+3)))continue;
    const y=this.terrainH(ss,u), colors=s<K(8.4)?[[.84,.77,.66],[.7,.74,.76],[.74,.6,.52],[.88,.87,.82]]:s>=K(27.5)&&s<K(33.5)?[[.9,.84,.72],[.78,.62,.52],[.92,.9,.86],[.66,.72,.7]]:s>=K(33.5)?[[.93,.92,.88],[.76,.7,.62],[.62,.68,.74],[.86,.8,.74]]:kind==='warehouse'?[[.82,.82,.79],[.75,.77,.77],[.86,.84,.8]]:kind==='office'?[[.55,.62,.67],[.65,.69,.7],[.72,.73,.71]]:kind==='residential'?[[.79,.76,.7],[.72,.74,.73],[.83,.81,.76]]:[[.84,.83,.79],[.78,.8,.8],[.76,.65,.59]], c=colors[(R()*colors.length)|0];
    const foot=Math.min(y,this.terrainH(ss,u)-1); // 屋上の高さは変えず、足元は必ず地面まで下ろす
    g.s.box(p[0]-w/2,foot,p[2]-d/2,p[0]+w/2,y+h,p[2]+d/2,{c,side:{lay:kind==='warehouse'?L.OFFICE:L.OFFICE2,tw:5,th:12}});
    if(kind==='warehouse'){
      g.s.box(p[0]-w/2,y+h-.35,p[2]-d/2,p[0]+w/2,y+h+.15,p[2]+d/2,{c:[.88,.88,.86]});
    } else if(kind==='residential') {
      // 屋根の形を散らす：瓦の切妻／庇つきの陸屋根と塔屋／ベランダの帯
      const t=R();
      if(lowHomes&&t<.5) g.s.gable(p[0]-w/2,p[2]-d/2,p[0]+w/2,p[2]+d/2,y+h,1.6+t*2,{c:[[.3,.34,.42],[.55,.27,.2],[.24,.36,.31],[.4,.32,.27]][(t*8|0)%4],lay:L.KAWARA,tw:2,gc:c});
      else {
        g.s.box(p[0]-w/2-.25,y+h-.45,p[2]-d/2-.25,p[0]+w/2+.25,y+h,p[2]+d/2+.25,{c:[.48,.5,.51]});
        if(t<.75) g.s.box(p[0]-w/5,y+h,p[2]-d/5,p[0]+w/5,y+h+1.4,p[2]+d/5,{c:[.8,.8,.78]});
        else for(let yy=y+2.9;yy<y+h-1;yy+=2.9) g.s.box(p[0]-w/2-.35,yy,p[2]-d/2-.35,p[0]+w/2+.35,yy+.28,p[2]+d/2+.35,{c:[.9,.89,.85]});
      }
    } else {
      const face=side>0?-1:1;
      for(let yy=y+2.2;yy<y+h-1;yy+=3.2)g.s.box(p[0]-w/2+.6,yy,p[2]+face*(d/2+.04),p[0]+w/2-.6,yy+.55,p[2]+face*(d/2+.08),{c:kind==='office'?[.35,.54,.63]:[.4,.48,.51]});
      if(kind==='signage'&&R()<.4)g.s.box(p[0]-w/2,y+Math.min(h-2,5),p[2]+face*(d/2+.15),p[0]+w/2,y+Math.min(h-1,6.5),p[2]+face*(d/2+.2),{c:[[.84,.28,.2],[.18,.42,.62],[.85,.68,.2]][(R()*3)|0]});
    }
    }
  }
  shutokoJcts() {
    // カーブ外側のコンクリート壁に赤白の矢羽根を設置（黄黒板は分岐ノーズ側に限定）。
    /* 矢羽根は curveChevrons（実際のカーブ位置）で描く */
  }
  // 修正117：ナビの観光案内・同乗者の反応の対象になる「実際に配置されている地物」の表（季節×区間×地物）。
  // 載せるのは、このルートに実物のジオメトリを置いているものだけ：橋（アーチと橋名板）・トンネル（坑口と名板）・地形タイプの区間（その区間に専用の景観を置いている：桜並木・桜のトンネル・川・海・港・高原・渓谷・紅葉のトンネル・集落・雪原・氷の湖・雪の壁・温泉街・城下町）・目的地。
  // side：+1 は zones の3番目（u>0 側）、-1 は4番目、0 は両側・道路上。案内の「左手／右手」はこの値から作る（u>0 が進行方向の左）
  buildFeats() {
    const D = this.D, out = [], add = (id, kind, name, s0, s1, side = 0) => out.push({ id, kind, name, s0, s1, side });
    for (const [a, b, nm] of D.bridges) add('brg:' + nm, 'bridge', nm, a, b);
    for (const [a, b, nm] of D.tunnels) add('tun:' + nm, 'tunnel', nm, a, b);
    const SHOW = { sakura: '桜並木', sakuraT: '桜のトンネル', river: '桜川', sea: '海', bay: '入り江', harbor: '港町・汐見の漁港', plateau: '青凪高原', gorge: 'もみじ渓谷', mapleT: '紅葉のトンネル', village: '山あいの集落・楓見', snowfield: '白銀の雪原', lake: '氷鏡湖', snowwall: '雪の壁', onsen: '雪灯温泉郷', town: '城下町' };
    const secName = s => { let n = ''; for (const [ss, nm] of D.sections) if (ss <= s + 1) n = nm; return n; };
    for (const z of D.zones) for (const [k, side] of [[z[2], 1], [z[3], -1]]) {
      if (!SHOW[k] || z[1] - z[0] < 150) continue;
      if (z[2] === z[3] && side < 0) continue; // 両側同じなら1件（side 0）
      if (k === 'river' && this.season !== 'spring') continue;
      if (k === 'town' && this.season !== 'spring') continue; // 夏の出発地の町並みは見どころにしない
      const sn = secName(z[0] + 1), nm = (k === 'gorge' || k === 'sea') && sn && !/トンネル|橋/.test(sn) ? sn : SHOW[k];
      if (k === 'snowfield' && out.some(o => o.kind === 'snowfield')) continue; // 雪原は全線に続くので最初の区間だけ
      const id = k + ':' + z[0];
      // 同じ種類が連続する区間は1つにまとめる
      const prev = out.find(o => o.kind === k && Math.abs(o.s1 - z[0]) < 1 && o.side === (z[2] === z[3] ? 0 : side)); if (prev) { prev.s1 = z[1]; continue; }
      add(id, k, nm, z[0], z[1], z[2] === z[3] ? 0 : side);
    }
    if (this.season === 'shutoko') {
      const named = new Set();
      for (const [s, name] of D.sections) if (s > 0 && s < this.ROUTE_LEN && !named.has(name)) { named.add(name); add('urban:'+name, 'landmark', name, s, s + 150, 0); }
      for (const [name, s] of D.landmarks) if (!named.has(name)) { named.add(name); add('urban:'+name, 'landmark', name, s, s + 150, 0); }
    }
    if (this.season === 'autumn') add('maple:hill', 'maple', '紅葉の丘', 1000, 2000, 0); // 秋は全線が紅葉の木（tree:'maple'）。丘の区間を見どころに
    add('dest', 'dest', D.dest, this.direction === 'east' ? 0 : this.ROUTE_LEN - 1500, this.direction === 'east' ? 1500 : this.ROUTE_LEN, 0);
    return out.sort((p, q) => p.s0 - q.s0);
  }
  segment(g, s0, s1) {
    const season = this.season, D = this.D, R = rng(Math.floor(s0) * 7 + 3), ds = 10, W = season === 'winter', K = km => km * 1000 / this.DIST_SCALE;
    const tun = this.inTunnelS((s0 + s1) / 2), br = this.inBridgeS((s0 + s1) / 2);
    // 道路面：車道（アスファルト）と路肩。冬は車道を除雪済みの濃いアスファルト、路肩は圧雪
    for (let s = s0; s < s1 - 0.01; s += ds) {
      const e = Math.min(s1, s + ds), q = (u, ss) => this.pos(ss, u, 0);
      const strip = (u0, u1, o, gbk = g.s) => gbk.quadN(q(u0, s), q(u1, s), q(u1, e), q(u0, e), [0, 1, 0], o);
      if (s > this.ROUTE_LEN + 1) continue;
      const asph = { c: W ? [0.62, 0.64, 0.68] : [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT };
      strip(-7.9, 7.9, asph);
      for (const side of [1, -1]) {
        const fopen = this.fac.some(f => side === f.side && e > f.s - 170 && s < f.s + 420);
        if (W) strip(side > 0 ? 7.9 : -EDGE_U, side > 0 ? EDGE_U : -7.9, { c: [0.9, 0.92, 0.96], lay: L.WHITE });
        else strip(side > 0 ? 7.9 : -EDGE_U, side > 0 ? EDGE_U : -7.9, asph);
        if (!fopen) strip(side > 0 ? EDGE_U : -ROAD_HW, side > 0 ? ROAD_HW : -EDGE_U, { c: W ? [0.95, 0.96, 1] : [0.55, 0.53, 0.5], lay: W ? L.WHITE : L.ROCK });
        if (this.season === 'shutoko' && this.facLane((s + e) / 2, side)) { // 進入・合流車線の床版（下に地面が無いので板を張る）
          const at = (u, ss, y) => this.pos(ss, side * u, y);
          g.s.quadN(at(EDGE_U, s, -.03), at(13.6, s, -.03), at(13.6, e, -.03), at(EDGE_U, e, -.03), [0, 1, 0], asph);
          g.s.quadN(at(ROAD_HW, s, -.9), at(13.6, s, -.9), at(13.6, e, -.9), at(ROAD_HW, e, -.9), [0, -1, 0], { c: [.55, .57, .56] });
          g.s.quadN(at(13.6, s, -.9), at(13.6, e, -.9), at(13.6, e, 0), at(13.6, s, 0), [Math.cos(this.at(s).h) * side, 0, -Math.sin(this.at(s).h) * side], { c: [.74, .74, .7] });
        }
      }
      // 区画線（中央寄りの外側線・車線境界の破線・外側線）
      const line = (u, a, b, col = [1, 1, 1]) => { const p0 = this.pos(a, u - 0.075, 0.015), p1 = this.pos(a, u + 0.075, 0.015), p2 = this.pos(b, u + 0.075, 0.015), p3 = this.pos(b, u - 0.075, 0.015); g.d2.quadN(p0, p1, p2, p3, [0, 1, 0], { c: col }); };
      for (const side of [1, -1]) { line(side * 0.85, s, e); const toll = this.season === 'shutoko' && tollMarked(s + 5, side); if (!toll) { line(side * 7.85, s, e); line(side * 4.35, s, Math.min(e, s + 8)); } }
      // 中央分離帯（コンクリート）
      { const a0 = this.pos(s, -0.35), a1 = this.pos(s, 0.35), b0 = this.pos(e, -0.35), b1 = this.pos(e, 0.35), y = 0.8, cc = { c: [0.78, 0.78, 0.75] };
        g.s.quadN([a0[0], a0[1] + y, a0[2]], [a1[0], a1[1] + y, a1[2]], [b1[0], b1[1] + y, b1[2]], [b0[0], b0[1] + y, b0[2]], [0, 1, 0], cc);
        for (const [p, r] of [[a0, b0], [a1, b1]]) g.s.quadN([p[0], p[1], p[2]], [r[0], r[1], r[2]], [r[0], r[1] + y, r[2]], [p[0], p[1] + y, p[2]], [0, 0, 1], cc); }
      // ガードレール（橋は高欄、冬は雪をかぶる）
      for (const side of [1, -1]) {
        if (this.fac.some(f => side === f.side && e > f.s - 170 && s < f.s + 420)) continue;
        const u = side * 9.95;
        if (season === 'shutoko' && (plazaEdge(s, side) || rampGap(s + 5, side))) continue; // 料金所広場は外周の高欄（shuto_toll.js）
        if (season === 'shutoko' && openRail(s, side)) continue;
        if (br) { const p = this.pos(s, u), r = this.pos(e, u), c = { c: [0.82, 0.82, 0.8] }; g.s.quadN([p[0], p[1], p[2]], [r[0], r[1], r[2]], [r[0], r[1] + 1.1, r[2]], [p[0], p[1] + 1.1, p[2]], [side, 0, 0], c); g.s.quadN([p[0], p[1] + 1.1, p[2]], [r[0], r[1] + 1.1, r[2]], [r[0] + 0, r[1] + 1.1, r[2]], [p[0], p[1] + 1.1, p[2]], [0, 1, 0], c); }
        else if (!tun) { if (season === 'shutoko') { const p=this.pos(s,side*9.6,.15),r=this.pos(e,side*9.6,.15),p2=this.pos(s,side*9.6,1.15),r2=this.pos(e,side*9.6,1.15); g.s.quadN(p,r,r2,p2,this.sideN(s,-side),{c:[.66,.68,.69]}); } else { const p = this.pos(s, u, 0.55), r = this.pos(e, u, 0.55); g.det.beam(p, r, 0.06, { c: [0.85, 0.86, 0.85] }); for (let t = s; t < e; t += 4) { const pp = this.pos(t, u); g.det.box(pp[0] - 0.05, pp[1], pp[2] - 0.05, pp[0] + 0.05, pp[1] + 0.75, pp[2] + 0.05, { c: [0.7, 0.7, 0.7] }); }
          if (W) { const a0 = this.pos(s, u, 0.62), b0 = this.pos(e, u, 0.62); g.det.beam(a0, b0, 0.05, { c: [1, 1, 1] }); } } }
      }
      if (season === 'shutoko' && !tun && s0 >= 48671 && s0 < 50073) for(const side of [-1,1]) { // 高い壁は高井戸の掘割(33.5〜34.45km)だけ
        if(takaidoOpen(s0+25,side))continue;
        const u=side*10.25,p=this.pos(s,u,1.1),q=this.pos(e,u,1.1),p2=this.pos(s,u,5.6),q2=this.pos(e,u,5.6);
        g.s.quadN(p,q,q2,p2,this.sideN(s,-side),{c:[.75,.79,.81]});
        for(let t=s;t<e;t+=2.5)g.det.beam(this.pos(t,side*10.2,1.1),this.pos(t,side*10.2,5.6),.05,{c:[.55,.59,.61]});
        g.det.beam(this.pos(s,side*10.15,3.4),this.pos(e,side*10.15,3.4),.07,{c:[.5,.54,.56]});
        for(let t=s;t<e;t+=10){const c=this.pos(t,u,0);g.det.box(c[0]-.07,c[1],c[2]-.07,c[0]+.07,c[1]+5.9,c[2]+.07,{c:[.57,.61,.63]});}
      }
    }
    // 橋：床版の下側・橋脚・下の川や谷の地面（道路の下まで続ける）
    if (br && season !== 'shutoko') for (let s = s0; s < s1; s += 10) { const e = s + 10;
      const pa = this.pos(s, -ROAD_HW), pb = this.pos(s, ROAD_HW), qa = this.pos(e, -ROAD_HW), qb = this.pos(e, ROAD_HW), cc = { c: [0.7, 0.7, 0.68] };
      g.s.quadN([pb[0], pb[1] - 1.4, pb[2]], [pa[0], pa[1] - 1.4, pa[2]], [qa[0], qa[1] - 1.4, qa[2]], [qb[0], qb[1] - 1.4, qb[2]], [0, -1, 0], cc);
      for (const [p, q] of [[pa, qa], [pb, qb]]) g.s.quadN([p[0], p[1] - 1.4, p[2]], [q[0], q[1] - 1.4, q[2]], [q[0], q[1], q[2]], [p[0], p[1], p[2]], [0, 0, 1], cc);
      if (Math.round(s) % 40 === 0) for (const u of [-5, 5]) { const p = this.pos(s, u), gy = this.terrainH(s, u > 0 ? 14 : -14) - 4; g.s.box(p[0] - 1, gy, p[2] - 1, p[0] + 1, p[1] - 1.4, p[2] + 1, { c: [0.72, 0.72, 0.7] }); }
      const under = (this.terrainH(s, 14) + this.terrainH(s, -14)) / 2 - 1;
      g.s.quadN([pa[0], under, pa[2]], [pb[0], under, pb[2]], [qb[0], under, qb[2]], [qa[0], under, qa[2]], [0, 1, 0], { c: this.season === 'winter' ? [0.92, 0.94, 0.98] : [0.5, 0.6, 0.45], lay: this.season === 'winter' ? L.WHITE : L.GRASS }); }
    // 修正117：橋だと一目で分かるように、両側にアーチ（上路から見える鋼製アーチと吊り材）を架け、橋の両端に橋名板を付ける
    for (const B of this.D.bridges) if (s1 > B[0] && s0 < B[1]) {
      if (B[2] === '荒川大橋') { /* 荒川大橋の橋上は建物・斜材を置かず、川と空を保つ。 */ }
      else this.bridgeArch(g, Math.max(s0, B[0]), Math.min(s1, B[1]), B);
    }
    // トンネル：側壁・天井・照明。坑口の上は山肌でふさぐ
    if (tun) for (let s = s0; s < s1; s += 10) { const e = s + 10, wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
      for (const side of [1, -1]) { if (season === 'shutoko' && forkOpen(s + 5, side)) continue; const p = this.pos(s, side * 10.4), q = this.pos(e, side * 10.4); if (season === 'shutoko' && this.shieldAt(s + 5)) continue; // 円い断面は下でまとめて張る
        g.s.quadN([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + 6.2, q[2]], [p[0], p[1] + 6.2, p[2]], this.sideN(s + 5, -side), wallC);
        const l0 = this.pos(s + 2, side * 10.3, 5), l1 = this.pos(s + 6, side * 10.3, 5); g.det.beam(l0, l1, 0.12, { c: [1, 0.85, 0.6], mat: 8 }); }
      const c0 = this.pos(s, -10.4, 6.2), c1 = this.pos(s, 10.4, 6.2), d0 = this.pos(e, -10.4, 6.2), d1 = this.pos(e, 10.4, 6.2); if (season === 'shutoko' && this.shieldAt(s + 5)) this.shieldArc(g, s, e, wallC); else g.s.quadN(c1, c0, d0, d1, [0, -1, 0], { c: [0.5, 0.5, 0.5] });
      if (season === 'shutoko') { // 浅い所だけ、掘割の穴を地面の高さでふさぐ（深い所は地面の下）
        if (trenchAt(this, s + 5)) { const g0 = groundAt(s + 5), y = Math.max(g0, c0[1] + (this.shieldAt(s + 5) ? 2.9 : .4)) + .02, A = [-HOLE_U, HOLE_U].map(u => this.pos(s, u)), B = [-HOLE_U, HOLE_U].map(u => this.pos(e, u));
          g.s.quadN([A[0][0], y, A[0][2]], [A[1][0], y, A[1][2]], [B[1][0], y, B[1][2]], [B[0][0], y, B[0][2]], [0, 1, 0], { c: [.55, .56, .52] });
          if (y > g0 + .4) for (const [i, sd] of [[0, -1], [1, 1]]) { const n = this.pos(s, sd), c = this.pos(s, 0); g.s.quadN([A[i][0], g0, A[i][2]], [B[i][0], g0, B[i][2]], [B[i][0], y, B[i][2]], [A[i][0], y, A[i][2]], [n[0] - c[0], 0, n[2] - c[2]], { c: [.7, .69, .64] }); } }
        continue;
      }
      // 天井の上を山でふさぐ
      const top = Math.max(this.terrainH(s, 16), this.terrainH(s, -16), c0[1] + 6);
      if (!this.hitsLoop(c0[0], c0[2], c1[0], c1[2], 30)) g.s.quadN([c0[0], top, c0[2]], [c1[0], top, c1[2]], [d1[0], top, d1[2]], [d0[0], top, d0[2]], [0, 1, 0], { c: this.groundCol('forest'), lay: this.season === 'winter' ? L.WHITE : L.FOREST });
    }
    for (const [a, b, nm] of this.D.tunnels) for (const sp of [a, b]) if (sp >= s0 && sp < s1) { // 坑口（コンクリートの面・トンネル名）
      const dir = sp === a ? -1 : 1, P = (u, y) => this.pos(sp, u, y), top = Math.max(this.terrainH(sp, 16), this.terrainH(sp, -16), this.roadY(sp) + 12), H = top - this.roadY(sp), cc = { c: [0.75, 0.74, 0.7] };
      const FN = [dir * Math.sin(this.at(sp).h), 0, dir * Math.cos(this.at(sp).h)];
      g.s.quadN(P(-14, 6.2), P(14, 6.2), P(14, H), P(-14, H), FN, cc);
      for (const side of [1, -1]) g.s.quadN(P(side * 10.4, 0), P(side * 16, 0), P(side * 16, H), P(side * 10.4, H), FN, cc);
      const lay = this.tunnelSign || (this.tunnelSign = {}); const sl = lay[nm] || (lay[nm] = this.greenSign([nm], { bg: '#2a2a2a', scale: 0.8 }));
      const sa = this.pos(sp + dir * 0.05, -4, 6.6), sb = this.pos(sp + dir * 0.05, 4, 6.6); g.s.panel(sa[0], sa[2], sb[0], sb[2], sa[1], sa[1] + 2, 0.05, FN, { c: [1, 1, 1], mat: 16, lay });
    }
    if (season === 'shutoko' && !tun) {
      // 高架本線の橋脚（T形と門型。下を通る分岐の車道は避ける：shuto_pier.js）
      for (const p of mainPiers(this)) if (p.s >= s0 && p.s < s1) drawPier(g, p);
      curveChevrons(this, g, s0, s1);
    }
    // 首都高標準の低擁壁＋金属フェンス。住宅地の4号と高井戸直後は高い遮音壁。
    if(season==='shutoko'&&!tun){
      const housing=(s0>=44821&&s0<48671)||(s0>=48671&&s0<49250);
      // R7 中6：住宅区間の遮音壁は170m単位で高さを変え（低い所は沿道の屋根・緑が見える）、繰り返しの長さを崩す
      const wallH=(t,side,h)=>housing?wallH0(t,side,h):h;
      for(const side of [-1,1]){const u=side*(housing?10.25:10.05),height=housing?7.5:1.0;
        for(let a0=s0;a0<s1-.01;a0+=5){const a1=Math.min(s1,a0+5); if(plazaEdge((a0+a1)/2,side)||rampGap((a0+a1)/2,side))continue; if(this.fac.some(f=>side===f.side&&this.dir*(a0-f.s)>-230&&this.dir*(a0-f.s)<420)) continue; // PAの出入口は開ける
          const hh=takaidoOpen((a0+a1)/2,side)?1.0:wallH(a0,side,height), p=this.pos(a0,u,.15),q=this.pos(a1,u,.15),p2=this.pos(a0,u,hh),q2=this.pos(a1,u,hh);
          if(!openRail((a0+a1)/2,side)) g.s.quadN(p,q,q2,p2,this.sideN(a0,-side),{c:housing?(hh<5?[.6,.68,.6]:hh<7?[.76,.72,.62]:[.68,.7,.7]):[.65,.67,.68]}); // 隅田川側は透ける高欄だけにして川面を見せる
          if(housing&&hh>2){for(let t=a0;t<a1-.1;t+=2.5)g.det.beam(this.pos(t,side*10.2,1.05),this.pos(t,side*10.2,hh),.05,{c:[.5,.53,.54]});for(let v=0;v<Math.min(5,Math.max(0,Math.ceil((hh-1.25)/1.05)));v++)g.det.beam(this.pos(a0,u,1.25+v*1.05),this.pos(a1,u,1.25+v*1.05),.045,{c:[.48,.51,.52]});}
          else g.det.beam(this.pos(a0,u,1.35),this.pos(a1,u,1.35),.07,{c:[.7,.72,.71]});
        }
        const gate=t=>plazaEdge(t,side)||rampGap(t,side)||this.fac.some(f=>side===f.side&&this.dir*(t-f.s)>-230&&this.dir*(t-f.s)<420);
        if(housing){for(let t=s0;t<s1;t+=10){if(gate(t)||takaidoOpen(t,side))continue;const c=this.pos(t,u,0);g.det.box(c[0]-.06,c[1],c[2]-.06,c[0]+.06,c[1]+wallH(t,side,height),c[2]+.06,{c:[.55,.57,.58]});}}
        else {for(let t=s0;t<s1;t+=4){if(gate(t))continue;const c=this.pos(t,u,0);g.det.box(c[0]-.045,c[1],c[2]-.045,c[0]+.045,c[1]+1.45,c[2]+.045,{c:[.52,.54,.54]});}}
      }
      // 高架区間のツインアーム照明を両側に密配置。
      if(s0%60<50)for(const side of [-1,1])for(let ss=Math.ceil(s0/60)*60;ss<s1;ss+=60){if(plazaEdge(ss,side))continue;const base=this.pos(ss,side*10.5),top=[base[0],base[1]+8.2,base[2]],tip=this.pos(ss,side*5.2,8.2);g.det.beam(base,top,.12,{c:[.45,.47,.48]});g.det.beam(top,tip,.1,{c:[.48,.5,.5]});g.det.box(tip[0]-.28,tip[1]-.08,tip[2]-.28,tip[0]+.28,tip[1]+.08,tip[2]+.28,{c:ss>=44821?[1,.66,.24]:[1,.93,.78],mat:8});}
    }
    this.terrainSeg(g, s0, s1);
    this.scenery(g, s0, s1, R);
  }
  // 路線に直角な向き（sd=+1 なら左向き）。面の裏表を決める
  sideN(s, sd) { const h = this.at(s).h; return [Math.cos(h) * sd, 0, -Math.sin(h) * sd]; }
  // 山手トンネルのシールド区間（周回を抜けてから出口の手前まで）。分岐口は四角い断面のまま
  shieldAt(s) { const t = this.D.tunnels.find(t => t[2] === '山手トンネル'); return !!t && s > 24.4 * 60000 / 41.3 && s < t[1] - 100 && !forkOpen(s, -1) && !forkOpen(s - 10, -1) && !forkOpen(s + 10, -1); }
  // 円形に近い断面：側壁の上から内側へ丸く閉じる [|u|, 高さ]
  shieldArc(g, s, e, wallC) {
    const A = [[10.4, 0], [10.95, .9], [11.25, 2.2], [11.1, 3.5], [10.4, 5], [9, 6.5], [6.8, 7.8], [3.8, 8.65], [0, 8.95]], pale = Math.round(s / 10) % 2 ? [.4, .42, .4] : [.36, .38, .37];
    for (const sd of [1, -1]) for (let i = 0; i < A.length - 1; i++) {
      const [u0, y0] = A[i], [u1, y1] = A[i + 1], m = this.sideN(s + 5, -sd), l = Math.hypot(y1 - y0, u0 - u1) || 1, k = (y1 - y0) / l, down = (u0 - u1) / l;
      g.s.quadN(this.pos(s, sd * u0, y0), this.pos(e, sd * u0, y0), this.pos(e, sd * u1, y1), this.pos(s, sd * u1, y1), [m[0] * k, -down, m[2] * k], i === 0 ? { c: [.1, .1, .1], mat: 18 } : i < 3 ? { c: pale, mat: 18 } : i === 3 ? { c: sd > 0 ? [.08, .3, .26] : [.34, .22, .06], mat: 18 } : { c: i % 2 ? [.1, .1, .095] : [.14, .14, .135], mat: 18 });
    }
    for (const sd of [1, -1]) for (let i = 4; i < A.length - 1; i++) g.det.beam(this.pos(s, sd * (A[i][0] - .08), A[i][1] - .06), this.pos(s, sd * (A[i + 1][0] - .08), A[i + 1][1] - .06), .16, { c: [.26, .27, .28] }); // セグメントの継ぎ目
  }
  // 修正117：橋のアーチ（チャンクの範囲 s0〜s1 の分だけ作る）。B=[始点, 終点, 橋名]。アーチの高さは橋長の約12%（6〜22m）
  bridgeArch(g, s0, s1, B) {
    if (this.season === 'shutoko') return; // 首都高の橋は桁橋・アーチ吊り材は置かない（荒川は斜張橋フィーチャで表現）
    const [a, b, nm] = B, L0 = b - a, rise = Math.min(22, Math.max(6, L0 * 0.12)), col = { c: { spring: [0.92, 0.45, 0.5], summer: [0.95, 0.96, 0.98], autumn: [0.85, 0.3, 0.18], winter: [0.3, 0.5, 0.85] }[this.season] || [0.8, 0.8, 0.8] };
    const H = s => { const t = clamp((s - a) / L0, 0, 1); return 1.1 + rise * 4 * t * (1 - t); };
    for (const side of [1, -1]) { const u = side * 10.6;
      for (let s = s0; s < s1 - 0.01; s += 5) { const e = Math.min(s1, s + 5); g.s.beam(this.pos(s, u, H(s)), this.pos(e, u, H(e)), 0.45, col);
        if (Math.round(s - a) % 10 === 0 && H(s) > 2.2) g.s.beam(this.pos(s, u, 1.1), this.pos(s, u, H(s)), 0.07, { c: col.c.map(v => v * 0.85) }); }
    }
    // 上の横つなぎ（車両の上 7m 以上の所だけ）
    for (let s = Math.ceil((s0 - a) / 20) * 20 + a; s < s1; s += 20) if (H(s) > 7.5) g.s.beam(this.pos(s, -10.6, H(s)), this.pos(s, 10.6, H(s)), 0.3, col);
    // 橋名板（両端の親柱）
    const lay = (this.tunnelSign || (this.tunnelSign = {}))['br:' + nm] || (this.tunnelSign['br:' + nm] = this.greenSign([nm], { bg: '#3b3a36', scale: 0.8 }));
    for (const sp of [a, b]) if (sp >= s0 && sp < s1) for (const side of [1, -1]) { const p = this.pos(sp, side * 10.6), y = p[1];
      g.s.box(p[0] - 0.5, y, p[2] - 0.5, p[0] + 0.5, y + 2.6, p[2] + 0.5, { c: [0.7, 0.68, 0.64] });
      const dir = sp === a ? -1 : 1, q0 = this.pos(sp + dir * 0.52, side * 10.6 - 0.45, 1.3), q1 = this.pos(sp + dir * 0.52, side * 10.6 + 0.45, 1.3); g.s.panel(q0[0], q0[2], q1[0], q1[2], y + 1.3, y + 2.3, 0.03, [0, 0, dir], { c: [1, 1, 1], mat: 16, lay }); }
  }
  groundCol(k) {
    const sea = this.season, D = this.D;
    switch (k) { case 'snow': return [0.95, 0.96, 1]; case 'ice': return [0.55, 0.74, 0.9]; /* 修正117：凍った湖面は雪原と見分けられる青みの氷色に */ case 'sand': return [0.95, 0.88, 0.7]; case 'rock': return [0.62, 0.58, 0.52]; case 'cityground': return [0.55, 0.55, 0.52];
      case 'field': return sea === 'autumn' ? [0.82, 0.7, 0.4] : [0.75, 0.66, 0.5]; case 'paddy': return sea === 'spring' ? [0.75, 0.82, 0.9] : sea === 'summer' ? [0.55, 0.85, 0.4] : [0.85, 0.75, 0.42];
      case 'forest': return sea === 'autumn' ? [0.95, 0.55, 0.3] : sea === 'winter' ? [0.92, 0.94, 0.98] : sea === 'spring' ? [0.7, 0.85, 0.6] : [0.55, 0.78, 0.5];
      default: return D.grass; }
  }
  terrainSeg(g, s0, s1) {
    const US = [14, 20, 28, 40, 55, 75, 100, 135, 180, 240, 320, 420];
    const lay = k => k === 'snow' || k === 'ice' ? L.WHITE : k === 'sand' ? L.FIELD : k === 'rock' ? L.ROCK : k === 'field' ? L.FIELD : k === 'paddy' ? L.PADDY : k === 'forest' ? L.FOREST : k === 'cityground' ? L.WHITE : L.GRASS;
    const ds = 10;
    // 長いトンネルの奥は外が見えないので地面を作らない（周回の中で別の段の通路を横切らないためにも必要）
    if (this.season === 'shutoko') return;
    for (const side of [1, -1]) for (let s = s0; s < s1 - 0.01; s += ds) { const e = Math.min(s1, s + ds);
      const u0s = [ROAD_HW, ...US];
      for (let j = 0; j < u0s.length - 1; j++) {
        const ua = side * u0s[j], ub = side * u0s[j + 1];
        if (u0s[j] > 60 && (Math.floor(s / ds) % 2)) continue; // 遠くは20m刻み（下で2区間分まとめる）
        const e2 = u0s[j] > 60 ? Math.min(s1, s + 2 * ds) : e;
        const P = (u, ss) => { const p = this.pos(ss, u); return [p[0], this.terrainH(ss, u), p[2]]; };
        const k = this.groundKind((s + e2) / 2, (ua + ub) / 2), o = { c: this.groundCol(k), lay: lay(k) };
        const A = P(ua, s), B = P(ub, s), Cc = P(ub, e2), Dd = P(ua, e2);
        if (this.hitsLoop(A[0], A[2], B[0], B[2]) || this.hitsLoop(Dd[0], Dd[2], Cc[0], Cc[2]) || this.cutsRoad(A, B, Cc, Dd)) continue;
        if (side > 0) { g.s.tri(A, B, Cc, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 50, A[2]]); g.s.tri(A, Cc, Dd, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 50, A[2]]); }
        else { g.s.tri(A, Cc, B, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 50, A[2]]); g.s.tri(A, Dd, Cc, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 50, A[2]]); }
      }
      // 水面（川・湖・海辺・渓流）
      const w = this.zoneW((s + e) / 2, side);
      if (w.river > 0.3) {
        this.water(g, s, e, side * 40, side * 95, this.roadY(s) - 3.8);
      }
      if (w.gorge > 0.3) this.water(g, s, e, side * 60, side * 90, this.roadY(s) - 36.5);
      if (w.valley > 0.3) this.water(g, s, e, side * 12, side * 160, this.roadY(s) - 20.5);
    }
  }
  water(g, s, e, u0, u1, y) { const P = (u, ss) => { const p = this.pos(ss, u); return [p[0], y, p[2]]; }; g.s.quadN(P(u0, s), P(u1, s), P(u1, e), P(u0, e), [0, 1, 0], this.season === 'winter' ? { c: [0.8, 0.88, 0.95], lay: L.WHITE } : { c: [0.7, 0.85, 0.95], lay: L.WATER, mat: 21 }); }
  // ---------- 樹木・建物 ----------
  tree(gb, kind, x, y, z, sc, R) {
    const tr = { c: [0.38, 0.28, 0.2] };
    if (kind === 'sakura') { gb.cyl(x, y, z, 0.18 * sc, 2.4 * sc, 5, { c: [0.35, 0.25, 0.22] }); for (let k = 0; k < 4; k++) { const a = k * 1.7 + R() * 0.5, r = 1.6 * sc; gb.cbox(x + Math.cos(a) * r * 0.6, y + 3.2 * sc + R() * 0.8 * sc, z + Math.sin(a) * r * 0.6, 2.6 * sc, 1.8 * sc, 2.6 * sc, { c: [1, 0.78 + R() * 0.08, 0.86] }); } gb.cbox(x, y + 3.9 * sc, z, 3.2 * sc, 1.6 * sc, 3.2 * sc, { c: [0.99, 0.82, 0.9] }); return; }
    if (kind === 'maple') { const cols = [[0.92, 0.25, 0.12], [0.95, 0.5, 0.12], [0.95, 0.75, 0.2], [0.75, 0.15, 0.12]], c = cols[(R() * 4) | 0]; gb.cyl(x, y, z, 0.15 * sc, 2.6 * sc, 5, tr); gb.cbox(x, y + 3.6 * sc, z, 3.4 * sc, 2.6 * sc, 3.4 * sc, { c }); gb.cbox(x + 0.6 * sc, y + 4.8 * sc, z - 0.3 * sc, 2.2 * sc, 1.6 * sc, 2.2 * sc, { c: c.map(v => v * 1.05) }); return; }
    if (kind === 'pine' || kind === 'snowpine') { const h = 7 * sc, r = 1.9 * sc, cg = kind === 'snowpine' ? [0.32, 0.45, 0.35] : [0.28, 0.48, 0.32];
      gb.cyl(x, y, z, 0.2 * sc, 1.6 * sc, 4, tr);
      for (let l = 0; l < 3; l++) { const y0 = y + 1.2 * sc + l * 1.9 * sc, rr = r * (1 - l * 0.28);
        for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.283, a1 = (k + 1) / 6 * 6.283; gb.tri([x + Math.cos(a0) * rr, y0, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, y0, z + Math.sin(a1) * rr], [x, y0 + 2.6 * sc, z], { c: cg, lay: L.TREE }, [0, 1], [1, 1], [0.5, 0], [x, y0 - 1, z]); }
        if (kind === 'snowpine') for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.283, a1 = (k + 1) / 6 * 6.283, r2 = rr * 0.62; gb.tri([x + Math.cos(a0) * r2, y0 + 1.0 * sc, z + Math.sin(a0) * r2], [x + Math.cos(a1) * r2, y0 + 1.0 * sc, z + Math.sin(a1) * r2], [x, y0 + 2.68 * sc, z], { c: [0.97, 0.98, 1] }, [0, 0], [0, 0], [0, 0], [x, y0 - 1, z]); } }
      return; }
    if (kind === 'birch') { gb.cyl(x, y, z, 0.13 * sc, 4.5 * sc, 5, { c: [0.95, 0.94, 0.9] }); gb.cbox(x, y + 5 * sc, z, 2.4 * sc, 2.4 * sc, 2.4 * sc, { c: [0.5, 0.75, 0.35], lay: L.TREE }); return; }
    if (this.season === 'shutoko') { // 街路樹と公園の木：丸い樹冠・縦長（ポプラ・銀杏）・横広がり（欅・桜の葉）の3形
      const t = R(), c = { c: [0.24 + R() * 0.16, 0.48 + R() * 0.16, 0.2 + R() * 0.1], lay: L.TREE };
      gb.cyl(x, y, z, 0.17 * sc, 2.6 * sc, 5, tr);
      const crown = rows => { for (const [dy, r, h] of rows) gb.cyl(x, y + dy * sc, z, r * sc, h * sc, 7, c); };
      if (t < 0.4) crown([[2.2, 1.3, .8], [3, 2.1, 1.6], [4.6, 1.6, .9], [5.5, .8, .6]]);
      else if (t < 0.65) crown([[2, .9, 1.4], [3.4, 1.25, 2.4], [5.8, .85, 1.4], [7.2, .4, .9]]);
      else { crown([[2.6, 2.4, 1], [3.6, 1.7, .9]]); gb.cyl(x + 1.1 * sc, y + 3.2 * sc, z - .6 * sc, 1.3 * sc, 1.7 * sc, 6, c); }
      return;
    }
    // 広葉樹（夏の緑）
    gb.cyl(x, y, z, 0.17 * sc, 2.6 * sc, 5, tr); gb.cbox(x, y + 3.8 * sc, z, 3.6 * sc, 3 * sc, 3.6 * sc, { c: [0.3 + R() * 0.1, 0.55 + R() * 0.1, 0.25], lay: L.TREE }); gb.cbox(x - 0.4 * sc, y + 5.2 * sc, z + 0.3 * sc, 2.4 * sc, 1.8 * sc, 2.4 * sc, { c: [0.35, 0.62, 0.3], lay: L.TREE });
  }
  house(gb, x, y, z, yaw, R, opt = {}) { // 地方の木造家屋（瓦屋根・雪国は雪をかぶる）
    const w = 7 + R() * 3, d = 6 + R() * 3, h = 3 + (R() < 0.5 ? 2.8 : 0), wall = { c: opt.wall || [0.9, 0.86, 0.78], side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } };
    gb.setXf(x, y, z, yaw);
    gb.box(-w / 2, -0.5, -d / 2, w / 2, h, d / 2, wall);
    gb.gable(-w / 2, -d / 2, w / 2, d / 2, h, 1.8, { c: opt.roof || [0.3, 0.32, 0.38], lay: L.KAWARA, tw: 2, gc: wall.c });
    if (this.season === 'winter') gb.box(-w / 2 - 0.4, h + 0.9, -d / 2 - 0.3, w / 2 + 0.4, h + 1.4, d / 2 + 0.3, { c: [0.97, 0.98, 1] });
    if (opt.lamp) gb.box(-0.3, 1.8, d / 2 + 0.05, 0.3, 2.3, d / 2 + 0.25, { c: [1, 0.75, 0.4], mat: 8 });
    gb.clearXf();
    return Math.max(w, d) / 2;
  }
  scenery(g, s0, s1, R) {
    const season = this.season, D = this.D, main = D.tree, K = km => km * 1000 / this.DIST_SCALE;
    for (const side of [1, -1]) {
      const w = this.zoneW((s0 + s1) / 2, side); let best = 'hills', bw = 0; for (const t in w) if (w[t] > bw) { bw = w[t]; best = t; }
      const urbanCore = season === 'shutoko' && (s0 >= 15255 && s0 < 34142);
      const facZone = this.fac.some(f => side === f.side && s1 > f.s - 240 && s0 < f.s + 460);
      if (season === 'shutoko') this.shutokoFabric(g,s0,s1,side,R);
      if (facZone) continue;
      const place = (u, kind, sc) => { const s = s0 + R() * (s1 - s0), p = this.pos(s, side * u), y = this.terrainH(s, side * u); if (this.hitsLoop(p[0], p[2]) || (season === 'shutoko' && (wetAt(this, p[0], p[2], 3) || (Math.abs(u) < 13 && trenchAt(this, s))))) return; if (y < -1 && season === 'summer') return; this.tree(g.s, kind, p[0], y - 0.2, p[2], sc, R); };
      // 並木・トンネル状の並木（桜・紅葉）
      if (best === 'sakura' || best === 'sakuraT') { for (let s = s0; s < s1; s += best === 'sakuraT' ? 9 : 13) { const u = best === 'sakuraT' ? 12.5 : 14.5, p = this.pos(s, side * u), y = this.terrainH(s, side * u); this.tree(g.s, 'sakura', p[0], y - 0.2, p[2], best === 'sakuraT' ? 1.75 : 1.25, R);
          if (best === 'sakuraT') { const c = this.pos(s, side * 7.5, 0); g.s.cbox(c[0], this.roadY(s) + 7.6, c[2], 5, 1.2, 6, { c: [1, 0.8, 0.88], lay: L.TREE }); } } }
      if (best === 'mapleT') for (let s = s0; s < s1; s += 9) { const p = this.pos(s, side * 12.5), y = this.terrainH(s, side * 12.5); this.tree(g.s, 'maple', p[0], y - 0.2, p[2], 1.7, R); const c = this.pos(s, side * 7.5, 0); g.s.cbox(c[0], this.roadY(s) + 7.4, c[2], 5, 1.2, 6, { c: R() < 0.5 ? [0.92, 0.3, 0.12] : [0.95, 0.62, 0.15], lay: L.TREE }); }
      // 森・雑木林
      const forest = season === 'shutoko' ? 0 : ({ mount: 9, cliff: 7, hills: 4, snowwall: 9, mapleT: 6, gorge: 5, plateau: 2, village: 2, lake: 1, snowfield: 2, valley: 3, river: 2, farm: 1, sakura: 1, town: 1, onsen: 2, harbor: 0, sea: 0, bay: 0, sakuraT: 2, park: 10 }[best] || 2);
      for (let k = 0; k < forest; k++) { const u = 18 + R() * (best === 'plateau' ? 120 : 160); const kind = season === 'winter' ? 'snowpine' : season === 'autumn' ? (R() < 0.75 ? 'maple' : 'pine') : season === 'spring' ? (R() < 0.25 ? 'sakura' : R() < 0.5 ? 'pine' : 'green') : best === 'plateau' ? (R() < 0.5 ? 'birch' : 'green') : R() < 0.4 ? 'pine' : 'green'; place(u, kind, 0.9 + R() * 0.6); }
      if (best === 'river' && season !== 'shutoko') for (let s = s0; s < s1; s += 16) { for (const u of [36, 100]) { const p = this.pos(s, side * u), y = this.terrainH(s, side * u); this.tree(g.s, season === 'spring' ? 'sakura' : 'green', p[0], y - 0.2, p[2], 1.3, R); } }
      // 集落・城下町・港町・温泉街の家並み
      if (season === 'shutoko' && inRealSection((s0 + s1) / 2)) { /* 実在区間では集落家屋を置かない */ } else if (['town', 'village', 'harbor', 'onsen'].includes(best) || (best === 'farm' && R() < 0.25)) {
        const n = best === 'farm' ? 1 : best === 'town' || best === 'onsen' ? 4 : 2;
        for (let k = 0; k < n; k++) { const s = s0 + R() * (s1 - s0), u = 24 + R() * (best === 'harbor' ? 18 : 70), p = this.pos(s, side * u), y = this.terrainH(s, side * u), at = this.at(s);
          this.house(g.s, p[0], y, p[2], at.h + (side > 0 ? Math.PI / 2 : -Math.PI / 2), R, best === 'onsen' ? { lamp: true, wall: [0.55, 0.4, 0.3] } : best === 'harbor' ? { wall: [0.85, 0.85, 0.82], roof: [0.25, 0.4, 0.55] } : {}); }
      }
      const shutoBackground = season === 'shutoko' && ((s0 >= K(5.9) && s0 < K(6.35)) || (s0 >= K(10.5) && s0 < K(12.0)) || (s0 >= K(14.0) && s0 < K(14.25)) || (s0 >= K(16.4) && s0 < K(17.2)) || (s0 >= K(19.0) && s0 < K(19.4)) || (s0 >= K(21.5) && s0 < K(22.5)));
      if (['city', 'cityCore', 'cityMix', 'cityLo', 'suburb'].includes(best) && season !== 'shutoko' && s0 % 500 < 50) {
        const count = season === 'shutoko' ? 1 : best === 'cityCore' ? 5 : best === 'cityMix' ? 3 : best === 'city' ? 2 : best === 'suburb' ? 1 : 2;
        for (let k = 0; k < count; k++) {
          const ss = s0 + 4 + R() * Math.max(1, s1 - s0 - 8);
          let u = season === 'shutoko' ? 52 + R()*24 : (best === 'cityCore' ? 22 : 25) + R() * (best === 'cityLo' ? 70 : 90);
          const h = best === 'cityCore' ? 24 + R() * 48 : best === 'cityMix' ? 15 + R() * 28 : best === 'city' ? 13 + R() * 25 : best === 'suburb' ? 5 + R() * 9 : 7 + R() * 16, w0 = 7 + R() * 10, d = 8 + R() * 12;
          let p;
          if (season === 'shutoko') {
            let clear = false;
            for (let candidate = u; candidate <= u + 24; candidate += 2) {
              const test = this.pos(ss, side * candidate), corners = [[test[0]-w0/2,test[2]-d/2],[test[0]+w0/2,test[2]-d/2],[test[0]-w0/2,test[2]+d/2],[test[0]+w0/2,test[2]+d/2]];
              if (this.footprintClear(corners, ss, 13)) { u = candidate; p = test; clear = true; break; }
            }
            if (!clear) continue;
          } else p = this.pos(ss, side * u);
          const y = this.terrainH(ss, side * u);
          const glass = best === 'cityCore', wall = glass ? [[0.58,0.68,0.73],[0.72,0.76,0.78],[0.48,0.55,0.6]][(R()*3)|0] : best === 'cityLo' || best === 'suburb' ? [[0.78,0.72,0.64],[0.72,0.68,0.6],[0.68,0.72,0.72]][(R()*3)|0] : [[0.64,0.65,0.65],[0.72,0.7,0.66],[0.56,0.6,0.62]][(R()*3)|0];
          const gb = g.s; gb.box(p[0]-w0/2,y,p[2]-d/2,p[0]+w0/2,y+h,p[2]+d/2,{c:wall});
          // 窓の水平帯と控えめな看板色で、区間ごとのビル用途を見分けやすくする。
          const face = side > 0 ? -1 : 1;
          for (let yy = y + 2.2; yy < y + h - 1; yy += glass ? 3.2 : 2.6) gb.box(p[0]-w0/2+0.5,yy,p[2]+face*(d/2+0.04),p[0]+w0/2-0.5,yy+0.65,p[2]+face*(d/2+0.08),{c:glass?[0.35,0.56,0.66]:[0.38,0.48,0.53]});
          if (best === 'cityCore' && k === 0 && R() < 0.35) gb.box(p[0]-w0/2,y+3,p[2]+face*(d/2+0.1),p[0]+w0/2,y+4.4,p[2]+face*(d/2+0.14),{c:[0.72,0.34,0.25]});
        }
      }
      if (best === 'harbor' && side < 0 && R() < 0.6) { const s = s0 + 20, p = this.pos(s, -70), y = 0.3; g.s.box(p[0] - 3, -0.5, p[2] - 12, p[0] + 3, y + 0.4, p[2] + 12, { c: [0.7, 0.7, 0.68] }); const b = this.pos(s, -82); g.s.box(b[0] - 1.6, -0.2, b[2] - 5, b[0] + 1.6, 1.2, b[2] + 5, { c: [0.95, 0.95, 0.95] }); g.s.box(b[0] - 1, 1.2, b[2] - 1, b[0] + 1, 2.8, b[2] + 2, { c: [0.3, 0.45, 0.7] }); }
      if (best === 'onsen' && R() < 0.7) { const p = this.pos(s0 + 25, side * 30), y = this.terrainH(s0 + 25, side * 30); (this.steam || (this.steam = [])).push([p[0], y + 1, p[2]]); }
      this.extras(g, s0, s1, side, best, R); // 修正104：季節ごとの見どころ（区間ごとに変わる）
      if (best === 'snowwall') { // 雪壁（除雪で積み上がった雪）
        const a = this.pos(s0, side * 10.2), b = this.pos(s1, side * 10.2), c = this.pos(s1, side * 12.5), d = this.pos(s0, side * 12.5), hh = 2.6;
        g.s.quadN([a[0], a[1] + 0.6, a[2]], [b[0], b[1] + 0.6, b[2]], [c[0], c[1] + hh, c[2]], [d[0], d[1] + hh, d[2]], [0, 1, 0], { c: [0.95, 0.96, 1], lay: L.WHITE });
        g.s.quadN([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + 0.6, b[2]], [a[0], a[1] + 0.6, a[2]], [-side, 0, 0], { c: [0.9, 0.92, 0.97], lay: L.WHITE });
      } else if (season === 'winter' && !this.inTunnelS((s0 + s1) / 2) && !this.inBridgeS((s0 + s1) / 2)) { const a = this.pos(s0, side * 10.4), b = this.pos(s1, side * 10.4), c = this.pos(s1, side * 12.6), d = this.pos(s0, side * 12.6);
        g.s.quadN([a[0], a[1] + 0.7, a[2]], [b[0], b[1] + 0.7, b[2]], [c[0], c[1] + 0.2, c[2]], [d[0], d[1] + 0.2, d[2]], [0, 1, 0], { c: [0.96, 0.97, 1], lay: L.WHITE }); }
    }
    // 照明（中央分離帯）。トンネルの前後・施設の前後
    if (season === 'shutoko' && !this.inTunnelS((s0 + s1) / 2)) {
      for(let ls=Math.ceil(s0/35)*35;ls<s1;ls+=35) for(const side of [-1,1]) { if(plazaEdge(ls,side))continue; const p=this.pos(ls,side*10.6),q=this.pos(ls,side*10.6,12.5),arm=this.pos(ls,side*8.2,12.5); g.det.box(p[0]-.11,p[1],p[2]-.11,p[0]+.11,p[1]+12.5,p[2]+.11,{c:[.56,.58,.6]});g.det.beam(q,arm,.08,{c:[.56,.58,.6]});g.det.box(arm[0]-.34,arm[1]-.2,arm[2]-.28,arm[0]+.34,arm[1]+.08,arm[2]+.28,{c:ls>=44821?[1,.66,.24]:[1,.95,.8],mat:8}); } // 4号・中央道は橙の灯具（車載コマ）
    } else if (season !== 'shutoko' && (Math.round(s0) % 150 === 0 || this.fac.some(f => s0 > f.s - 300 && s0 < f.s + 500))) { const p = this.pos(s0, 0); g.det.box(p[0] - 0.12, p[1] + 0.8, p[2] - 0.12, p[0] + 0.12, p[1] + 10, p[2] + 0.12, { c: [0.6, 0.6, 0.62] }); for (const side of [1, -1]) { const q = this.pos(s0, side * 2.2, 10); g.det.beam([p[0], p[1] + 10, p[2]], q, 0.08, { c: [0.6, 0.6, 0.62] }); g.det.box(q[0] - 0.3, q[1] - 0.25, q[2] - 0.3, q[0] + 0.3, q[1], q[2] + 0.3, { c: [1, 0.95, 0.8], mat: 8 }); } }
    // キロポスト（表示km：10kmごと＝実距離312.5mごと）
    for (let km = Math.ceil(Math.max(0, s0) * this.DIST_SCALE / 10000) * 10; km * 1000 / this.DIST_SCALE < s1 && km <= Math.ceil(this.ROUTE_LEN * this.DIST_SCALE / 1000); km += 10) {
      const sk = km * 1000 / this.DIST_SCALE, p = this.pos(sk, 10.7), at = this.at(sk), lay = this.kpLay || (this.kpLay = {}), l = lay[km] || (lay[km] = this.greenSign([String(km)], { bg: '#1d4f9c' }));
      const c = Math.cos(at.h), sn = Math.sin(at.h);
      g.det.box(p[0] - 0.04, p[1], p[2] - 0.04, p[0] + 0.04, p[1] + 1.3, p[2] + 0.04, { c: [0.8, 0.8, 0.8] });
      g.det.panel(p[0] - c * 0.25, p[2] + sn * 0.25, p[0] + c * 0.25, p[2] - sn * 0.25, p[1] + 1.3, p[1] + 1.8, 0.05, [-sn, 0, -at.h * 0 - Math.cos(at.h)], { c: [1, 1, 1], mat: 16, lay: l });
    }
  }
  // ---------- 修正104：季節ごとの景観要素（第9章の要素に追加。区間の地形タイプごとに出るものが変わる） ----------
  // 低ポリの球（雪だるま・かまくら・ひまわりの花など）
  ball(gb, x, y, z, r, o, n = 6, half = false) { const rows = half ? Math.ceil(n / 2) : n, lo = half ? 0 : -Math.PI / 2, hi = Math.PI / 2, c = [x, y, z];
    const P = (i, j) => { const ph = lo + (hi - lo) * i / rows, a = j / n * Math.PI * 2; return [x + Math.cos(a) * Math.cos(ph) * r, y + Math.sin(ph) * r, z + Math.sin(a) * Math.cos(ph) * r]; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const A = P(i, j), B = P(i, j + 1), C = P(i + 1, j + 1), D = P(i + 1, j); gb.tri(A, C, B, o, [0, 0], [0, 0], [0, 0], c); gb.tri(A, D, C, o, [0, 0], [0, 0], [0, 0], c); } }
  extras(g, s0, s1, side, best, R) {
    const se = this.season, at = this.at((s0 + s1) / 2), yaw = at.h, P = (s, u) => { const p = this.pos(s, side * u); return [p[0], this.terrainH(s, side * u), p[2]]; };
    const tun = this.D.tunnels.some(([a, b]) => s1 > a - 40 && s0 < b + 40), brg = this.inBridgeS((s0 + s1) / 2); if (tun || brg) return;
    const farmy = best === 'farm' || best === 'hills' || best === 'valley' || best === 'village' || best === 'river';
    if (se === 'spring') {
      // 菜の花畑・チューリップ畑（色の帯。遠くからも見えるよう g.s）
      if (farmy && R() < 0.5) { const s = s0 + 5, u = 22 + R() * 30, tul = R() < 0.4, cols = tul ? [[1, 0.25, 0.3], [1, 0.85, 0.2], [1, 0.55, 0.75], [0.97, 0.97, 0.95]] : [[1, 0.88, 0.15]];
        for (let r = 0; r < 6; r++) { const a = P(s, u + r * 2.2), b = P(s + 36, u + r * 2.2), c = P(s + 36, u + r * 2.2 + 1.5), d = P(s, u + r * 2.2 + 1.5), col = cols[r % cols.length], h = 0.45;
          g.s.quadN([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], [c[0], c[1] + h, c[2]], [d[0], d[1] + h, d[2]], [0, 1, 0], { c: col }); g.s.quadN([a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], [-side, 0, 0], { c: col.map(v => v * 0.8) }); } }
      // 鯉のぼりのある家（集落・田園・城下町）
      if ((farmy || best === 'town') && R() < 0.22) { const s = s0 + 10 + R() * 30, q = P(s, 30 + R() * 20); this.house(g.s, q[0] + 6, q[1], q[2], yaw + Math.PI / 2, R);
        g.s.cyl(q[0], q[1], q[2], 0.12, 11, 6, { c: [0.85, 0.85, 0.82] }); g.s.cbox(q[0], q[1] + 11.1, q[2], 0.5, 0.25, 0.5, { c: [1, 0.85, 0.2] });
        const dx = Math.cos(yaw) * side, dz = -Math.sin(yaw) * side; [[0, 0, 0.6], [1, 0.15, 0.15], [0.2, 0.35, 0.95]].forEach((c, k) => { const yy = q[1] + 10 - k * 1.5, L2 = 3.2 - k * 0.5; g.det.setXf(q[0], yy, q[2], yaw + Math.PI / 2); g.det.box(0.1, -0.35, -0.3, 0.1 + L2, 0.35, 0.3, { c }); g.det.box(0.1, -0.12, -0.31, 0.5, 0.12, 0.31, { c: [1, 1, 1] }); g.det.clearXf(); void dx; void dz; }); }
    }
    if (se === 'summer') {
      // ひまわり畑（遠くは黄色い帯、近くは一本ずつの花）
      if ((best === 'hills' || best === 'plateau') && R() < 0.45) { const s = s0 + 6, u = 20 + R() * 25;
        for (let r = 0; r < 5; r++) { const a = P(s, u + r * 2.4), b = P(s + 34, u + r * 2.4), c = P(s + 34, u + r * 2.4 + 1.6), d = P(s, u + r * 2.4 + 1.6), h = 1.6; g.s.quadN([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], [c[0], c[1] + h, c[2]], [d[0], d[1] + h, d[2]], [0, 1, 0], { c: [1, 0.82, 0.1] });
          g.s.quadN([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], [-side, 0, 0], { c: [0.3, 0.55, 0.2] });
          for (let k = 0; k < 7; k++) { const q = P(s + 2 + k * 5, u + r * 2.4 + 0.8); g.det.cbox(q[0], q[1] + 0.9, q[2], 0.08, 1.8, 0.08, { c: [0.3, 0.5, 0.2] }); g.det.cbox(q[0], q[1] + 1.95, q[2], 0.75, 0.75, 0.2, { c: [1, 0.8, 0.08] }); g.det.cbox(q[0], q[1] + 1.95, q[2], 0.3, 0.3, 0.24, { c: [0.35, 0.22, 0.1] }); } } }
      // 漁港の船（港町の区間は船を増やす：漁船・小型船、マストと旗）
      if (best === 'harbor' && side < 0) for (let k = 0; k < 3; k++) { const s = s0 + 8 + k * 15, b = this.pos(s, -(88 + R() * 25)), cols = [[0.95, 0.95, 0.95], [0.2, 0.45, 0.8], [0.85, 0.25, 0.2]], c = cols[(R() * 3) | 0];
        g.s.setXf(b[0], 0, b[2], yaw + (R() - 0.5) * 0.6); g.s.box(-1.8, -0.2, -5.5, 1.8, 1.1, 5.5, { c }); g.s.box(-1.9, 1.0, -5.6, 1.9, 1.2, 5.6, { c: [0.25, 0.25, 0.28] }); g.s.box(-1.1, 1.2, -2.5, 1.1, 3.0, 0.8, { c: [0.95, 0.95, 0.92] }); g.s.box(-0.07, 3.0, -1, 0.07, 7.5, -0.86, { c: [0.8, 0.8, 0.8] }); g.s.box(0.07, 6.5, -1, 1.3, 7.3, -0.95, { c: [0.95, 0.2, 0.2] }); g.s.clearXf(); }
    }
    if (se === 'autumn') {
      // 柿の木（橙の実）
      if (farmy && R() < 0.5) for (let k = 0; k < 2; k++) { const q = P(s0 + R() * 50, 18 + R() * 30); g.s.cyl(q[0], q[1], q[2], 0.16, 2.2, 5, { c: [0.35, 0.25, 0.18] }); g.s.cbox(q[0], q[1] + 3.3, q[2], 3.2, 2.2, 3.2, { c: [0.45, 0.4, 0.2], lay: L.TREE });
        for (let j = 0; j < 9; j++) g.det.cbox(q[0] + (R() - 0.5) * 3.2, q[1] + 2.4 + R() * 2.2, q[2] + (R() - 0.5) * 3.2, 0.28, 0.28, 0.28, { c: [1, 0.48, 0.08] }); }
      // 稲架け（木組みに稲束を掛けて干す）
      if ((best === 'farm' || best === 'village' || best === 'valley' || best === 'hills') && R() < 0.45) { const s = s0 + 8, u = 20 + R() * 20;
        for (let r = 0; r < 2; r++) { const a = P(s, u + r * 7), b = P(s + 30, u + r * 7); for (let k = 0; k <= 5; k++) { const t = k / 5, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t; g.s.box(x - 0.08, y, z - 0.08, x + 0.08, y + 2.3, z + 0.08, { c: [0.45, 0.33, 0.22] }); }
          g.s.beam([a[0], a[1] + 2.1, a[2]], [b[0], b[1] + 2.1, b[2]], 0.06, { c: [0.45, 0.33, 0.22] });
          const n = 18; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t; g.s.cbox(x, y + 1.55, z, 0.7, 1.1, 1.4, { c: [0.85, 0.7, 0.32] }); } } }
      // 渓流の滝（渓谷の区間：崖と白い流れ、滝つぼ）
      if (best === 'gorge' && R() < 0.22) { const s = s0 + 25, u = 46, top = P(s, u + 8), bot = P(s, u - 2), h = Math.max(10, top[1] - bot[1] + 14), at2 = this.at(s), c = Math.cos(at2.h), sn = Math.sin(at2.h);
        g.s.setXf(top[0], bot[1], top[2], at2.h + (side > 0 ? Math.PI / 2 : -Math.PI / 2)); g.s.box(-9, -2, 0, 9, h, 6, { c: [0.45, 0.42, 0.38], lay: L.ROCK, side: { lay: L.ROCK, tw: 4, th: 3 } }); g.s.clearXf();
        const w0 = [top[0] - c * 2.5, top[2] + sn * 2.5], w1 = [top[0] + c * 2.5, top[2] - sn * 2.5], nx = -side * c * 0, d = side > 0 ? -1 : 1, off = [Math.cos(at2.h + Math.PI / 2) * d * -0.2, -Math.sin(at2.h + Math.PI / 2) * d * -0.2]; void nx;
        g.s.quadN([w0[0] + off[0], bot[1] + 0.3, w0[1] + off[1]], [w1[0] + off[0], bot[1] + 0.3, w1[1] + off[1]], [w1[0] + off[0], bot[1] + h - 1, w1[1] + off[1]], [w0[0] + off[0], bot[1] + h - 1, w0[1] + off[1]], [0, 0, 1], { c: [0.92, 0.96, 1], lay: L.WATER, mat: 21 }, [[0, 4], [1, 4], [1, 0], [0, 0]]);
        g.s.quadN([w1[0] + off[0], bot[1] + 0.3, w1[1] + off[1]], [w0[0] + off[0], bot[1] + 0.3, w0[1] + off[1]], [w0[0] + off[0], bot[1] + h - 1, w0[1] + off[1]], [w1[0] + off[0], bot[1] + h - 1, w1[1] + off[1]], [0, 0, -1], { c: [0.92, 0.96, 1], lay: L.WATER, mat: 21 }, [[0, 4], [1, 4], [1, 0], [0, 0]]);
        this.ball(g.s, bot[0], bot[1] - 0.6, bot[2], 4, { c: [0.6, 0.78, 0.85], lay: L.WATER, mat: 21 }, 8, true); }
    }
    if (se === 'winter') {
      // かまくら（中にろうそくの灯り）と雪だるま
      if ((best === 'snowfield' || best === 'onsen' || best === 'hills' || best === 'lake' || best === 'valley') && R() < 0.35) { const q = P(s0 + R() * 40, 18 + R() * 22); this.ball(g.s, q[0], q[1] - 0.2, q[2], 1.9, { c: [0.97, 0.98, 1] }, 8, true);
        const at2 = this.at(s0), ex = -Math.cos(at2.h) * side * 1.75, ez = Math.sin(at2.h) * side * 1.75; g.s.cbox(q[0] + ex, q[1] + 0.55, q[2] + ez, 0.9, 1.1, 0.9, { c: [0.12, 0.1, 0.1] }); g.det.cbox(q[0] + ex * 0.9, q[1] + 0.45, q[2] + ez * 0.9, 0.12, 0.2, 0.12, { c: [1, 0.7, 0.35], mat: 18 }); }
      if ((best === 'snowfield' || best === 'onsen' || best === 'village' || best === 'hills') && R() < 0.35) { const q = P(s0 + R() * 40, 15 + R() * 20); this.ball(g.s, q[0], q[1] + 0.5, q[2], 0.65, { c: [0.98, 0.98, 1] }); this.ball(g.s, q[0], q[1] + 1.4, q[2], 0.42, { c: [0.98, 0.98, 1] }); g.det.cyl(q[0], q[1] + 1.72, q[2], 0.22, 0.3, 6, { c: [0.75, 0.2, 0.15] }); g.det.cbox(q[0] - Math.cos(yaw) * side * 0.4, q[1] + 1.45, q[2] + Math.sin(yaw) * side * 0.4, 0.07, 0.07, 0.07, { c: [0.1, 0.1, 0.1] }); }
      // 修正117：氷鏡湖（凍った湖）の上のわかさぎ釣りのテント（色とりどりの小屋）と、湖面に積もった雪の縞。湖だと一目で分かるように
      if (best === 'lake' && R() < 0.75) for (let k = 0; k < 3; k++) { const q = P(s0 + 8 + R() * 34, 45 + R() * 110), cols = [[0.9, 0.25, 0.2], [0.2, 0.45, 0.85], [0.95, 0.6, 0.1], [0.3, 0.65, 0.35]], c = cols[(R() * 4) | 0];
        g.s.setXf(q[0], q[1], q[2], yaw + R() * 1.5); g.s.box(-1.1, 0, -1.1, 1.1, 1.5, 1.1, { c }); g.s.box(-1.25, 1.5, -1.25, 1.25, 1.75, 1.25, { c: c.map(v => v * 0.8) }); g.s.box(-0.35, 0, 1.1, 0.35, 1.1, 1.12, { c: [0.15, 0.12, 0.1] }); g.s.clearXf(); }
      if (best === 'lake' && R() < 0.5) { const q = P(s0 + 12, 70 + R() * 60), at2 = this.at(s0); g.s.setXf(q[0], q[1] + 0.03, q[2], at2.h + 0.4); g.s.quadN([-14, 0, -3], [14, 0, -3], [14, 0, 3], [-14, 0, 3], [0, 1, 0], { c: [0.93, 0.95, 1], lay: L.WHITE }); g.s.clearXf(); }
      // 除雪車の作業（路肩の外で停車中のロータリー除雪車：黄色い車体・回転灯・雪の吹き上げ）
      if ((best === 'snowwall' || best === 'snowfield') && R() < 0.12) { const s = s0 + 20, q = this.pos(s, side * 14.2), y = this.terrainH(s, side * 14.2), at2 = this.at(s);
        g.s.setXf(q[0], y, q[2], at2.h); g.s.box(-1.3, 0.4, -2.5, 1.3, 2.4, 2.2, { c: [0.95, 0.72, 0.1] }); g.s.box(-1.25, 2.4, -0.6, 1.25, 3.4, 1.4, { c: [0.95, 0.72, 0.1] }); g.s.box(-1.2, 2.6, 1.38, 1.2, 3.25, 1.42, { c: [0.3, 0.4, 0.5] });
        g.s.box(-1.5, 0.2, 2.2, 1.5, 1.6, 3.4, { c: [0.85, 0.2, 0.15] }); for (const x of [-1.2, 1.2]) for (const z of [-1.5, 1.0]) g.s.box(x - 0.2, 0, z - 0.5, x + 0.2, 1, z + 0.5, { c: [0.1, 0.1, 0.1] }); g.s.cbox(0, 3.6, 0.4, 0.35, 0.3, 0.35, { c: [1, 0.55, 0.05], mat: 18 });
        g.s.cyl(-1.1, 1.6, 2.8, 0.25, 2.6, 6, { c: [0.9, 0.7, 0.1] }); for (let k = 0; k < 6; k++) g.s.cbox(side * (1.2 + k * 0.9), 4.3 + k * 0.55 - k * k * 0.14, 2.8 + k * 0.3, 0.8 + k * 0.25, 0.6 + k * 0.2, 0.8 + k * 0.25, { c: [0.98, 0.99, 1] }); /* 吹き上げた雪（道路と反対側へ） */ g.s.clearXf(); }
    }
  }
  // ---------- 休憩施設（SA・PA・道の駅） ----------
  facility(f) {
    const at = this.at(f.s), ox = at.x, oz = at.z, h = at.h + (f.side < 0 ? Math.PI : 0), y = f.y, season = this.season, R = rng(Math.floor(f.s));
    const W = this.W, toW = (lx, lz) => [ox + Math.cos(h) * lx + Math.sin(h) * lz, oz - Math.sin(h) * lx + Math.cos(h) * lz];
    const asph = { c: season === 'winter' ? [0.7, 0.72, 0.76] : [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, white = { c: [1, 1, 1] }, snowy = season === 'winter';
    const sign = this.greenSign(f.type === 'MICHI' ? ['道の駅', f.name.replace('道の駅 ', '')] : [f.name], { bg: f.type === 'MICHI' ? '#2c6e2c' : '#0b6b3a' });
    const big = f.type === 'SA', michi = f.type === 'MICHI';
    if (season === 'shutoko') {
      // 箱崎PAは本線脇のビル3階。大規模な平面駐車場は作らず、短い進入部だけにする。
      const base = toW(12.5, 8), deckY = y + 9, q = toW(12.5, 8);
      f.entrance = toW(10.5, -8); f.exit = toW(10.5, 65); f.entranceYaw = h; f.exitYaw = h; f.B = [7, -4, 19, 38];
      const wall = (a,b) => { const A=toW(...a),B=toW(...b); W.addWall(A[0],A[1],B[0],B[1],deckY-2,deckY+5); };
      // 進入・合流車線の外側の当たり判定（本線の壁を開けた分を外へふくらませる。曲がりに沿わせる）
      const lane = [[-170, 9.95], [-60, 13.6], [0, 13.6], [100, 13.6], [200, 13.6], [290, 13.6], [355, 11.8], [420, 9.95]];
      for (let i = 0; i < lane.length - 1; i++) { const [a, ua] = lane[i], [b, ub] = lane[i + 1], p = this.pos(f.s + this.dir * a, f.side * ua), q = this.pos(f.s + this.dir * b, f.side * ub); W.addWall(p[0], p[2], q[0], q[2], Math.min(p[1], q[1]) - 1.5, Math.max(p[1], q[1]) + 1.5); }
      wall([7,-4],[19,-4]); wall([19,-4],[19,38]); wall([19,38],[7,38]); wall([7,38],[7,-4]);
      this.add(f.s+12,g=>{g.s.setXf(ox,deckY,oz,h); g.s.box(12.6,groundAt(f.s)-deckY-1,-4,19,-1,38,{c:[.6,.63,.65],side:{lay:L.OFFICE,tw:4,th:6}}); /* PAを載せるビル本体（車道の外） */ g.s.box(7,0,-4,19,1.1,38,{c:[.38,.4,.42],lay:L.ASPHALT});g.s.box(7,-1,-4,19,0,38,{c:[.55,.57,.59]});g.s.box(7,1,-4,19,7,38,LM({c:[.62,.66,.68],side:{lay:L.OFFICE,tw:4,th:6}}));g.s.box(6.5,7,-4.5,19.5,7.8,38.5,{c:[.32,.37,.34]});g.s.box(6.5,2,3,6.7,6,30,{c:[.25,.52,.7]});g.s.box(19.1,2,3,19.3,6,30,{c:[.25,.52,.7]});g.s.box(8,8,0,18,8.4,34,{c:[.28,.46,.3]});g.s.panel(6.8,3,6.8,24,4.5,6.2,.04,[-1,0,0],{c:[1,1,1],mat:16,lay:sign}); g.s.clearXf(); void base;void q;});
      // ビルの3階が駐車場だと走りながら分かる外観：吹き抜けの駐車階（床・天井・柱・停まっている車）と大きな「P」
      const pSign = this.greenSign(['P 箱崎PA', 'ビル3階'], { bg: '#0b4f9c', scale: 1.5 });
      this.add(f.s - 6, g => { const gb = g.s; gb.setXf(ox, y, oz, h);
        const slab = (y0, y1, c) => gb.box(11.2, y0, -9, 22, y1, -4.6, LM({ c, bottom: true }));
        slab(8.4, 9.4, [.9, .88, .8]); slab(13.6, 14.4, [.9, .88, .8]);
        gb.box(11.4, 9.4, -4.7, 22, 13.6, -4.6, LM({ c: [.1, .1, .12], mat: 18 }));
        for (const x of [11.5, 15, 18.5, 21.7]) gb.box(x - .22, groundAt(f.s) - y - 1, -9, x + .22, 13.6, -8.6, { c: [.78, .76, .7] });
        const cars = [[.85, .15, .12], [.92, .92, .94], [.16, .35, .7], [.9, .7, .1], [.5, .52, .55]];
        for (let k = 0; k < 3; k++) { const x = 13.2 + k * 3.5, c = cars[k]; gb.box(x - 1.3, 9.6, -8, x + 1.3, 10.7, -5.4, LM({ c })); gb.box(x - 1, 10.7, -7.7, x + 1, 11.5, -5.8, LM({ c: [.2, .28, .36] })); }
        for (let z = -2; z < 36; z += 4.4) { const c = cars[((z + 2) / 4.4 | 0) % 5]; gb.box(10.9, 9.6, z, 11.9, 10.8, z + 2.8, LM({ c })); gb.box(10.7, 13.4, z + 3.4, 12.2, 14.2, z + 3.8, { c: [.88, .86, .8] }); gb.box(10.9, 9.4, z + 3.4, 11.4, 13.6, z + 3.8, { c: [.88, .86, .8] }); }
        gb.box(10.7, 8.4, -4.6, 12.4, 9.4, 38, LM({ c: [.9, .88, .8], bottom: true }));
        gb.panel(21, -9.1, 12, -9.1, 14.5, 20.5, .08, [0, 0, -1], LM({ c: [1, 1, 1], mat: 16, lay: pSign }));
        gb.clearXf(); });
      this.add(f.s + 20, g => { const gb = g.s, gy = groundAt(f.s) - y; gb.setXf(ox, y, oz, h);
        gb.box(10.5, -1.5, -36, 21, -.05, 76, { c: [.43, .44, .45], bottom: true }); gb.box(20.7, -.05, -36, 21, 1.1, 76, { c: [.72, .72, .69] });
        for (let z = -30; z <= 72; z += 20.4) gb.box(17.2, gy - 1, z - .8, 18.8, -1.5, z + .8, { c: [.66, .67, .67] });
        gb.clearXf(); });
      this.facFar(f, f.B, sign); return;
    }
    // 当たり判定：敷地の外周の柵（減速車線・加速車線の外側を含む）と建物
    const wall = (a, b) => { const p = toW(...a), q = toW(...b); W.addWall(p[0], p[1], q[0], q[1], y - 2, y + 1.5); };
    wall([9.95, -170], [13.6, -60]); wall([13.6, -60], [13.6, -5]); wall([13.6, -5], [112, -5]); wall([112, -5], [112, 225]); wall([112, 225], [13.6, 225]); wall([13.6, 225], [13.6, 290]); wall([13.6, 290], [9.95, 420]);
    const bld = (x0, z0, x1, z1) => { const ps = [toW(x0, z0), toW(x1, z0), toW(x1, z1), toW(x0, z1)]; for (let i = 0; i < 4; i++) W.addWall(ps[i][0], ps[i][1], ps[(i + 1) % 4][0], ps[(i + 1) % 4][1], y - 2, y + 20); };
    const B = big ? [70, 40, 104, 160] : michi ? [72, 50, 104, 150] : [64, 80, 92, 140]; bld(...B);
    f.exit = toW(11.7, 250); f.exitYaw = h; f.entrance = toW(11.7, 5);
    this.add(f.s + 100, g => {
      g.d1.setXf(ox, y, oz, h); g.s.setXf(ox, y, oz, h); g.det.setXf(ox, y, oz, h); g.d2.setXf(ox, y, oz, h); g.glow.setXf(ox, y, oz, h);
      // 舗装：減速車線（テーパー）→ 施設内の通路 → 駐車場 → 加速車線
      g.d1.quadN([9.9, 0.01, -170], [9.9, 0.01, -60], [13.6, 0.01, -60], [9.9, 0.01, -170], [0, 1, 0], asph);
      g.d1.flat(9.9, -60, 13.6, 290, 0.01, asph); g.d1.quadN([9.9, 0.01, 290], [9.9, 0.01, 420], [9.9, 0.01, 420], [13.6, 0.01, 290], [0, 1, 0], asph);
      g.d1.flat(13.6, -5, 112, 225, 0.01, asph);
      // 区画線：大型車（道路側・斜め駐車）と普通車（2列×縦に並ぶ）、通路の矢印
      for (let z = 20; z < 200; z += 16) g.d2.flat(17, z, 17.15, z + 13, 0.02, white);
      for (let row = 0; row < 3; row++) { const x0 = 30 + row * 12; for (let z = 10; z < 215; z += 2.6) g.d2.flat(x0, z, x0 + 5, z + 0.12, 0.02, white); }
      g.d2.flat(9.9 + 0.05, -60, 10.05, 290, 0.02, white);
      // 植栽帯（本線との間）と外周の植え込み
      const hedge = { c: season === 'winter' ? [0.92, 0.94, 0.98] : season === 'autumn' ? [0.6, 0.45, 0.2] : [0.3, 0.5, 0.25], lay: season === 'winter' ? L.WHITE : L.TREE };
      g.s.box(13.6, 0, 40, 16.5, 0.7, 180, hedge); g.s.box(109, 0, -5, 112, 1.0, 225, hedge);
      for (let z = 0; z < 225; z += 22) this.tree(g.s, season === 'spring' ? 'sakura' : season === 'autumn' ? 'maple' : season === 'winter' ? 'snowpine' : 'green', 110.5, 0, z + 5, 0.9, R);
      // 照明（駐車場の水銀灯）
      for (let x = 30; x < 100; x += 26) for (let z = 20; z < 210; z += 45) { g.det.cyl(x, 0, z, 0.12, 9, 6, { c: [0.55, 0.55, 0.58] }); g.det.box(x - 0.6, 8.7, z - 0.3, x + 0.6, 9.1, z + 0.3, { c: [1, 0.95, 0.85], mat: 8 }); g.glow.flat(x - 9, z - 9, x + 9, z + 9, 0.05, { c: [1, 0.95, 0.85], mat: 5, lay: L.GLOW }); }
      // 歩道（建物の前）
      g.d1.flat(64, B[1] - 6, B[0], B[3] + 6, 0.12, { c: [0.85, 0.83, 0.78], lay: L.SIDEWALK });
      // 本館
      const [x0, z0, x1, z1] = B;
      { // 季節の飾り：建物の前の歩道に沿ってワイヤーを張る（春＝桜色のぼんぼり、夏＝風鈴、秋＝紅葉色の提灯、冬＝イルミネーション）。電飾は夜に光る（mat 8）
        const x = x0 - 2.4, orn = { spring: [1, 0.72, 0.84], summer: [0.55, 0.82, 1], autumn: [1, 0.5, 0.18], winter: [1, 0.92, 0.65] }[season], post = { c: [0.35, 0.33, 0.3] };
        for (let z = z0; z <= z1; z += 8) g.det.box(x - 0.05, 0, z - 0.05, x + 0.05, 3.3, z + 0.05, post);
        g.det.box(x - 0.01, 3.15, z0, x + 0.01, 3.18, z1, post);
        for (let z = z0 + 1; z < z1; z += season === 'winter' ? 0.5 : 1.33) { const sz = season === 'winter' ? 0.06 : 0.16, dy = season === 'winter' ? 0 : 0.25 + (Math.floor(z) % 2) * 0.08;
          g.det.box(x - sz, 3.1 - dy - sz * 1.6, z - sz, x + sz, 3.1 - dy, z + sz, { c: orn, mat: 8 }); if (season === 'summer') g.det.box(x - 0.01, 2.6 - dy, z - 0.04, x + 0.01, 2.9 - dy, z + 0.04, { c: [0.95, 0.95, 0.9] }); }
      }
      if (big) { // SA：2階建て相当の大きな建物。道路側は全面ガラス（フードコート・レストラン・売店）、屋根の大看板
        g.s.box(x0, 0, z0, x1, 7.5, z1, LM({ c: [0.92, 0.9, 0.86], mat: 3, side: { lay: L.SHOP, tw: 6, th: 7.5 } }));
        g.s.box(x0 - 3, 7.5, z0 - 2, x1 + 1, 8.1, z1 + 2, LM({ c: [0.35, 0.38, 0.42] })); // 庇・屋根
        g.s.box(x0 - 0.05, 0.3, z0 + 4, x0, 6.5, z1 - 4, LM({ c: [0.55, 0.7, 0.85], mat: 3 }));
        for (const [zz, txt] of [[z0 + 25, 'フードコート'], [z0 + 65, 'レストラン'], [z0 + 100, 'ショッピング']]) { const l = this.lbl(txt); g.s.panel(x0 - 0.1, zz - 8, x0 - 0.1, zz + 8, 6.6, 7.4, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: l }); }
        g.s.panel(x0 - 1, (z0 + z1) / 2 - 14, x0 - 1, (z0 + z1) / 2 + 14, 8.3, 11.8, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign }));
        // トイレ棟・自販機コーナー・休憩所（ベンチ・パラソル）
        g.s.box(x0 + 4, 0, z1 + 8, x1 - 6, 4.2, z1 + 22, { c: [0.85, 0.82, 0.76], side: { lay: L.SHOP, tw: 5, th: 4.2 } }); g.s.panel(x0 + 3.9, z1 + 10, x0 + 3.9, z1 + 20, 3.2, 4.0, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: this.lbl('トイレ') }); bld(x0 + 4, z1 + 8, x1 - 6, z1 + 22);
        for (let k = 0; k < 6; k++) g.s.box(x0 - 4, 0, z0 - 4 - k * 1.1, x0 - 3.2, 1.85, z0 - 3.1 - k * 1.1, { c: [[0.85, 0.2, 0.2], [0.2, 0.4, 0.8], [0.95, 0.95, 0.95]][k % 3], mat: 18 });
        for (let k = 0; k < 5; k++) { const z = z0 + 10 + k * 22; g.det.box(64, 0.4, z, 65.6, 0.5, z + 2.4, { c: [0.55, 0.38, 0.25] }); }
      } else if (michi) { // 道の駅：木造の物産館（切妻屋根）・レストラン・観光案内所・のぼり
        const wood = { c: [0.72, 0.52, 0.33], side: { lay: L.SHOP, tw: 5, th: 5 } };
        g.s.box(x0, 0, z0, x1, 5, z0 + 55, LM(wood)); g.s.gable(x0, z0, x1, z0 + 55, 5, 4, LM({ c: [0.3, 0.32, 0.36], lay: L.KAWARA, tw: 2, gc: [0.72, 0.52, 0.33] }));
        g.s.box(x0, 0, z0 + 60, x1, 4.5, z1, LM(wood)); g.s.gable(x0, z0 + 60, x1, z1, 4.5, 3.5, LM({ c: [0.45, 0.25, 0.18], lay: L.KAWARA, tw: 2, gc: [0.72, 0.52, 0.33] }));
        if (snowy) { g.s.box(x0 - 0.6, 6.2, z0 - 0.4, x1 + 0.6, 7.2, z0 + 55.4, LM({ c: [0.97, 0.98, 1] })); g.s.box(x0 - 0.6, 5.6, z0 + 59.6, x1 + 0.6, 6.4, z1 + 0.4, LM({ c: [0.97, 0.98, 1] })); }
        g.s.panel(x0 - 0.1, z0 + 10, x0 - 0.1, z0 + 45, 5.2, 8.6, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign }));
        for (const [zz, txt] of [[z0 + 27, '地元物産館'], [z0 + 78, 'レストラン'], [z1 + 8, '観光案内所']]) g.s.panel(x0 - 0.12, zz - 7, x0 - 0.12, zz + 7, 3.6, 4.4, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: this.lbl(txt, '#5a3a1a') });
        g.s.box(x0 + 2, 0, z1 + 4, x0 + 14, 3.6, z1 + 14, { c: [0.9, 0.88, 0.82], side: { lay: L.SHOP, tw: 4, th: 3.6 } }); bld(x0 + 2, z1 + 4, x0 + 14, z1 + 14);
        const spec = this.lbl({ spring: '名物 桜もち・山菜', summer: '名物 とうもろこし', autumn: '名物 新そば・きのこ', winter: '名物 おでん・甘酒' }[season], '#8a1a1a');
        for (let k = 0; k < 8; k++) { const z = z0 + 4 + k * 6; g.det.cyl(x0 - 3, 0, z, 0.04, 3.2, 4, { c: [0.6, 0.6, 0.6] }); g.det.panel(x0 - 3, z + 0.05, x0 - 3, z + 0.95, 1, 3.1, 0, [-1, 0, 0], { c: [1, 1, 1], lay: L.NOBORI }); }
        g.det.panel(x0 - 6, z0 + 50, x0 - 6, z0 + 58, 1, 2.4, 0.03, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: spec });
        for (let k = 0; k < 4; k++) g.det.box(x0 - 7, 0.4, z0 + 62 + k * 8, x0 - 5.4, 0.5, z0 + 64.4 + k * 8, { c: [0.55, 0.38, 0.25] });
      } else { // PA：トイレと小さな売店・自販機・展望デッキ
        g.s.box(x0, 0, z0, x1, 4.2, z1, LM({ c: [0.88, 0.85, 0.8], side: { lay: L.SHOP, tw: 5, th: 4.2 } })); g.s.box(x0 - 2, 4.2, z0 - 1, x1 + 1, 4.6, z1 + 1, LM({ c: [0.4, 0.42, 0.45] }));
        g.s.panel(x0 - 2.1, z0 + 15, x0 - 2.1, z0 + 45, 4.7, 7.7, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign }));
        for (const [zz, txt] of [[z0 + 12, 'トイレ'], [z0 + 45, '売店']]) g.s.panel(x0 - 0.1, zz - 6, x0 - 0.1, zz + 6, 3.2, 4.0, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: this.lbl(txt) });
        for (let k = 0; k < 4; k++) g.s.box(x0 - 3, 0, z0 - 3 - k * 1.1, x0 - 2.2, 1.85, z0 - 2.1 - k * 1.1, { c: [[0.85, 0.2, 0.2], [0.2, 0.4, 0.8], [0.95, 0.95, 0.95]][k % 3], mat: 18 });
        // 展望デッキ（敷地の奥）
        g.s.box(96, 0, 160, 108, 1.2, 200, { c: [0.6, 0.45, 0.3] }); for (let z = 160; z <= 200; z += 4) g.det.box(107.6, 1.2, z, 107.8, 2.2, z + 0.1, { c: [0.45, 0.33, 0.22] }); g.det.beam([107.7, 2.2, 160], [107.7, 2.2, 200], 0.05, { c: [0.45, 0.33, 0.22] });
        g.det.panel(95.9, 172, 95.9, 188, 1.3, 2.9, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: this.lbl('展望スペース') }); bld(96, 160, 108, 200);
        for (let k = 0; k < 3; k++) g.det.box(92, 0.4, 165 + k * 10, 93.6, 0.5, 167.4 + k * 10, { c: [0.55, 0.38, 0.25] });
      }
      if (snowy) { if (!michi) g.s.box(x0 - 0.5, big ? 8.1 : 4.6, z0 - 0.5, x1 + 0.5, big ? 8.7 : 5.1, z1 + 0.5, LM({ c: [0.97, 0.98, 1] })); for (let k = 0; k < 6; k++) g.s.box(20 + k * 14, 0, -3, 24 + k * 14, 1.2, 0, { c: [0.95, 0.96, 1] }); }
      // 修正104：本線から遠くでも読める高いポール看板（施設名）。遠景モデルにも同じものを置く
      this.pylon(g.s, sign, big);
      // 入口の案内（本線から見える位置）
      g.s.box(10.2, 0, -150, 10.4, 6, -149.6, { c: [0.6, 0.6, 0.6] }); g.s.panel(9.4, -149.5, 13, -149.5, 3.6, 6, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: this.lbl('入口 ↗', '#0b6b3a') }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
      for (const k of ['d1', 's', 'det', 'd2', 'glow']) g[k].clearXf();
      // 駐車車両（普通車・大型車）
      const mk = (x, z, yaw, m) => { const p = toW(x, z), c = pickColor(m, R); W.bakeCar(g.det, m, c, p[0], p[1], h + yaw, y); };
      const cars = MODELS.filter(m => !m.semi && m.L < 5 && !isCommercial(m)), trucks = MODELS.filter(m => !m.semi && isCommercial(m) && m.L > 5);
      for (let row = 0; row < 3; row++) for (let z = 12; z < 212; z += 2.6) if (R() < (big ? 0.55 : 0.35)) { const m = cars[(R() * cars.length) | 0]; mk(32.5 + row * 12, z + 1.3, R() < 0.5 ? Math.PI / 2 : -Math.PI / 2, m); }
      if (big || michi) for (let z = 24; z < 196; z += 16) if (R() < 0.6 && trucks.length) mk(20.5, z + 6, 0, trucks[(R() * trucks.length) | 0]);
    });
    f.B = B;
    this.facFar(f, B, sign);
  }
  // 修正104：施設名のポール看板（高さ約20m、本線の手前から読める向き。ローカル座標：lx=道路中心からの横、lz=施設の起点からの前後）
  pylon(gb, sign, big) { const H = big ? 21 : 17, z = -40, w = big ? 15 : 12;
    gb.box(15.2, 0, z - 0.4, 16.0, H - 4.6, z + 0.4, LM({ c: [0.62, 0.64, 0.66] })); gb.box(15.0 + 0.6 - w / 2 - 0.4, H - 4.8, z - 0.35, 15.6 + w / 2 + 0.4, H + 0.2, z + 0.35, LM({ c: [0.2, 0.22, 0.24] }));
    gb.panel(15.6 - w / 2, z - 0.4, 15.6 + w / 2, z - 0.4, H - 4.6, H, 0, [0, 0, -1], LM({ c: [1, 1, 1], mat: 16, lay: sign }), [[1, 1], [0, 1], [0, 0], [1, 0]]); // 本線を来る車から見て左→右に読める向き
    gb.panel(15.6 - w / 2, z + 0.4, 15.6 + w / 2, z + 0.4, H - 4.6, H, 0, [0, 0, 1], LM({ c: [1, 1, 1], mat: 16, lay: sign })); }
  // 遠景用の簡易モデルを、そのチャンクの ch.far 用の GB（this.farL）に入れる（チャンクが未読み込み・描画範囲外のとき 2.6km まで描かれる）
  farGB(s) { const p = this.at(s), ch = this.chunkAt(p.x, p.z); this.farL = this.farL || new Map(); let gb = this.farL.get(ch); if (!gb) this.farL.set(ch, gb = new GB()); return gb; }
  facFar(f, B, sign) {
    const at = this.at(f.s), gb = this.farGB(f.s + 100), y = f.y, se = this.season, big = f.type === 'SA', michi = f.type === 'MICHI', [x0, z0, x1, z1] = B, snow = { c: [0.97, 0.98, 1] };
    gb.setXf(at.x, y, at.z, at.h + (f.side < 0 ? Math.PI : 0));
    if (big) { gb.box(x0, 0, z0, x1, 7.5, z1, LM({ c: [0.92, 0.9, 0.86], side: { lay: L.SHOP, tw: 6, th: 7.5 } })); gb.box(x0 - 3, 7.5, z0 - 2, x1 + 1, 8.1, z1 + 2, LM({ c: [0.35, 0.38, 0.42] })); gb.box(x0 - 0.05, 0.3, z0 + 4, x0, 6.5, z1 - 4, LM({ c: [0.55, 0.7, 0.85] }));
      gb.panel(x0 - 1, (z0 + z1) / 2 - 14, x0 - 1, (z0 + z1) / 2 + 14, 8.3, 11.8, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign })); gb.box(x0 + 4, 0, z1 + 8, x1 - 6, 4.2, z1 + 22, LM({ c: [0.85, 0.82, 0.76] })); }
    else if (michi) { const wood = { c: [0.72, 0.52, 0.33], side: { lay: L.SHOP, tw: 5, th: 5 } };
      gb.box(x0, 0, z0, x1, 5, z0 + 55, LM(wood)); gb.gable(x0, z0, x1, z0 + 55, 5, 4, LM({ c: [0.3, 0.32, 0.36], lay: L.KAWARA, tw: 2, gc: [0.72, 0.52, 0.33] })); gb.box(x0, 0, z0 + 60, x1, 4.5, z1, LM(wood)); gb.gable(x0, z0 + 60, x1, z1, 4.5, 3.5, LM({ c: [0.45, 0.25, 0.18], lay: L.KAWARA, tw: 2, gc: [0.72, 0.52, 0.33] }));
      gb.panel(x0 - 0.1, z0 + 10, x0 - 0.1, z0 + 45, 5.2, 8.6, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign }));
      if (this.season === 'winter') { gb.box(x0 - 0.6, 6.2, z0 - 0.4, x1 + 0.6, 7.2, z0 + 55.4, LM(snow)); gb.box(x0 - 0.6, 5.6, z0 + 59.6, x1 + 0.6, 6.4, z1 + 0.4, LM(snow)); } }
    else { gb.box(x0, 0, z0, x1, 4.2, z1, LM({ c: [0.88, 0.85, 0.8], side: { lay: L.SHOP, tw: 5, th: 4.2 } })); gb.box(x0 - 2, 4.2, z0 - 1, x1 + 1, 4.6, z1 + 1, LM({ c: [0.4, 0.42, 0.45] })); gb.panel(x0 - 2.1, z0 + 15, x0 - 2.1, z0 + 45, 4.7, 7.7, 0.05, [-1, 0, 0], LM({ c: [1, 1, 1], mat: 16, lay: sign })); gb.box(96, 0, 160, 108, 1.2, 200, LM({ c: [0.6, 0.45, 0.3] })); }
    if (this.season === 'winter' && !michi) gb.box(x0 - 0.5, big ? 8.1 : 4.6, z0 - 0.5, x1 + 0.5, big ? 8.7 : 5.1, z1 + 0.5, LM(snow));
    this.pylon(gb, sign, big);
    // 照明塔と外周の木（シルエット）
    const tc = se === 'spring' ? [1, 0.8, 0.88] : se === 'autumn' ? [0.9, 0.4, 0.15] : se === 'winter' ? [0.9, 0.93, 0.97] : [0.3, 0.52, 0.28];
    for (let z = 5; z < 225; z += 22) gb.cbox(110.5, 3.6, z, 3.2, 3.4, 3.2, LM({ c: tc }));
    for (let x = 30; x < 100; x += 26) for (let z = 20; z < 210; z += 90) gb.box(x - 0.15, 0, z - 0.15, x + 0.15, 9, z + 0.15, LM({ c: [0.55, 0.55, 0.58] }));
    gb.clearXf();
  }
  lbl(txt, bg = '#1c3d6e') { const c = this.lblCache || (this.lblCache = {}); const key = txt + bg; return c[key] || (c[key] = this.newDyn(ctx => { ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.scale(1, 4); let sz = 40; ctx.font = `800 ${sz}px ${FONT}`; const w = ctx.measureText(txt).width; if (w > 236) { sz *= 236 / w; ctx.font = `800 ${sz}px ${FONT}`; } ctx.fillText(txt, 128, 32); ctx.restore(); })); }
  // 出発地：入口案内と門型標識
  startArea() {
    const s = -40, sg = this.greenSign([this.season === 'shutoko' ? '一之江入口' : '水瀬東IC', this.season === 'shutoko' ? '首都高速' : '長距離ドライブ', this.season === 'shutoko' ? '首都高速入口' : '専用バイパス入口'], { scale: 0.85 }), sg2 = this.greenSign([this.D.dest, `${Math.round(this.ROUTE_LEN * this.DIST_SCALE / 1000)}km`], { scale: 0.9 });
    this.add(s, g => { const L0 = this.pos(s, 10.5), R0 = this.pos(s, -10.5), at = this.at(s);
      for (const p of [L0, R0]) g.s.box(p[0] - 0.4, p[1], p[2] - 0.4, p[0] + 0.4, p[1] + 7, p[2] + 0.4, { c: [0.7, 0.72, 0.74] });
      g.s.beam([L0[0], L0[1] + 7, L0[2]], [R0[0], R0[1] + 7, R0[2]], 0.35, { c: [0.7, 0.72, 0.74] });
      const a = this.pos(s, 9, 0), b = this.pos(s, 1, 0); g.s.panel(a[0], a[2], b[0], b[2], a[1] + 7.3, a[1] + 11, 0.05, [-Math.sin(at.h), 0, -Math.cos(at.h)], { c: [1, 1, 1], mat: 16, lay: sg });
      const c = this.pos(s + 200, 9.6, 0), d = this.pos(s + 200, 13.6, 0), at2 = this.at(s + 200); g.s.box(d[0] - 0.1, d[1], d[2] - 0.1, d[0] + 0.1, d[1] + 5, d[2] + 0.1, { c: [0.6, 0.6, 0.6] }); g.s.panel(d[0], d[2], c[0], c[2], c[1] + 3, c[1] + 5.2, 0.05, [-Math.sin(at2.h), 0, -Math.cos(at2.h)], { c: [1, 1, 1], mat: 16, lay: sg2 });
      // 一之江入口に本線料金所は設けない。入口案内と門型標識のみ。
      if (this.season !== 'shutoko') { const t = this.pos(s - 30, -14); g.s.box(t[0] - 4, t[1], t[2] - 6, t[0] + 4, t[1] + 4, t[2] + 6, { c: [0.85, 0.85, 0.82], side: { lay: L.SHOP, tw: 4, th: 4 } }); }
    });
  }
  // 目的地：駐車場（クリア判定）と季節ごとの観光地
  destination() {
    const s = this.direction === 'east' ? 0 : this.ROUTE_LEN, at = this.at(s), y = this.endY, h = at.h + (this.direction === 'east' ? Math.PI : 0), season = this.season, R = rng(99), W = this.W;
    const toW = (lx, lz) => [at.x + Math.cos(h) * lx + Math.sin(h) * lz, at.z - Math.sin(h) * lx + Math.cos(h) * lz];
    const wall = (a, b) => { const p = toW(...a), q = toW(...b); W.addWall(p[0], p[1], q[0], q[1], y - 2, y + 2); };
    wall([-10, 0], [-45, 10]); wall([-45, 10], [-45, 95]); wall([-45, 95], [45, 95]); wall([45, 95], [45, 10]); wall([45, 10], [10, 0]);
    this.dest = { s, x: at.x, z: at.z, h, toW };
    if (season === 'shutoko') { this.highwayEnd(s, at, y, h); return; } // 首都高は広場を作らず、本線がそのまま先へ続く
    if (season === 'winter') for (let k = 0; k < 6; k++) { const q = toW(-45 + k * 18, 132); (this.steam || (this.steam = [])).push([q[0], y + 5, q[1]]); }
    const sign = this.greenSign([this.D.destLot], { bg: '#7a3b1a', scale: 0.8 });
    this.add(s + 40, g => {
      for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].setXf(at.x, y, at.z, h);
      g.d1.flat(-45, 0, 45, 95, 0.01, { c: season === 'winter' ? [0.7, 0.72, 0.76] : [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT });
      for (let x = -40; x < 40; x += 2.6) { g.d2.flat(x, 30, x + 0.12, 35, 0.02, { c: [1, 1, 1] }); g.d2.flat(x, 60, x + 0.12, 65, 0.02, { c: [1, 1, 1] }); }
      g.s.box(-3, 0, -2, -2.6, 5, -1.6, { c: [0.5, 0.35, 0.25] }); g.s.panel(-8, -1.5, 2, -1.5, 3, 5, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: sign }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
      for (let k = 0; k < 10; k++) this.tree(g.s, season === 'spring' ? 'sakura' : season === 'autumn' ? 'maple' : season === 'winter' ? 'snowpine' : 'birch', -48 + (k % 2) * 96, 0, 12 + k * 8, 1.1, R);
      const n0 = g.s.a.length; this.destLM(g, rng(98)); if (season !== 'shutoko') markLM(g.s, n0); // 修正104：観光地の建物は遠くからも見える目印（mat+100）
      for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].clearXf();
    });
  }
  // 首都高の終点：本線は実物どおりそのまま先（国立府中方面）へ続き、出口は手前のランプで分かれる
  highwayEnd(s, at, y, h) {
    const W = this.W, toW = (lx, lz) => [at.x + Math.cos(h) * lx + Math.sin(h) * lz, at.z - Math.sin(h) * lx + Math.cos(h) * lz];
    const wall = (a, b) => { const p = toW(...a), q = toW(...b); W.addWall(p[0], p[1], q[0], q[1], y - 2, y + 2); };
    for (const x of [-10, 10]) wall([x, 0], [x, 95]); wall([-10, 95], [10, 95]);
    const from = this.direction === 'east' ? 150 : 0, gl = groundAt(s) - y - 1; // 東行きは s=-150 まで本線がある
    const asph = { c: [.95, .95, .95], mat: 7, lay: L.ASPHALT }, white = { c: [1, 1, 1] };
    this.add(s + (this.direction === 'east' ? -60 : 60), g => {
      for (const k of ['s', 'd2']) g[k].setXf(at.x, y, at.z, h);
      for (let z = from; z < 520; z += 20) {
        g.s.quadN([10.75, -.02, z], [-10.75, -.02, z], [-10.75, -.02, z + 20], [10.75, -.02, z + 20], [0, 1, 0], asph);
        g.s.box(-.35, 0, z, .35, .8, z + 20, { c: [.78, .78, .75] });
        for (const x of [-10.75, 10.35]) g.s.box(x, -1.55, z, x + .4, 1.1, z + 20, { c: [.72, .73, .7] });
        g.s.quadN([-10.7, -1.55, z], [10.7, -1.55, z], [10.7, -1.55, z + 20], [-10.7, -1.55, z + 20], [0, -1, 0], { c: [.56, .58, .57] });
        for (const u of [.85, 4.35, 7.85]) for (const x of [u, -u]) g.d2.flat(x - .075, z, x + .075, z + (u === 4.35 ? 8 : 20), .015, white);
        if (z % 40 === 0 && gl < -3) { g.s.box(-1.1, gl, z + 9, 1.1, -2.5, z + 11, { c: [.66, .67, .67] }); g.s.box(-8.6, -2.5, z + 9.2, 8.6, -1.55, z + 10.8, { c: [.6, .61, .6] }); }
      }
      for (const k of ['s', 'd2']) g[k].clearXf();
    });
  }
  // 目的地の観光地の建物（詳細モデルと遠景モデルで共通。遠景では g.det・g.glow も同じ GB に入れる）
  destLM(g, R) { const season = this.season;
      if (season === 'shutoko') { g.s.box(-45,-1.2,0,45,-.02,95,{c:[.62,.62,.6],bottom:true}); for(let x=-40;x<=40;x+=20)for(let z=8;z<=90;z+=27)g.s.box(x-.9,-10.5,z-.9,x+.9,-1.2,z+.9,{c:[.66,.67,.67]}); g.s.box(-38,-10.5,112,-15,18,138,{c:[0.62,0.66,0.68],side:{lay:L.OFFICE2,tw:6,th:18}}); g.s.box(16,-10.5,118,42,12,145,{c:[0.72,0.7,0.66],side:{lay:L.OFFICE,tw:6,th:12}}); for(let x=-36;x<40;x+=4) g.s.box(x,1,112,x+1.2,2.1,112.08,{c:[0.36,0.48,0.52]}); return; }
      if (season === 'spring') { // 城郭公園と天守（石垣の上の三層の天守）
      g.s.box(-30, 0, 110, 30, 9, 170, { c: [0.62, 0.6, 0.55], lay: L.ROCK, side: { lay: L.ROCK, tw: 4, th: 3 } });
      let w2 = 22; for (let l = 0; l < 3; l++) { const y0 = 9 + l * 6.5; g.s.box(-w2 / 2, y0, 140 - w2 / 2 + 4, w2 / 2, y0 + 4.5, 140 + w2 / 2 - 4, { c: [0.97, 0.97, 0.95], side: { lay: L.OFFICE2, tw: 4, th: 4.5 } }); g.s.gable(-w2 / 2 - 2, 140 - w2 / 2 + 2, w2 / 2 + 2, 140 + w2 / 2 - 2, y0 + 4.5, 2.4, { c: [0.25, 0.3, 0.35], lay: L.KAWARA, tw: 2, gc: [0.97, 0.97, 0.95] }); w2 *= 0.75; }
      for (let k = 0; k < 24; k++) this.tree(g.s, 'sakura', -60 + R() * 120, 0, 100 + R() * 90, 1.3, R);
    } else if (season === 'summer') { // 高原のコテージ群
      for (let k = 0; k < 6; k++) { const x = -40 + k * 16, z = 120 + (k % 2) * 25; g.s.box(x - 5, 0, z - 4, x + 5, 3.4, z + 4, { c: [0.7, 0.5, 0.32], side: { lay: L.HOUSE, tw: 3, th: 3 } }); g.s.gable(x - 5, z - 4, x + 5, z + 4, 3.4, 2.6, { c: [0.25, 0.4, 0.35], lay: L.METAL, tw: 2, gc: [0.7, 0.5, 0.32] }); g.s.box(x - 5, 0, z - 7, x + 5, 0.4, z - 4, { c: [0.6, 0.45, 0.3] }); }
    } else if (season === 'autumn') { // 木造の旅館と庭園
      g.s.box(-35, 0, 110, 35, 7, 150, { c: [0.75, 0.6, 0.42], side: { lay: L.HOUSE_DARK, tw: 3, th: 3.5 } }); g.s.gable(-37, 108, 37, 152, 7, 4, { c: [0.25, 0.27, 0.3], lay: L.KAWARA, tw: 2, gc: [0.75, 0.6, 0.42] });
      g.s.panel(-8, 107.9, 8, 107.9, 5, 6.8, 0.05, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: this.lbl('楓見山荘', '#4a2a14') }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
      for (let k = 0; k < 16; k++) this.tree(g.s, 'maple', -50 + R() * 100, 0, 95 + R() * 70, 1.2, R);
    } else { // 雪灯温泉郷：雪をかぶった旅館と湯けむり・街灯
      for (let k = 0; k < 6; k++) { const x = -45 + k * 18; g.s.box(x - 7, 0, 110, x + 7, 6, 125, { c: [0.6, 0.45, 0.32], side: { lay: L.HOUSE_DARK, tw: 3, th: 3 } }); g.s.box(x - 7.5, 6, 109.5, x + 7.5, 7.2, 125.5, { c: [0.97, 0.98, 1] }); g.s.box(x - 1, 2, 109.8, x + 1, 3.4, 110, { c: [1, 0.75, 0.4], mat: 8 }); }
      for (let k = 0; k < 8; k++) { const x = -42 + k * 12; g.det.cyl(x, 0, 100, 0.08, 3.5, 6, { c: [0.3, 0.25, 0.2] }); g.det.box(x - 0.3, 3.3, 99.7, x + 0.3, 3.9, 100.3, { c: [1, 0.7, 0.35], mat: 8 }); g.glow.flat(x - 6, 94, x + 6, 106, 0.05, { c: [1, 0.75, 0.4], mat: 5, lay: L.GLOW }); }
    }
  }
  destFar() { if (this.season === 'shutoko') return; /* 首都高の目的地は平屋の広場で、遠景モデルは宙に浮いて見えるだけ */ const d = this.dest, gb = this.farGB(d.s + 40), dummy = new GB(); gb.setXf(d.x, this.endY, d.z, d.h); const n0 = gb.a.length; this.destLM({ s: gb, det: gb, glow: dummy }, rng(98)); markLM(gb, n0); gb.clearXf(); }
  // 本線の案内標識（目的地までの距離・休憩施設の予告）
  signs() {
    const D = this.D;
    for (let km = 50; km < this.ROUTE_LEN * this.DIST_SCALE / 1000; km += 50) { const s = km * 1000 / this.DIST_SCALE + 30; if (this.fac.some(f => Math.abs(s - f.s) < 520)) continue; const lay = this.greenSign([D.dest, `${Math.round(this.ROUTE_LEN * this.DIST_SCALE / 1000 - km)}km`]); this.gantry(s, lay); }
    // 休憩施設の予告（表示15km手前＝実距離470m）
    for (const f of this.fac) { const s = f.s - 15000 / this.DIST_SCALE; if (s < 0) continue; const lay = this.greenSign([f.name, '15km'], { bg: f.type === 'MICHI' ? '#2c6e2c' : '#0b6b3a' }); this.gantry(s, lay); }
    // 修正104：施設の予告を増やす（表示10km＝門型、表示5km＝左側の大きなポール標識。施設名と残り距離）
    for (const f of this.fac) { const bg = f.type === 'MICHI' ? '#2c6e2c' : '#0b6b3a'; const s10 = f.s - 10000 / this.DIST_SCALE; if (s10 >= 0) this.gantry(s10, this.greenSign([f.name, '10km'], { bg }));
      const l5 = this.greenSign([f.name, '5km ↗'], { bg }), s5 = f.s - 5000 / this.DIST_SCALE;
      if (s5 < 0) continue;
      this.add(s5, g => { const p = this.pos(s5, 15), at = this.at(s5), a = this.pos(s5, 19.5), b = this.pos(s5, 10.5), n = [-Math.sin(at.h), 0, -Math.cos(at.h)];
        g.s.box(p[0] - 0.25, p[1] - 1, p[2] - 0.25, p[0] + 0.25, p[1] + 6, p[2] + 0.25, { c: [0.68, 0.7, 0.72] }); g.s.panel(a[0], a[2], b[0], b[2], p[1] + 5.6, p[1] + 9.6, 0.3, n, { c: [1, 1, 1], mat: 16, lay: l5 }); }); }
    if (this.season === 'shutoko') for (const [s,lines] of [[2032,['小松川出入口','一之江']], [2615,['小松川JCT','C2 中央環状線']], [8571,['錦糸町出入口','6号向島線']], [12204,['両国JCT','6号向島線']], [14093,['箱崎JCT','箱崎PA']], [15255,['江戸橋JCT','都心環状線']], [16712,['京橋JCT','都心環状線']], [20195,['汐留JCT','都心環状線']], [21502,['浜崎橋JCT','1号羽田線']], [23170,['芝公園','東京タワー']], [26587,['谷町JCT','2号目黒線']], [29377,['高樹町','六本木']], [34142,['大橋JCT','C2 山手トンネル']], [39372,['西新宿JCT','4号新宿線']], [44818,['永福','高井戸']], [48671,['高井戸IC','中央道']], [54511,['調布IC','出口']]]) { for(const delta of [1017,436]) if(s-delta>0) this.gantry(s-delta,this.greenSign([...lines,`${Math.round(delta*this.DIST_SCALE/1000*10)/10}km`],{bg:'#006b3c',scale:.72})); }
    if(this.season==='shutoko'){
      const km=1000/this.DIST_SCALE;
      for(const [s,lines] of [[15255,['C1 銀座・横浜']],[21502,['C1 目黒・渋谷']],[26587,['3 東名・渋谷']],[39372,['4 中央道・高井戸']]])this.gantry(s-150,this.greenSign(lines,{bg:'#006b3c',scale:.85}));
      const left=this.greenSign(['C1 銀座','1 横浜'],{bg:'#006b3c',scale:.78}),right=this.greenSign(['JCT 200m','5 北池袋'],{bg:'#006b3c',scale:.78});this.gantry(15255-200*km,left);this.gantry(15255-200*km+12,right);
    }
  }
  // 標識の少ない区間に、次の地点までの距離の門型を足す（地名と距離はこのコースの区間表から）
  shutokoGuides() {
    for (const [km, name, to] of [[3.9, '両国JCT', 8.4], [29.3, '永福', 30.85], [32.3, '高井戸IC', 33.5], [35.4, '三鷹本線料金所', 37.5], [38.6, '調布IC出口', 40.9]]) {
      const s = km * 1000 / this.DIST_SCALE; if ((this.gantryS || []).some(x => Math.abs(x - s) < 120)) continue;
      this.gantry(s, this.greenSign([name, `${Math.round((to - km) * 10) / 10}km`], { bg: '#006b3c', scale: 1.2 }));
    }
  }
  // 7号と中央道の予告標識：分岐図の門型と、左路肩の出口までの距離板
  shutokoSigns() {
    const km = v => v * 1000 / this.DIST_SCALE, G = '#006b3c';
    const fork = (l, r, dist) => this.newDyn(ctx => { // 分岐図：1本の矢印が左右に分かれる
      ctx.fillStyle = G; ctx.fillRect(0, 0, 256, 256); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 244, 244);
      ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(128, 214); ctx.lineTo(128, 160); ctx.lineTo(68, 108); ctx.moveTo(128, 160); ctx.lineTo(188, 108); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const [x, d] of [[68, -1], [188, 1]]) { ctx.beginPath(); ctx.moveTo(x + d * 18, 88); ctx.lineTo(x + d * 4, 126); ctx.lineTo(x - d * 20, 98); ctx.fill(); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [t, x, y, sz, mw] of [[l, 68, 50, 40, 112], [r, 188, 50, 40, 112], [dist, 196, 200, 36, 100]]) { ctx.font = `800 ${sz}px ${FONT}`; const wd = ctx.measureText(t).width; if (wd > mw) ctx.font = `800 ${sz * mw / wd}px ${FONT}`; ctx.fillText(t, x, y); }
    });
    for (const [at, l, r, d] of [[7.55, '向島', '箱崎', '800m'], [40.25, '八王子', '調布', '600m']]) this.gantry(km(at), fork(l, r, d));
    for (const [at, lines] of [[0.7, ['小松川出口', '1km']], [4.9, ['錦糸町出口', '1km']], [5.95, ['本線料金所', '400m']], [6.9, ['両国JCT', '1.5km']], [34.9, ['三鷹料金所', '2.6km']], [37.9, ['調布IC出口', '3km']], [39.55, ['深大寺BS', '調布IC 1.4km']]])
      this.gantry(km(at), this.greenSign(lines, { bg: G, scale: 1.1 }));
    // 左路肩の距離板（同じ板を使い回す）
    const dist = ['500m', '300m', '200m'].map(t => this.greenSign(['出口', t], { bg: G, scale: 1.8 }));
    for (const exit of [1.7, 5.9, 40.9]) [.5, .3, .2].forEach((d, i) => { const s = km(exit - d); this.add(s, g => {
      const p = this.pos(s, 10.6), a = this.pos(s, 12), b = this.pos(s, 9.9), h = this.at(s).h, n = [-Math.sin(h), 0, -Math.cos(h)];
      g.s.box(p[0] - .1, p[1] - .5, p[2] - .1, p[0] + .1, p[1] + 2.2, p[2] + .1, { c: [.6, .62, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], p[1] + 2, p[1] + 4.1, .12, n, { c: [1, 1, 1], mat: 16, lay: dist[i] });
    }); });
  }
  // N1-b: 東行き（背骨 dir=-1）の走行者が江戸橋の手前で見る、上野線方面の予告標識（上り車線側＝u<0 に向けた門型）。ゴア先端は背骨 s=15456
  shutokoUenoSigns() {
    const G = '#006b3c';
    for (const [d, dist] of [[1050, '700m'], [330, '200m']]) this.gantry(UENO_JOIN_S + d, this.greenSign(['上野・入谷', UENO_NAME, dist], { bg: G, scale: 1.1 }), true);
  }
  // N3-b: 東行き（背骨 dir=-1）の走行者が両国で見る、6号向島線方面の予告標識。接続点は背骨 s=12442
  shutokoMukojimaSigns() {
    for (const [d, dist] of [[1050, '700m'], [330, '200m']]) this.gantry(MUKOJIMA_JOIN_S + d, this.greenSign(['向島・堀切', MUKOJIMA_NAME, dist], { bg: '#006b3c', scale: 1.1 }), true);
  }
  // N7-b: 東行き（背骨 dir=-1）の走行者が見る、2号目黒線方面の予告標識。接続点は背骨 s=MEG_JOIN_S
  // N10c-b: 背骨 dir-1 走行者が大橋分岐の手前に見る、中央環状線（品川線）方面の予告標識
  shutokoC2SSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(C2S_JOIN_S + d, this.greenSign(['大井・五反田', C2S_NAME, dist], { bg: '#006b3c', scale: 1.1 }), true);
  }
  // N10d-b: 東行き（背骨 dir=-1）の走行者が西新宿で見る、4号新宿線（三宅坂方面）の予告標識。接続点は背骨 s=SHINJUKU4_JOIN_W
  shutokoShinjuku4Signs() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(SHINJUKU4_JOIN_W + d, this.greenSign(['三宅坂・都心環状', SHINJUKU4_NAME, dist], { bg: '#006b3c', scale: 1.1}), true);
  }
  shutokoMeguroSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(MEG_JOIN_S + d, this.greenSign(['目黒・戸越', MEG_NAME, dist], { bg: '#006b3c', scale: 1.1 }), true);
  }
  // N7c-b: 西行き（背骨 dir=+1）の走行者が大橋の手前で見る、3号渋谷線・用賀延伸方面の予告標識。接続点は背骨 s=YOGA_JOIN_S
  shutokoYogaSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(YOGA_JOIN_S - d, this.greenSign(['用賀・東名', YOGA_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N8-b s2: 西行き（背骨 dir=+1）の走行者が西新宿分岐の手前（山手トンネル内）で見る、中央環状線方面の予告標識。接続点は背骨 s=C2NW_JOIN_S
  shutokoC2NWSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(C2NW_JOIN_S - d, this.greenSign(['熊野町・江北', C2NW_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N2-b: 西行き（背骨 dir=+1）の走行者が箱崎の手前で見る、9号深川線方面の予告標識（u>0 側の門型）。分岐点は背骨 s=13841
  shutokoFukagawaSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(FUKAGAWA_JOIN_S - d, this.greenSign(['辰巳・湾岸線', FUKAGAWA_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N4-b: 西行き（背骨 dir=+1）の走行者が浜崎橋の手前で見る、11号台場線方面の予告標識。接続点は背骨 s=21489（内回り dir-1 側は進入ターン先送りのため置かない）
  shutokoDaibaSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(DAIBA_JOIN_S - d, this.greenSign(['台場・有明', DAIBA_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N10-b: 西行き（背骨 dir=+1）の走行者が浜崎橋の手前で見る、1号羽田線方面の予告標識。接続点は背骨 s=21206
  shutokoHanedaSigns() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(HANEDA_JOIN_S - d, this.greenSign(['羽田・大井', HANEDA_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N5-b: 西行き（dir=+1）が谷町分岐（背骨 s=C1N_JOIN_T）の手前で見る、都心環状線方面の予告標識
  shutokoC1NorthSignsW() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(C1N_JOIN_T - d, this.greenSign(['江戸橋・竹橋', C1N_NAME, dist], { bg: '#006b3c', scale: 1.1 }));
  }
  // N5-b: 東行き（dir=-1）が江戸橋分岐（背骨 s=C1N_JOIN_E）の手前で見る予告標識
  shutokoC1NorthSignsE() {
    for (const [d, dist] of [[1050, '1km'], [330, '300m']]) this.gantry(C1N_JOIN_E + d, this.greenSign(['谷町・霞が関', C1N_NAME, dist], { bg: '#006b3c', scale: 1.1 }), true);
  }
  // east=true：dir=-1 走行者向き（u<0 側。標識は前向き法線）
  gantry(s, lay, east = false) {
    (this.gantryS || (this.gantryS = [])).push(s);
    const sg = east ? -1 : 1;
    this.add(s, g => { const L0 = this.pos(s, 10.8 * sg), R0 = this.pos(s, (this.season === 'shutoko' ? 0.15 : 1.0) * sg), at = this.at(s), n = [-Math.sin(at.h) * sg, 0, -Math.cos(at.h) * sg], tun = this.season === 'shutoko' && this.inTunnelS(s); // トンネル内は天井(6.2)の下に収める
      const big = this.season === 'shutoko', top = tun ? 6.1 : big ? 8.9 : 7.5, th = big && !tun ? .3 : .18, steel = { c: [0.68, 0.7, 0.72] };
      for (const p of [L0, R0]) g.s.box(p[0] - th, p[1], p[2] - th, p[0] + th, p[1] + top, p[2] + th, steel);
      const by = tun ? 6.05 : big ? 8.7 : 7.3; g.s.beam([L0[0], L0[1] + by, L0[2]], [R0[0], R0[1] + by, R0[2]], 0.2, steel);
      if (big && !tun) { // 上下2本の弦材と斜材
        g.s.beam([L0[0], L0[1] + 7.3, L0[2]], [R0[0], R0[1] + 7.3, R0[2]], 0.16, steel);
        for (let k = 0; k < 8; k++) { const q = t => [L0[0] + (R0[0] - L0[0]) * t, L0[1] + (R0[1] - L0[1]) * t, L0[2] + (R0[2] - L0[2]) * t], p0 = q(k / 8), p1 = q((k + 1) / 8); g.det.beam([p0[0], p0[1] + (k % 2 ? 8.7 : 7.3), p0[2]], [p1[0], p1[1] + (k % 2 ? 7.3 : 8.7), p1[2]], .08, steel); }
      }
      const a = this.pos(s, (big ? 10.6 : 9.5) * sg), b = this.pos(s, (big ? .6 : 3.5) * sg); g.s.panel(a[0], a[2], b[0], b[2], a[1] + (tun ? 4.85 : big ? 5.8 : 6), a[1] + (tun ? 6.1 : big ? 11.8 : 9.5), 0.36, n, { c: [1, 1, 1], mat: 16, lay }); });
  }
  // 遠景：周囲の山並み（季節の色）と、読み込み前のチャンク用の粗い地形
  // 非首都高（400km 路線）は従来どおり全域を1度に。首都高は farT の初期化＝always、山並み＝global、粗い地形の帯＝バンド（farStrip）に分ける（PERF-b2）
  farView() { this.farMountains(); this.farT = new Map(); this.farStrip(); }
  farMountains() {
    const b = this.bb, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, rad = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 + 1500, R = rng(7), M = this.W.mountains, season = this.season;
    for (let k = 0; k < (season === 'shutoko' ? 0 : 90); k++) { const a = k / 90 * Math.PI * 2, d = rad + R() * 800, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, r = 500 + R() * 600, hgt = 250 + R() * 450;
      const c = season === 'winter' ? [0.85, 0.88, 0.95] : season === 'autumn' ? [0.6 + R() * 0.15, 0.38, 0.25] : season === 'summer' ? [0.32, 0.5, 0.4] : [0.45, 0.58, 0.5];
      for (let s2 = 0; s2 < 6; s2++) { const a0 = s2 / 6 * Math.PI * 2, a1 = (s2 + 1) / 6 * Math.PI * 2; M.tri([x + Math.cos(a0) * r, -5, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, -5, z + Math.sin(a1) * r], [x, hgt, z], { c, mat: 9 }, [0, 0], [0, 0], [0, 0], [x, hgt / 3, z]); }
      if (season === 'winter' || R() < 0.3) for (let s2 = 0; s2 < 6; s2++) { const a0 = s2 / 6 * Math.PI * 2, a1 = (s2 + 1) / 6 * Math.PI * 2, rr = r * 0.3; M.tri([x + Math.cos(a0) * rr, hgt * 0.7, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, hgt * 0.7, z + Math.sin(a1) * rr], [x, hgt + 1, z], { c: [0.97, 0.98, 1], mat: 9 }, [0, 0], [0, 0], [0, 0], [x, hgt / 2, z]); }
    }
    // 夏の海（右側の海・湾）：大きな面は250m角に分けて描く（深度の補間誤差対策）
    if (season === 'summer') { const G = this.W.global; for (let s = 1200; s < 7000; s += 125) for (let u = -1400; u < 1400; u += 125) { const z = this.zoneW(s, u >= 0 ? 1 : -1); if (!((z.sea || 0) + (z.bay || 0) + (z.harbor || 0) > 0.2)) continue; if (u >= 0 && !(z.bay > 0.2)) continue; if (Math.abs(u) < 12 && !(z.bay > 0.2)) continue;
      const p = [this.pos(s, u), this.pos(s, u + 125), this.pos(s + 125, u + 125), this.pos(s + 125, u)]; G.quadN([p[0][0], 0, p[0][2]], [p[1][0], 0, p[1][2]], [p[2][0], 0, p[2][2]], [p[3][0], 0, p[3][2]], [0, 1, 0], { c: [0.55, 0.78, 0.95], lay: L.WATER, mat: 21 }); } }
  }
  // 読み込み前のチャンク用の粗い地形（50m刻み）。win = { s0, s1 }（任意）：その窓の範囲だけ作る。farT の GB はチャンク単位で、複数の窓が同じチャンクへ足してよい
  farStrip(win) {
    const season = this.season;
    if (season === 'shutoko') farGround(this, this.farT, win);
    for (let s = win ? Math.max(S_START, S_START + 50 * Math.ceil((win.s0 - S_START) / 50)) : S_START; s < this.ROUTE_LEN + 100 && (!win || s < win.s1); s += 50) { const ch = this.chunkAt(this.at(s + 25).x, this.at(s + 25).z); let gb = this.farT.get(ch); if (!gb) this.farT.set(ch, gb = new GB());
      for (const side of [1, -1]) { const us = [0, 40, 120, 260, 450]; for (let j = 0; j < us.length - 1; j++) { const P = (u, ss) => { const p = this.pos(ss, side * u); return [p[0], u < 11 ? this.roadY(ss) - 0.3 : this.terrainH(ss, side * u) - 0.3, p[2]]; };
          const k = this.groundKind(s + 25, side * (us[j] + us[j + 1]) / 2), o = { c: us[j] === 0 ? (season === 'shutoko' ? [0.95, 0.95, 0.95] : [0.45, 0.45, 0.45]) : this.groundCol(k), mat: us[j] === 0 && season === 'shutoko' ? 7 : 0, lay: us[j] === 0 ? L.ASPHALT : k === 'snow' || k === 'cityground' ? L.WHITE : L.GRASS };
          if (season === 'shutoko' && j > 0) continue;
          const A = P(us[j], s), B = P(us[j + 1], s), C = P(us[j + 1], s + 50), Dd = P(us[j], s + 50);
          if (season === 'shutoko') { // 遠景の本線は路面の帯だけ（地面は farGround）
            if (!this.inTunnelS(s + 25)) { const R = (u, ss) => { const p = this.pos(ss, side * u); return [p[0], this.roadY(ss) - .3, p[2]]; }; gb.quadN(R(0, s), R(10.7, s), R(10.7, s + 50), R(0, s + 50), [0, 1, 0], o); }
            continue;
          }
          if (this.hitsLoop(A[0], A[2], B[0], B[2]) || (this.loop && this.D.tunnels.some(([a, b]) => s > a + 60 && s < b - 110))) continue;
          gb.tri(A, B, C, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 100, A[2]]); gb.tri(A, C, Dd, o, [0, 0], [0, 0], [0, 0], [A[0], A[1] - 100, A[2]]); } } }
    this.farTVer = (this.farTVer || 0) + 1; // main.js が farT のメッシュ作り直しの要否に使う
  }
  // NPC用：レーンの位置
  lanePoint(s, u) { const p = this.pos(s, u), at = this.at(s); return { x: p[0], y: p[1], z: p[2], h: at.h }; }
}
