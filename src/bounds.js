// 走行可能範囲・海岸線・川の表・地区一覧（市街地モード大改修 F1 基盤）
// データと純関数だけを置く（city / world / props / districts / player / main が共通に参照する）。依存なし。
// 設計書：CITY_EXPANSION_PLAN.md 1.2（範囲）・1.3（地区）・3.1（SHORE と川の表）・5.1（era）

// ---- 走行可能範囲（矩形の和集合） ----
export const ALLOWED_RECTS = [
  { id: 'R0', x0: -2040, x1: 2040, z0: -2040, z1: 2040 },   // 既存の全域
  { id: 'RW', x0: -3600, x1: -2000, z0: 480, z1: 2040 },    // 田舎町「宮前」＋西の川上流
  { id: 'RE1', x0: 2000, x1: 3600, z0: 300, z1: 1100 },     // 水瀬川下流
  { id: 'RE2', x0: 2000, x1: 3500, z0: 1000, z1: 2040 },    // 河口平野
  { id: 'RS', x0: -520, x1: 3500, z0: 1990, z1: 2990, sea: 'z1' } // 海沿い（南縁は汀線＝SHORE で打ち切る。柵なし）
];
// 後続トラック用：防波堤など細い許可帯を足すフック（柵・当たり判定にも反映される）
export function addAllowedRect(r) { ALLOWED_RECTS.push(r); }

export const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
export const R0 = ALLOWED_RECTS[0];
export const inR0 = (x, z) => inRect(R0, x, z);

// ---- 海岸線 SHORE(x)（汀線の z。折れ線補間＋18m 周期の微小な波） ----
export const SHORE_TABLE = [[-1500, 2200], [-900, 2300], [-450, 2500], [-250, 2560], [0, 2620], [300, 2660], [700, 2670], [1100, 2650], [1400, 2650], [1800, 2670], [2200, 2680], [2600, 2670], [3000, 2650], [3300, 2640], [3600, 2640]];
export const HARBOR = { x0: 1560, x1: 1840, z: 2700 };      // 漁港：この区間だけ汀線が z 2700 まで後退（港内水域）
export const SHORE_MARGIN = 10;                              // 走れるのは汀線の手前この距離まで
export function SHORE(x) {
  const T = SHORE_TABLE; let z;
  if (x <= T[0][0]) z = T[0][1]; else if (x >= T[T.length - 1][0]) z = T[T.length - 1][1];
  else { let i = 0; while (T[i + 1][0] < x) i++; const t = (x - T[i][0]) / (T[i + 1][0] - T[i][0]); z = T[i][1] + (T[i + 1][1] - T[i][1]) * t; }
  const h = HARBOR; if (x > h.x0 - 20 && x < h.x1 + 20) { const w = Math.min(1, (x - (h.x0 - 20)) / 20, ((h.x1 + 20) - x) / 20); z += (h.z - z) * w; }
  return z + Math.sin(x / 18 * Math.PI * 2) * 0.6;
}

