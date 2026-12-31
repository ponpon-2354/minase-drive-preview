// 高さとスカイライン・目印の固定配置（設計書 5.5・5.6）
// 純関数とデータ表のみ（乱数 R は呼び出し側から渡す）。city.js / world.js / districts.js から共用。

// 都市核 C = (50, -330)（駅と START の近く）
export const CORE = { x: 50, z: -330 };
export const coreDist = (x, z) => Math.hypot(x - CORE.x, z - CORE.z);

// 距離帯ごとの上限階数 Fmax（設計書 5.5 表）
// kind: 'office' | 'mansion' | 'apt'
export const DIST_BANDS = [
  { maxD: 180, office: 13, mansion: 10, apt: 4 },
  { maxD: 330, office: 10, mansion: 8, apt: 4 },
  { maxD: 520, office: 8, mansion: 8, apt: 3 },
  { maxD: 800, office: 5, mansion: 5, apt: 3 },
  { maxD: 1300, office: 3, mansion: 5, apt: 3 },   // mansion は郊外の指定区画のみ
  { maxD: Infinity, office: 3, mansion: 0, apt: 3 } // 1300m 以遠はマンション禁止（0）
];

// 用途別の固定上限階数（距離に関わらず。設計書 5.5）
export const USE_MAX_FLOORS = {
  house: 2, farm: 2, shop: 3, roadside: 2,
  factory: 2, warehouse: 1, factoryOffice: 3,
  dorm: 5, univ: 6, minshuku: 3, fishery: 2
};

// 座標 (x, z) と用途 kind に対する上限階数 Fmax を返す（0 は禁止）
export function maxFloors(x, z, kind = 'office') {
  if (kind in USE_MAX_FLOORS) return USE_MAX_FLOORS[kind];
  const d = coreDist(x, z);
  for (const b of DIST_BANDS) if (d <= b.maxD) return b[kind] ?? b.office;
  return 3;
}

// 郊外インフィル（world.js suburb()）の用途・高さ上限（設計書 5.5）
// 住宅地の中に脈絡のない高層マンションが立たないよう、距離・幹線近接でマンション／アパートを切り替える
export function suburbInfillLimit(x, z, nearArterial = false) {
  const d = coreDist(x, z);
  if (d > 1300) return { kind: 'apt', maxF: maxFloors(x, z, 'apt') }; // 3F までのアパートへ
  if (d > 800) return nearArterial ? { kind: 'mansion', maxF: 5 } : { kind: 'apt', maxF: maxFloors(x, z, 'apt') };
  return { kind: 'mansion', maxF: Math.min(5, maxFloors(x, z, 'mansion')) };
}

// 建物ごとの階高に端数を持たせる（基本階高 + 一様(-0.15, +0.15)。設計書 5.5）
export function floorHeight(base, R) {
  return +(base + (R() * 2 - 1) * 0.15).toFixed(3);
}

// 固定目印の街区定義（設計書 5.6）：百貨店・ホテル・銀行を各1か所に固定
export const LANDMARKS = {
  dept:  { id: 'dept',  x0: -125, x1: 0,   z0: -375, z1: -250, floors: 8,  side: 'n', noOtherSigns: true },
  hotel: { id: 'hotel', x0: 125,  x1: 250, z0: -375, z1: -250, floors: 14, side: 'n', noOtherSigns: false },
  bank:  { id: 'bank',  x0: 0,    x1: 125, z0: -250, z1: -125, floors: 4,  side: 'n', noOtherSigns: false }
};

// 座標 (x, z) が固定目印街区に属するか
export function landmarkAt(x, z) {
  for (const lm of Object.values(LANDMARKS)) {
    if (x >= lm.x0 && x <= lm.x1 && z >= lm.z0 && z <= lm.z1) return lm;
  }
  return null;
}

