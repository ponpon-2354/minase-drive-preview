// 壁色×屋根色の対応表（設計書 5.3）。純関数：乱数 R は呼び出し側から渡す（R() → [0,1)）
// 色は頂点色（0〜1）。壁 W1〜W12、屋根 R1〜R8（R0 は陸屋根の面＝既存 L.ROOF 系のグレー）

export const W = {
  W1: [0.90, 0.89, 0.85], W2: [0.85, 0.78, 0.64], W3: [0.92, 0.88, 0.72], W4: [0.74, 0.75, 0.76],
  W5: [0.58, 0.43, 0.30], W6: [0.72, 0.67, 0.60], W7: [0.34, 0.37, 0.42], W8: [0.70, 0.76, 0.62],
  W9: [0.66, 0.38, 0.30], W10: [0.20, 0.18, 0.17], W11: [0.93, 0.91, 0.84], W12: [0.82, 0.76, 0.58]
};
export const RF = {
  R0: [0.55, 0.56, 0.55], R1: [0.18, 0.19, 0.21], R2: [0.30, 0.31, 0.33], R3: [0.42, 0.27, 0.20], R4: [0.22, 0.35, 0.50],
  R5: [0.56, 0.25, 0.20], R6: [0.25, 0.42, 0.33], R7: [0.35, 0.36, 0.38], R8: [0.62, 0.65, 0.68]
};
export const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// era キー：0 新興 / 1 昭和 / 2 和 / 3 農家（bounds.js の era 配列の添字と同じ）
export const ERA_KEYS = ['shinko', 'showa', 'wa', 'farm'];

// 壁の重み表 [id, 重み]。type：normal / modern / metal（金属屋根の戸建て）/ apt / coast（海辺の昭和）
const WALLS = {
  shinko: { normal: [['W1', .25], ['W2', .20], ['W3', .15], ['W4', .15], ['W6', .15], ['W9', .10]], modern: [['W7', .30], ['W1', .25], ['W4', .25], ['W5', .20]] },
  showa: { normal: [['W12', .30], ['W2', .25], ['W8', .20], ['W9', .15], ['W3', .10]] },
  wa: { normal: [['W11', .50], ['W10', .30], ['W5', .20]] },
  farm: { normal: [['W11', .40], ['W10', .35], ['W12', .25]] },
  coast: { normal: [['W12', .35], ['W2', .30], ['W8', .20], ['W3', .15]] }
};
// 屋根の重み表（傾斜屋根）。modern は片流れ＋金属 R1・R8
const ROOFS = {
  shinko: { normal: [['R1', .45], ['R2', .35], ['R3', .20]], modern: [['R1', .55], ['R8', .45]], metal: [['R2', .45], ['R8', .35], ['R1', .20]] },
  showa: { normal: [['R4', .30], ['R5', .30], ['R3', .20], ['R6', .20]], modern: [['R4', .40], ['R2', .30], ['R8', .30]], metal: [['R4', .30], ['R5', .30], ['R3', .20], ['R6', .20]] },
  wa: { normal: [['R7', .70], ['R1', .30]], modern: [['R7', .70], ['R1', .30]], metal: [['R4', .5], ['R7', .5]] },
  farm: { normal: [['R7', .55], ['R3', .30], ['R4', .15]], modern: [['R7', .55], ['R3', .30], ['R4', .15]], metal: [['R4', .5], ['R3', .5]] },
  coast: { normal: [['R4', .45], ['R5', .30], ['R6', .25]], modern: [['R4', .45], ['R5', .30], ['R6', .25]], metal: [['R4', .45], ['R5', .30], ['R6', .25]] }
};
const APT_WALLS = [['W1', .30], ['W4', .30], ['W6', .20], ['W2', .20]];

function wpick(R, list) { // 重み付き選択（乱数1回）
  let t = 0; for (const e of list) t += e[1];
  let x = R() * t;
  for (const e of list) { x -= e[1]; if (x < 0) return e[0]; }
  return list[list.length - 1][0];
}