// ---- 川の中心線表（計画 3.1） ----
// 東西流の区間：cz＝中心 z、hw＝水面の半幅、tw 北／南＝高水敷の幅。x −3600〜2000 は現行どおり（水面 536〜594、法面 530〜600）
export const RIVER_EW = [
  { x: -3600, cz: 565, hw: 29, twN: 0, twS: 0 }, { x: 2000, cz: 565, hw: 29, twN: 0, twS: 0 },
  { x: 2300, cz: 562, hw: 38, twN: 20, twS: 14 }, { x: 2600, cz: 570, hw: 56, twN: 60, twS: 40 }, { x: 2900, cz: 580, hw: 70, twN: 75, twS: 55 },
  { x: 3150, cz: 590, hw: 62, twN: 40, twS: 30 }, { x: 3300, cz: 615, hw: 55, twN: 20, twS: 20 }
];
// 南流の区間（中心の (x, z) と半幅）：河口は (3410, 2640)
export const RIVER_S = [[3380, 700, 48], [3430, 850, 46], [3445, 1100, 46], [3440, 1400, 50], [3425, 1800, 58], [3410, 2200, 70], [3405, 2460, 90], [3410, 2640, 130]];
export const RIVER_BANK = 6; // 水面の外の法面（現行 535→529.. と同じく中央部は hw+6 = 530〜600）
// 東側の川の中心線（折れ線：x,z,hw）。x 2000 以東をこれで判定する
export const RIVER_E = [...RIVER_EW.filter(r => r.x >= 2000).map(r => [r.x, r.cz, r.hw]), ...RIVER_S];
export function riverCenterZ(x) { // 東西流区間の中心 z と半幅（x 2000 未満は現行の 565／29）
  const T = RIVER_EW; if (x <= T[0].x) return { cz: T[0].cz, hw: T[0].hw };
  for (let i = 0; i < T.length - 1; i++) if (x <= T[i + 1].x) { const t = (x - T[i].x) / (T[i + 1].x - T[i].x), l = k => T[i][k] + (T[i + 1][k] - T[i][k]) * t; return { cz: l('cz'), hw: l('hw') }; }
  const e = T[T.length - 1]; return { cz: e.cz, hw: e.hw };
}
// 東の川（x>2040 側）までの距離と、その点の水面半幅。折れ線の最近点で測る
export function eastRiverDist(x, z) {
  let bd = 1e9, bhw = 0, bnx = 0, bnz = 1;
  for (let i = 0; i < RIVER_E.length - 1; i++) {
    const a = RIVER_E[i], b = RIVER_E[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
    const px = a[0] + vx * t, pz = a[1] + vz * t, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; bhw = a[2] + (b[2] - a[2]) * t; const dl = d || 1; bnx = dx / dl; bnz = dz / dl; if (!d) { bnx = 0; bnz = 1; } }
  }
  return { d: bd, hw: bhw, nx: bnx, nz: bnz };
}
// 新地区側（x>2040）の川の帯（水面＋法面）か。橋の判定は含まない
export function inEastRiver(x, z) { if (x <= 2040 || x > 3700 || z < 300 || z > 2700) return false; const r = eastRiverDist(x, z); return r.d < r.hw + RIVER_BANK; }

// ---- 走行可否（橋は呼び出し側＝city.allowed が扱う） ----
export function inAllowedRects(x, z) {
  for (const r of ALLOWED_RECTS) if (inRect(r, x, z)) { if (r.sea === 'z1' && z > SHORE(x) - SHORE_MARGIN) continue; return true; }
  return false;
}
// 範囲外の点を押し戻す方向（軸に沿う）：最も近い矩形へ戻す。範囲内なら null
export function wallPush(x, z) {
  if (inAllowedRects(x, z)) return null;
  let best = null;
  for (const r of ALLOWED_RECTS) {
    let dx = 0, dz = 0, nx = 0, nz = 0;
    if (x > r.x1) { dx = x - r.x1; nx = -1; } else if (x < r.x0) { dx = r.x0 - x; nx = 1; }
    if (z > r.z1) { dz = z - r.z1; nz = -1; } else if (z < r.z0) { dz = r.z0 - z; nz = 1; }
    if (r.sea === 'z1' && !dx && !dz) { const d = z - (SHORE(x) - SHORE_MARGIN); if (d > 0) { dz = d; nz = -1; } else continue; }
    if (!dx && !dz) continue;
    const c = dx && (!dz || dx <= dz) ? { nx, nz: 0, d: dx } : { nx: 0, nz, d: dz }; // 両方はみ出す角では小さいほうの軸
    if (!best || c.d < best.d) best = c;
  }
  return best;
}

