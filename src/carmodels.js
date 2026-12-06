// 車両モデル：ミライース（プレイヤー）＋NPC 50車種のパラメトリック・ローポリモデル
// ※実車の正確な再現ではなく、寸法・シルエットを参考にした簡易モデル（仮モデル）。ロゴ・エンブレムは含まない。
import { GB, hex } from './geo.js?v=0.9.15';
import { clamp } from './math.js?v=0.9.15';
import { L } from './textures.js?v=0.9.15';

const C = { // 汎用カラー（実車の市販色を参考にした近似色）
  W: ['ホワイト', '#eeeeec'], PW: ['パールホワイト', '#e9e6dc'], S: ['シルバー', '#b4b8bc'], BK: ['ブラック', '#151517'],
  G: ['グレー', '#6b6f74'], BE: ['ベージュ', '#d6c5a5'], BL: ['ブルー', '#2e5c99'], LB: ['ライトブルー', '#8db3d3'],
  R: ['レッド', '#b01f29'], BR: ['ブラウン', '#6a4a36'], GR: ['グリーン', '#4d7858'], MG: ['ミントグリーン', '#a7c9b5'],
  PK: ['ピンク', '#e6b3b7'], Y: ['イエロー', '#e3c23c'], OR: ['オレンジ', '#d6782c'], NV: ['ネイビー', '#25314d'],
  DR: ['ダークレッド', '#6c1a22'], KH: ['カーキ', '#7b785b'], DG: ['ダークグレー', '#3d4044'], GD: ['ゴールド', '#b49a64']
};
const cols = s => s.split(' ').map(k => C[k]);

// カテゴリ既定値
const CAT = {
  kei: { L: 3.395, W: 1.475, H: 1.52, wb: 2.46, belt: 0.95, hood: 0.78, ws: 1.0, wsT: 1.78, rgb: 0.14, rg: 0.32, r: 0.27, rear: 'hatch', plate: 'k', perf: [2.1, 33, 1.0], w: 1.3 },
  sh: { L: 3.395, W: 1.475, H: 1.78, wb: 2.46, belt: 1.02, hood: 0.86, ws: 0.86, wsT: 1.62, rgb: 0.07, rg: 0.12, r: 0.28, rear: 'box', plate: 'k', slide: 1, perf: [1.9, 32, 0.95], w: 1.5 },
  cmp: { L: 3.95, W: 1.69, H: 1.5, wb: 2.55, belt: 0.97, hood: 0.8, ws: 1.2, wsT: 2.05, rgb: 0.2, rg: 0.5, r: 0.3, rear: 'hatch', plate: 'w', perf: [2.5, 38, 1.0], w: 1.1 },
  sed: { L: 4.65, W: 1.78, H: 1.45, wb: 2.7, belt: 0.92, hood: 0.8, ws: 1.55, wsT: 2.4, rgb: 0.95, rg: 1.55, r: 0.32, rear: 'sedan', plate: 'w', perf: [2.8, 40, 1.0], w: 0.6 },
  mv: { L: 4.7, W: 1.73, H: 1.86, wb: 2.85, belt: 1.08, hood: 0.96, ws: 1.05, wsT: 1.85, rgb: 0.08, rg: 0.14, r: 0.32, rear: 'box', plate: 'w', slide: 1, perf: [2.3, 38, 0.9], w: 0.9 },
  suv: { L: 4.4, W: 1.8, H: 1.66, wb: 2.65, belt: 1.06, hood: 0.96, ws: 1.35, wsT: 2.15, rgb: 0.18, rg: 0.45, r: 0.36, rear: 'hatch', plate: 'w', rails: 1, perf: [2.6, 39, 0.95], w: 0.8 },
  wag: { L: 4.5, W: 1.75, H: 1.47, wb: 2.67, belt: 0.92, hood: 0.8, ws: 1.4, wsT: 2.25, rgb: 0.14, rg: 0.35, r: 0.32, rear: 'hatch', plate: 'w', perf: [2.7, 40, 1.0], w: 0.5 },
  van: { L: 4.25, W: 1.69, H: 1.53, wb: 2.55, belt: 0.95, hood: 0.8, ws: 1.2, wsT: 2.0, rgb: 0.06, rg: 0.1, r: 0.3, rear: 'box', plate: 'w', perf: [2.0, 34, 0.9], w: 0.5 },
  trk: { L: 3.395, W: 1.475, H: 1.78, wb: 1.9, belt: 1.05, hood: 1.0, ws: 0.25, wsT: 0.66, cab: 1.45, r: 0.27, rear: 'truck', plate: 'k', perf: [1.6, 30, 0.9], w: 0.8 }
};

// [名称(参考車種), メーカー, カテゴリ, 上書き, 色]
const DEFS = [
  // 軽自動車 12
  ['ミライース', 'ダイハツ', 'kei', { H: 1.5, hood: 0.78 }, 'W PW S BK R LB'],
  ['アルト', 'スズキ', 'kei', { H: 1.525, hood: 0.8, light: 'round', wsT: 1.72 }, 'W S BK R BE'],
  ['ワゴンR', 'スズキ', 'kei', { H: 1.65, belt: 0.98, ws: 0.92, wsT: 1.65, rg: 0.2 }, 'PW S BK BL MG'],
  ['ムーヴ', 'ダイハツ', 'kei', { H: 1.63, belt: 0.98, ws: 0.95, wsT: 1.65, rg: 0.22, light: 'slim' }, 'PW S BK DR BL'],
  ['ムーヴキャンバス', 'ダイハツ', 'kei', { H: 1.655, belt: 0.98, ws: 0.9, wsT: 1.55, rg: 0.14, light: 'round', two: 1, slide: 1 }, 'PK MG BE LB W'],
  ['N-WGN', 'ホンダ', 'kei', { H: 1.675, belt: 0.99, ws: 0.92, wsT: 1.62, rg: 0.2, light: 'round' }, 'PW S BK LB BE'],
  ['N-ONE', 'ホンダ', 'kei', { H: 1.545, light: 'round', ws: 0.98, wsT: 1.75, rg: 0.28, two: 1 }, 'W BK R Y G'],
  ['デイズ', '日産', 'kei', { H: 1.64, belt: 0.98, ws: 0.94, wsT: 1.64, rg: 0.2, grille: 0.6 }, 'PW S BK BL BR'],
  ['eKワゴン', '三菱', 'kei', { H: 1.64, belt: 0.98, ws: 0.94, wsT: 1.64, rg: 0.22, grille: 0.4 }, 'W S BK BE NV'],
  ['ハスラー', 'スズキ', 'kei', { H: 1.68, belt: 1.0, hood: 0.88, ws: 0.88, wsT: 1.52, rg: 0.12, r: 0.29, light: 'round', two: 1, rails: 1 }, 'OR LB Y W G'],
  ['タフト', 'ダイハツ', 'kei', { H: 1.63, belt: 1.0, hood: 0.88, ws: 0.88, wsT: 1.55, rg: 0.1, r: 0.29, light: 'slim', rails: 1 }, 'KH W BK S OR'],
  ['ラパン', 'スズキ', 'kei', { H: 1.525, ws: 0.95, wsT: 1.62, rg: 0.12, light: 'round', grille: 0.1 }, 'BE PK W LB MG'],
  // 軽スーパーハイトワゴン 8
  ['タント', 'ダイハツ', 'sh', { H: 1.755 }, 'PW S BK BE LB'],
  ['タントカスタム', 'ダイハツ', 'sh', { H: 1.755, light: 'slim', grille: 1 }, 'PW BK S DR NV'],
  ['N-BOX', 'ホンダ', 'sh', { H: 1.79, ws: 0.82, wsT: 1.55, light: 'round' }, 'PW S BK BE MG GD'],
  ['N-BOXカスタム', 'ホンダ', 'sh', { H: 1.79, ws: 0.82, wsT: 1.55, light: 'slim', grille: 1 }, 'PW BK S DR NV'],
  ['スペーシア', 'スズキ', 'sh', { H: 1.785, ws: 0.84, wsT: 1.58, light: 'round', grille: 0.3 }, 'PW S BE MG OR'],
  ['スペーシアカスタム', 'スズキ', 'sh', { H: 1.785, ws: 0.84, wsT: 1.58, light: 'slim', grille: 1 }, 'PW BK S DG'],
  ['ルークス', '日産', 'sh', { H: 1.78, grille: 0.7, light: 'slim' }, 'PW S BK BE BL'],
  ['eKスペース', '三菱', 'sh', { H: 1.78, grille: 0.5 }, 'PW S BK LB'],
  // コンパクトカー 8
  ['ヤリス', 'トヨタ', 'cmp', { L: 3.94, H: 1.5, ws: 1.25, wsT: 2.1, rg: 0.55, light: 'slim' }, 'PW S BK R BL OR'],
  ['アクア', 'トヨタ', 'cmp', { L: 4.05, H: 1.485, ws: 1.25, wsT: 2.2, rg: 0.62, light: 'slim' }, 'PW S BK BL BE'],
  ['フィット', 'ホンダ', 'cmp', { L: 3.995, H: 1.54, ws: 1.05, wsT: 2.05, rg: 0.45, light: 'round' }, 'PW S BK LB BE'],
  ['ノート', '日産', 'cmp', { L: 4.045, H: 1.52, ws: 1.2, wsT: 2.1, rg: 0.5, grille: 0.6, light: 'slim' }, 'PW S BK BL R'],
  ['ルーミー', 'トヨタ', 'cmp', { L: 3.7, H: 1.735, belt: 1.02, hood: 0.9, ws: 0.95, wsT: 1.7, rgb: 0.08, rg: 0.12, rear: 'box', slide: 1, grille: 0.8 }, 'PW S BK BL BR'],
  ['スイフト', 'スズキ', 'cmp', { L: 3.86, H: 1.5, ws: 1.2, wsT: 2.0, rg: 0.5, light: 'slim' }, 'W S BK R BL'],
  ['ソリオ', 'スズキ', 'cmp', { L: 3.79, H: 1.745, belt: 1.02, hood: 0.9, ws: 0.95, wsT: 1.7, rgb: 0.08, rg: 0.12, rear: 'box', slide: 1 }, 'PW S BK LB BE'],
  ['MAZDA2', 'マツダ', 'cmp', { L: 4.065, H: 1.5, ws: 1.35, wsT: 2.2, rg: 0.55, grille: 0.7, light: 'slim' }, 'W S BK DR NV'],
  // セダン 5
  ['カローラ', 'トヨタ', 'sed', { L: 4.495, H: 1.435, light: 'slim' }, 'PW S BK BL G'],
  ['プリウス', 'トヨタ', 'sed', { L: 4.6, H: 1.43, ws: 1.45, wsT: 2.45, rgb: 0.3, rg: 1.05, rear: 'hatch', light: 'slim' }, 'PW S BK BL R'],
  ['クラウン', 'トヨタ', 'sed', { L: 4.93, W: 1.8, H: 1.455, ws: 1.7, wsT: 2.6, grille: 1 }, 'PW BK S NV'],
  ['カムリ', 'トヨタ', 'sed', { L: 4.885, W: 1.84, H: 1.445, grille: 0.8, light: 'slim' }, 'PW BK S DR'],
  ['MAZDA3セダン', 'マツダ', 'sed', { L: 4.66, W: 1.795, H: 1.445, ws: 1.75, wsT: 2.6, grille: 0.7 }, 'W S BK DR G'],
  // ミニバン 6
  ['シエンタ', 'トヨタ', 'mv', { L: 4.26, W: 1.695, H: 1.695, belt: 1.02, wb: 2.75, r: 0.3, light: 'round' }, 'PW S BK BE KH'],
  ['フリード', 'ホンダ', 'mv', { L: 4.31, W: 1.695, H: 1.755, belt: 1.03, wb: 2.74, r: 0.3 }, 'PW S BK BL BE'],
  ['ノア', 'トヨタ', 'mv', { H: 1.895, grille: 0.9, light: 'slim' }, 'PW BK S NV'],
  ['ヴォクシー', 'トヨタ', 'mv', { H: 1.895, grille: 1, light: 'slim', hood: 1.0 }, 'PW BK S G'],
  ['セレナ', '日産', 'mv', { H: 1.87, grille: 0.8 }, 'PW S BK BL BR'],
  ['アルファード', 'トヨタ', 'mv', { L: 4.995, W: 1.85, H: 1.935, wb: 3.0, belt: 1.15, hood: 1.05, grille: 1.3, light: 'slim' }, 'PW BK S DG'],
  // SUV 5
  ['ヤリスクロス', 'トヨタ', 'suv', { L: 4.18, W: 1.765, H: 1.59, r: 0.34, light: 'slim' }, 'PW S BK BE KH OR'],
  ['ライズ', 'ダイハツ', 'suv', { L: 3.995, W: 1.695, H: 1.62, r: 0.33, grille: 0.7 }, 'PW S BK R BL'],
  ['ハリアー', 'トヨタ', 'suv', { L: 4.74, W: 1.855, H: 1.66, rg: 0.7, light: 'slim', rails: 0 }, 'PW BK S DR'],
  ['CX-5', 'マツダ', 'suv', { L: 4.575, W: 1.845, H: 1.69, grille: 0.9, light: 'slim' }, 'W S BK DR G'],
  ['ヴェゼル', 'ホンダ', 'suv', { L: 4.33, W: 1.79, H: 1.59, rg: 0.6, light: 'slim', rails: 0 }, 'PW S BK BL G'],
  // ハッチバック・ステーションワゴン 2
  ['カローラツーリング', 'トヨタ', 'wag', { L: 4.495, W: 1.745, H: 1.46 }, 'PW S BK BL'],
  ['レヴォーグ', 'スバル', 'wag', { L: 4.755, W: 1.795, H: 1.5, hood: 0.84, grille: 0.6 }, 'PW S BK BL DG'],
  // 商用バン 2
  ['プロボックス', 'トヨタ', 'van', {}, 'W S PW G'],
  ['ハイエース', 'トヨタ', 'van', { L: 4.695, W: 1.695, H: 1.98, wb: 2.57, belt: 1.18, hood: 1.12, ws: 0.32, wsT: 0.95, r: 0.32, slide: 1 }, 'W S BK PW'],
  // トラック 2
  ['ハイゼットトラック', 'ダイハツ', 'trk', {}, 'W S LB G'],
  ['小型トラック(2t)', 'いすゞ等', 'trk', { L: 4.7, W: 1.7, H: 2.0, wb: 2.5, cab: 1.65, belt: 1.35, hood: 1.3, ws: 0.15, wsT: 0.55, r: 0.36, plate: 'w', perf: [1.5, 28, 0.8], w: 0.4 }, 'W S LB G'],
  // ---- v0.3 追加（地方都市で多い軽バン・軽SUVと、中・大型トラック） ----
  ['エブリイ（軽バン）', 'スズキ', 'sh', { H: 1.895, belt: 1.05, hood: 0.9, ws: 0.62, wsT: 1.3, cargo: 1, slide: 1, grille: 0.25, perf: [1.6, 30, 0.9], w: 0.9 }, 'W S BK G'],
  ['ハイゼットカーゴ（軽バン）', 'ダイハツ', 'sh', { H: 1.875, belt: 1.05, hood: 0.9, ws: 0.6, wsT: 1.28, cargo: 1, slide: 1, grille: 0.35, perf: [1.6, 30, 0.9], w: 0.9 }, 'W S LB G'],
  ['ジムニー（軽SUV）', 'スズキ', 'kei', { H: 1.725, belt: 1.04, hood: 0.96, ws: 0.95, wsT: 1.42, rgb: 0.04, rg: 0.08, r: 0.34, rear: 'box', light: 'round', grille: 0.7, perf: [1.8, 32, 0.9], w: 0.6 }, 'KH W BK Y G'],
  ['中型トラック(4t)', 'いすゞ等', 'trk', { L: 8.5, W: 2.3, H: 2.6, boxH: 3.3, wb: 4.8, cab: 1.85, belt: 1.75, hood: 1.65, ws: 0.1, wsT: 0.42, r: 0.48, plate: 'w', body: 'box', perf: [1.2, 25, 0.75], w: 0.32 }, 'W LB S G'],
  ['大型トラック(10t)', '日野等', 'trk', { L: 11.9, W: 2.49, H: 2.95, boxH: 3.75, wb: 6.0, cab: 2.2, belt: 2.0, hood: 1.9, ws: 0.1, wsT: 0.4, r: 0.53, plate: 'w', body: 'box', axles: 3, perf: [0.9, 24, 0.7], w: 0.18 }, 'W G LB S'],
  ['タンクローリー', '日野等', 'trk', { L: 8.4, W: 2.3, H: 2.6, boxH: 2.95, wb: 4.6, cab: 1.85, belt: 1.75, hood: 1.65, ws: 0.1, wsT: 0.42, r: 0.48, plate: 'w', body: 'tank', perf: [1.1, 24, 0.7], w: 0.12 }, 'W S LB G'],
  ['ダンプカー', '三菱ふそう等', 'trk', { L: 7.6, W: 2.3, H: 2.6, boxH: 2.75, wb: 4.2, cab: 1.85, belt: 1.75, hood: 1.65, ws: 0.1, wsT: 0.42, r: 0.5, plate: 'w', body: 'dump', perf: [1.1, 24, 0.7], w: 0.18 }, 'W G LB KH'],
  ['セミトレーラー(バン)', '架空', 'trk', { L: 16.5, W: 2.49, H: 2.95, boxH: 4.0, wb: 3.6, cab: 2.2, belt: 2.0, hood: 1.9, ws: 0.1, wsT: 0.4, r: 0.53, plate: 'w', body: 'tractor', axles: 3, perf: [0.75, 22, 0.6], w: 0.06, semi: { tL: 6.0, kL: 13.0, kf: 1.0, kwb: 9.6 } }, 'W G LB S'],
  ['宅配トラック(2tロング)', 'いすゞ等', 'trk', { L: 6.2, W: 1.9, H: 2.2, boxH: 2.95, wb: 3.4, cab: 1.7, belt: 1.45, hood: 1.4, ws: 0.12, wsT: 0.5, r: 0.38, plate: 'w', body: 'box', perf: [1.3, 26, 0.8], w: 0.3 }, 'W S LB G']
];

