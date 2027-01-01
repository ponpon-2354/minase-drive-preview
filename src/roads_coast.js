// 海沿い（磯辺・港町・漁港・河口）の曲線道路網（計画 3.5 / C2）
// 種別 coast の東西海岸道路 CR と、既存 z=2000 終点（-500, 0, 北山通り350, 見晴らし通り620, 1000, もみじ台通り1200, 2000）からの南北接続 S 系を
// addCurves() で CURVES 末尾（既存道路・川道路の後）へ追記する。既存の直線道路を分割しないため既存道路 id のずれは発生しない。
import { leveeX } from './river.js?v=0.9.37';
import { addCurves } from './districts.js?v=0.9.37';

const X_RM_2440 = leveeX(2440); // RM1d 南端（3305, 2440）と端点共有で連結

// 海岸道路 CR の代表折れ線（coast.js の防潮堤・砂浜陸端・seaside.js の沿道判定で共通参照）
export const CR_LINE = [
  [-450, 2290], [-220, 2350], [0, 2400], [175, 2425], [350, 2442],
  [485, 2448], [620, 2450], [810, 2447], [1000, 2440], [1100, 2436],
  [1200, 2430], [1500, 2400], [1800, 2380], [2000, 2395],
  [2500, 2452], [3000, 2432], [X_RM_2440, 2440]
];

export function coastRoadZ(x) {
  const T = CR_LINE;
  if (x <= T[0][0]) return T[0][1];
  if (x >= T[T.length - 1][0]) return T[T.length - 1][1];
  for (let i = 0; i < T.length - 1; i++) {
    if (x <= T[i + 1][0]) {
      const t = (x - T[i][0]) / (T[i + 1][0] - T[i][0]);
      return T[i][1] + (T[i + 1][1] - T[i][1]) * t;
    }
  }
  return T[T.length - 1][1];
}

// 曲線同士および既存直線道路とは必ず既存ノード・共有端点で連結する
export const COAST_CURVES = [
  // ---- 東西の海岸道路（CR1〜CR4：各 S 接続点で分割して端点共有） ----
  {
    id: 'CR1a', kind: 'coast', axis: 'ew', name: '海岸道路（西）',
    pts: [[-450, 2290], [-220, 2350], [0, 2400]]
  },
  {
    id: 'CR1b', kind: 'coast', axis: 'ew', name: '海岸道路（西）',
    pts: [[0, 2400], [175, 2425], [350, 2442]]
  },
  {
    id: 'CR2a', kind: 'coast', axis: 'ew', name: '海岸道路（磯辺）',
    pts: [[350, 2442], [485, 2448], [620, 2450]]
  },
  {
    id: 'CR2b', kind: 'coast', axis: 'ew', name: '海岸道路（磯辺）',
    pts: [[620, 2450], [810, 2447], [1000, 2440]]
  },
  {
    id: 'CR2c', kind: 'coast', axis: 'ew', name: '海岸道路（磯辺）',
    pts: [[1000, 2440], [1100, 2436], [1200, 2430]]
  },
  {
    id: 'CR3', kind: 'coast', axis: 'ew', name: '海岸道路（港町）',
    pts: [[1200, 2430], [1500, 2400], [1800, 2380], [2000, 2395]]
  },
  {
    id: 'CR4', kind: 'coast', axis: 'ew', name: '海岸道路（東）',
    pts: [[2000, 2395], [2500, 2452], [3000, 2432], [X_RM_2440, 2440]]
  },

  // ---- 既存 z=2000 終点からの南北接続（S 系：既存ノードのみ使用し直線道路を分割しない） ----
  {
    id: 'S0', kind: 'out', axis: 'ns', name: '西の浜道',
    pts: [[-500, 2000], [-480, 2150], [-450, 2290]]
  },
  {
    id: 'S1', kind: 'out', axis: 'ns', name: '海浜公園通り',
    pts: [[0, 2000], [8, 2200], [0, 2400]]
  },
  {
    id: 'S2', kind: 'gak', axis: 'ns', name: '北山通り（海沿い）',
    pts: [[350, 2000], [342, 2220], [350, 2442]]
  },
  {
    id: 'S3', kind: 'gak', axis: 'ns', name: '見晴らし通り（海沿い）',
    pts: [[620, 2000], [632, 2225], [620, 2450]]
  },
  {
    id: 'S4', kind: 'out', axis: 'ns', name: '磯辺東通り',
    pts: [[1000, 2000], [992, 2220], [1000, 2440]]
  },
  {
    id: 'S5', kind: 'out', axis: 'ns', name: 'もみじ台通り（海沿い）',
    pts: [[1200, 2000], [1212, 2215], [1200, 2430]]
  },
  {
    id: 'S7', kind: 'out', axis: 'ns', name: '港町東通り',
    pts: [[2000, 2000], [2010, 2200], [2000, 2395]]
  }
];

let registered = false;
export function registerCoastRoads() {
  if (registered) return;
  registered = true;
  addCurves(COAST_CURVES);
}