// ---- 地区（REGIONS：先に載っているものが優先。R0 の外では宮前〜海沿い、R0 の内では学園地区・ニュータウンだけを持つ） ----
// cls＝交通の地区クラス（zoneClass）、era＝[新興, 昭和, 和, 農家]（5.1）
export const REGIONS = [
  { id: 'gak', name: '学園地区', x0: 0, x1: 1000, z0: 1000, z1: 2041, cls: 'gak', era: [100, 0, 0, 0], r0: true },
  { id: 'nt', name: 'ニュータウン（若葉台）', x0: 1000, x1: 2041, z0: 1000, z1: 2041, cls: 'nt', era: [100, 0, 0, 0], r0: true },
  // ---- 以下は R0 の外（新地区）。新しい名前は後続トラックが詳細を作る ----
  { id: 'estuary', name: '河口', x0: 3250, x1: 3700, z0: 2450, z1: 3000, cls: 'farm', era: [0, 20, 0, 80] },
  { id: 'harbor', name: '水瀬漁港', x0: 1500, x1: 1900, z0: 2560, z1: 3000, cls: 'ind', era: [20, 80, 0, 0] },
  { id: 'port', name: '港町', x0: 1900, x1: 3700, z0: 2041, z1: 3000, cls: 'sub', era: [40, 60, 0, 0] },
  { id: 'isobe', name: '磯辺', x0: -3700, x1: 1900, z0: 2041, z1: 3000, cls: 'sub', era: [40, 60, 0, 0] },
  { id: 'plain', name: '河口平野', x0: 2040, x1: 3700, z0: 1000, z1: 2041, cls: 'farm', era: [0, 20, 0, 80] },
  { id: 'lower', name: '水瀬川下流', x0: 2040, x1: 3700, z0: 300, z1: 1000, cls: 'sub', era: [10, 80, 10, 0] },
  { id: 'miyamae', name: '宮前（田舎町）', x0: -3700, x1: -2040, z0: 640, z1: 2041, cls: 'sub', era: [0, 50, 40, 10] },
  { id: 'upper', name: '水瀬川上流', x0: -3700, x1: -2040, z0: 300, z1: 640, cls: 'farm', era: [0, 40, 10, 50] }
];
// その点の地区（見つからなければ null）。r0 付きの地区は R0 の内側だけ、それ以外は R0 の外側だけを対象にする
export function regionAt(x, z) {
  const inside = inR0(x, z);
  for (const r of REGIONS) if (!!r.r0 === inside && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r;
  return null;
}
export const regionById = id => REGIONS.find(r => r.id === id) || null;
// 東大橋の周辺名（zoneName 用）
export const EAST_BRIDGE_X = 2600;

// ---- 時代 eraAt(x,z)：[新興, 昭和, 和, 農家] の重み（合計 100）。R0 の既存地区の粗い区分も持つ ----
export const ERA_RECTS = [ // 先頭優先
  { x0: -500, x1: 500, z0: -500, z1: 500, era: [50, 40, 10, 0] },       // 中心市街地
  { x0: -2000, x1: -1000, z0: -1000, z1: 500, era: [0, 100, 0, 0] },    // 工業団地（昭和）
  { x0: -1000, x1: -500, z0: -500, z1: 500, era: [50, 50, 0, 0] },      // 西部郊外
  { x0: -2000, x1: 2000, z0: -1000, z1: -500, era: [80, 20, 0, 0] },    // 北部郊外
  { x0: 500, x1: 2000, z0: -500, z1: 500, era: [85, 15, 0, 0] },        // 国道裏
  { x0: -1000, x1: 2000, z0: 604, z1: 1000, era: [45, 50, 5, 0] },      // 川の南の住宅地
  { x0: -2040, x1: 2041, z0: 1000, z1: 2041, era: [10, 30, 0, 60] }     // 田園（学園・NT は REGIONS が先に拾う）
];
export function eraAt(x, z) {
  const g = regionAt(x, z); if (g) return g.era;
  for (const r of ERA_RECTS) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.era;
  return [50, 40, 10, 0];
}

// ---- 範囲表示（ミニマップ・セーブ）・格子 ----
export const MINIMAP = { x0: -3700, x1: 3700, z0: -2100, z1: 3100 };
export const SAVE_RANGE = { x: 3700, z0: -2100, z1: 3100 };
