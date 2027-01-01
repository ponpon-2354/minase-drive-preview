// 水瀬川下流・河口平野の曲線道路網（計画 3.3 / 3.4 / R4・R5）
// 堤防道（NL1/NL2/SD1/SD2/RM1）は river.js の leveeZ / leveeX から自動算出し、CURVES 末尾へ追記する（既存 id・乱数の種を不変に保つ）
import { EAST_BRIDGE_X } from './bounds.js?v=0.9.38';
import { leveeZ, leveeX } from './river.js?v=0.9.38';
import { addCurves } from './districts.js?v=0.9.38';

const BX = EAST_BRIDGE_X; // 2600（東大橋）
const Z_BR_N = leveeZ(-1, BX); // 445
const Z_BR_S = leveeZ(1, BX);  // 675
const Z_SD_MID = leveeZ(1, 3150); // 691
const X_RM_1000 = leveeX(1000);
const X_RM_1400 = leveeX(1400);
const X_RM_1800 = leveeX(1800);
const X_RM_2200 = leveeX(2200);
const X_RM_2440 = leveeX(2440);

// 曲線同士・既存直線道路とは必ず端点共有で連結する（途中接続は不可のため E1a・SD1・SD2・RM1 を接点で分割）
export const RIVER_CURVES = [
  // ---- 北堤防道（NL1 / NL2） ----
  {
    id: 'NL1', kind: 'dike', axis: 'ew', name: '北堤防道（西）',
    pts: [[2000, 500], [2150, 498], [2300, leveeZ(-1, 2300)], [2450, leveeZ(-1, 2450)], [BX, Z_BR_N]]
  },
  {
    id: 'NL2', kind: 'dike', axis: 'ew', name: '北堤防道（東）', dead: 1,
    pts: [[BX, Z_BR_N], [2750, leveeZ(-1, 2750)], [2900, leveeZ(-1, 2900)], [3050, leveeZ(-1, 3050)], [3150, leveeZ(-1, 3150)], [3260, leveeZ(-1, 3260) - 9]]
  },

  // ---- 水瀬東大橋（BR1）＋南線（BR1s） ----
  {
    id: 'BR1', kind: 'out', axis: 'ns', name: '水瀬東大橋',
    pts: [[BX, Z_BR_N], [BX, Math.round((Z_BR_N + Z_BR_S) / 2)], [BX, Z_BR_S]]
  },
  {
    id: 'BR1s', kind: 'out', axis: 'ns', name: '東大橋 南線',
    pts: [[BX, Z_BR_S], [BX, 840], [BX, 1000]]
  },

  // ---- 東の南岸道（E1a を SD1 接続点 x=2300 で分割＋E1b） ----
  {
    id: 'E1a1', kind: 'out', axis: 'ew', name: '東の南岸道（西）',
    pts: [[2000, 1000], [2150, 1000], [2300, 1000]]
  },
  {
    id: 'E1a2', kind: 'out', axis: 'ew', name: '東の南岸道（西）',
    pts: [[2300, 1000], [2450, 1000], [BX, 1000]]
  },
  {
    id: 'E1b', kind: 'out', axis: 'ew', name: '東の南岸道（東）',
    pts: [[BX, 1000], [3000, 1010], [X_RM_1000, 1000]]
  },

  // ---- 南堤防道（SD1a/SD1b・SD2a/SD2b） ----
  {
    id: 'SD1a', kind: 'dike', axis: 'ns', name: '南堤防道（西）',
    pts: [[2300, 1000], [2330, 820], [2365, 670]]
  },
  {
    id: 'SD1b', kind: 'dike', axis: 'ew', name: '南堤防道（西）',
    pts: [[2365, 670], [2480, leveeZ(1, 2480)], [BX, Z_BR_S]]
  },
  {
    id: 'SD2a', kind: 'dike', axis: 'ew', name: '南堤防道（東）',
    pts: [[BX, Z_BR_S], [2750, leveeZ(1, 2750)], [2900, leveeZ(1, 2900)], [3050, leveeZ(1, 3050)], [3150, Z_SD_MID]]
  },
  {
    id: 'SD2b', kind: 'dike', axis: 'ns', name: '南堤防道（東）',
    pts: [[3150, Z_SD_MID], [3280, leveeZ(1, 3280) + 14], [3355, 830], [X_RM_1000, 1000]]
  },

  // ---- 河口堤防道（RM1：南流区間の西岸堤防天端。E2/E3/E4 との接続点で分割） ----
  {
    id: 'RM1a', kind: 'dike', axis: 'ns', name: '河口堤防道',
    pts: [[X_RM_1000, 1000], [leveeX(1200), 1200], [X_RM_1400, 1400]]
  },
  {
    id: 'RM1b', kind: 'dike', axis: 'ns', name: '河口堤防道',
    pts: [[X_RM_1400, 1400], [leveeX(1600), 1600], [X_RM_1800, 1800]]
  },
  {
    id: 'RM1c', kind: 'dike', axis: 'ns', name: '河口堤防道',
    pts: [[X_RM_1800, 1800], [leveeX(2000), 2000], [X_RM_2200, 2200]]
  },
  {
    id: 'RM1d', kind: 'dike', axis: 'ns', name: '河口堤防道',
    pts: [[X_RM_2200, 2200], [leveeX(2320), 2320], [X_RM_2440, 2440]]
  },

  // ---- 河口平野の東西接続道（E2/E3/E4：既存 x=2000 の各端点から RM1 へ接続） ----
  {
    id: 'E2', kind: 'out', axis: 'ew', name: '若葉通り東延長',
    pts: [[2000, 1400], [2400, 1390], [2900, 1400], [X_RM_1400, 1400]]
  },
  {
    id: 'E3', kind: 'out', axis: 'ew', name: 'けやき通り東延長',
    pts: [[2000, 1684], [2500, 1690], [3000, 1740], [X_RM_1800, 1800]]
  },
  {
    id: 'E4', kind: 'out', axis: 'ew', name: '河口南通り',
    pts: [[2000, 2000], [2500, 1995], [3000, 2050], [X_RM_2200, 2200]]
  }
];

let registered = false;
export function registerRiverRoads() {
  if (registered) return;
  registered = true;
  addCurves(RIVER_CURVES);
}