// オフィス街区（3×3 枠、中央 (1,1) は植栽用に必ず空ける）の棟数・配置パターン
// 街区ごとに 4〜7 棟＋角寄り高層棟1棟の構成を変え、一律 3×3 配置を解消する
export const OFFICE_PATTERNS = [
  // 0: 6棟（北西・南東を横長合併）
  [
    { c0: 0, c1: 2, a0: 0, a1: 1, side: 'n', tower: true },
    { c0: 2, c1: 3, a0: 0, a1: 1, side: 'n' },
    { c0: 0, c1: 1, a0: 1, a1: 2, side: 'w' },
    { c0: 2, c1: 3, a0: 1, a1: 2, side: 'e' },
    { c0: 0, c1: 1, a0: 2, a1: 3, side: 's' },
    { c0: 1, c1: 3, a0: 2, a1: 3, side: 's' }
  ],
  // 1: 4棟（風車型に全辺を2マス合併）
  [
    { c0: 0, c1: 1, a0: 0, a1: 2, side: 'w' },
    { c0: 1, c1: 3, a0: 0, a1: 1, side: 'n', tower: true },
    { c0: 2, c1: 3, a0: 1, a1: 3, side: 'e' },
    { c0: 0, c1: 2, a0: 2, a1: 3, side: 's' }
  ],
  // 2: 7棟（南西のみ合併＋細分化）
  [
    { c0: 0, c1: 1, a0: 0, a1: 1, side: 'n' },
    { c0: 1, c1: 2, a0: 0, a1: 1, side: 'n' },
    { c0: 2, c1: 3, a0: 0, a1: 1, side: 'n', tower: true },
    { c0: 0, c1: 1, a0: 1, a1: 2, side: 'w' },
    { c0: 2, c1: 3, a0: 1, a1: 2, side: 'e' },
    { c0: 0, c1: 2, a0: 2, a1: 3, side: 's' },
    { c0: 2, c1: 3, a0: 2, a1: 3, side: 's' }
  ],
  // 3: 6棟（北西角タワー＋北東・南西を合併）
  [
    { c0: 0, c1: 1, a0: 0, a1: 1, side: 'n', tower: true },
    { c0: 1, c1: 3, a0: 0, a1: 1, side: 'n' },
    { c0: 0, c1: 1, a0: 1, a1: 3, side: 'w' },
    { c0: 2, c1: 3, a0: 1, a1: 2, side: 'e' },
    { c0: 1, c1: 2, a0: 2, a1: 3, side: 's' },
    { c0: 2, c1: 3, a0: 2, a1: 3, side: 's' }
  ]
];

// 百貨店街区用配置（北辺全体 3 マスを百貨店本体にし、残り5マスを周辺棟へ）
export const DEPT_SLOTS = [
  { c0: 0, c1: 3, a0: 0, a1: 1, side: 'n', landmark: 'dept' },
  { c0: 0, c1: 1, a0: 1, a1: 2, side: 'w' },
  { c0: 2, c1: 3, a0: 1, a1: 2, side: 'e' },
  { c0: 0, c1: 2, a0: 2, a1: 3, side: 's' },
  { c0: 2, c1: 3, a0: 2, a1: 3, side: 's' }
];

// ホテル街区用配置（北西〜北中 2 マスを 14F ホテル＋車寄せにし、残りを周辺オフィスへ）
export const HOTEL_SLOTS = [
  { c0: 0, c1: 2, a0: 0, a1: 1, side: 'n', landmark: 'hotel' },
  { c0: 2, c1: 3, a0: 0, a1: 1, side: 'n' },
  { c0: 0, c1: 1, a0: 1, a1: 2, side: 'w' },
  { c0: 2, c1: 3, a0: 1, a1: 2, side: 'e' },
  { c0: 0, c1: 1, a0: 2, a1: 3, side: 's' },
  { c0: 1, c1: 3, a0: 2, a1: 3, side: 's' }
];

// 街区座標からオフィス配置パターンを選ぶ
export function officeLayout(bx, bz, landmarkId = null) {
  if (landmarkId === 'dept') return DEPT_SLOTS;
  if (landmarkId === 'hotel') return HOTEL_SLOTS;
  const idx = Math.abs((bx * 3 + bz * 5) | 0) % OFFICE_PATTERNS.length;
  return OFFICE_PATTERNS[idx];
}