// era の重み配列 [新興,昭和,和,農家] から era キー番号を選ぶ（乱数1回）
export function pickEraIdx(R, w) {
  let t = 0; for (const v of w) t += v;
  if (t <= 0) return 0;
  let x = R() * t;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return 0;
}

// 分譲クラスタ用：同じ区画群で使う壁色を 2〜3 色に絞る（同じ分譲地は揃って見える）。乱数はクラスタ専用の R で
export function clusterPalette(R, eraKey, type = 'normal') {
  const tab = (WALLS[eraKey] || WALLS.shinko)[type] || (WALLS[eraKey] || WALLS.shinko).normal;
  const n = Math.min(tab.length, 2 + (R() < 0.4 ? 1 : 0)), pool = tab.slice(), ids = [];
  while (ids.length < n && pool.length) { const id = wpick(R, pool); ids.push(id); pool.splice(pool.findIndex(e => e[0] === id), 1); }
  return { eraKey, walls: ids };
}

// 壁を選び、輝度規則（屋根は壁より 0.15 以上暗い）を満たす屋根を対応表から選ぶ。乱数はちょうど2回
// roofKind：'slope'（傾斜瓦・スレート）/ 'metal'（金属）/ 'shed'（片流れ＝modern）/ 'flat'（陸屋根：屋根色 R0）
export function pickWallRoof(R, eraKey, roofKind = 'slope', cl = null) {
  const ek = ROOFS[eraKey] ? eraKey : 'shinko';
  const modern = (roofKind === 'flat' || roofKind === 'shed') && ek === 'shinko';
  const wt = (WALLS[ek][modern ? 'modern' : 'normal']);
  let wid;
  if (cl && cl.walls && cl.walls.length) { const sub = wt.filter(e => cl.walls.includes(e[0])); wid = wpick(R, sub.length ? sub : cl.walls.map(i => [i, 1])); } else wid = wpick(R, wt);
  const wall = W[wid];
  if (roofKind === 'flat') { R(); return { wall, roof: RF.R0, wallId: wid, roofId: 'R0' }; }
  const rt = ROOFS[ek][roofKind === 'metal' ? 'metal' : modern ? 'modern' : roofKind === 'shed' ? 'modern' : 'normal'];
  const ok = rt.filter(e => lum(RF[e[0]]) <= lum(wall) - 0.15);
  let list = ok;
  if (!ok.length) { let best = rt[0]; for (const e of rt) if (lum(RF[e[0]]) < lum(RF[best[0]])) best = e; list = [best]; } // 満たす組が無ければ最も暗い候補
  const rid = wpick(R, list);
  return { wall, roof: RF[rid], wallId: wid, roofId: rid };
}

// アパート：外壁 W1・W4・W6・W2、屋根 R0 が 60%・R8 が 40%（乱数2回）
export function pickApt(R) {
  const wid = wpick(R, APT_WALLS), r8 = R() >= 0.6;
  return { wall: W[wid], roof: r8 ? RF.R8 : RF.R0, wallId: wid, roofId: r8 ? 'R8' : 'R0' };
}

// 太陽光パネルを載せるか：傾斜屋根の 18%（新興のみ。乱数1回）
export function hasSolar(R, eraKey) { return R() < 0.18 && eraKey === 'shinko'; }

// 従来の PAL_WALL（10色：街区建物・事務所・アパートの無地系）/ PAL_HOUSE（10色：店舗・商店街の壁）/ PAL_ROOF（7色）
// 色味の系統は従来のまま、対応表の色に置き換えたもの。city.js・districts.js から共用できる
export const PAL_WALL = ['W1', 'W2', 'W3', 'W4', 'W6', 'W12', 'W1', 'W4', 'W2', 'W6'].map(i => W[i]);
export const PAL_HOUSE = ['W1', 'W2', 'W3', 'W6', 'W12', 'W8', 'W4', 'W5', 'W11', 'W2'].map(i => W[i]);
export const PAL_ROOF = ['R1', 'R2', 'R3', 'R4', 'R7', 'R5', 'R6'].map(i => RF[i]);