export const MODELS = DEFS.map(([name, maker, cat, ov, cs], id) => {
  const p = { ...CAT[cat], ...ov, id, name, maker, cat };
  p.colors = cols(cs).map(([n, h]) => ({ name: n, hex: h, rgb: hex(h) }));
  // 色の出現重み（白・パール・シルバー・黒は多め、同色ばかりにならない程度）
  p.cw = p.colors.map(c => /ホワイト|パール/.test(c.name) ? 1.6 : /シルバー|ブラック/.test(c.name) ? 1.3 : 1.0);
  // 車種ごとの性能：[加速, 最高速, 旋回]
  p.acc = p.perf[0]; p.vmax = p.perf[1]; p.turn = p.perf[2];
  return p;
});
export const VARIATIONS = MODELS.reduce((a, m) => a + m.colors.length, 0);
export const CAT_NAMES = { kei: '軽自動車', sh: '軽スーパーハイトワゴン', cmp: 'コンパクトカー', sed: 'セダン', mv: 'ミニバン', suv: 'SUV', wag: 'ステーションワゴン', van: '商用バン', trk: 'トラック' };

// truckK：トラックの出現倍率（工業団地・国道・バイパスで上げる）
export function pickModel(R, truckK = 1, semi = false) {
  const w = m => m.semi && !semi ? 0 : m.w * (m.cat === 'trk' && m.L > 4 ? truckK : 1);
  let t = 0; for (const m of MODELS) t += w(m); let x = R() * t;
  for (const m of MODELS) { x -= w(m); if (x <= 0) return m; } return MODELS[0];
}
// 乗用車／商用車の区別（軽トラは乗用扱い＝個人の足として多い。トラック・配送バン・タンク車・ダンプは商用）
export function isCommercial(m) { return (m.cat === 'trk' && m.L > 4.2) || !!m.body || /ハイエース|キャラバン|プロボックス|カーゴ|エブリイ/.test(m.name); }
export function pickPassenger(R) { for (let i = 0; i < 30; i++) { const m = pickModel(R, 0.3); if (!isCommercial(m) && m.L < 5.6) return m; } return MODELS[0]; }
// 修正84：駐車枠の寸法と用途に合う車だけを選ぶ。use='res'（住宅：乗用車・軽トラ・軽バンのみ）／'pass'（乗用車のみ）／'com'（商用車）
export function fitsSlot(m, maxL, maxW = 2.35) { return m.L <= maxL && m.W <= maxW && !m.semi; }
export function isResidentialOK(m) { return !isCommercial(m) || m.plate === 'k'; }
export function pickFit(R, use, maxL, maxW = 2.35) {
  const ok = m => fitsSlot(m, maxL, maxW) && (use === 'res' ? isResidentialOK(m) && (m.cat !== 'trk' || m.L <= 3.5) : use === 'pass' ? !isCommercial(m) : isCommercial(m));
  for (let i = 0; i < 40; i++) { const m = use === 'com' ? pickCommercial(R) : pickModel(R, 0.3); if (ok(m)) return m; }
  return MODELS.find(ok) || null;
}
export function pickCommercial(R) { const list = MODELS.filter(m => isCommercial(m) && !m.semi); let t = 0; for (const m of list) t += m.w; let x = R() * t; for (const m of list) { x -= m.w; if (x <= 0) return m; } return list[0]; }
// ナンバーの分類（軽乗用580・軽貨物480・普通乗用500・大型乗用300・小型貨物400・普通貨物100）
export function plateClass(m) {
  if (m.plate === 'k') return (m.cat === 'trk' || m.cargo) ? 'k480' : 'k580';
  if (m.cat === 'trk') return 'w100';
  if (m.cat === 'van') return 'w400';
  return (m.W > 1.7 || m.L > 4.7 || m.H > 2.0) ? 'w300' : 'w500';
}
export function pickColor(m, R) {
  let t = 0; for (const w of m.cw) t += w; let x = R() * t;
  for (let i = 0; i < m.cw.length; i++) { x -= m.cw[i]; if (x <= 0) return m.colors[i]; } return m.colors[0];
}

// プレイヤー：ダイハツ ミライース（LA350S型の寸法を参考）
export const MIRA = { ...CAT.kei, name: 'ミライース', L: 3.395, W: 1.475, H: 1.5, wb: 2.455, belt: 0.97, hood: 0.77, ws: 0.9975, wsT: 1.5775, rgb: 0.14, rg: 0.34, r: 0.278, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255 };
export const MIRA_COLORS = [
  { name: 'セラミックグリーンメタリック', hex: '#9dbcae' },
  { name: 'スカイブルーメタリック', hex: '#9ccbd8' },
  { name: 'ブライトシルバーメタリック', hex: '#bfc3c7' },
  { name: 'ファイアークォーツレッドメタリック', hex: '#a3202b' },
  { name: 'ブラックマイカメタリック', hex: '#19191d' }
].map(c => ({ ...c, rgb: hex(c.hex) }));

const DARK = [0.06, 0.06, 0.07], GLASS = [0.12, 0.15, 0.19], TIRE = [0.07, 0.07, 0.07];


// ===== NPC車両：ミライースと同じ「断面をつなぐ」方式のパラメトリック車体（v0.3） =====
// lod 0：近距離（細部あり） / 1：遠距離の走行車 / 2：駐車車両（焼き込み用・最軽量）
const CLEAR = { kei: 0.16, sh: 0.17, cmp: 0.17, sed: 0.16, mv: 0.19, suv: 0.24, wag: 0.16, van: 0.18, trk: 0.2 };
function hullSecPts(hw, yb, belt, top, H, tum) {
  const t = clamp((top - belt) / Math.max(0.01, H - belt), 0, 1);
  const mid = yb + (belt - yb) * 0.55;
  const p4y = Math.min(belt - 0.04, top - 0.03), p3y = Math.min(mid, p4y - 0.05), p2y = Math.min(yb + 0.15, p3y - 0.05);
  const P = [[0, yb], [hw * 0.92, yb], [hw, p2y], [hw, p3y], [hw * 0.985, p4y], [hw * 0.95, Math.min(belt, top)]];
  if (top <= belt + 0.001) P.push([hw * 0.86, top + 0.004], [hw * 0.55, top + 0.012], [0, top + 0.02]);
  else P.push([hw * (0.95 - tum * t), belt + (top - belt) * 0.9], [hw * (0.95 - (tum + 0.1) * t), top], [0, top + 0.012]);
  return P;
}
export function hullGeom(p) {
  const Lh = p.L / 2, Wh = p.W / 2, H = p.H, belt = p.belt, hood = p.hood, yb = CLEAR[p.cat] ?? 0.17;
  const box = p.rear === 'box', sed = p.rear === 'sedan', trk = p.rear === 'truck';
  const zW = Lh - p.ws, zFt = Lh - p.wsT;
  const zR = trk ? Lh - p.cab : -Lh;                 // 車体（キャビン）後端
  const zRt = trk ? zR + 0.06 : -Lh + p.rg, zRb = trk ? zR + 0.03 : -Lh + p.rgb;
  const deck = belt + 0.03;
  const S = [], add = (z, k, ybz, top, key) => { if (S.length && z <= S[S.length - 1][0] + 0.005) return; S.push([z, Wh * k, ybz, Math.max(ybz + 0.25, top), key || 0]); };
  if (trk) { add(zR, 0.99, yb + 0.02, H - 0.01, 2); add(zR + 0.04, 1, yb, H, 1); }
  else if (sed) {
    add(-Lh, 0.88, yb + 0.14, deck - 0.03, 2); add(-Lh + 0.07, 0.96, yb + 0.06, deck, 0); add(zRb - 0.03, 1, yb, deck + 0.02, 2);
    add(zRb + (zRt - zRb) * 0.45, 1, yb, deck + (H - deck) * 0.62, 1); add(zRt, 1, yb, H - 0.012, 2);
  } else {
    add(-Lh, 0.9, yb + 0.12, belt + 0.01, 2); add(-Lh + 0.035, 0.97, yb + 0.07, belt + 0.05, 0);
    if (zRb > -Lh + 0.05) add(zRb, 1, yb, belt + 0.07, 2);
    if (!box) add(zRb + (zRt - zRb) * 0.5, 1, yb, belt + (H - belt) * 0.6, 0);
    add(zRt, 1, yb, H - 0.012, 2);
  }
  add(zRt + 0.12, 1, yb, H, 0); add((zRt + zFt) / 2, 1, yb, H, 1); add(zFt - 0.04, 1, yb, H - 0.004, 2);
  const wsy = f => belt + 0.015 + (H - 0.01 - belt - 0.015) * (1 - f);
  add(zFt + (zW - zFt) * 0.35, 1, yb, wsy(0.35) + 0.02, 0); add(zFt + (zW - zFt) * 0.7, 1, yb, wsy(0.7) + 0.015, 0); add(zW, 1, yb, belt + 0.015, 2);
  const hd = (Lh - zW);
  add(zW + Math.min(0.04, hd * 0.2), 1, yb, belt - 0.012, 0);
  add(zW + hd * 0.5, 0.99, yb, belt + (hood - belt) * 0.55, 1);
  add(Lh - Math.min(0.14, hd * 0.3), 0.95, yb + 0.03, hood, 2);
  add(Lh - Math.min(0.05, hd * 0.12), 0.89, yb + 0.07, hood - 0.07, 0);
  add(Lh, 0.82, yb + 0.12, hood - 0.15, 2);
  return { S, Lh, Wh, H, belt, hood, yb, zW, zFt, zR, zRt, zRb, deck, box, sed, trk };
}
export function buildHull(p, gb, opt = {}) {
  const lod = opt.lod || 0, G = hullGeom(p), { Lh, Wh, H, belt, hood, yb, zW, zFt, zR, zRt, zRb, box, sed, trk } = G;
  const paint = opt.paint ? { c: opt.paint, mat: 0 } : { c: [1, 1, 1], mat: 1 };
  const roofC = p.two ? { c: p.cat === 'kei' && /N-ONE/.test(p.name) ? [0.1, 0.1, 0.11] : [0.94, 0.94, 0.92] } : paint;
  const black = { c: [0.05, 0.05, 0.06] }, under = { c: [0.08, 0.08, 0.09] }, glass = { c: [0.12, 0.15, 0.19] };
  const tum = box ? 0.05 : p.cat === 'suv' ? 0.09 : 0.12;
  let secs = lod === 2 ? G.S.filter(s => s[4] >= 2) : lod ? G.S.filter(s => s[4]) : G.S;
  // v0.5 高ポリ化（近距離用 lod 0）：隣り合う断面の間に、少し膨らませた中間断面を入れて面の流れを滑らかにする
  if (lod === 0) { const out = []; for (let i = 0; i < secs.length; i++) { out.push(secs[i]); const a = secs[i], b = secs[i + 1]; if (b && b[0] - a[0] > 0.12) out.push([(a[0] + b[0]) / 2, Math.max(a[1], b[1]) * 0.997 + Math.min(a[1], b[1]) * 0.003 + (Math.abs(a[1] - b[1]) < 0.02 ? 0.004 : 0), (a[2] + b[2]) / 2, (a[3] + b[3]) / 2 + Math.abs(a[3] - b[3]) * 0.12, 0]); } secs = out; }
  const pts = secs.map(s => hullSecPts(s[1], s[2], belt, s[3], H, tum));
  const use = lod === 2 ? [1, 3, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const zB = zW - (zW - zRt) * (p.cat === 'sh' || p.cat === 'mv' || p.slide ? 0.36 : 0.45);
  const zC = box ? zRt + 0.1 : zRt + Math.min(0.32, (zFt - zRt) * 0.18);
  const band = (b, zm) => {
    if (b === 0) return under;
    if (b <= 4) return paint;
    if (zm > zW) return paint;
    if (zm > zFt) return glass;
    if (zm > zRt) {
      if (b >= 6) return roofC;
      if (Math.abs(zm - zB) < 0.06) return black;
      if (zm < zC) return box ? black : paint;
      return glass;
    }
    if (trk) return paint;
    if (zm > zRb) return b === 5 ? (box ? black : paint) : glass;
    return paint;
  };
  for (let i = 0; i < secs.length - 1; i++) {
    const z0 = secs[i][0], z1 = secs[i + 1][0], zm = (z0 + z1) / 2, A = pts[i], B = pts[i + 1], hint = [0, (yb + H) / 2, zm];
    for (let u = 0; u < use.length - 1; u++) {
      const a0 = use[u], a1 = use[u + 1], o = band(a0, zm);
      for (const s of [1, -1]) {
        // 近距離（lod 0）は断面の各辺を3分割し、外側へわずかに膨らませる（面取り・ボディ側面の丸み）
        const ns = lod === 0 && a0 > 0 ? 3 : 1, P = (Q, t) => { const fe = (Q === A && i === 0) || (Q === B && i + 1 === secs.length - 1) ? 0 : 1; const x = Q[a0][0] + (Q[a1][0] - Q[a0][0]) * t, y = Q[a0][1] + (Q[a1][1] - Q[a0][1]) * t, bl = Math.sin(Math.PI * t) * Math.hypot(Q[a1][0] - Q[a0][0], Q[a1][1] - Q[a0][1]) * 0.05 * fe; return [s * (x + bl * (a0 < 5 ? 1 : 0.5)), y + bl * (a0 >= 5 ? 0.6 : 0)]; }; // 前後の端の断面は膨らませない（端面とすき間ができないように）
        for (let k = 0; k < ns; k++) {
          const ta = k / ns, tb = (k + 1) / ns, pa = P(A, ta), pb = P(A, tb), qa = P(B, ta), qb = P(B, tb);
          const q0 = [pa[0], pa[1], z0], q1 = [pb[0], pb[1], z0], q2 = [qb[0], qb[1], z1], q3 = [qa[0], qa[1], z1];
          gb.tri(q0, q1, q2, o, [0, 0], [0, 0], [0, 0], hint); gb.tri(q0, q2, q3, o, [0, 0], [0, 0], [0, 0], hint);
        }
      }
    }
  }
  for (const [idx, z, sg] of [[0, secs[0][0], -1], [secs.length - 1, secs[secs.length - 1][0], 1]]) {
    const P = pts[idx], c = [0, (yb + P[P.length - 1][1]) / 2, z], hint = [0, c[1], z - sg];
    for (let u = 0; u < use.length - 1; u++) for (const s of [1, -1]) gb.tri(c, [s * P[use[u]][0], P[use[u]][1], z], [s * P[use[u + 1]][0], P[use[u + 1]][1], z], paint, [0, 0], [0, 0], [0, 0], hint);
  }
  const ZF = Lh + 0.004, frontTop = hood - 0.14, fb = yb + 0.12;
  const q = (x0, y0, x1, y1, z, o, nz = 1, uv) => gb.quadN([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, nz], o, uv);
  // ---- フロント ----
  const g = p.grille ?? 0.3, lt = p.light || 'std';
  const gw = Wh * (0.28 + g * 0.22), gTop = frontTop - 0.03, gBot = gTop - 0.07 - g * 0.17;
  q(-gw, gBot, gw, gTop, ZF, { c: g > 0.8 ? [0.62, 0.64, 0.68] : [0.08, 0.08, 0.09] });
  if (g > 0.8 && lod === 0) for (let y = gBot + 0.03; y < gTop - 0.01; y += 0.045) q(-gw + 0.02, y, gw - 0.02, y + 0.012, ZF + 0.003, { c: [0.15, 0.15, 0.16] });
  const head = { c: [1, 1, 0.93], mat: 2 };
  for (const s of [1, -1]) {
    if (lt === 'slim') { // 後方へ回り込む細長いライト
      const P = [[0.42, frontTop - 0.035, ZF + 0.002], [0.84, frontTop - 0.02, Lh - 0.03], [0.95, hood - 0.04, Lh - Math.min(0.12, (Lh - zW) * 0.3)], [0.5, hood - 0.055, Lh - 0.05]].map(v => [s * v[0] * Wh, v[1] + 0.008, v[2] + 0.006]);
      gb.tri(P[0], P[1], P[2], head, [0, 0], [0, 0], [0, 0], [0, 0.3, Lh - 1]); gb.tri(P[0], P[2], P[3], head, [0, 0], [0, 0], [0, 0], [0, 0.3, Lh - 1]);
    } else if (lt === 'round') {
      const cx = s * Wh * 0.66, cy = frontTop - 0.12, r = Math.min(0.1, (frontTop - fb) * 0.35), n = lod ? 6 : 10;
      for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2; gb.tri([cx, cy, ZF + 0.004], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, ZF + 0.004], [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, ZF + 0.004], head, [0, 0], [0, 0], [0, 0], [cx, cy, ZF - 1]); }
    } else {
      const x0 = s * Wh * 0.46, x1 = s * Wh * 0.86;
      q(Math.min(x0, x1), frontTop - 0.16, Math.max(x0, x1), frontTop - 0.02, ZF + 0.002, head);
    }
    if (lod < 2) { const x0 = s * Wh * 0.78, x1 = s * Wh * 0.9; q(Math.min(x0, x1), fb + 0.2, Math.max(x0, x1), fb + 0.25, ZF + 0.003, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 }); }
  }
  if (lod < 2) { // 下部開口・ナンバー
    gb.quadN([-Wh * 0.55, fb + 0.02, ZF], [Wh * 0.55, fb + 0.02, ZF], [Wh * 0.45, fb + 0.15, ZF], [-Wh * 0.45, fb + 0.15, ZF], [0, 0, 1], { c: [0.1, 0.1, 0.11] });
  }
  const plateL = p.plate === 'k' ? L.PLATE_K : L.PLATE_W;
  // ナンバー：共有メッシュは描画時に車両ごとの番号を選ぶ（mat 19）。焼き込み駐車車両はアトラスの1枚を直接参照
  const pu = opt.plateUV, PO = { c: [1, 1, 1], mat: pu ? 0 : 19, lay: pu ? pu[2] : plateL };
  const puv = flip => { const b = flip ? [[1, 1], [0, 1], [0, 0], [1, 0]] : [[0, 1], [1, 1], [1, 0], [0, 0]]; return pu ? b.map(([u, v]) => [pu[0] + u * 0.5, pu[1] + v * 0.25]) : b; };
  q(-0.165, fb + 0.02, 0.165, fb + 0.185, ZF + 0.008, PO, 1, puv(false));
  // ---- リア ----
  const ZR = (trk ? -Lh : secs[0][0]) - 0.004, rTop = trk ? 0 : pts[0][pts[0].length - 1][1];
  if (!trk) {
    const tail = { c: [0.82, 0.05, 0.06], mat: 4 };
    if (sed) { // 横長
      for (const s of [1, -1]) { const x0 = s * Wh * 0.42, x1 = s * Wh * 0.86; q(Math.min(x0, x1), rTop - 0.16, Math.max(x0, x1), rTop - 0.03, ZR, tail, -1); if (lod < 2) q(Math.min(x0, x1), rTop - 0.2, Math.max(x0, x1), rTop - 0.165, ZR - 0.002, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 }, -1); }
    } else { // 縦長（ハッチバック・箱型）
      const ty0 = Math.max(fb + 0.25, belt - (box ? 0.45 : 0.3)), ty1 = Math.min(rTop - 0.02, belt + (box ? 0.0 : -0.01));
      for (const s of [1, -1]) {
        const x0 = s * Wh * 0.66, x1 = s * Wh * 0.86;
        q(Math.min(x0, x1), ty0, Math.max(x0, x1), ty1, ZR, tail, -1);
        if (lod < 2) q(Math.min(x0, x1), ty0 + (ty1 - ty0) * 0.3, Math.max(x0, x1), ty0 + (ty1 - ty0) * 0.45, ZR - 0.002, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 }, -1);
      }
      if (box && lod === 0) for (const s of [1, -1]) { // 縦長ハイマウント風の上部ランプ
        const zz = zRb + (zRt - zRb) * 0.5;
        gb.box(s * Wh * 0.93 - 0.02, belt + 0.1, zz - 0.02, s * Wh * 0.93 + 0.02, H - 0.15, zz + 0.02, { c: [0.6, 0.05, 0.05], mat: 4 });
      }
    }
    q(-0.165, fb + 0.17, 0.165, fb + 0.335, ZR - 0.004, PO, -1, puv(true));
    if (lod < 2) for (const sg of [1, -1]) q(sg > 0 ? 0.2 : -0.3, fb + 0.1, sg > 0 ? 0.3 : -0.2, fb + 0.15, ZR - 0.005, { c: [0.95, 0.95, 0.95], mat: 20 }, -1); // 後退灯
    q(-Wh * 0.8, fb - 0.03, Wh * 0.8, fb + 0.07, ZR - 0.003, { c: [0.12, 0.12, 0.13] }, -1);
    if (lod === 0 && !sed) gb.box(-0.4, H - 0.03, zRt - 0.1, 0.4, H + 0.015, zRt + 0.02, paint); // ルーフスポイラー
  } else { // トラック荷台
    const bedY = p.r * 2 + 0.12;
    gb.box(-Wh, bedY - 0.12, -Lh, Wh, bedY, zR - 0.04, { c: [0.25, 0.25, 0.26] });
    if (lod < 2) gb.box(-Wh + 0.1, bedY - 0.38, -Lh + 0.2, Wh - 0.1, bedY - 0.12, zR - 0.3, black);
    if (p.body === 'tractor') { // トラクタ（けん引車）：荷台の代わりに第五輪（カプラー）と燃料タンク・エアタンク
      gb.cyl(0, bedY, -Lh + (zR + Lh) * 0.45, 0.62, 0.12, lod ? 8 : 16, { c: [0.15, 0.15, 0.16] });
      for (const sg of [1, -1]) gb.cylX(sg * (Wh - 0.25), bedY - 0.45, zR - 0.6, 0.28, 0.5, lod ? 6 : 12, { c: [0.75, 0.77, 0.8] });
      gb.box(-Wh * 0.5, bedY, zR - 0.35, Wh * 0.5, H - 0.4, zR - 0.15, { c: [0.2, 0.2, 0.2] }); // 背面のエアホース掛け
    } else {
    gb.box(-Wh, bedY, -Lh, Wh, bedY + 0.32, -Lh + 0.04, paint);
    gb.box(-Wh, bedY, -Lh, -Wh + 0.04, bedY + 0.32, zR - 0.06, paint);
    gb.box(Wh - 0.04, bedY, -Lh, Wh, bedY + 0.32, zR - 0.06, paint);
    gb.box(-Wh, bedY, zR - 0.1, Wh, H - 0.1, zR - 0.05, { c: [0.2, 0.2, 0.2] }); // 鳥居（キャブ保護枠）
    }
    for (const s of [1, -1]) q(s > 0 ? Wh - 0.25 : -Wh + 0.05, bedY - 0.32, s > 0 ? Wh - 0.05 : -Wh + 0.25, bedY - 0.14, -Lh - 0.004, { c: [0.82, 0.05, 0.06], mat: 4 }, -1);
    q(-0.165, bedY - 0.34, 0.165, bedY - 0.175, -Lh - 0.006, PO, -1, puv(true));
    // 荷台の種類（中・大型トラック）
    const bz1 = zR - 0.14;
    if (p.body === 'box') {
      gb.box(-Wh + 0.02, bedY, -Lh, Wh - 0.02, p.boxH, bz1, { c: [0.93, 0.93, 0.91], side: { lay: L.METAL, tw: 2.4, th: p.boxH } });
      if (lod < 2) { q(-0.01, bedY + 0.1, 0.01, p.boxH - 0.1, -Lh - 0.005, black, -1); for (const sg of [1, -1]) q(sg * Wh * 0.5 - 0.02, bedY + 0.3, sg * Wh * 0.5 + 0.02, p.boxH - 0.3, -Lh - 0.005, { c: [0.6, 0.6, 0.6] }, -1); }
    } else if (p.body === 'tank') {
      const rr = (p.boxH - bedY) / 2, cy = bedY + rr, n = lod === 2 ? 6 : 12, tc = { c: [0.82, 0.84, 0.86] };
      for (let k = 0; k < n; k++) {
        const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, P = (a, z) => [Math.cos(a) * Wh * 0.95, cy + Math.sin(a) * rr, z];
        gb.tri(P(a0, -Lh + 0.1), P(a1, -Lh + 0.1), P(a1, bz1), tc, [0, 0], [0, 0], [0, 0], [0, cy, (bz1 - Lh) / 2]); gb.tri(P(a0, -Lh + 0.1), P(a1, bz1), P(a0, bz1), tc, [0, 0], [0, 0], [0, 0], [0, cy, (bz1 - Lh) / 2]);
        for (const z of [-Lh + 0.1, bz1]) gb.tri([0, cy, z], P(a0, z), P(a1, z), tc, [0, 0], [0, 0], [0, 0], [0, cy, z + (z < 0 ? 1 : -1)]);
      }
      if (lod < 2) gb.box(-0.3, p.boxH, -Lh + 1, 0.3, p.boxH + 0.12, bz1 - 1, { c: [0.6, 0.6, 0.6] });
    } else if (p.body === 'dump') {
      const dc = { c: [0.4, 0.4, 0.42] }, top = bedY + 0.95;
      gb.box(-Wh, bedY, -Lh + 0.1, -Wh + 0.08, top, bz1, dc); gb.box(Wh - 0.08, bedY, -Lh + 0.1, Wh, top, bz1, dc);
      gb.box(-Wh, bedY, -Lh + 0.1, Wh, top, -Lh + 0.18, dc); gb.box(-Wh, bedY, bz1 - 0.08, Wh, top + 0.3, bz1, dc);
      if (lod < 2) gb.box(-Wh + 0.1, bedY, -Lh + 0.2, Wh - 0.1, bedY + 0.55, bz1 - 0.1, { c: [0.55, 0.45, 0.35] }); // 土砂
    }
  }
  // ---- 側面：ホイールアーチ・ドア・ミラー・ルーフレール ----
  const zf = Lh - (p.L - p.wb) / 2 + (trk ? 0.25 : 0.05), zr = zf - p.wb, r = p.r;
  const axles = p.axles === 3 ? [zf, zr + 0.65, zr - 0.65] : [zf, zr];
  const sideX = Wh + 0.003;
  for (const z of axles) for (const s of [1, -1]) {
    const ra = r + 0.055, n = lod === 2 ? 4 : lod ? 6 : 14; // ホイールアーチの丸み
    for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n; gb.tri([s * sideX, r, z], [s * sideX, r + Math.sin(a0) * ra, z + Math.cos(a0) * ra], [s * sideX, r + Math.sin(a1) * ra, z + Math.cos(a1) * ra], black, [0, 0], [0, 0], [0, 0], [0, r, z]); }
    gb.quadN([s * sideX, 0.1, z - ra], [s * sideX, 0.1, z + ra], [s * sideX, r, z + ra], [s * sideX, r, z - ra], [s, 0, 0], black);
  }
  if (lod === 0) {
    for (const s of [1, -1]) {
      const x = s * (Wh + 0.004), ln = (z, y0, y1) => gb.quadN([x, y0, z - 0.006], [x, y0, z + 0.006], [x, y1, z + 0.006], [x, y1, z - 0.006], [s, 0, 0], black);
      ln(zW - 0.04, yb + 0.25, belt);
      if (!trk) { ln(zB, yb + 0.1, belt); ln(p.slide ? zC + 0.05 : Math.max(zr + r + 0.1, zC - 0.05), yb + 0.3, belt); }
      if (p.slide && !trk) gb.quadN([x, belt - 0.07, zB], [x, belt - 0.07, zC], [x, belt - 0.055, zC], [x, belt - 0.055, zB], [s, 0, 0], black);
      for (const z of trk ? [zW - 0.4] : [zW - 0.45, zB - 0.4]) gb.box(Math.min(x, x + s * 0.02), belt - 0.13, z - 0.06, Math.max(x, x + s * 0.02), belt - 0.1, z + 0.06, { c: [0.25, 0.25, 0.27] });
      gb.box(Math.min(s * Wh, s * (Wh + 0.13)), belt + 0.03, zW - 0.13, Math.max(s * Wh, s * (Wh + 0.13)), belt + 0.14, zW - 0.04, paint);
      gb.box(Math.min(s * Wh, s * (Wh + 0.13)), belt + 0.035, zW - 0.135, Math.max(s * Wh, s * (Wh + 0.13)), belt + 0.135, zW - 0.13, { c: [0.55, 0.62, 0.7] });
    }
  }
  if (p.rails) for (const s of [1, -1]) gb.box(s * Wh * 0.62 - 0.025, H, zRt + 0.15, s * Wh * 0.62 + 0.025, H + 0.06, zFt - 0.12, { c: [0.15, 0.15, 0.15] });
  // ---- 車輪 ----
  const alloy = p.grille > 0.8 || p.cat === 'suv' || p.cat === 'sed' || /カスタム|ハスラー|タフト/.test(p.name);
  for (const z of axles) for (const s of [1, -1]) hullWheel(gb, s * (Wh - 0.075), r, z, r, s, lod, alloy);
  gb.flat(-Wh + 0.1, -Lh + 0.2, Wh - 0.1, Lh - 0.2, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 }); // 床下の暗がり（車体の外へははみ出さない：修正97-3）
  return G;
}
function hullWheel(gb, x, y, z, r, side, lod, alloy) {
  const w = 0.16, seg = lod === 2 ? 6 : lod ? 12 : 20; // タイヤを円らしく
  gb.cylX(x, y, z, r, w, seg, { c: TIRE }, lod === 0, { c: TIRE });
  if (lod === 2) return;
  const fx = x + side * (w / 2 + 0.003), rim = alloy ? [0.78, 0.79, 0.81] : [0.55, 0.56, 0.58];
  gb.cylX(fx, y, z, r * 0.66, 0.006, seg, { c: alloy ? [0.12, 0.12, 0.13] : rim }, true);
  if (lod === 0) {
    if (alloy) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gb.beam([fx + side * 0.004, y + Math.cos(a) * 0.04, z + Math.sin(a) * 0.04], [fx + side * 0.004, y + Math.cos(a) * r * 0.63, z + Math.sin(a) * r * 0.63], 0.018, { c: rim }); }
    gb.cylX(fx + side * 0.005, y, z, 0.05, 0.008, 6, { c: alloy ? rim : [0.7, 0.7, 0.72] }, true);
  }
}

// 車体を GB に出力。opt: {paint: rgb|null, lod: 0|1, player: bool, glass: GB(透明ガラス用), noWheels}
export function buildCar(p, gb, opt = {}) {
  const lod = opt.lod || 0;
  const Lh = p.L / 2, Wh = p.W / 2, r = p.r, yb = r * 0.6, belt = p.belt, H = p.H;
  const paint = opt.paint ? { c: opt.paint, mat: 0 } : { c: [1, 1, 1], mat: 1 };
  const dark = { c: DARK }, zW = Lh - p.ws, zFt = Lh - p.wsT;
  const truck = p.rear === 'truck', cabR = truck ? Lh - p.cab : -Lh;
  const zRb = truck ? cabR + 0.03 : -Lh + p.rgb, zRt = truck ? cabR + 0.08 : -Lh + p.rg;
  // 下部ボディ
  const rearTop = p.rear === 'sedan' ? belt - 0.02 : belt;
  const lower = [[cabR + (truck ? 0 : 0.1), yb], [cabR, yb + 0.14], [cabR + 0.03, rearTop], [zW, belt + 0.02], [Lh - 0.16, p.hood], [Lh, p.hood - 0.16], [Lh, yb + 0.16], [Lh - 0.12, yb]];
  gb.loft(lower, () => Wh, paint, opt.player ? { stripO: i => i === 2 ? null : paint } : {});
  // キャビン（ガラス）
  const tum = (p.rear === 'box' ? 0.09 : 0.13);
  const hwG = y => Wh - 0.05 - Math.max(0, (y - belt) / (H - belt)) * tum;
  const gh = [[zRb, belt], [zRt, H - 0.05], [zFt, H - 0.05], [zW, belt + 0.02]];
  if (opt.player) {
    opt.glass.loft(gh, y => hwG(y) + 0.002, { c: [0.3, 0.36, 0.42] });
    // ピラー
    const pil = (z0, y0, z1, y1, t) => { for (const s of [1, -1]) gb.beam([s * (hwG(y0) - t * 0.7), y0, z0], [s * (hwG(y1) - t * 0.7), y1, z1], t, paint); };
    pil(zW, belt + 0.02, zFt, H - 0.05, 0.035); // Aピラー
    pil(zRb + 0.04, belt, zRt + 0.04, H - 0.05, 0.05); // Cピラー
    const zB = (zW + zRb) / 2 - 0.05; pil(zB, belt, zB - 0.02, H - 0.05, 0.04); // Bピラー
    // ベルトライン下の内張り
  } else {
    gb.loft(gh, hwG, { c: GLASS });
  }
  // ルーフ
  const roofC = p.two ? { c: [0.93, 0.93, 0.9] } : paint;
  gb.loft([[zRt - 0.02, H - 0.06], [zRt + 0.03, H], [zFt - 0.03, H], [zFt + 0.02, H - 0.06]], () => hwG(H) + 0.012, roofC);
  if (p.rails) for (const s of [1, -1]) gb.box(s * (hwG(H) - 0.08) - 0.025, H, zRt + 0.1, s * (hwG(H) - 0.08) + 0.025, H + 0.06, zFt - 0.1, { c: [0.15, 0.15, 0.15] });
  // トラック荷台
  if (truck) {
    const bedY = r * 2 + 0.12;
    gb.box(-Wh, bedY - 0.12, -Lh, Wh, bedY, cabR - 0.05, { c: [0.25, 0.25, 0.26] });
    gb.box(-Wh, bedY - 0.35, -Lh + 0.2, Wh, bedY - 0.12, cabR - 0.3, dark);
    const gc = paint;
    gb.box(-Wh, bedY, -Lh, Wh, bedY + 0.32, -Lh + 0.04, gc);
    gb.box(-Wh, bedY, -Lh, -Wh + 0.04, bedY + 0.32, cabR - 0.06, gc);
    gb.box(Wh - 0.04, bedY, -Lh, Wh, bedY + 0.32, cabR - 0.06, gc);
    gb.box(-Wh, bedY, cabR - 0.1, Wh, bedY + 0.45, cabR - 0.05, { c: [0.2, 0.2, 0.2] });
  }
  // フロント：グリル・ライト・バンパー
  const g = p.grille ?? 0.3;
  const gw = Wh * (0.45 + g * 0.35), gh2 = 0.08 + g * 0.16;
  gb.box(-gw, p.hood - 0.16 - gh2, Lh - 0.03, gw, p.hood - 0.15, Lh + 0.012, { c: g > 0.8 ? [0.22, 0.22, 0.24] : DARK });
  if (!lod) gb.box(-Wh * 0.5, yb + 0.05, Lh - 0.03, Wh * 0.5, yb + 0.14, Lh + 0.012, dark); // 下部開口
  const lt = p.light || 'std';
  const lw = lt === 'round' ? 0.2 : lt === 'slim' ? 0.36 : 0.3, lhgt = lt === 'slim' ? 0.1 : lt === 'round' ? 0.17 : 0.15;
  const lx0 = Wh - 0.05;
  for (const s of [1, -1]) {
    const xa = s * lx0, xb = s * (lx0 - lw);
    gb.box(Math.min(xa, xb), p.hood - 0.15 - lhgt, Lh - 0.06, Math.max(xa, xb), p.hood - 0.15, Lh + 0.015, { c: [1, 1, 0.92], mat: 2 });
    // ウインカー（前）
    if (!lod) gb.box(Math.min(s * (Wh - 0.02), s * (Wh - 0.1)), p.hood - 0.32, Lh - 0.08, Math.max(s * (Wh - 0.02), s * (Wh - 0.1)), p.hood - 0.26, Lh + 0.013, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 });
  }
  // ナンバー
  const plateL = p.plate === 'k' ? L.PLATE_K : L.PLATE_W;
  gb.quadN([-0.165, yb + 0.16, Lh + 0.02], [0.165, yb + 0.16, Lh + 0.02], [0.165, yb + 0.325, Lh + 0.02], [-0.165, yb + 0.325, Lh + 0.02], [0, 0, 1], { c: [1, 1, 1], lay: plateL });
  // リア
  const rz = truck ? -Lh : -Lh;
  const tTop = truck ? r * 2 + 0.05 : belt - 0.02, tBot = truck ? r * 2 - 0.15 : belt - 0.3;
  for (const s of [1, -1]) {
    const xa = s * (Wh - 0.02), xb = s * (Wh - 0.2);
    gb.box(Math.min(xa, xb), tBot, rz - 0.015, Math.max(xa, xb), tTop, rz + 0.03, { c: [0.8, 0.05, 0.05], mat: 4 });
    if (!lod) gb.box(Math.min(xa, xb), tBot - 0.08, rz - 0.016, Math.max(xa, xb), tBot - 0.01, rz + 0.03, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 });
  }
  const rpY = truck ? r * 2 - 0.25 : yb + 0.3;
  gb.quadN([-0.165, rpY, rz - 0.02], [0.165, rpY, rz - 0.02], [0.165, rpY + 0.165, rz - 0.02], [-0.165, rpY + 0.165, rz - 0.02], [0, 0, -1], { c: [1, 1, 1], lay: plateL }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  gb.box(-Wh + 0.05, yb, rz - 0.03, Wh - 0.05, yb + 0.12, rz + 0.05, dark);
  // ミラー
  if (!lod) for (const s of [1, -1]) {
    const xa = s * Wh, xb = s * (Wh + 0.12);
    gb.box(Math.min(xa, xb), belt + 0.04, zW - 0.12, Math.max(xa, xb), belt + 0.16, zW - 0.02, paint);
  }
  // ドアの線・ホイールハウス
  if (lod === 0) {
    const ln = (z, y0, y1) => { for (const s of [1, -1]) gb.quadN([s * (Wh + 0.004), y0, z - 0.008], [s * (Wh + 0.004), y0, z + 0.008], [s * (Wh + 0.004), y1, z + 0.008], [s * (Wh + 0.004), y1, z - 0.008], [s, 0, 0], dark); };
    const df = zW - 0.04, dm = (zW + zRb) / 2 - 0.05;
    if (!truck) { ln(df, yb + 0.12, belt); ln(dm, yb + 0.1, belt); ln(zRb + 0.15, yb + 0.12, belt); }
    if (p.slide) for (const s of [1, -1]) gb.quadN([s * (Wh + 0.004), belt - 0.06, dm], [s * (Wh + 0.004), belt - 0.06, zRb + 0.1], [s * (Wh + 0.004), belt - 0.045, zRb + 0.1], [s * (Wh + 0.004), belt - 0.045, dm], [s, 0, 0], dark);
  }
  const zf = Lh - (p.L - p.wb) / 2 + (truck ? 0.25 : 0.05), zr = zf - p.wb;
  p._zf = zf; p._zr = zr;
  for (const z of [zf, zr]) for (const s of [1, -1]) {
    gb.quadN([s * (Wh + 0.003), 0.02, z - r - 0.06], [s * (Wh + 0.003), 0.02, z + r + 0.06], [s * (Wh + 0.003), r * 2 + 0.05, z + r + 0.06], [s * (Wh + 0.003), r * 2 + 0.05, z - r - 0.06], [s, 0, 0], { c: [0.03, 0.03, 0.03] });
  }
  if (!opt.noWheels) for (const z of [zf, zr]) for (const s of [1, -1]) wheel(gb, s * (Wh - 0.08), r, z, r, lod, s, p);
  // 影（ブロブ）
  gb.flat(-Wh + 0.1, -Lh + 0.2, Wh - 0.1, Lh - 0.2, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 }); // 床下の暗がり（車体の外へははみ出さない：修正97-3）
}

export function wheel(gb, x, y, z, r, lod, side, p) {
  const w = 0.17, seg = lod ? 6 : 12;
  if (lod) { gb.cylX(x, y, z, r, w, seg, { c: TIRE }, true, { c: [0.32, 0.32, 0.34] }); return; } // 遠景でもタイヤの側面（ふた）を描いて中空の筒に見えないように
  const hub = p && (p.grille > 0.8 || p.cat === 'suv') ? [0.75, 0.76, 0.78] : [0.62, 0.63, 0.65];
  gb.cylX(x, y, z, r, w, seg, { c: TIRE }, true, { c: TIRE });
  gb.cylX(x + side * (w / 2 + 0.004), y, z, r * 0.62, 0.01, seg, { c: hub }, true);
  if (!lod) for (let i = 0; i < 4; i++) { // スポーク表現
    const a = i / 4 * Math.PI * 2;
    gb.cbox(x + side * (w / 2 + 0.012), y + Math.cos(a) * r * 0.3, z + Math.sin(a) * r * 0.3, 0.01, 0.07, 0.07, { c: [0.25, 0.25, 0.27] });
  }
}


// ===== ミライース（LA350S型を参考）：断面を前後方向につないだローポリ車体 =====
// 断面：[z, 半幅, 下端, ベルトライン, 上端]
// v0.9.4 三面図（goal-mira.jpg）の実測に合わせて作り直し：
//  ・厚く直立したノーズ → 短く緩やかに下がるボンネット → 寝たフロントガラス（下端 z≈0.97）
//  ・ルーフは後ろまでほぼ水平（最高点は鼻先から約60%）、リアガラスは寝かせ気味でその下は立てる
//  ・ベルトラインはリアドア後端で跳ね上がり、太いCピラーにつながる。キャビンは正面から見て台形に窄まる
//  ・ベルトが上端より高い断面はボンネット（窓なし）
const MIRA_SEC = [
  [-1.6975, 0.64, 0.27, 0.96, 0.95], [-1.691, 0.688, 0.248, 0.964, 1.043], [-1.678, 0.70, 0.232, 0.968, 1.097], [-1.645, 0.718, 0.22, 0.978, 1.152],
  [-1.615, 0.727, 0.205, 0.99, 1.201], [-1.55, 0.733, 0.185, 1.01, 1.309], [-1.48, 0.736, 0.176, 1.035, 1.421], [-1.45, 0.737, 0.173, 1.045, 1.441], [-1.40, 0.7375, 0.17, 1.07, 1.449],
  [-1.31, 0.7375, 0.17, 1.14, 1.456], [-1.215, 0.7375, 0.17, 1.197, 1.46], [-1.15, 0.7375, 0.17, 1.112, 1.466], [-1.08, 0.7375, 0.17, 1.048, 1.472],
  [-0.97, 0.7375, 0.17, 1.014, 1.482], [-0.945, 0.7375, 0.17, 1.01, 1.484], [-0.65, 0.7375, 0.17, 0.992, 1.496], [-0.39, 0.7375, 0.17, 0.98, 1.50],
  [-0.25, 0.7375, 0.17, 0.973, 1.499], [-0.05, 0.7375, 0.17, 0.963, 1.492], [0.12, 0.7375, 0.17, 0.955, 1.473], [0.30, 0.736, 0.17, 0.944, 1.405],
  [0.48, 0.735, 0.172, 0.934, 1.308], [0.64, 0.733, 0.175, 0.926, 1.215], [0.80, 0.731, 0.178, 0.918, 1.12], [0.93, 0.729, 0.182, 0.915, 1.038],
  [0.97, 0.728, 0.184, 0.958, 1.017], [1.05, 0.727, 0.186, 1.05, 0.99], [1.25, 0.722, 0.19, 1.05, 0.94], [1.40, 0.712, 0.194, 1.05, 0.895],
  [1.52, 0.698, 0.198, 1.05, 0.848], [1.60, 0.682, 0.202, 1.05, 0.808], [1.645, 0.668, 0.204, 1.05, 0.778], [1.670, 0.656, 0.207, 1.05, 0.748],
  [1.684, 0.646, 0.209, 1.05, 0.705], [1.692, 0.636, 0.211, 1.05, 0.62], [1.6975, 0.615, 0.215, 1.05, 0.46]
];
// リアガラスの面（上面の帯）の外端の半幅（z → x）。下ほど広い台形にする
const MIRA_RGW = [[-1.6975, 0.575], [-1.678, 0.578], [-1.55, 0.528], [-1.46, 0.486], [-1.40, 0.47]];
// サイドウインドウ上端の高さ（z → y）。後端は下がってベルトの跳ね上がりと出会う
const MIRA_WIN = [[-1.6975, 0.955], [-1.62, 1.045], [-1.55, 1.12], [-1.47, 1.23], [-1.40, 1.30], [-1.31, 1.30], [-1.215, 1.225], [-1.16, 1.29], [-1.08, 1.34], [-0.945, 1.37], [-0.6, 1.39], [-0.1, 1.388], [0.12, 1.372], [0.30, 1.318], [0.48, 1.225], [0.64, 1.13], [0.80, 1.04], [0.93, 0.96], [1.05, 0.94]];
const MIRA_SHOULDER = [[-1.70, 0.945], [-1.47, 0.955], [-1.0, 0.935], [-0.2, 0.895], [0.75, 0.848], [1.3, 0.838]];
const interp = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * (x - a) / (c - a); } return T[T.length - 1][1]; };
// キャビン側面の傾き（高さ → 半幅）と、フロントガラスの半幅（上端の高さ → 半幅。下が広く上が狭い）
const MIRA_SIDE = y => 0.69 - (y - 0.975) * 0.43;
const MIRA_WSW = top => 0.585 - (top - 1.04) * 0.34;
function miraSection([z, hw, yb, belt, top]) {
  const t = clamp((top - belt) / (1.5 - belt), 0, 1);
  const cl = 0.70 + clamp((1.45 - z) / 3.1, 0, 1) * 0.16; // キャラクターライン（前から後ろへ上がる）
  const p4y = Math.min(interp(MIRA_SHOULDER, z), belt - 0.035, top - 0.045), p3y = Math.min(cl, p4y - 0.05), p2y = Math.min(yb + 0.17, p3y - 0.05);
  const P = [[0, yb], [hw * 0.92, yb], [hw * 0.99, p2y], [hw, p3y], [hw * 0.975, p4y], [hw * (0.935 - 0.55 * Math.max(0, Math.min(belt, top - 0.008) - 0.975)), Math.min(belt, top - 0.008)]];
  if (top <= belt + 0.001) { // ボンネット：カウル側は広く、先端側ほど中央の面を狭くする
    const k = clamp((z - 1.0) / 0.4, 0, 1);
    P[5] = [hw * (0.93 + 0.01 * k), top - 0.03];
    P.push([hw * (0.87 - 0.07 * k), top - 0.008], [hw * (0.78 - 0.30 * k), top + 0.004], [0, top + 0.008]);
  } else { // キャビン：上へ向かって台形に窄める
    const wy = clamp(interp(MIRA_WIN, z), P[5][1] + 0.008, top - 0.014);
    const x7r = hw * (0.84 - 0.22 * t), y6 = Math.max(wy, P[5][1] + 0.004), kw = clamp((z - 0.02) / 0.25, 0, 1), x7 = z < -1.40 ? interp(MIRA_RGW, z) : x7r + (Math.min(MIRA_WSW(top), hw * 0.9) - x7r) * kw /* 前はフロントガラスの半幅 */, q = clamp((y6 - P[5][1]) / Math.max(0.01, top - 0.008 - P[5][1]), 0, 1);
    // 窓上端の点はベルトと屋根の肩を結ぶ直線のわずかに内側（正面から見てAピラー・窓が内側へ倒れる台形。外へ膨らませない）
    // 前半分は側面を前後で共通の傾きの面 MIRA_SIDE に載せる（後ろのサイドガラスがAピラーの外へはみ出して見えないように）
    const x6a = P[5][0] + (x7 - P[5][0]) * q * (1.04 - 0.04 * q) * Math.min(1, t * 2.5), x6b = Math.max(x7 + 0.006, Math.min(P[5][0] - 0.002, MIRA_SIDE(y6))), kf = clamp((z + 0.45) / 0.4, 0, 1);
    P.push([x6a + (x6b - x6a) * kf, y6], [x7, top - 0.008], [0, top]);
  }
  return P;
}
// b：輪郭の帯（0=床下 … 7=上面の中央側）、f：帯の中の位置（0=外側の端）
function miraBand(b, zm, f = 0.5) {
  if (b === 0) return 'under';
  if (b <= 4) return 'paint';
  if (zm < -1.687) return 'paint';
  if (zm < -1.40) return b === 7 && zm < -1.479 ? 'glass' : 'paint'; // リアガラス（細い黒縁は上に重ねて貼る。両脇はDピラー）
  if (zm < -1.215) return 'paint'; // 太いCピラー
  if (zm < 0.64) {
    if (b === 5) return zm > -0.39 && zm < -0.25 ? 'paint' : zm > -0.97 && zm < -0.945 ? 'black' : 'glass'; // サイドウインドウ（Bピラーはボディ色、後ろの小窓の仕切りは黒）
    return (b === 7 && zm > 0.22) || (b === 6 && zm > 0.30 && f >= 0.5) ? 'glass' : 'paint'; // 外側半分がボディ色のAピラー（内側半分はガラス＝運転席からの前方視界を確保）
  }
  if (zm < 0.97) return b === 7 || (b === 6 && zm < 0.93 && f >= 0.5) ? 'glass' : b === 5 && zm < 0.93 ? 'black' : 'paint'; // フロントガラス・Aピラー・黒い三角部
  return 'paint';
}
// 修正101：車体の頂点法線を、同じ位置を共有し向きの近い面どうしで平均する（光の当たり方で面のカクつきが目立たないように）
function smoothNormals(gb, i0 = 0, i1 = gb.a.length, cosT = 0.8) {
  const a = gb.a, V = 13, key = i => Math.round(a[i] * 500) + ',' + Math.round(a[i + 1] * 500) + ',' + Math.round(a[i + 2] * 500), map = new Map(), fn = [];
  for (let i = i0; i < i1; i += V * 3) { const ax = a[i], ay = a[i + 1], az = a[i + 2], ux = a[i + V] - ax, uy = a[i + V + 1] - ay, uz = a[i + V + 2] - az, vx = a[i + 2 * V] - ax, vy = a[i + 2 * V + 1] - ay, vz = a[i + 2 * V + 2] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * a[i + 3] + ny * a[i + 4] + nz * a[i + 5] < 0) { nx = -nx; ny = -ny; nz = -nz; } // 元の法線（hint で外向きにしたもの）と同じ側
    for (let k = 0; k < 3; k++) { const j = i + k * V; fn[j] = [nx, ny, nz, l]; const kk = key(j); let g = map.get(kk); if (!g) map.set(kk, g = []); g.push(j); } }
  const out = new Map();
  for (const [, g] of map) for (const j of g) { const f = fn[j]; let sx = 0, sy = 0, sz = 0; for (const q of g) { const h = fn[q]; if (h[0] * f[0] + h[1] * f[1] + h[2] * f[2] > cosT && a[q + 6] === a[j + 6] && a[q + 7] === a[j + 7]) { sx += h[0] * h[3]; sy += h[1] * h[3]; sz += h[2] * h[3]; } } const l = Math.hypot(sx, sy, sz) || 1; out.set(j, [sx / l, sy / l, sz / l]); }
  for (const [j, n] of out) { a[j + 3] = n[0]; a[j + 4] = n[1]; a[j + 5] = n[2]; }
}
// 正面の中央張り出し・両端後退：z>1.45 の外板全体をなめらかに後ろへ反らせる（z の順序は崩れない）
const frontBow = x => 0.055 * Math.pow(Math.abs(x) / 0.65, 2);
const bowRamp = z => { const k = clamp((z - 1.45) / 0.2475, 0, 1); return k * k * (2 - k) * k + (1 - k) * k * k; };
const warpZ = (x, z) => z - frontBow(x) * bowRamp(z);
// 描いている外板（断面列 rows）への問い合わせ。付属部品はすべてこれで表面に載せる
function miraSurface(rows) {
  const RN = rows.length;
  const at = z => { let lo = 0, hi = RN - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].z <= z) lo = m; else hi = m; }
    const A = rows[lo].P, B = rows[hi].P, t = clamp((z - rows[lo].z) / ((rows[hi].z - rows[lo].z) || 1), 0, 1);
    return A.map((a, i) => [a[0] + (B[i][0] - a[0]) * t, a[1] + (B[i][1] - a[1]) * t]); };
  const inside = (x, y, zw) => { // 外板の内側か（zw は反らせた後の座標）
    let z = zw; for (let k = 0; k < 5; k++) z = zw + frontBow(x) * bowRamp(z);
    if (z < rows[0].z || z > rows[RN - 1].z) return false;
    const P = at(z), ax = Math.abs(x); let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && ax < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
    return c;
  };
  const ray = (x, y, from, dir) => { let out = from, z = from; while (!inside(x, y, z)) { out = z; z += dir * 0.012; if (Math.abs(z - from) > 1.6) return from; } for (let k = 0; k < 14; k++) { const m = (out + z) / 2; if (inside(x, y, m)) z = m; else out = m; } return out; };
  return {
    inside,
    frontZ: (x, y) => ray(x, y, 1.712, -1),
    rearZ: (x, y) => ray(x, y, -1.712, 1),
    sideX: (y, z) => { const P = at(z); let x = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[1] - y) * (b[1] - y) <= 0) x = Math.max(x, Math.abs(b[1] - a[1]) < 1e-6 ? Math.max(a[0], b[0]) : a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return x; },
    topY: (x, z) => { const P = at(z), ax = Math.abs(x); let y = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[0] - ax) * (b[0] - ax) <= 0 && Math.abs(b[0] - a[0]) > 1e-6) y = Math.max(y, a[1] + (b[1] - a[1]) * (ax - a[0]) / (b[0] - a[0])); } return y; }
  };
}
// 2次元の多角形を細かい三角形に分け、map で外板の表面へ写して貼る（maxL：分割後の辺の最大長）
function surfPatch(gb, poly, map, o, hint, maxL = 0.065) {
  const i0 = gb.a.length; maxL *= gb.patchK || 1;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let area = 0; for (let i = 1; i < poly.length - 1; i++) area += cross(poly[0], poly[i], poly[i + 1]);
  const V = area < 0 ? [...poly].reverse() : [...poly];
  const emit = (a, b, c, depth) => {
    const E = [[a, b, c], [b, c, a], [c, a, b]].map(e => [Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]), e]).sort((p, q) => q[0] - p[0])[0];
    if (E[0] > maxL && depth < 14) { const [p, q, r] = E[1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; emit(p, m, r, depth + 1); emit(m, q, r, depth + 1); return; }
    gb.tri(map(a[0], a[1]), map(b[0], b[1]), map(c[0], c[1]), o, [0, 0], [0, 0], [0, 0], hint);
  };
  let guard = 0;
  while (V.length > 3 && guard++ < 200) { // 耳切り法（凹んだ多角形にも対応）
    let cut = false;
    for (let i = 0; i < V.length && !cut; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cross(a, b, c) <= 1e-9) continue;
      if (V.some(p => p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0)) continue;
      emit(a, b, c, 0); V.splice(i, 1); cut = true;
    }
    if (!cut) break;
  }
  if (V.length === 3) emit(V[0], V[1], V[2], 0);
  smoothNormals(gb, i0, gb.a.length, 0.8); // 分割した三角形ごとの陰影のむらを消す
}
// 折れ線を幅 w の帯にする（2次元）
function ribbon(gb, pts, w, map, o, hint) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; surfPatch(gb, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], map, o, hint); } }
const ellipse = (cx, cy, rx, ry, n = 20) => Array.from({ length: n }, (_, k) => [cx + Math.cos(k / n * Math.PI * 2) * rx, cy + Math.sin(k / n * Math.PI * 2) * ry]);
// 回り込み写像：高さ y ごとに、軸 (ax, y, az) から水平に角度 θ（0 が前(dir=1)／後ろ(dir=-1)向き、+ が左側面側）へ出た
// レイが外板を抜ける点の表。u は横方向の弧長（中央の面では x にほぼ一致し、角を回って側面へ続く）。右半分は x を反転して使う
function miraWrap(inside, AX, AZ, dir, Y0, NY) {
  const DY = 0.01, T0 = -0.55, DT = 0.015, NT = 140, tab = [];
  for (let iy = 0; iy < NY; iy++) {
    const y = Y0 + iy * DY, row = []; let u = 0, prev = null;
    for (let it = 0; it < NT; it++) {
      const th = T0 + it * DT, dx = Math.sin(th), dz = dir * Math.cos(th); let a = 0, b = 0.02;
      while (b < 1.2 && inside(AX + dx * b, y, AZ + dz * b)) { a = b; b += 0.02; }
      for (let k = 0; k < 16; k++) { const m = (a + b) / 2; if (inside(AX + dx * m, y, AZ + dz * m)) a = m; else b = m; }
      const p = [AX + dx * a, y, AZ + dz * a];
      u = prev ? u + Math.hypot(p[0] - prev[0], p[2] - prev[2]) : p[0]; prev = p; row.push([u, p]);
    }
    tab.push(row);
  }
  const rowAt = (row, u) => { let lo = 0, hi = row.length - 1; if (u <= row[0][0]) hi = 1; else if (u >= row[hi][0]) lo = hi - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (row[m][0] <= u) lo = m; else hi = m; }
    const A = row[lo], B = row[hi], t = (u - A[0]) / ((B[0] - A[0]) || 1); return [A[1][0] + (B[1][0] - A[1][0]) * t, A[1][2] + (B[1][2] - A[1][2]) * t]; };
  const S = (u, y) => { const f = clamp((y - Y0) / DY, 0, NY - 1.001), i = Math.floor(f), t = f - i, a = rowAt(tab[i], u), b = rowAt(tab[i + 1], u); return [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]; };
  const N = (u, y) => { const e = 0.004, a = S(u + e, y), b = S(u - e, y), c = S(u, y + e), d = S(u, y - e), pu = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], py = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [pu[1] * py[2] - pu[2] * py[1], pu[2] * py[0] - pu[0] * py[2], pu[0] * py[1] - pu[1] * py[0]]; const p = S(u, y); if (n[0] * (p[0] - AX) + n[2] * (p[2] - AZ) < 0) n = n.map(v => -v); const l = Math.hypot(...n) || 1; return n.map(v => v / l); };
  return { S, N, AX, AZ };
}
// 修正123：ヘッドライトを車体表面に「載せる」造形に作り直し（自車・NPC共通）
//  旧版は平らなファン（扇形の三角形）を正面の折れ線 ZS(y) の手前に貼り、回り込み部は別体の板だったため、
//  曲面の車体と交差して食い込んだり浮いたりし、輪郭の直線区間と面の折れでシャープに見えていた。
//  新版：① 車体の断面列（rows：実際に描いている外板と同じ多角形）から、水平方向のレイキャストで外板の表面を求めて表にする。
//        ② ライトの輪郭は「表面に沿った横方向の弧長 u（車体中心からの距離）×高さ y」の2次元で設計した多角形（角を丸めた閉じた輪郭）。
//        ③ 輪郭と内部の同心リングを表面へ写像し、表面の法線方向に数mm浮かせる（中央ほど高いドーム）。縁には外板の内側まで下がる
//           スカートを付けるので、外板との隙間・交差が出ない。法線は写像の偏微分から求めた滑らかな頂点法線（面の折れなし）。
//        ④ 内部のプロジェクター・ハイビーム・ウインカーも同じ写像で表面に沿わせ、明暗差を小さくする。
function buildMiraHeadlights(gb, rows) {
  // ① 表面の表（miraWrap：軸 (0.2, y, 1.3) から前向き）
  const { S, N, AX, AZ } = miraWrap(miraSurface(rows).inside, 0.2, 1.3, 1, 0.6, 31);
  // ② 輪郭（u, y）：三面図の縦に厚いライト（内側が尖り、外側上へ吊り上がる）。順：内上→内下→下→外下→外→外上→上→上内
  const HP = [[0.350, 0.736], [0.384, 0.708], [0.478, 0.650], [0.862, 0.664], [0.975, 0.768], [0.958, 0.838], [0.800, 0.861], [0.615, 0.850], [0.455, 0.780]];
  const HR = [0.014, 0.024, 0.028, 0.040, 0.030, 0.028, 0.040, 0.040, 0.030], HK = 5, NH = HP.length;
  const hE = HP.map((p, i) => { const q = HP[(i + 1) % NH], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], l }; });
  const hM = hE.map(e => Math.max(1, Math.round(e.l / 0.012))); // 辺の途中の分割数（表面への写像で曲面に沿わせるため。輪郭のずらし量によらず一定＝リングどうしの頂点が対応）
  // 輪郭を内側へ d だけずらした多角形（各辺を平行移動して交点を取る＝折れを保つ）に、角の小さな丸み（2次ベジェ）を付けて点列にする
  const shape = d => {
    const P = HP.map((v, i) => { const a = hE[(i - 1 + NH) % NH].d, b = hE[i].d, na = [-a[1], a[0]], nb = [-b[1], b[0]], k = d / (1 + na[0] * nb[0] + na[1] * nb[1]); return [v[0] + (na[0] + nb[0]) * k, v[1] + (na[1] + nb[1]) * k]; });
    const T = P.map((v, i) => { const a = hE[(i - 1 + NH) % NH], b = hE[i], cr = a.d[0] * b.d[1] - a.d[1] * b.d[0], r = cr > 0 ? Math.max(HR[i] - d, 0.0015) : HR[i] + d;
      const th = Math.acos(clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1], -1, 1)), t = Math.min(r * Math.tan(th / 2), 0.4 * a.l, 0.4 * b.l);
      return [[v[0] - a.d[0] * t, v[1] - a.d[1] * t], v, [v[0] + b.d[0] * t, v[1] + b.d[1] * t]]; });
    const o = [];
    for (let i = 0; i < NH; i++) {
      const [t1, v, t2] = T[i]; for (let k = 0; k < HK; k++) { const s = k / (HK - 1), w = 1 - s; o.push([w * w * t1[0] + 2 * w * s * v[0] + s * s * t2[0], w * w * t1[1] + 2 * w * s * v[1] + s * s * t2[1]]); }
      const nx = T[(i + 1) % NH][0]; for (let j = 1; j <= hM[i]; j++) { const s = j / (hM[i] + 1); o.push([t2[0] + (nx[0] - t2[0]) * s, t2[1] + (nx[1] - t2[1]) * s]); }
    }
    return o;
  };
  const hIdx = i => { let k = 0; for (let j = 0; j < i; j++) k += HK + hM[j]; return k; }; // 頂点 i の角の最初の点の番号
  const OL = shape(0), n2 = OL.length;
  // 中心：多角形の面積重心（段があっても星形＝中心から見て輪郭が一重なので、同心の縮小が破綻しない）
  const cen = (() => { let A = 0, cx = 0, cy = 0; for (let i = 0; i < NH; i++) { const p = HP[i], q = HP[(i + 1) % NH], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } return [cx / (3 * A), cy / (3 * A)]; })();
  const IN = shape(0.009); // 縁（ベゼル）の内側
  // 輪郭内の点の「中心からの比率」t（0=中心、1=ベゼルの内側）：ドームの高さと色のグラデーションに使う
  const tOf = (u, y) => { const dx = u - cen[0], dy = y - cen[1], r = Math.hypot(dx, dy); if (r < 1e-6) return 0; let best = 1e9;
    for (let i = 0; i < n2; i++) { const A = IN[i], B = IN[(i + 1) % n2], ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue; const s = ((A[0] - cen[0]) * ey - (A[1] - cen[1]) * ex) / den, w = ((A[0] - cen[0]) * dy - (A[1] - cen[1]) * dx) / den; if (s > 0 && w >= 0 && w <= 1) best = Math.min(best, s); }
    return best > 1e8 ? 1 : Math.min(1, 1 / best); };
  const dome = t => 0.006 + 0.007 * (1 - t * t); // 表面からの浮き（m）：縁 6mm → 中央 13mm
  // 修正129：外側下のアンバー（ウインカー）区画。三面図の縦長の区画（上端は丸素子の2段の間の高さ）
  const AMB = (() => { const Q = [[0.668, 0.673], [0.838, 0.679], [0.880, 0.752], [0.672, 0.756]], poly = [];
    Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; for (let k = 0; k < 8; k++) poly.push([a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8]); });
    return { poly, A: Q[0], B: Q[3] }; })();
  for (const sg of [1, -1]) {
    const V = (u, y, off) => { const p = S(u, y), n = N(u, y); return { p: [sg * (p[0] + n[0] * off), p[1] + n[1] * off, p[2] + n[2] * off], n: [sg * n[0], n[1], n[2]] }; };
    const T3 = (a, b, c, ca, cb, cc, mat) => { // 頂点法線つき三角形（巻き順は法線に合わせる）
      const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      if (fx * (a.n[0] + b.n[0] + c.n[0]) + fy * (a.n[1] + b.n[1] + c.n[1]) + fz * (a.n[2] + b.n[2] + c.n[2]) < 0) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; }
      gb.vert(a.p, a.n, ca, [0, 0], mat, 0); gb.vert(b.p, b.n, cb, [0, 0], mat, 0); gb.vert(c.p, c.n, cc, [0, 0], mat, 0); };
    const strip = (A, B, cA, cB, mat, closed = true) => { for (let i = 0; i < A.length - (closed ? 0 : 1); i++) { const j = (i + 1) % A.length; T3(A[i], A[j], B[j], cA, cA, cB, mat); T3(A[i], B[j], B[i], cA, cB, cB, mat); } };
    const onDome = ([u, y], lift) => V(u, y, dome(tOf(u, y)) + lift);
    // 縁：外板の内側（-6mm）から立ち上がるスカート → ベゼル（ドームの縁の高さへ）。濃すぎないグレー
    const bez = [0.10, 0.10, 0.11];
    strip(OL.map(([u, y]) => V(u, y, -0.006)), OL.map(([u, y]) => V(u, y, 0.004)), bez, bez, 0);
    strip(OL.map(([u, y]) => V(u, y, 0.004)), IN.map(([u, y]) => V(u, y, dome(1))), bez, [0.16, 0.165, 0.175], 0);
    // レンズ越しの拡散面：同心の多角形リングのドーム（どのリングも同じ折れを持つ）。外周はやや暗く、中央ほど明るい（点灯時は mat 2 で面全体が光る）
    const TS = [1, 0.86, 0.7, 0.52, 0.34, 0.17], col = t => { const k = 0.16 - 0.03 * t; return [k, k + 0.01, k + 0.02]; };
    const ring = t => IN.map(([u, y]) => V(cen[0] + (u - cen[0]) * t, cen[1] + (y - cen[1]) * t, dome(t)));
    for (let r = 0; r < TS.length - 1; r++) strip(ring(TS[r]), ring(TS[r + 1]), col(TS[r]), col(TS[r + 1]), 2);
    { const C = V(cen[0], cen[1], dome(0)), R = ring(TS[TS.length - 1]), c1 = col(TS[TS.length - 1]); for (let i = 0; i < n2; i++) T3(C, R[i], R[(i + 1) % n2], col(0), c1, c1, 2); }
    // 内部の部品：ドームの表面から少し浮かせた円（u, y の楕円を表面に写像）。リング状に分割して曲面に沿わせる
    const disc = (u0, y0, ru, ry, lift, cIn, cOut, mat, n = 24) => { const P = (k, s) => { const a = k / n * Math.PI * 2; return onDome([u0 + Math.cos(a) * ru * s, y0 + Math.sin(a) * ry * s], lift); };
      const Cc = onDome([u0, y0], lift), mix = s => cIn.map((v, j) => v + (cOut[j] - v) * s);
      for (let k = 0; k < n; k++) { T3(Cc, P(k, 0.5), P(k + 1, 0.5), cIn, mix(0.5), mix(0.5), mat); T3(P(k, 0.5), P(k, 1), P(k + 1, 1), mix(0.5), cOut, cOut, mat); T3(P(k, 0.5), P(k + 1, 1), P(k + 1, 0.5), mix(0.5), cOut, mix(0.5), mat); } };
    // 三面図に合わせた2段配置の丸素子。
    for (const [u, y] of [[0.478, 0.762], [0.555, 0.782], [0.632, 0.798]]) {
      disc(u, y, 0.027 * 1.35, 0.027 * 1.35, 0.0006, [0.30, 0.31, 0.33], [0.30, 0.31, 0.33], 0, 16);
      disc(u, y, 0.027, 0.027, 0.0018, [0.95, 0.96, 0.98], [0.80, 0.82, 0.85], 0, 16);
    }
    for (const [u, y] of [[0.478, 0.696], [0.551, 0.700], [0.625, 0.704]]) {
      disc(u, y, 0.024 * 1.35, 0.024 * 1.35, 0.0006, [0.30, 0.31, 0.33], [0.30, 0.31, 0.33], 0, 16);
      disc(u, y, 0.024, 0.024, 0.0018, [0.55, 0.57, 0.60], [0.42, 0.44, 0.47], 0, 16);
    }
    // 修正129：外側下のアンバー区画（レンズ内の区画。点滅時はこの区画全体が光る：mat 10/11）。外周→中心の3段で曲面に沿わせる
    { const pl = AMB.poly, m = pl.length, c = pl.reduce((q, v) => [q[0] + v[0] / m, q[1] + v[1] / m], [0, 0]), am = sg > 0 ? 10 : 11;
      const rg = s => pl.map(([u, y]) => onDome([c[0] + (u - c[0]) * s, c[1] + (y - c[1]) * s], 0.0028)), R1 = rg(1), R2 = rg(0.62), R3 = rg(0.28), Cc = onDome(c, 0.0028);
      const ca = [1, 0.62, 0.12], cb = [1, 0.68, 0.18];
      strip(R1, R2, ca, cb, am); strip(R2, R3, cb, cb, am); for (let i = 0; i < m; i++) T3(Cc, R3[i], R3[(i + 1) % m], cb, cb, cb, am);
      // 仕切り線（細い暗い帯）：区画の境目を直線としてはっきり見せる
      const dv = [AMB.B[0] - AMB.A[0], AMB.B[1] - AMB.A[1]], dl = Math.hypot(...dv), nv = [-dv[1] / dl * 0.0018, dv[0] / dl * 0.0018], L0 = [], L1 = [];
      for (let k = 0; k <= 8; k++) { const p = [AMB.A[0] + dv[0] * k / 8, AMB.A[1] + dv[1] * k / 8]; L0.push(onDome([p[0] - nv[0], p[1] - nv[1]], 0.0019)); L1.push(onDome([p[0] + nv[0], p[1] + nv[1]], 0.0019)); }
      const dc = [0.32, 0.33, 0.35]; strip(L0, L1, dc, dc, 0, false); }
    // 上縁に沿う細いLEDライン（上辺と段・外側上の斜辺を内側へずらした帯＝輪郭と同じ折れを持つ。周りの拡散面に近い明るさ）
    { const a = shape(0.013), b = shape(0.019), i0 = hIdx(6) - 2, i1 = hIdx(8) + HK + Math.round(hM[8] * 0.8), cl = [0.50, 0.52, 0.55];
      for (let i = i0; i < i1; i++) { const A0 = onDome(a[i], 0.0015), A1 = onDome(a[i + 1], 0.0015), B0 = onDome(b[i], 0.0015), B1 = onDome(b[i + 1], 0.0015); T3(A0, A1, B1, cl, cl, cl, 2); T3(A0, B1, B0, cl, cl, cl, 2); } }
  }
}
export function buildMira(gb, glassGB, opt = {}) {
  const i0body = gb.a.length;
  const paint = opt.paint ? { c: opt.paint, mat: 0 } : { c: [1, 1, 1], mat: 1 };
  const black = { c: [0.05, 0.05, 0.06] }, frame = { c: [0.11, 0.115, 0.125] }, under = { c: [0.08, 0.08, 0.09] }, dglass = { c: [0.12, 0.15, 0.19] };
  // v0.5.1 高ポリ化：断面の間に補間断面（Catmull-Rom）を入れ、各断面の輪郭も辺の中点を外側へ少し膨らませて2分割（車体の面数 約4倍）
  const lerpSec = (i, t) => { const g = k => MIRA_SEC[Math.max(0, Math.min(MIRA_SEC.length - 1, k))]; const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), t2 = t * t, t3 = t2 * t; return b.map((_, j) => j === 0 ? b[0] + (c[0] - b[0]) * t : 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)); };
  const subP = P => { const o = [P[0]]; for (let b = 0; b < P.length - 1; b++) { const A = P[b], B = P[b + 1], mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; let nx = dy / l, ny = -dx / l; if (nx * mx + ny * (my - 0.75) < 0) { nx = -nx; ny = -ny; } const k = b === 0 ? 0 : Math.min(0.025 * l, 0.0035); o.push([Math.max(0, mx + nx * k), my + ny * k], B); } return o; };
  // 修正101：面取りの分割を増やしてカクつきを減らす。断面の間の補間は4分割（以前は2分割）。
  //  自車は断面の輪郭も2回分割（角の丸みが4段）、NPCのミライースは1回分割（遠方LODは従来どおり）
  const sub = opt.player ? (P => subP(subP(P))) : subP, bandSh = opt.player ? 2 : 1, NS = opt.player ? 4 : 3;
  const rows = [];
  for (let i = 0; i < MIRA_SEC.length - 1; i++) for (let q = 0; q < NS; q++) { const m = q ? lerpSec(i, q / NS) : MIRA_SEC[i]; rows.push({ z: m[0], P: sub(miraSection(m)) }); }
  rows.push({ z: MIRA_SEC[MIRA_SEC.length - 1][0], P: sub(miraSection(MIRA_SEC[MIRA_SEC.length - 1])) });
  for (let r = 0; r < rows.length - 1; r++) rows[r].zm = (rows[r].z + rows[r + 1].z) / 2; rows[rows.length - 1].zm = 9;
  if (opt.rowsOut) opt.rowsOut.push(...rows); // 修正124：干渉チェック用（work-shots/tests/pen_check.mjs）に外板の断面列を渡す
  for (let r = 0; r < rows.length - 1; r++) {
    const z0 = rows[r].z, z1 = rows[r + 1].z, zm = rows[r].zm, A = rows[r].P, B = rows[r + 1].P;
    const hint = [0, 0.75, (z0 + z1) / 2];
    for (let sb = 0; sb < A.length - 1; sb++) {
      const k = miraBand(sb >> bandSh, zm, (sb & ((1 << bandSh) - 1)) / (1 << bandSh));
      for (const s of [1, -1]) {
        const V = (q, z) => [s * q[0], q[1], warpZ(q[0], z)];
        const p0 = V(A[sb], z0), p1 = V(A[sb + 1], z0), p2 = V(B[sb + 1], z1), p3 = V(B[sb], z1);
        if (k === 'glass' && glassGB) { glassGB.tri(p0, p1, p2, { c: [0.3, 0.36, 0.42] }, [0, 0], [0, 0], [0, 0], hint); glassGB.tri(p0, p2, p3, { c: [0.3, 0.36, 0.42] }, [0, 0], [0, 0], [0, 0], hint); continue; }
        const o = k === 'paint' ? paint : k === 'black' ? black : k === 'frame' ? frame : k === 'under' ? under : dglass;
        gb.tri(p0, p1, p2, o, [0, 0], [0, 0], [0, 0], hint); gb.tri(p0, p2, p3, o, [0, 0], [0, 0], [0, 0], hint);
      }
    }
  }
  for (const row of [rows[0], rows[rows.length - 1]]) {
    const P = row.P, z = row.z, c = [0, (P[0][1] + P[P.length - 1][1]) / 2, z], hint = [0, c[1], z - Math.sign(z)]; // 修正101：中心を断面の内側に（以前は y=0.6 固定で、前端では断面より上に三角形が飛び出していた）
    const zz = x => warpZ(x, z), cc = [0, c[1], zz(0)];
    for (let b = 0; b < P.length - 1; b++) for (const s of [1, -1]) gb.tri(cc, [s * P[b][0], P[b][1], zz(s * P[b][0])], [s * P[b + 1][0], P[b + 1][1], zz(s * P[b + 1][0])], paint, [0, 0], [0, 0], [0, 0], hint);
  }
  smoothNormals(gb, i0body, gb.a.length, 0.91); // 外板の陰影を保ち、ボンネットのファセットを読ませる
  const ZR = -1.6975;
  const S = miraSurface(rows);
  gb.patchK = opt.player ? 1 : 2.4;
  // 面ごとの貼り付け（d：表面からの浮き）
  const onF = d => (x, y) => [x, y, S.frontZ(x, y) + d];
  const onR = d => (x, y) => [x, y, S.rearZ(x, y) - d];
  const onS = (s, d) => (z, y) => [s * (S.sideX(y, z) + d), y, z];
  const onT = d => (x, z) => [x, S.topY(x, z) + d, warpZ(x, z)];
  const HF = [0, 0.5, 1.0], HRr = [0, 0.7, -1.0];
  const shade = k => ({ c: paint.c.map(v => v * k), mat: paint.mat }); // ボディ色の濃淡（面の折れ・見切り線）
  const FP = (poly, d, o) => surfPatch(gb, poly, onF(d), o, HF);
  const RP = (poly, d, o) => surfPatch(gb, poly, onR(d), o, HRr);
  const both = f => { for (const s of [1, -1]) f(s, pts => pts.map(([x, y]) => [s * x, y])); };
  const dk = { c: [0.025, 0.025, 0.03] };
  const EMB = { rim: { c: [0.86, 0.88, 0.90] }, face: { c: [0.66, 0.69, 0.73] }, mark: { c: [0.96, 0.97, 0.99] } }; // 銀（前後共通）
  // ---- フロント（三面図）：ライト間の細いグリル、銀の楕円エンブレム、台形の開口2段（横桟）、ナンバー、バンパー両端の折れ面 ----
  FP([[-0.365, 0.737], [0.365, 0.737], [0.348, 0.749], [-0.348, 0.749]], 0.004, { c: [0.14, 0.15, 0.17] });
  FP([[-0.15, 0.728], [0.15, 0.728], [0.072, 0.612], [-0.072, 0.612]], 0.003, shade(0.90)); // エンブレムの台座（V字の面）
  FP(ellipse(0, 0.672, 0.068, 0.047), 0.0075, EMB.rim);
  FP(ellipse(0, 0.672, 0.056, 0.037), 0.0105, EMB.face);
  ribbon(gb, [[-0.032, 0.690], [-0.020, 0.654], [0.018, 0.656], [0.036, 0.674], [0.012, 0.689], [-0.032, 0.690]], 0.007, onF(0.0125), EMB.mark, HF);
  FP([[-0.345, 0.592], [0.345, 0.592], [0.400, 0.476], [-0.400, 0.476]], 0.0045, dk); // 上の開口
  FP([[-0.372, 0.531], [0.372, 0.531], [0.378, 0.545], [-0.378, 0.545]], 0.008, shade(0.92));
  FP([[-0.390, 0.340], [0.390, 0.340], [0.325, 0.222], [-0.325, 0.222]], 0.0045, dk); // 下の開口
  FP([[-0.360, 0.275], [0.360, 0.275], [0.366, 0.287], [-0.366, 0.287]], 0.008, shade(0.92));
  both((s, m) => {
    FP(m([[0.372, 0.610], [0.470, 0.614], [0.565, 0.585], [0.455, 0.400], [0.375, 0.400], [0.462, 0.476], [0.405, 0.590]]), 0.003, shade(0.88)); // 開口の脇の折れ面
    FP(m([[0.398, 0.342], [0.600, 0.428], [0.602, 0.392], [0.425, 0.300]]), 0.004, shade(1.10)); // バンパー下角の明るい面
    FP(m([[0.428, 0.296], [0.602, 0.388], [0.575, 0.290], [0.465, 0.252]]), 0.004, shade(0.84));
    surfPatch(gb, [[s * 0.50, 1.06], [s * 0.455, 1.47], [s * 0.385, 1.47]], onT(0.004), shade(0.88), [0, 0.5, 1.3]); // ボンネットの折れ（細長い三角の面）
  });
  { // ナンバー（平らな板。四隅と中央で表面の最も前の位置より少し手前）
    const y0 = 0.232, y1 = 0.400, w = 0.165; let z = 0; for (const x of [-w, 0, w]) for (let k = 0; k <= 6; k++) z = Math.max(z, S.frontZ(x, y0 + (y1 - y0) * k / 6)); z += 0.014;
    gb.box(-w + 0.008, y0 + 0.008, z - 0.035, w - 0.008, y1 - 0.008, z - 0.002, { c: [0.1, 0.1, 0.11] });
    gb.quadN([-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z], [0, 0, 1], { c: [1, 1, 1], lay: opt.player ? L.PLATE_ME : L.PLATE_K, mat: opt.player ? 0 : 19 });
  }
  // ヘッドライト：修正123で車体表面に沿う造形に作り直し（buildMiraHeadlights。自車・NPC共通、発光面は mat 2）
  buildMiraHeadlights(gb, rows);
  // ---- リア（三面図）：縦長のC字コンビランプ（側面へ回り込む）、ハイマウント、ワイパー、エンブレム、バックドアの見切り、ナンバー ----
  const red = { c: [0.60, 0.025, 0.045], mat: 4 }, redDeep = { c: [0.36, 0.018, 0.03], mat: 4 };
  const TW = miraWrap(S.inside, 0.2, -1.3, -1, 0.68, 43); // 高さ 0.68〜1.10
  both((s, m) => {
    // 輪郭は（u：背面の中央からの弧長, y）。u≈0.66 より外は角を回って側面になる
    const onT3 = d => (u, y) => { const p = TW.S(u, y), n = TW.N(u, y); return [s * (p[0] + n[0] * d), y + n[1] * d, p[2] + n[2] * d]; };
    const k0 = gb.patchK; gb.patchK = Math.min(k0, 1.5);
    const TP = (poly, d, o) => surfPatch(gb, poly, onT3(d), o, [0, 0.85, -1.2], 0.034);
    const OUT = [[0.500, 1.004], [0.545, 1.030], [0.675, 1.038], [0.770, 0.990], [0.800, 0.935], [0.748, 0.775], [0.690, 0.728], [0.512, 0.750], [0.498, 0.790]];
    TP(OUT, 0.0036, { c: [0.07, 0.03, 0.035] }); // 細い黒縁（外板に面一）
    TP([[0.508, 0.998], [0.550, 1.018], [0.672, 1.025], [0.760, 0.982], [0.787, 0.933], [0.737, 0.781], [0.686, 0.740], [0.518, 0.760], [0.508, 0.792]], 0.0060, red);
    TP([[0.690, 0.990], [0.755, 0.968], [0.776, 0.932], [0.730, 0.790], [0.690, 0.757], [0.668, 0.790], [0.680, 0.960]], 0.0092, redDeep); // 側面側の暗い面
    // C字の内側（内寄りに開く）：上がアンバー（ウインカー）、中が銀、下が白（バック灯）
    TP([[0.507, 0.972], [0.628, 0.972], [0.650, 0.950], [0.640, 0.800], [0.616, 0.782], [0.507, 0.790]], 0.0084, { c: [0.72, 0.70, 0.70] });
    TP([[0.512, 0.900], [0.632, 0.900], [0.634, 0.948], [0.618, 0.962], [0.512, 0.962]], 0.0104, { c: [0.85, 0.60, 0.18], mat: s > 0 ? 10 : 11 });
    TP([[0.512, 0.846], [0.630, 0.846], [0.631, 0.892], [0.512, 0.892]], 0.0104, { c: [0.50, 0.52, 0.56] });
    TP([[0.512, 0.800], [0.626, 0.800], [0.628, 0.838], [0.512, 0.838]], 0.0104, { c: [0.90, 0.90, 0.92], mat: 20 });
    // ランプ上端の黒い三角（リアガラスの縁につながる）
    TP([[0.512, 1.015], [0.570, 1.066], [0.640, 1.062], [0.690, 1.036], [0.675, 1.032], [0.546, 1.025]], 0.0040, { c: [0.13, 0.06, 0.065] });
    gb.patchK = k0;
    ribbon(gb, [[s * 0.500, 0.745], [s * 0.455, 0.545], [0, 0.535]], 0.008, onR(0.004), shade(0.62), HRr); // バックドアの見切り
    RP(m([[0.205, 0.452], [0.640, 0.478], [0.640, 0.462], [0.205, 0.436]]), 0.004, shade(0.82)); // バンパーの折れ
    RP(m([[0.200, 0.436], [0.285, 0.260], [0.262, 0.256], [0.178, 0.432]]), 0.0035, shade(0.74)); // ナンバーまわりの台形の凹み
    RP(m([[0.292, 0.268], [0.590, 0.360], [0.585, 0.268]]), 0.004, shade(0.90));
  });
  ribbon(gb, [[-0.47, 0.553], [0.47, 0.553]], 0.007, onR(0.0045), shade(1.16), HRr);
  ribbon(gb, [[-0.495, 1.008], [-0.25, 1.016], [0, 1.019], [0.25, 1.016], [0.495, 1.008]], 0.016, onR(0.0045), shade(1.18), HRr); // ガラス下の稜線
  RP([[-0.065, 0.790], [0.065, 0.790], [0.060, 0.720], [-0.060, 0.720]], 0.0035, shade(0.88)); // ハンドルのくぼみ
  ribbon(gb, [[-0.063, 0.755], [0.063, 0.755]], 0.006, onR(0.005), shade(0.66), HRr);
  RP(ellipse(0, 0.895, 0.058, 0.040), 0.006, EMB.rim);
  RP(ellipse(0, 0.895, 0.045, 0.029), 0.008, EMB.face);
  ribbon(gb, [[0.026, 0.910], [0.016, 0.882], [-0.015, 0.884], [-0.028, 0.896], [-0.010, 0.909], [0.026, 0.910]], 0.005, onR(0.0095), EMB.mark, HRr);
  RP([[-0.478, 0.892], [-0.345, 0.892], [-0.335, 0.914], [-0.468, 0.914]], 0.005, { c: [0.74, 0.76, 0.79] }); // 右側の小型銀バッジ
  { // ナンバー（平らな板。四隅と中央で表面の最も後ろの位置より少し後ろ）
    const y0 = 0.268, y1 = 0.433, w = 0.165; let z = 0; for (const x of [-w, 0, w]) for (let k = 0; k <= 6; k++) z = Math.min(z, S.rearZ(x, y0 + (y1 - y0) * k / 6)); z -= 0.012;
    gb.box(-w + 0.008, y0 + 0.008, z + 0.002, w - 0.008, y1 - 0.008, z + 0.03, { c: [0.1, 0.1, 0.11] });
    gb.quadN([-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z], [0, 0, -1], { c: [1, 1, 1], lay: opt.player ? L.PLATE_ME : L.PLATE_K, mat: opt.player ? 0 : 19 }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  }
  { // リアガラスの細い黒縁（幅 約3cm）。外板の上面に (x, z) で貼る。下の角は斜めに落とす
    const onG = (x, z) => [x, S.topY(x, z) + (z < -1.66 ? 0.008 : 0.0055), z], H = [0, 0.8, -1.3];
    const ex = z => interp(MIRA_RGW, z) - 0.003, Z = [-1.676, -1.660, -1.645, -1.615, -1.583, -1.55, -1.515, -1.492];
    const rim = poly => surfPatch(gb, poly, onG, frame, H, 0.045);
    for (const s of [1, -1]) {
      for (let i = 0; i < Z.length - 1; i++) rim([[s * ex(Z[i]), Z[i]], [s * ex(Z[i + 1]), Z[i + 1]], [s * (ex(Z[i + 1]) - 0.030), Z[i + 1]], [s * (ex(Z[i]) - 0.030), Z[i]]]);
      rim([[s * (ex(-1.676) - 0.030), -1.676], [s * (ex(-1.645) - 0.030), -1.645], [s * (ex(-1.668) - 0.080), -1.668]]); // 下の角
    }
    const xb = ex(-1.687), xt = ex(-1.479);
    rim([[-ex(-1.676), -1.676], [-xb, -1.687], [xb, -1.687], [ex(-1.676), -1.676], [ex(-1.676) - 0.07, -1.671], [-ex(-1.676) + 0.07, -1.671]]);
    rim([[-ex(-1.492), -1.492], [ex(-1.492), -1.492], [xt, -1.477], [-xt, -1.477]]);
  }
  { // ワイパー（リアガラス下端に沿う）
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014];
    gb.beam(w(0.02, 1.100), w(-0.15, 1.115), 0.006, black); gb.beam(w(-0.15, 1.115), w(-0.30, 1.124), 0.006, black); gb.beam([0.02, 1.100, S.rearZ(0.02, 1.100) + 0.004], w(0.02, 1.100), 0.011, black);
  }
  { // ルーフスポイラー：屋根の面をそのまま後ろへ延ばし、下面はリアガラス上端に食い込ませて一体にする（棚状の隙間を作らない）
    const XS = [-0.478, -0.458, -0.40, -0.2, 0, 0.2, 0.40, 0.458, 0.478];
    const sec = x => { const e = clamp((Math.abs(x) - 0.40) / 0.078, 0, 1), zt = -1.532 + 0.030 * e * e;
      return [[x, S.topY(x, -1.38) - 0.003, -1.38], [x, S.topY(x, -1.455) + 0.004, -1.455], [x, 1.436 - 0.004 * e, zt], [x, 1.400 + 0.004 * e, zt + 0.006], [x, S.topY(x, -1.502) - 0.012, -1.502]]; };
    const cen = [0, 1.40, -1.45], i0 = gb.a.length;
    for (let i = 0; i < XS.length - 1; i++) { const A = sec(XS[i]), B = sec(XS[i + 1]);
      for (let j = 0; j < 4; j++) { const o = j === 3 ? shade(0.86) : paint; gb.tri(A[j], A[j + 1], B[j + 1], o, [0, 0], [0, 0], [0, 0], cen); gb.tri(A[j], B[j + 1], B[j], o, [0, 0], [0, 0], [0, 0], cen); } }
    for (const x of [XS[0], XS[XS.length - 1]]) { const A = sec(x), h = [x * 0.5, 1.41, -1.47]; for (let j = 1; j < 4; j++) gb.tri(A[0], A[j], A[j + 1], paint, [0, 0], [0, 0], [0, 0], h); }
    smoothNormals(gb, i0, gb.a.length, 0.93);
    // ハイマウントストップ：後面に埋め込む（細い黒縁＋赤）
    const face = (hw, y0, y1, d, o) => { const z = y => -1.532 + (1.436 - y) / 0.036 * 0.006 - d; gb.quadN([-hw, y0, z(y0)], [hw, y0, z(y0)], [hw, y1, z(y1)], [-hw, y1, z(y1)], [0, 0, -1], o); };
    face(0.100, 1.403, 1.433, 0.0015, { c: [0.10, 0.04, 0.045] }); face(0.090, 1.407, 1.429, 0.003, { c: [0.8, 0.05, 0.05], mat: 4 });
  }
  gb.cylX(-0.4, 0.24, ZR + 0.07, 0.03, 0.01, 6, { c: [0.25, 0.25, 0.25] });
  // ---- ホイールアーチ：タイヤまわりの黒いホイールハウス（外板の表面に沿わせ、タイヤの外面より内側） ----
  for (const zc of [MIRA._zf, MIRA._zr]) for (const s of [1, -1]) {
    const r = 0.345, cy = MIRA.r, a0 = Math.asin((0.19 - cy) / r), N = 20;
    const P = (a, k) => { const z = zc + Math.cos(a) * r * k, y = cy + Math.sin(a) * r * k; return [s * Math.min(S.sideX(y, z) + 0.004, 0.7432), y, z]; };
    for (let i = 0; i < N; i++) {
      const a = a0 + (Math.PI - 2 * a0) * i / N, b = a0 + (Math.PI - 2 * a0) * (i + 1) / N;
      for (const [k0, k1] of [[0.5, 0.67], [0.67, 0.84], [0.84, 1]]) { gb.tri(P(a, k0), P(a, k1), P(b, k1), black, [0, 0], [0, 0], [0, 0], [0, cy, zc]); gb.tri(P(a, k0), P(b, k1), P(b, k0), black, [0, 0], [0, 0], [0, 0], [0, cy, zc]); }
      gb.tri(P(0, 0), P(a, 0.5), P(b, 0.5), black, [0, 0], [0, 0], [0, 0], [0, cy, zc]);
    }
    gb.tri(P(0, 0), P(a0, 0.5), P(a0, 1), black, [0, 0], [0, 0], [0, 0], [0, cy, zc]); gb.tri(P(0, 0), P(Math.PI - a0, 1), P(Math.PI - a0, 0.5), black, [0, 0], [0, 0], [0, 0], [0, cy, zc]);
  }
  // ---- 側面：面の折れ、ドアの見切り、ドアハンドル、サイドミラー、サイドターンランプ ----
  for (const s of [1, -1]) {
    const H = [0, 0.7, 0], SP = (poly, d, o) => surfPatch(gb, poly, onS(s, d), o, H, 0.07), SL = (pts, w, d, o) => ribbon(gb, pts, w, onS(s, d), o, H);
    SL([[1.30, 0.834], [0.75, 0.850], [-0.20, 0.897], [-1.00, 0.937], [-1.47, 0.957]], 0.020, 0.0035, shade(1.13)); // ショルダーの稜線
    SP([[0.66, 0.432], [-0.10, 0.462], [-0.76, 0.482], [-0.56, 0.402], [-0.10, 0.405]], 0.0035, shade(0.86)); // ドア下部のくさび形の陰
    SP([[-0.58, 0.485], [-1.00, 0.800], [-1.50, 0.775], [-1.655, 0.610], [-1.50, 0.690], [-1.06, 0.690], [-0.76, 0.484]], 0.0035, shade(1.08)); // 後輪の上から上がる張り出し
    SL([[0.66, 0.919], [0.30, 0.938], [-0.05, 0.955], [-0.39, 0.972]], 0.012, 0.0045, black); // 前の窓の下端モール
    SL([[-0.39, 0.972], [-0.65, 0.984], [-0.97, 1.006], [-1.08, 1.042], [-1.15, 1.106], [-1.215, 1.194]], 0.016, 0.0045, black); // 後ろの窓の下端（後端で跳ね上がる）
    SL([[-1.215, 1.194], [-1.185, 1.255], [-1.12, 1.318]], 0.016, 0.0045, black);
    SL([[0.795, 0.52], [0.79, 0.885]], 0.007, 0.0045, shade(0.60)); // 前ドア前端
    SL([[-0.318, 0.30], [-0.318, 0.945]], 0.007, 0.0045, shade(0.60)); // Bピラー下
    SL([[-1.205, 0.965], [-1.215, 0.74], [-1.02, 0.60], [-0.90, 0.46], [-0.88, 0.30]], 0.007, 0.0045, shade(0.60)); // リアドア後端（アーチの前を回る）
    SL([[0.795, 0.52], [0.68, 0.30], [-0.88, 0.30]], 0.007, 0.0045, shade(0.60)); // ドア下端
    // グリップ式のドアハンドル（メッキ）。ベルトラインのすぐ下、外板に載せる
    for (const [z, y] of [[-0.13, 0.862], [-1.01, 0.905]]) {
      const x = S.sideX(y, z);
      SP(ellipse(z + 0.02, y - 0.004, 0.065, 0.036, 14), 0.0045, shade(0.72));
      gb.box(Math.min(s * (x - 0.012), s * (x + 0.026)), y - 0.011, z - 0.088, Math.max(s * (x - 0.012), s * (x + 0.026)), y + 0.017, z + 0.088, { c: [0.80, 0.82, 0.85] });
    }
    // サイドミラー：三角部の台座と脚、前が丸くすぼまるボディ色のハウジング、後面の鏡
    {
      const sec = (x, y0, y1, zb, zf) => [[s * x, y0 + 0.025, zb], [s * x, y1 - 0.012, zb], [s * x, y1, zf - 0.05], [s * x, y1 - 0.035, zf], [s * x, y0 + 0.03, zf - 0.005], [s * x, y0, zf - 0.04]];
      const A = sec(0.728, 0.975, 1.095, 0.605, 0.735), B = sec(0.838, 0.985, 1.098, 0.595, 0.725), C = sec(0.875, 1.005, 1.078, 0.600, 0.695);
      const cen = [s * 0.795, 1.04, 0.66];
      for (const [P, Q] of [[A, B], [B, C]]) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, o = i === 4 || i === 5 ? shade(0.8) : paint; gb.tri(P[i], P[j], Q[j], o, [0, 0], [0, 0], [0, 0], cen); gb.tri(P[i], Q[j], Q[i], o, [0, 0], [0, 0], [0, 0], cen); }
      for (const P of [A, C]) for (let i = 1; i < 5; i++) gb.tri(P[0], P[i], P[i + 1], paint, [0, 0], [0, 0], [0, 0], cen);
      gb.quadN([s * 0.736, 1.005, 0.5945], [s * 0.831, 1.010, 0.5885], [s * 0.831, 1.080, 0.5885], [s * 0.736, 1.078, 0.5945], [0, 0, -1], { c: [0.50, 0.56, 0.66] });
      gb.beam([s * (S.sideX(0.945, 0.69) - 0.008), 0.945, 0.69], [s * 0.750, 0.995, 0.665], 0.018, black);
    }
    // フェンダーのサイドターンランプ（前輪アーチの後ろ上）
    SP([[0.945, 0.752], [0.850, 0.755], [0.850, 0.778], [0.945, 0.775]], 0.0055, { c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 });
  }
  // 屋根のアンテナ（三面図どおり、根元の台座から後ろへ寝かせる）
  { const x = -0.30, z = -0.02, y = S.topY(x, z); gb.box(x - 0.018, y - 0.01, z - 0.04, x + 0.018, y + 0.016, z + 0.03, black); gb.beam([x, y + 0.008, z - 0.01], [x, y + 0.135, z - 0.21], 0.006, black); }
}
// アルミ調ホイール（8本スポーク）
export function miraWheel(gb, side) {
  const r = MIRA.r, w = 0.155, x = side * (w / 2 + 0.001), sv = [0.78, 0.79, 0.81];
  gb.cylX(0, 0, 0, r, w, 24, { c: TIRE }, true, { c: TIRE });
  gb.cylX(x, 0, 0, r * 0.7, 0.003, 24, { c: [0.12, 0.12, 0.13] }, true);
  gb.cylX(x + side * 0.004, 0, 0, 0.058, 0.006, 8, { c: sv }, true);
  const f = x + side * 0.0035, P = (a, rr, off = 0) => [f, Math.cos(a) * rr - Math.sin(a) * off, Math.sin(a) * rr + Math.cos(a) * off], n = [side, 0, 0];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; gb.quadN(P(a, 0.04, -0.017), P(a, r * 0.66, -0.012), P(a, r * 0.66, 0.012), P(a, 0.04, 0.017), n, { c: sv }); } // 三面図の8本スポーク
  for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2; gb.quadN(P(a0, r * 0.63), P(a0, r * 0.72), P(a1, r * 0.72), P(a1, r * 0.63), n, { c: sv }); }
}
// NPC用のミライース（同じ車体・塗装はtint）
export function buildMiraNPC(gb) {
  buildMira(gb, null);
  for (const s of [1, -1]) { const g = new GB(); miraWheel(g, s); const a = g.a; for (const z of [MIRA._zf, MIRA._zr]) for (let i = 0; i < a.length; i += 13) gb.a.push(a[i] + s * 0.6665, a[i + 1] + MIRA.r, a[i + 2] + z, ...a.slice(i + 3, i + 13)); }
  gb.flat(-0.64, -1.5, 0.64, 1.5, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
}

// プレイヤー車両：外装・ガラス・内装・ホイール・ステアリング・メーター針を個別メッシュで生成
export function buildPlayerCar() {
  const p = MIRA;
  const body = new GB(), glass = new GB(), interior = new GB(), wheelG = new GB(), wheelR = new GB(), steer = new GB(), needle = new GB();
  buildMira(body, glass, { player: true });
  body.flat(-0.64, -1.5, 0.64, 1.5, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
  miraWheel(wheelG, 1); miraWheel(wheelR, -1);
  const Wh = p.W / 2, belt = p.belt, zW = p.L / 2 - p.ws;
  const trim = { c: [0.16, 0.16, 0.17] }, beige = { c: [0.3, 0.3, 0.31] };
  // 内装：ダッシュボード
  interior.box(-Wh + 0.085, belt - 0.32, zW - 0.62, Wh - 0.085, belt - 0.02, zW - 0.05, trim);
  // 修正93-5：ダッシュボード上面はフロントガラスへ向かって下がる斜面（平板な箱にしない）。中央にディスプレイと空調吹き出し口
  { const dk = { c: [0.2, 0.2, 0.21] }, yR = belt + 0.04, yF = belt - 0.03, /* 修正114：ダッシュボード上面を 3cm 下げる */ zR = zW - 0.62, zF = zW - 0.08;
    interior.quadN([-Wh + 0.085, yR, zR], [Wh - 0.085, yR, zR], [Wh - 0.085, yF, zF], [-Wh + 0.085, yF, zF], [0, 1, 0.2], dk);
    interior.quadN([-Wh + 0.085, belt - 0.32, zR], [Wh - 0.085, belt - 0.32, zR], [Wh - 0.085, yR, zR], [-Wh + 0.085, yR, zR], [0, 0, -1], { c: [0.17, 0.17, 0.18] });
    interior.quadN([-0.13, belt - 0.12, zR - 0.006], [0.13, belt - 0.12, zR - 0.006], [0.13, belt + 0.03, zR - 0.006], [-0.13, belt + 0.03, zR - 0.006], [0, 0, -1], { c: [0.06, 0.09, 0.12], mat: 5 }); // ディスプレイ
    for (const vx of [-0.2, 0.2, Wh - 0.16, -Wh + 0.16]) for (let k = 0; k < 3; k++) interior.quadN([vx - 0.05, belt - 0.07 + k * 0.025, zR - 0.006], [vx + 0.05, belt - 0.07 + k * 0.025, zR - 0.006], [vx + 0.05, belt - 0.058 + k * 0.025, zR - 0.006], [vx - 0.05, belt - 0.058 + k * 0.025, zR - 0.006], [0, 0, -1], { c: [0.05, 0.05, 0.05] }); // 吹き出し口
    interior.quadN([0.2, belt - 0.27, zR - 0.006], [Wh - 0.12, belt - 0.27, zR - 0.006], [Wh - 0.12, belt - 0.265, zR - 0.006], [0.2, belt - 0.265, zR - 0.006], [0, 0, -1], { c: [0.08, 0.08, 0.08] }); } // グローブボックスの見切り
  // フロントガラス下端（z≈0.97）まで、ダッシュボード先端からカウルを覆う
  interior.quadN([-Wh + 0.12, belt - 0.03, zW - 0.08], [Wh - 0.12, belt - 0.03, zW - 0.08], [Wh - 0.14, belt + 0.008, 0.94], [-Wh + 0.14, belt + 0.008, 0.94], [0, 1, 0], { c: [0.14, 0.14, 0.15] });
  // メーターフード（右ハンドル：運転席は -x 側）。メーターはハンドルの上から見える高さに置く
  const dx = -0.36;
  // 修正97-4：メーターとフードを低く小さくし、ハンドルを下げて、運転席の目線（y=1.16）からハンドル上部の内側にメーター全体が見えるようにする
  // 修正114：運転者視点の前方視界を確保。メーターフードの上端を belt+0.14 → belt+0.05 に下げて薄くし、メーター（13cm角）はハンドルのリムの上から読める高さに置く
  //  運転席の目（eye）は座った人の実際の目の位置（座面の上、背もたれの前）へ。ダッシュボード・フードは画面下部の約25%に収まる（自己テストで計測）
  interior.box(dx - 0.12, belt + 0.03, zW - 0.68, dx + 0.12, belt + 0.05, zW - 0.56, { c: [0.1, 0.1, 0.11] });
  for (const sx of [dx - 0.12, dx + 0.1]) interior.box(sx, belt - 0.1, zW - 0.68, sx + 0.02, belt + 0.03, zW - 0.57, { c: [0.1, 0.1, 0.11] });
  interior.quadN([dx - 0.065, belt - 0.09, zW - 0.651], [dx + 0.065, belt - 0.09, zW - 0.651], [dx + 0.065, belt + 0.04, zW - 0.651], [dx - 0.065, belt + 0.04, zW - 0.651], [0, 0, -1], { c: [0.9, 0.9, 0.9], lay: L.METER, mat: 0 }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  // センターパネル
  interior.quadN([-0.14, belt - 0.32, zW - 0.63], [0.14, belt - 0.32, zW - 0.63], [0.14, belt - 0.06, zW - 0.63], [-0.14, belt - 0.06, zW - 0.63], [0, 0, -1], { c: [1, 1, 1], lay: L.PANEL }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  interior.box(-0.14, 0.25, zW - 1.2, 0.14, belt - 0.32, zW - 0.6, trim); // センターコンソール
  // シート（修正113：実車 LA350S の寸法感。前席は幅0.46・奥行き0.46に小ぶりにして前へ寄せ、背もたれは薄く少し寝かせてヘッドレスト付き。
  //  後席はベンチシート（座面・やや寝た背もたれ・左右のヘッドレスト）で、前席の背もたれとの間に足元空間（大人の膝の前に約0.16m）を確保）
  const seat = { c: [1, 1, 1], side: { lay: L.SEAT, tw: 0.5, th: 0.5 }, top: { lay: L.SEAT, tw: 0.5 } }, seatD = { c: [0.78, 0.78, 0.8], side: { lay: L.SEAT, tw: 0.5, th: 0.5 }, top: { lay: L.SEAT, tw: 0.5 } };
  for (const sx of [-0.36, 0.36]) {
    interior.box(sx - 0.23, 0.3, -0.68, sx + 0.23, 0.47, -0.22, seat); // 座面（前席）
    interior.box(sx - 0.23, 0.44, -0.76, sx + 0.23, 0.82, -0.7, seat); // 背もたれ（下）
    interior.box(sx - 0.22, 0.82, -0.81, sx + 0.22, 1.12, -0.75, seat); // 背もたれ（上・少し後ろへ寝かせる）
    interior.box(sx - 0.13, 1.16, -0.83, sx + 0.13, 1.31, -0.77, seatD); // ヘッドレスト
    for (const hx of [-0.08, 0.08]) interior.box(sx + hx - 0.008, 1.12, -0.8, sx + hx + 0.008, 1.16, -0.78, { c: [0.6, 0.6, 0.62] });
    interior.box(sx - 0.18, 0.26, -0.66, sx + 0.18, 0.3, -0.26, { c: [0.1, 0.1, 0.1] }); // シートレール・脚
  }
  interior.box(-Wh + 0.1, 0.28, -1.52, Wh - 0.1, 0.45, -1.1, seat); // 後席の座面（ベンチ）
  // 修正124：後席の背もたれ上部とヘッドレストがリアゲート（ガラス・バックドア）の外へ突き出していた（旧 z=-1.68〜-1.58／-1.69〜-1.62）。
  //  背もたれの前面（z=-1.54、修正113）は変えずに厚みを詰め、ヘッドレストを前へ寄せて、寝たリアガラスの内側（1.5cm以上）に収める
  interior.box(-Wh + 0.1, 0.42, -1.62, Wh - 0.1, 0.8, -1.54, seat); // 後席の背もたれ（下）
  interior.box(-Wh + 0.12, 0.8, -1.60, Wh - 0.12, 1.02, -1.525, seat); // 後席の背もたれ（上・わずかに寝かせる）
  for (const sx of [-0.34, 0.34]) { interior.box(sx - 0.12, 1.04, -1.535, sx + 0.12, 1.145, -1.492, seatD); for (const hx of [-0.07, 0.07]) interior.box(sx + hx - 0.008, 1.02, -1.535, sx + hx + 0.008, 1.04, -1.52, { c: [0.6, 0.6, 0.62] }); } // 後席のヘッドレスト（ステー付き）
  // 床（後席の足元は一段低く）・内張り・天井（後席の頭上まで）
  // 修正124：床板の角（ロッカー部）・左右の内張り（ベルトライン付近と後端）・天井の内張り（ルーフの角とリアガラス）が外板を貫通していたので、外板の内側に収める
  interior.box(-Wh + 0.07, 0.22, -1.5, Wh - 0.07, 0.26, zW - 0.1, { c: [0.12, 0.12, 0.12] });
  for (const s of [1, -1]) interior.box(s * (Wh - 0.106) - 0.02, 0.3, -1.5, s * (Wh - 0.106) + 0.02, belt + 0.03, zW - 0.2, beige);
  interior.box(-Wh + 0.28, p.H - 0.09, -1.10, Wh - 0.28, p.H - 0.06, p.L / 2 - p.wsT - 0.05, { c: [0.75, 0.73, 0.68] });
  // ルームミラー
  const zFt = p.L / 2 - p.wsT;
  interior.box(-0.11, p.H - 0.22, zFt - 0.12, 0.11, p.H - 0.15, zFt - 0.08, { c: [0.1, 0.1, 0.1] });
  interior.beam([0, p.H - 0.07, zFt - 0.04], [0, p.H - 0.15, zFt - 0.1], 0.012, { c: [0.12, 0.12, 0.12] }); // ミラーの支柱（天井から）
  for (const sx of [-1, 1]) { interior.box(sx > 0 ? 0.06 : -0.45, p.H - 0.115, zFt - 0.34, sx > 0 ? 0.45 : -0.06, p.H - 0.093, zFt - 0.06, { c: [0.72, 0.7, 0.65] }); interior.beam([sx * 0.08, p.H - 0.07, zFt - 0.08], [sx * 0.08, p.H - 0.1, zFt - 0.08], 0.008, { c: [0.3, 0.3, 0.3] }); } // サンバイザー（天井に付く）
  interior.box(-0.1, p.H - 0.215, zFt - 0.121, 0.1, p.H - 0.155, zFt - 0.119, { c: [0.6, 0.7, 0.8], mat: 5 });
  // ステアリング（原点中心、z+向きに面する）
  const sr = 0.18, n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    steer.beam([Math.cos(a0) * sr, Math.sin(a0) * sr, 0], [Math.cos(a1) * sr, Math.sin(a1) * sr, 0], 0.018, { c: [0.2, 0.2, 0.22] });
  }
  steer.cbox(0, 0, 0.01, 0.12, 0.09, 0.05, { c: [0.12, 0.12, 0.13] });
  steer.beam([0, 0, 0], [-sr, 0, 0], 0.014, { c: [0.1, 0.1, 0.1] }); steer.beam([0, 0, 0], [sr, 0, 0], 0.014, { c: [0.1, 0.1, 0.1] });
  steer.beam([0, 0, 0], [0, -sr, 0], 0.014, { c: [0.1, 0.1, 0.1] });
  steer.beam([0, 0, 0.02], [0, 0, 0.35], 0.03, { c: [0.1, 0.1, 0.1] });
  needle.box(-0.003, 0, -0.002, 0.003, 0.055, 0.002, { c: [1, 0.3, 0.1], mat: 5 });
  const meterGlow = new GB(); meterGlow.quadN([dx - 0.07, belt - 0.095, zW - 0.653], [dx + 0.07, belt - 0.095, zW - 0.653], [dx + 0.07, belt + 0.045, zW - 0.653], [dx - 0.07, belt + 0.045, zW - 0.653], [0, 0, -1], { c: [0.2, 1, 0.45], mat: 8 }); // エコ運転中のグリーン照明
  return { p, body, glass, interior, wheel: wheelG, wheelR, steer, needle, driverX: dx, eye: [dx, 1.2, -0.51], /* 修正113・114：旧 [dx, 1.16, -0.42]（座面より前に浮いていた） */ wheelPos: [[-0.6665, p._zf, 1], [0.6665, p._zf, 1], [-0.6665, p._zr, 0], [0.6665, p._zr, 0]], steerPos: [dx, 0.85, -0.15], meterGlow, meterPos: [dx, belt - 0.025, zW - 0.656] }; // 修正114：旧 steerPos [dx, belt-0.19, zW-0.76]、meterPos [dx, belt+0.03, zW-0.656]
}

// v0.5.1 セミトレーラー：トラクタ（けん引車）は buildHull に車長 tL で作り、トレーラー（バン型・後3軸）は別メッシュ。描画時に連結角を付けて並べる
export function tractorDef(m) { return { ...m, L: m.semi.tL }; }
export function buildTrailer(gb, m, lod = 0) {
  const W = m.W, Wh = W / 2, L = m.semi.kL, zF = L / 2, zR = -L / 2, r = 0.5, bedY = 1.25, top = m.boxH, n = lod ? 8 : 16;
  const wall = { c: [0.94, 0.94, 0.92], side: { lay: L_METAL(), tw: 2.4, th: top - bedY } }, dark = { c: [0.12, 0.12, 0.13] };
  gb.box(-Wh, bedY, zR, Wh, top, zF, wall); // 荷箱
  gb.box(-Wh + 0.3, bedY - 0.25, zR + 0.3, Wh - 0.3, bedY, zF - 0.6, dark); // 台枠
  gb.box(-0.12, bedY - 0.35, zF - 1.1, 0.12, bedY, zF - 0.9, dark); // キングピン
  for (const sg of [1, -1]) { // 補助脚
    gb.box(sg * (Wh - 0.35) - 0.06, 0.12, zF - 3.2, sg * (Wh - 0.35) + 0.06, bedY - 0.25, zF - 3.05, { c: [0.3, 0.3, 0.32] });
    gb.box(sg * (Wh - 0.35) - 0.15, 0.1, zF - 3.25, sg * (Wh - 0.35) + 0.15, 0.14, zF - 3.0, { c: [0.3, 0.3, 0.32] });
  }
  gb.box(-Wh, 0.35, zR + 2.8, -Wh + 0.05, bedY - 0.25, zF - 4.5, { c: [0.85, 0.85, 0.85] }); gb.box(Wh - 0.05, 0.35, zR + 2.8, Wh, bedY - 0.25, zF - 4.5, { c: [0.85, 0.85, 0.85] }); // サイドガード
  if (lod < 2) { gb.quadN([-0.01, bedY + 0.1, zR - 0.006], [0.01, bedY + 0.1, zR - 0.006], [0.01, top - 0.1, zR - 0.006], [-0.01, top - 0.1, zR - 0.006], [0, 0, -1], dark); }
  gb.box(-Wh, 0.45, zR - 0.05, Wh, 0.6, zR + 0.1, dark); // リアバンパー
  for (const sg of [1, -1]) { const x0 = sg * (Wh - 0.08), x1 = sg * (Wh - 0.42); gb.quadN([Math.min(x0, x1), 0.62, zR - 0.06], [Math.max(x0, x1), 0.62, zR - 0.06], [Math.max(x0, x1), 0.8, zR - 0.06], [Math.min(x0, x1), 0.8, zR - 0.06], [0, 0, -1], { c: [0.82, 0.05, 0.06], mat: 4 }); }
  for (const sg of [1, -1]) for (let k = 0; k < 4; k++) gb.box(sg * Wh - 0.02, bedY + 0.05, zR + 1 + k * 3.6, sg * Wh + 0.02, bedY + 0.12, zR + 1.15 + k * 3.6, { c: [1, 0.55, 0.05], mat: 8 }); // 側面のマーカー
  for (const z of [zR + 1.2, zR + 2.5, zR + 3.8]) for (const sg of [1, -1]) gb.cylX(sg * (Wh - 0.25), r, z, r, 0.45, n, { c: [0.1, 0.1, 0.1] }, true, { c: [0.55, 0.56, 0.58] });
  gb.flat(-Wh + 0.1, zR + 0.2, Wh - 0.1, zF - 0.2, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
}
function L_METAL() { return L.METAL; }
