// 車両モデル：ミライース（プレイヤー）＋NPC 50車種のパラメトリック・ローポリモデル
// ※実車の正確な再現ではなく、寸法・シルエットを参考にした簡易モデル（仮モデル）。ロゴ・エンブレムは含まない。
import { GB, hex } from './geo.js?v=0.9.41';
import { clamp } from './math.js?v=0.9.41';
import { L } from './textures.js?v=0.9.41';
import { KEIG } from './kei_data.js?v=0.9.41';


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
  ['ムーヴキャンバス', 'ダイハツ', 'kei', { H: 1.655, belt: 0.98, ws: 0.9, wsT: 1.55, rgb: 0.04, rg: 0.14, light: 'round', two: 1, slide: 1 }, 'PK MG BE LB W'],
  ['N-WGN', 'ホンダ', 'kei', { H: 1.675, wb: 2.52, belt: 0.99, ws: 0.92, wsT: 1.62, rg: 0.2, light: 'round' }, 'PW S BK LB BE'],
  ['N-ONE', 'ホンダ', 'kei', { H: 1.545, wb: 2.52, light: 'round', ws: 0.98, wsT: 1.75, rg: 0.28, two: 1 }, 'W BK R Y G'],
  ['デイズ', '日産', 'kei', { H: 1.64, wb: 2.495, belt: 0.98, ws: 0.94, wsT: 1.64, rg: 0.2, grille: 0.6 }, 'PW S BK BL BR'],
  ['eKワゴン', '三菱', 'kei', { H: 1.64, wb: 2.495, belt: 0.98, ws: 0.94, wsT: 1.64, rg: 0.22, grille: 0.4 }, 'W S BK BE NV'],
  ['ハスラー', 'スズキ', 'kei', { H: 1.68, belt: 1.0, hood: 0.88, ws: 0.88, wsT: 1.52, rgb: 0.04, rg: 0.12, r: 0.29, light: 'round', two: 1, rails: 1 }, 'OR LB Y W G'],
  ['タフト', 'ダイハツ', 'kei', { H: 1.63, belt: 1.0, hood: 0.88, ws: 0.88, wsT: 1.55, rgb: 0.03, rg: 0.1, r: 0.29, light: 'slim', rails: 1 }, 'KH W BK S OR'],
  ['ラパン', 'スズキ', 'kei', { H: 1.525, ws: 0.95, wsT: 1.62, rgb: 0.04, rg: 0.14, light: 'round', grille: 0.1 }, 'BE PK W LB MG'],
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
  ['ジムニー（軽SUV）', 'スズキ', 'kei', { H: 1.725, wb: 2.25, belt: 1.04, hood: 0.96, ws: 1.05, wsT: 1.38, rgb: 0.04, rg: 0.08, r: 0.34, rear: 'box', light: 'round', grille: 0.7, perf: [1.8, 32, 0.9], w: 0.6 }, 'KH W BK Y G'],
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

// プレイヤー車種定義（修正133・v0.9.35）：車種ごとのパラメータをここへ集約し、buildPlayerCar が定義を受け取って組み立てる。
// 車種を足すときは、①変換データ（*_data.js）を GLB_DATA へ登録 ②PLAYER_CARS へ定義を1件追加、だけでよい。
//  p＝寸法・物理の基礎値（MIRA へ流し込む）、spec＝ゲーム側内装の調整値、seatPos＝passengers.js の座席位置、mass＝車重＋乗員(kg)
//  内装 spec の決め方は kei の実測コメント（修正131）を参照。V4車種は変換時の実測（窓開口・ダッシュ・座席）から規則で導出した。
export const PLAYER_CARS = [
  { id: 'kei', cat: 'kei', name: 'ミライース', maker: 'ダイハツ', data: 'kei', mass: 745, pt: 'ice',
    p: { ...CAT.kei, name: 'ミライース', L: 3.395, W: 1.475, H: 1.5, wb: 2.455, belt: 0.97, hood: 0.77, ws: 0.9475, wsT: 1.5775, rgb: 0.14, rg: 0.34, r: 0.2775, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255 }, // 修正131（v0.9.33）
    colors: [['セラミックグリーンメタリック', '#9dbcae'], ['スカイブルーメタリック', '#9ccbd8'], ['ブライトシルバーメタリック', '#bfc3c7'], ['ファイアークォーツレッドメタリック', '#a3202b'], ['ブラックマイカメタリック', '#19191d']],
    seatPos: { driver: [-0.36, 0.47, 0.25], front: [0.34, 0.47, 0.25], rearR: [-0.34, 0.45, -0.97], rearL: [0.34, 0.45, -0.97] },
    spec: { dx: -0.36, cowlFar: 1.02, meterHoodTop: 0.05, meterY: [-0.09, 0.04], glowY: [-0.095, 0.045], meterPosY: -0.025,
      seatF: { cush: [0.09, 0.55], backL: [0.01, 0.07], backU: [-0.04, 0.02], head: [-0.06, 0.0], stay: [-0.03, -0.01], rail: [0.11, 0.51] },
      seatR: { bench: [-1.15, -0.65], backL: [-1.24, -1.18], backUHalf: 0.55, backU: [-1.22, -1.17], head: [-1.24, -1.195], stay: [-1.24, -1.215] },
      floorInset: 0.07, floorRear: -1.44, panelInset: 0.106, panelRear: -1.1, ceilRear: -1.00,
      mirror: { y: [-0.22, -0.15], z: [0.34, 0.38], beam: [[-0.115, 0.28], [-0.15, 0.355]], visorY: [-0.159, -0.137], visorZ: [0.10, 0.38], visorBeamZ: 0.14, glassY: [-0.215, -0.155], glassZ: 0.339 },
      eye: [-0.36, 1.2, 0.26], wheelPos: [[-0.6525, 1.175, 1], [0.6525, 1.175, 1], [-0.6475, -1.28, 0], [0.6475, -1.28, 0]], steerPos: [-0.36, 0.85, 0.58], flat: [0.64, 1.5] } },
  { id: 'alto', cat: 'kei', name: 'アルト', maker: 'スズキ', data: 'alto', mass: 730, pt: 'ice',
    p: { ...CAT.kei, name: 'アルト', L: 3.395, W: 1.499, H: 1.524, wb: 2.46, belt: 0.98, hood: 0.83, ws: 0.87, wsT: 1.45, rgb: 0.14, rg: 0.32, r: 0.278, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('W S BK R BE'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 0.919, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.271, "mirror": {"y": [-0.22, -0.15], "z": [0.467, 0.507], "beam": [[-0.115, 0.367], [-0.16, 0.477]], "visorY": [-0.159, -0.137], "visorZ": [0.243, 0.523], "visorBeamZ": 0.283, "glassY": [-0.215, -0.155], "glassZ": 0.466}, "eye": [-0.34, 1.2, 0.029], "wheelPos": [[-0.634, 1.182, 1], [0.634, 1.182, 1], [-0.634, -1.278, 0], [0.634, -1.278, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.67, 1.52]} },
  { id: 'aqua', cat: 'cmp', name: 'アクア', maker: 'トヨタ', data: 'aqua', mass: 1130, pt: 'hv',
    p: { ...CAT.cmp, name: 'アクア', L: 4.08, W: 1.706, H: 1.48, wb: 2.6, belt: 0.9, hood: 0.75, ws: 0.99, wsT: 1.92, rgb: 0.2, rg: 0.5, r: 0.313, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL BE'),
    seatPos: { driver: [-0.39, 0.47, -0.046], front: [0.39, 0.47, -0.046], rearR: [-0.37, 0.45, -0.888], rearL: [0.37, 0.45, -0.888] },
    spec: {"dx": -0.39, "cowlFar": 1.274, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.206, 0.406], "backL": [-0.286, -0.226], "backU": [-0.336, -0.276], "head": [-0.356, -0.296], "stay": [-0.326, -0.306], "rail": [-0.186, 0.366]}, "seatR": {"bench": [-1.018, -0.407], "backL": [-1.128, -1.068], "backUHalf": 0.62, "backU": [-1.108, -1.058], "head": [-1.128, -1.083], "stay": [-1.128, -1.103]}, "floorInset": 0.08, "floorRear": -1.288, "panelInset": 0.11, "panelRear": -0.988, "ceilRear": -1.235, "mirror": {"y": [-0.22, -0.15], "z": [0.365, 0.405], "beam": [[-0.115, 0.265], [-0.16, 0.375]], "visorY": [-0.159, -0.137], "visorZ": [0.089, 0.369], "visorBeamZ": 0.129, "glassY": [-0.215, -0.155], "glassZ": 0.364}, "eye": [-0.39, 1.17, -0.036], "wheelPos": [[-0.7355, 1.2, 1], [0.7355, 1.2, 1], [-0.7355, -1.4, 0], [0.7355, -1.4, 0]], "steerPos": [-0.39, 0.87, 0.304], "flat": [0.77, 1.86]} },
  { id: 'camry', cat: 'sed', name: 'カムリ', maker: 'トヨタ', data: 'camry', mass: 1540, pt: 'hv',
    p: { ...CAT.sed, name: 'カムリ', L: 4.92, W: 1.869, H: 1.447, wb: 2.825, belt: 0.88, hood: 0.73, ws: 1.14, wsT: 2.54, rgb: 0.95, rg: 1.55, r: 0.337, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.8, 40, 1] }, // V4実測（fleet-v4）
    colors: cols('PW BK S DR'),
    seatPos: { driver: [-0.42, 0.47, -0.088], front: [0.42, 0.47, -0.088], rearR: [-0.4, 0.45, -1.098], rearL: [0.4, 0.45, -1.098] },
    spec: {"dx": -0.42, "cowlFar": 1.174, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.248, 0.489], "backL": [-0.328, -0.268], "backU": [-0.378, -0.318], "head": [-0.398, -0.338], "stay": [-0.368, -0.348], "rail": [-0.228, 0.449]}, "seatR": {"bench": [-1.228, -0.491], "backL": [-1.338, -1.278], "backUHalf": 0.62, "backU": [-1.318, -1.268], "head": [-1.338, -1.293], "stay": [-1.338, -1.313]}, "floorInset": 0.08, "floorRear": -1.498, "panelInset": 0.11, "panelRear": -1.198, "ceilRear": -1.144, "mirror": {"y": [-0.22, -0.15], "z": [0.22, 0.26], "beam": [[-0.115, 0.12], [-0.16, 0.23]], "visorY": [-0.159, -0.137], "visorZ": [-0.065, 0.215], "visorBeamZ": -0.025, "glassY": [-0.215, -0.155], "glassZ": 0.219}, "eye": [-0.42, 1.14, -0.078], "wheelPos": [[-0.808, 1.478, 1], [0.808, 1.478, 1], [-0.808, -1.347, 0], [0.808, -1.347, 0]], "steerPos": [-0.42, 0.87, 0.262], "flat": [0.85, 2.28]} },
  { id: 'canbus', cat: 'kei', name: 'ムーヴキャンバス', maker: 'ダイハツ', data: 'canbus', mass: 960, pt: 'ice',
    p: { ...CAT.kei, name: 'ムーヴキャンバス', L: 3.395, W: 1.489, H: 1.654, wb: 2.46, belt: 1, hood: 0.85, ws: 0.87, wsT: 1.28, rgb: 0.14, rg: 0.32, r: 0.279, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('PK MG BE LB W'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.054, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.422, "mirror": {"y": [-0.22, -0.15], "z": [0.609, 0.649], "beam": [[-0.115, 0.509], [-0.16, 0.619]], "visorY": [-0.159, -0.137], "visorZ": [0.397, 0.677], "visorBeamZ": 0.437, "glassY": [-0.215, -0.155], "glassZ": 0.608}, "eye": [-0.34, 1.31, 0.029], "wheelPos": [[-0.634, 1.177, 1], [0.634, 1.177, 1], [-0.634, -1.283, 0], [0.634, -1.283, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'corolla', cat: 'sed', name: 'カローラ', maker: 'トヨタ', data: 'corolla', mass: 1370, pt: 'hv',
    p: { ...CAT.sed, name: 'カローラ', L: 4.495, W: 1.774, H: 1.432, wb: 2.64, belt: 0.87, hood: 0.72, ws: 1.06, wsT: 2.31, rgb: 0.95, rg: 1.55, r: 0.314, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.8, 40, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL G'),
    seatPos: { driver: [-0.4, 0.47, -0.067], front: [0.4, 0.47, -0.067], rearR: [-0.38, 0.45, -0.992], rearL: [0.38, 0.45, -0.992] },
    spec: {"dx": -0.4, "cowlFar": 1.093, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.227, 0.447], "backL": [-0.307, -0.247], "backU": [-0.357, -0.297], "head": [-0.377, -0.317], "stay": [-0.347, -0.327], "rail": [-0.207, 0.407]}, "seatR": {"bench": [-1.122, -0.448], "backL": [-1.232, -1.172], "backUHalf": 0.62, "backU": [-1.212, -1.162], "head": [-1.232, -1.187], "stay": [-1.232, -1.207]}, "floorInset": 0.08, "floorRear": -1.392, "panelInset": 0.11, "panelRear": -1.092, "ceilRear": -1.049, "mirror": {"y": [-0.22, -0.15], "z": [0.228, 0.268], "beam": [[-0.115, 0.128], [-0.16, 0.238]], "visorY": [-0.159, -0.137], "visorZ": [-0.047, 0.233], "visorBeamZ": -0.007, "glassY": [-0.215, -0.155], "glassZ": 0.227}, "eye": [-0.4, 1.13, -0.057], "wheelPos": [[-0.7605, 1.3225, 1], [0.7605, 1.3225, 1], [-0.7605, -1.3175, 0], [0.7605, -1.3175, 0]], "steerPos": [-0.4, 0.87, 0.283], "flat": [0.81, 2.07]} },
  { id: 'crown', cat: 'sed', name: 'クラウン', maker: 'トヨタ', data: 'crown', mass: 1730, pt: 'hv',
    p: { ...CAT.sed, name: 'クラウン', L: 5.03, W: 1.902, H: 1.471, wb: 3, belt: 0.93, hood: 0.78, ws: 1.16, wsT: 2.7, rgb: 0.95, rg: 1.55, r: 0.3397, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.8, 40, 1] }, // V4実測（fleet-v4）
    colors: cols('PW BK S NV'),
    seatPos: { driver: [-0.43, 0.47, -0.094], front: [0.43, 0.47, -0.094], rearR: [-0.41, 0.45, -1.125], rearL: [0.41, 0.45, -1.125] },
    spec: {"dx": -0.43, "cowlFar": 0.984, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.254, 0.5], "backL": [-0.334, -0.274], "backU": [-0.384, -0.324], "head": [-0.404, -0.344], "stay": [-0.374, -0.354], "rail": [-0.234, 0.46]}, "seatR": {"bench": [-1.255, -0.502], "backL": [-1.365, -1.305], "backUHalf": 0.62, "backU": [-1.345, -1.295], "head": [-1.365, -1.32], "stay": [-1.365, -1.34]}, "floorInset": 0.08, "floorRear": -1.525, "panelInset": 0.11, "panelRear": -1.225, "ceilRear": -1.281, "mirror": {"y": [-0.22, -0.15], "z": [0.12, 0.16], "beam": [[-0.115, 0.02], [-0.16, 0.13]], "visorY": [-0.159, -0.137], "visorZ": [-0.161, 0.119], "visorBeamZ": -0.121, "glassY": [-0.215, -0.155], "glassZ": 0.119}, "eye": [-0.43, 1.16, -0.084], "wheelPos": [[-0.833, 1.63, 1], [0.833, 1.63, 1], [-0.833, -1.37, 0], [0.833, -1.37, 0]], "steerPos": [-0.43, 0.87, 0.256], "flat": [0.87, 2.33]} },
  { id: 'dayz', cat: 'kei', name: 'デイズ', maker: '日産', data: 'dayz', mass: 900, pt: 'ice',
    p: { ...CAT.kei, name: 'デイズ', L: 3.395, W: 1.488, H: 1.639, wb: 2.495, belt: 0.93, hood: 0.78, ws: 0.87, wsT: 1.58, rgb: 0.14, rg: 0.32, r: 0.279, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL BR'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.23, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.28, "mirror": {"y": [-0.22, -0.15], "z": [0.345, 0.385], "beam": [[-0.115, 0.245], [-0.16, 0.355]], "visorY": [-0.159, -0.137], "visorZ": [0.095, 0.375], "visorBeamZ": 0.135, "glassY": [-0.215, -0.155], "glassZ": 0.344}, "eye": [-0.34, 1.29, 0.029], "wheelPos": [[-0.634, 1.171, 1], [0.634, 1.171, 1], [-0.634, -1.324, 0], [0.634, -1.324, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'ekspace', cat: 'sh', name: 'eKスペース', maker: '三菱', data: 'ekspace', mass: 990, pt: 'ice',
    p: { ...CAT.sh, name: 'eKスペース', L: 3.395, W: 1.488, H: 1.779, wb: 2.495, belt: 1.05, hood: 0.9, ws: 0.87, wsT: 1.22, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW S BK LB'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.181, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.47, "mirror": {"y": [-0.22, -0.15], "z": [0.682, 0.722], "beam": [[-0.115, 0.582], [-0.16, 0.692]], "visorY": [-0.159, -0.137], "visorZ": [0.469, 0.749], "visorBeamZ": 0.509, "glassY": [-0.215, -0.155], "glassZ": 0.681}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.177, 1], [0.634, 1.177, 1], [-0.634, -1.318, 0], [0.634, -1.318, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'ekwagon', cat: 'kei', name: 'eKワゴン', maker: '三菱', data: 'ekwagon', mass: 900, pt: 'ice',
    p: { ...CAT.kei, name: 'eKワゴン', L: 3.395, W: 1.488, H: 1.639, wb: 2.495, belt: 0.93, hood: 0.78, ws: 0.87, wsT: 1.58, rgb: 0.14, rg: 0.32, r: 0.279, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('W S BK BE NV'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.23, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.28, "mirror": {"y": [-0.22, -0.15], "z": [0.345, 0.385], "beam": [[-0.115, 0.245], [-0.16, 0.355]], "visorY": [-0.159, -0.137], "visorZ": [0.095, 0.375], "visorBeamZ": 0.135, "glassY": [-0.215, -0.155], "glassZ": 0.344}, "eye": [-0.34, 1.29, 0.029], "wheelPos": [[-0.634, 1.171, 1], [0.634, 1.171, 1], [-0.634, -1.324, 0], [0.634, -1.324, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'fit', cat: 'cmp', name: 'フィット', maker: 'ホンダ', data: 'fit', mass: 1120, pt: 'hv',
    p: { ...CAT.cmp, name: 'フィット', L: 3.995, W: 1.706, H: 1.51, wb: 2.53, belt: 0.85, hood: 0.7, ws: 0.97, wsT: 1.78, rgb: 0.2, rg: 0.5, r: 0.307, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK LB BE'),
    seatPos: { driver: [-0.39, 0.47, -0.041], front: [0.39, 0.47, -0.041], rearR: [-0.37, 0.45, -0.867], rearL: [0.37, 0.45, -0.867] },
    spec: {"dx": -0.39, "cowlFar": 1.415, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.201, 0.397], "backL": [-0.281, -0.221], "backU": [-0.331, -0.271], "head": [-0.351, -0.291], "stay": [-0.321, -0.301], "rail": [-0.181, 0.357]}, "seatR": {"bench": [-0.997, -0.398], "backL": [-1.107, -1.047], "backUHalf": 0.62, "backU": [-1.087, -1.037], "head": [-1.107, -1.062], "stay": [-1.107, -1.082]}, "floorInset": 0.08, "floorRear": -1.267, "panelInset": 0.11, "panelRear": -0.967, "ceilRear": -1.32, "mirror": {"y": [-0.22, -0.15], "z": [0.434, 0.474], "beam": [[-0.115, 0.334], [-0.16, 0.444]], "visorY": [-0.159, -0.137], "visorZ": [0.167, 0.447], "visorBeamZ": 0.207, "glassY": [-0.215, -0.155], "glassZ": 0.433}, "eye": [-0.39, 1.19, -0.031], "wheelPos": [[-0.7355, 1.1625, 1], [0.7355, 1.1625, 1], [-0.7355, -1.3675, 0], [0.7355, -1.3675, 0]], "steerPos": [-0.39, 0.87, 0.309], "flat": [0.77, 1.82]} },
  { id: 'hustler', cat: 'kei', name: 'ハスラー', maker: 'スズキ', data: 'hustler', mass: 880, pt: 'ice',
    p: { ...CAT.kei, name: 'ハスラー', L: 3.395, W: 1.458, H: 1.679, wb: 2.46, belt: 1.03, hood: 0.88, ws: 0.87, wsT: 1.38, rgb: 0.14, rg: 0.32, r: 0.301, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('OR LB Y W G'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 0.84, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.396, "mirror": {"y": [-0.22, -0.15], "z": [0.506, 0.546], "beam": [[-0.115, 0.406], [-0.16, 0.516]], "visorY": [-0.159, -0.137], "visorZ": [0.304, 0.584], "visorBeamZ": 0.344, "glassY": [-0.215, -0.155], "glassZ": 0.505}, "eye": [-0.34, 1.33, 0.029], "wheelPos": [[-0.634, 1.177, 1], [0.634, 1.177, 1], [-0.634, -1.283, 0], [0.634, -1.283, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.65, 1.52]} },
  { id: 'lapin', cat: 'kei', name: 'ラパン', maker: 'スズキ', data: 'lapin', mass: 760, pt: 'ice',
    p: { ...CAT.kei, name: 'ラパン', L: 3.395, W: 1.456, H: 1.524, wb: 2.46, belt: 0.93, hood: 0.78, ws: 0.87, wsT: 1.54, rgb: 0.14, rg: 0.32, r: 0.278, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('BE PK W LB MG'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 0.88, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.24, "mirror": {"y": [-0.22, -0.15], "z": [0.34, 0.38], "beam": [[-0.115, 0.24], [-0.16, 0.35]], "visorY": [-0.159, -0.137], "visorZ": [0.111, 0.391], "visorBeamZ": 0.151, "glassY": [-0.215, -0.155], "glassZ": 0.339}, "eye": [-0.34, 1.2, 0.029], "wheelPos": [[-0.634, 1.186, 1], [0.634, 1.186, 1], [-0.634, -1.274, 0], [0.634, -1.274, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.65, 1.52]} },
  { id: 'mazda2', cat: 'cmp', name: 'MAZDA2', maker: 'マツダ', data: 'mazda2', mass: 1090, pt: 'ice',
    p: { ...CAT.cmp, name: 'MAZDA2', L: 4.08, W: 1.722, H: 1.52, wb: 2.57, belt: 0.91, hood: 0.76, ws: 0.99, wsT: 2.03, rgb: 0.2, rg: 0.5, r: 0.311, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('W S BK DR NV'),
    seatPos: { driver: [-0.39, 0.47, -0.046], front: [0.39, 0.47, -0.046], rearR: [-0.37, 0.45, -0.888], rearL: [0.37, 0.45, -0.888] },
    spec: {"dx": -0.39, "cowlFar": 1.053, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.206, 0.406], "backL": [-0.286, -0.226], "backU": [-0.336, -0.276], "head": [-0.356, -0.296], "stay": [-0.326, -0.306], "rail": [-0.186, 0.366]}, "seatR": {"bench": [-1.018, -0.407], "backL": [-1.128, -1.068], "backUHalf": 0.62, "backU": [-1.108, -1.058], "head": [-1.128, -1.083], "stay": [-1.128, -1.103]}, "floorInset": 0.08, "floorRear": -1.288, "panelInset": 0.11, "panelRear": -0.988, "ceilRear": -1.184, "mirror": {"y": [-0.22, -0.15], "z": [0.24, 0.28], "beam": [[-0.115, 0.14], [-0.16, 0.25]], "visorY": [-0.159, -0.137], "visorZ": [-0.018, 0.262], "visorBeamZ": 0.022, "glassY": [-0.215, -0.155], "glassZ": 0.239}, "eye": [-0.39, 1.2, -0.036], "wheelPos": [[-0.7355, 1.168, 1], [0.7355, 1.168, 1], [-0.7355, -1.402, 0], [0.7355, -1.402, 0]], "steerPos": [-0.39, 0.87, 0.304], "flat": [0.78, 1.86]} },
  { id: 'mazda3', cat: 'sed', name: 'MAZDA3セダン', maker: 'マツダ', data: 'mazda3', mass: 1420, pt: 'ice',
    p: { ...CAT.sed, name: 'MAZDA3セダン', L: 4.66, W: 1.824, H: 1.442, wb: 2.725, belt: 0.88, hood: 0.73, ws: 1.09, wsT: 2.44, rgb: 0.95, rg: 1.55, r: 0.326, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.8, 40, 1] }, // V4実測（fleet-v4）
    colors: cols('W S BK DR G'),
    seatPos: { driver: [-0.41, 0.47, -0.075], front: [0.41, 0.47, -0.075], rearR: [-0.39, 0.45, -1.033], rearL: [0.39, 0.45, -1.033] },
    spec: {"dx": -0.41, "cowlFar": 1.036, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.235, 0.463], "backL": [-0.315, -0.255], "backU": [-0.365, -0.305], "head": [-0.385, -0.325], "stay": [-0.355, -0.335], "rail": [-0.215, 0.423]}, "seatR": {"bench": [-1.163, -0.465], "backL": [-1.273, -1.213], "backUHalf": 0.62, "backU": [-1.253, -1.203], "head": [-1.273, -1.228], "stay": [-1.273, -1.248]}, "floorInset": 0.08, "floorRear": -1.433, "panelInset": 0.11, "panelRear": -1.133, "ceilRear": -1.068, "mirror": {"y": [-0.22, -0.15], "z": [0.177, 0.217], "beam": [[-0.115, 0.077], [-0.16, 0.187]], "visorY": [-0.159, -0.137], "visorZ": [-0.098, 0.182], "visorBeamZ": -0.058, "glassY": [-0.215, -0.155], "glassZ": 0.176}, "eye": [-0.41, 1.14, -0.065], "wheelPos": [[-0.7855, 1.421, 1], [0.7855, 1.421, 1], [-0.7855, -1.304, 0], [0.7855, -1.304, 0]], "steerPos": [-0.41, 0.87, 0.275], "flat": [0.83, 2.15]} },
  { id: 'move', cat: 'kei', name: 'ムーヴ', maker: 'ダイハツ', data: 'move', mass: 900, pt: 'ice',
    p: { ...CAT.kei, name: 'ムーヴ', L: 3.395, W: 1.494, H: 1.654, wb: 2.46, belt: 0.96, hood: 0.81, ws: 0.87, wsT: 1.5, rgb: 0.14, rg: 0.32, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK DR BL'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.235, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.334, "mirror": {"y": [-0.22, -0.15], "z": [0.432, 0.472], "beam": [[-0.115, 0.332], [-0.16, 0.442]], "visorY": [-0.159, -0.137], "visorZ": [0.187, 0.467], "visorBeamZ": 0.227, "glassY": [-0.215, -0.155], "glassZ": 0.431}, "eye": [-0.34, 1.31, 0.029], "wheelPos": [[-0.634, 1.183, 1], [0.634, 1.183, 1], [-0.634, -1.277, 0], [0.634, -1.277, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.67, 1.52]} },
  { id: 'nbox', cat: 'sh', name: 'N-BOX', maker: 'ホンダ', data: 'nbox', mass: 1020, pt: 'ice',
    p: { ...CAT.sh, name: 'N-BOX', L: 3.395, W: 1.489, H: 1.789, wb: 2.52, belt: 1.01, hood: 0.86, ws: 0.87, wsT: 1.14, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BE MG GD'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.145, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.485, "mirror": {"y": [-0.22, -0.15], "z": [0.742, 0.782], "beam": [[-0.115, 0.642], [-0.16, 0.752]], "visorY": [-0.159, -0.137], "visorZ": [0.539, 0.819], "visorBeamZ": 0.579, "glassY": [-0.215, -0.155], "glassZ": 0.741}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.216, 1], [0.634, 1.216, 1], [-0.634, -1.304, 0], [0.634, -1.304, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'nboxc', cat: 'sh', name: 'N-BOXカスタム', maker: 'ホンダ', data: 'nboxc', mass: 1030, pt: 'ice',
    p: { ...CAT.sh, name: 'N-BOXカスタム', L: 3.395, W: 1.489, H: 1.789, wb: 2.52, belt: 1.01, hood: 0.86, ws: 0.87, wsT: 1.14, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW BK S DR NV'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.145, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.485, "mirror": {"y": [-0.22, -0.15], "z": [0.742, 0.782], "beam": [[-0.115, 0.642], [-0.16, 0.752]], "visorY": [-0.159, -0.137], "visorZ": [0.539, 0.819], "visorBeamZ": 0.579, "glassY": [-0.215, -0.155], "glassZ": 0.741}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.216, 1], [0.634, 1.216, 1], [-0.634, -1.304, 0], [0.634, -1.304, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'none', cat: 'kei', name: 'N-ONE', maker: 'ホンダ', data: 'none', mass: 880, pt: 'ice',
    p: { ...CAT.kei, name: 'N-ONE', L: 3.395, W: 1.488, H: 1.544, wb: 2.52, belt: 0.91, hood: 0.76, ws: 0.87, wsT: 1.57, rgb: 0.14, rg: 0.32, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('W BK R Y G'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 0.893, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.264, "mirror": {"y": [-0.22, -0.15], "z": [0.319, 0.359], "beam": [[-0.115, 0.219], [-0.16, 0.329]], "visorY": [-0.159, -0.137], "visorZ": [0.09, 0.37], "visorBeamZ": 0.13, "glassY": [-0.215, -0.155], "glassZ": 0.318}, "eye": [-0.34, 1.22, 0.029], "wheelPos": [[-0.634, 1.192, 1], [0.634, 1.192, 1], [-0.634, -1.328, 0], [0.634, -1.328, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'note', cat: 'cmp', name: 'ノート', maker: '日産', data: 'note', mass: 1220, pt: 'hv',
    p: { ...CAT.cmp, name: 'ノート', L: 4.045, W: 1.706, H: 1.515, wb: 2.58, belt: 0.88, hood: 0.73, ws: 0.98, wsT: 1.87, rgb: 0.2, rg: 0.5, r: 0.313, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL R'),
    seatPos: { driver: [-0.39, 0.47, -0.044], front: [0.39, 0.47, -0.044], rearR: [-0.37, 0.45, -0.879], rearL: [0.37, 0.45, -0.879] },
    spec: {"dx": -0.39, "cowlFar": 1.344, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.204, 0.402], "backL": [-0.284, -0.224], "backU": [-0.334, -0.274], "head": [-0.354, -0.294], "stay": [-0.324, -0.304], "rail": [-0.184, 0.362]}, "seatR": {"bench": [-1.009, -0.403], "backL": [-1.119, -1.059], "backUHalf": 0.62, "backU": [-1.099, -1.049], "head": [-1.119, -1.074], "stay": [-1.119, -1.094]}, "floorInset": 0.08, "floorRear": -1.279, "panelInset": 0.11, "panelRear": -0.979, "ceilRear": -1.297, "mirror": {"y": [-0.22, -0.15], "z": [0.383, 0.423], "beam": [[-0.115, 0.283], [-0.16, 0.393]], "visorY": [-0.159, -0.137], "visorZ": [0.113, 0.393], "visorBeamZ": 0.153, "glassY": [-0.215, -0.155], "glassZ": 0.382}, "eye": [-0.39, 1.2, -0.034], "wheelPos": [[-0.7355, 1.1875, 1], [0.7355, 1.1875, 1], [-0.7355, -1.3925, 0], [0.7355, -1.3925, 0]], "steerPos": [-0.39, 0.87, 0.306], "flat": [0.77, 1.84]} },
  { id: 'nwgn', cat: 'kei', name: 'N-WGN', maker: 'ホンダ', data: 'nwgn', mass: 920, pt: 'ice',
    p: { ...CAT.kei, name: 'N-WGN', L: 3.395, W: 1.488, H: 1.674, wb: 2.52, belt: 0.94, hood: 0.79, ws: 0.87, wsT: 1.4, rgb: 0.14, rg: 0.32, r: 0.28, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK LB BE'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.075, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.376, "mirror": {"y": [-0.22, -0.15], "z": [0.495, 0.535], "beam": [[-0.115, 0.395], [-0.16, 0.505]], "visorY": [-0.159, -0.137], "visorZ": [0.276, 0.556], "visorBeamZ": 0.316, "glassY": [-0.215, -0.155], "glassZ": 0.494}, "eye": [-0.34, 1.32, 0.029], "wheelPos": [[-0.634, 1.207, 1], [0.634, 1.207, 1], [-0.634, -1.313, 0], [0.634, -1.313, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'roomy', cat: 'cmp', name: 'ルーミーカスタム', maker: 'トヨタ', data: 'roomy', mass: 1120, pt: 'ice',
    p: { ...CAT.cmp, name: 'ルーミーカスタム', L: 3.705, W: 1.681, H: 1.734, wb: 2.49, belt: 1, hood: 0.85, ws: 0.92, wsT: 1.37, rgb: 0.2, rg: 0.5, r: 0.288, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL BR'),
    seatPos: { driver: [-0.38, 0.47, -0.027], front: [0.38, 0.47, -0.027], rearR: [-0.36, 0.45, -0.794], rearL: [0.36, 0.45, -0.794] },
    spec: {"dx": -0.38, "cowlFar": 1.277, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.187, 0.368], "backL": [-0.267, -0.207], "backU": [-0.317, -0.257], "head": [-0.337, -0.277], "stay": [-0.307, -0.287], "rail": [-0.167, 0.328]}, "seatR": {"bench": [-0.924, -0.369], "backL": [-1.034, -0.974], "backUHalf": 0.62, "backU": [-1.014, -0.964], "head": [-1.034, -0.989], "stay": [-1.034, -1.009]}, "floorInset": 0.08, "floorRear": -1.194, "panelInset": 0.11, "panelRear": -0.894, "ceilRear": -1.552, "mirror": {"y": [-0.22, -0.15], "z": [0.696, 0.736], "beam": [[-0.115, 0.596], [-0.16, 0.706]], "visorY": [-0.159, -0.137], "visorZ": [0.476, 0.756], "visorBeamZ": 0.516, "glassY": [-0.215, -0.155], "glassZ": 0.695}, "eye": [-0.38, 1.37, -0.017], "wheelPos": [[-0.723, 1.1385, 1], [0.723, 1.1385, 1], [-0.723, -1.3515, 0], [0.723, -1.3515, 0]], "steerPos": [-0.38, 0.95, 0.423], "flat": [0.76, 1.67]} },
  { id: 'roox', cat: 'sh', name: 'ルークス', maker: '日産', data: 'roox', mass: 1010, pt: 'ice',
    p: { ...CAT.sh, name: 'ルークス', L: 3.395, W: 1.488, H: 1.779, wb: 2.495, belt: 1.05, hood: 0.9, ws: 0.87, wsT: 1.22, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BE BL'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.181, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.47, "mirror": {"y": [-0.22, -0.15], "z": [0.682, 0.722], "beam": [[-0.115, 0.582], [-0.16, 0.692]], "visorY": [-0.159, -0.137], "visorZ": [0.469, 0.749], "visorBeamZ": 0.509, "glassY": [-0.215, -0.155], "glassZ": 0.681}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.177, 1], [0.634, 1.177, 1], [-0.634, -1.318, 0], [0.634, -1.318, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'solio', cat: 'cmp', name: 'ソリオ', maker: 'スズキ', data: 'solio', mass: 1030, pt: 'ice',
    p: { ...CAT.cmp, name: 'ソリオ', L: 3.81, W: 1.656, H: 1.744, wb: 2.48, belt: 0.98, hood: 0.83, ws: 0.94, wsT: 1.44, rgb: 0.2, rg: 0.5, r: 0.305, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK LB BE'),
    seatPos: { driver: [-0.37, 0.47, -0.032], front: [0.37, 0.47, -0.032], rearR: [-0.35, 0.45, -0.821], rearL: [0.35, 0.45, -0.821] },
    spec: {"dx": -0.37, "cowlFar": 1.336, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.192, 0.379], "backL": [-0.272, -0.212], "backU": [-0.322, -0.262], "head": [-0.342, -0.282], "stay": [-0.312, -0.292], "rail": [-0.172, 0.339]}, "seatR": {"bench": [-0.951, -0.38], "backL": [-1.061, -1.001], "backUHalf": 0.61, "backU": [-1.041, -0.991], "head": [-1.061, -1.016], "stay": [-1.061, -1.036]}, "floorInset": 0.08, "floorRear": -1.221, "panelInset": 0.11, "panelRear": -0.921, "ceilRear": -1.574, "mirror": {"y": [-0.22, -0.15], "z": [0.683, 0.723], "beam": [[-0.115, 0.583], [-0.16, 0.693]], "visorY": [-0.159, -0.137], "visorZ": [0.459, 0.739], "visorBeamZ": 0.499, "glassY": [-0.215, -0.155], "glassZ": 0.682}, "eye": [-0.37, 1.38, -0.022], "wheelPos": [[-0.7105, 1.175, 1], [0.7105, 1.175, 1], [-0.7105, -1.305, 0], [0.7105, -1.305, 0]], "steerPos": [-0.37, 0.95, 0.418], "flat": [0.75, 1.73]} },
  { id: 'spacia', cat: 'sh', name: 'スペーシア', maker: 'スズキ', data: 'spacia', mass: 990, pt: 'ice',
    p: { ...CAT.sh, name: 'スペーシア', L: 3.395, W: 1.488, H: 1.784, wb: 2.46, belt: 1.02, hood: 0.87, ws: 0.87, wsT: 1.18, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW S BE MG OR'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.205, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.438, "mirror": {"y": [-0.22, -0.15], "z": [0.712, 0.752], "beam": [[-0.115, 0.612], [-0.16, 0.722]], "visorY": [-0.159, -0.137], "visorZ": [0.502, 0.782], "visorBeamZ": 0.542, "glassY": [-0.215, -0.155], "glassZ": 0.711}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.186, 1], [0.634, 1.186, 1], [-0.634, -1.274, 0], [0.634, -1.274, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'spaciac', cat: 'sh', name: 'スペーシアカスタム', maker: 'スズキ', data: 'spaciac', mass: 1000, pt: 'ice',
    p: { ...CAT.sh, name: 'スペーシアカスタム', L: 3.395, W: 1.488, H: 1.784, wb: 2.46, belt: 1.02, hood: 0.87, ws: 0.87, wsT: 1.18, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW BK S DG'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.205, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.438, "mirror": {"y": [-0.22, -0.15], "z": [0.712, 0.752], "beam": [[-0.115, 0.612], [-0.16, 0.722]], "visorY": [-0.159, -0.137], "visorZ": [0.502, 0.782], "visorBeamZ": 0.542, "glassY": [-0.215, -0.155], "glassZ": 0.711}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.186, 1], [0.634, 1.186, 1], [-0.634, -1.274, 0], [0.634, -1.274, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'swift', cat: 'cmp', name: 'スイフト', maker: 'スズキ', data: 'swift', mass: 1020, pt: 'ice',
    p: { ...CAT.cmp, name: 'スイフト', L: 3.86, W: 1.706, H: 1.495, wb: 2.45, belt: 0.93, hood: 0.78, ws: 0.95, wsT: 1.75, rgb: 0.2, rg: 0.5, r: 0.314, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('W S BK R BL'),
    seatPos: { driver: [-0.39, 0.47, -0.035], front: [0.39, 0.47, -0.035], rearR: [-0.37, 0.45, -0.833], rearL: [0.37, 0.45, -0.833] },
    spec: {"dx": -0.39, "cowlFar": 1.127, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.195, 0.384], "backL": [-0.275, -0.215], "backU": [-0.325, -0.265], "head": [-0.345, -0.285], "stay": [-0.315, -0.295], "rail": [-0.175, 0.344]}, "seatR": {"bench": [-0.963, -0.385], "backL": [-1.073, -1.013], "backUHalf": 0.62, "backU": [-1.053, -1.003], "head": [-1.073, -1.028], "stay": [-1.073, -1.048]}, "floorInset": 0.08, "floorRear": -1.233, "panelInset": 0.11, "panelRear": -0.933, "ceilRear": -1.285, "mirror": {"y": [-0.22, -0.15], "z": [0.404, 0.444], "beam": [[-0.115, 0.304], [-0.16, 0.414]], "visorY": [-0.159, -0.137], "visorZ": [0.148, 0.428], "visorBeamZ": 0.188, "glassY": [-0.215, -0.155], "glassZ": 0.403}, "eye": [-0.39, 1.18, -0.025], "wheelPos": [[-0.7355, 1.165, 1], [0.7355, 1.165, 1], [-0.7355, -1.285, 0], [0.7355, -1.285, 0]], "steerPos": [-0.39, 0.87, 0.315], "flat": [0.77, 1.75]} },
  { id: 'taft', cat: 'kei', name: 'タフト', maker: 'ダイハツ', data: 'taft', mass: 880, pt: 'ice',
    p: { ...CAT.kei, name: 'タフト', L: 3.395, W: 1.456, H: 1.632, wb: 2.46, belt: 1.07, hood: 0.92, ws: 0.87, wsT: 1.48, rgb: 0.14, rg: 0.32, r: 0.301, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('KH W BK S OR'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 0.861, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.377, "mirror": {"y": [-0.22, -0.15], "z": [0.438, 0.478], "beam": [[-0.115, 0.338], [-0.16, 0.448]], "visorY": [-0.159, -0.137], "visorZ": [0.22, 0.5], "visorBeamZ": 0.26, "glassY": [-0.215, -0.155], "glassZ": 0.437}, "eye": [-0.34, 1.29, 0.029], "wheelPos": [[-0.634, 1.172, 1], [0.634, 1.172, 1], [-0.634, -1.288, 0], [0.634, -1.288, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.65, 1.52]} },
  { id: 'tanto', cat: 'sh', name: 'タント', maker: 'ダイハツ', data: 'tanto', mass: 960, pt: 'ice',
    p: { ...CAT.sh, name: 'タント', L: 3.395, W: 1.489, H: 1.754, wb: 2.46, belt: 0.97, hood: 0.82, ws: 0.87, wsT: 1.19, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BE LB'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.24, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.468, "mirror": {"y": [-0.22, -0.15], "z": [0.714, 0.754], "beam": [[-0.115, 0.614], [-0.16, 0.724]], "visorY": [-0.159, -0.137], "visorZ": [0.502, 0.782], "visorBeamZ": 0.542, "glassY": [-0.215, -0.155], "glassZ": 0.713}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.18, 1], [0.634, 1.18, 1], [-0.634, -1.28, 0], [0.634, -1.28, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'tantoc', cat: 'sh', name: 'タントカスタム', maker: 'ダイハツ', data: 'tantoc', mass: 970, pt: 'ice',
    p: { ...CAT.sh, name: 'タントカスタム', L: 3.395, W: 1.489, H: 1.754, wb: 2.46, belt: 0.97, hood: 0.82, ws: 0.87, wsT: 1.19, rgb: 0.07, rg: 0.12, r: 0.281, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 32, 0.95] }, // V4実測（fleet-v4）
    colors: cols('PW BK S DR NV'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.24, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.468, "mirror": {"y": [-0.22, -0.15], "z": [0.714, 0.754], "beam": [[-0.115, 0.614], [-0.16, 0.724]], "visorY": [-0.159, -0.137], "visorZ": [0.502, 0.782], "visorBeamZ": 0.542, "glassY": [-0.215, -0.155], "glassZ": 0.713}, "eye": [-0.34, 1.38, 0.029], "wheelPos": [[-0.634, 1.18, 1], [0.634, 1.18, 1], [-0.634, -1.28, 0], [0.634, -1.28, 0]], "steerPos": [-0.34, 0.95, 0.469], "flat": [0.66, 1.52]} },
  { id: 'wagonr', cat: 'kei', name: 'ワゴンR', maker: 'スズキ', data: 'wagonr', mass: 850, pt: 'ice',
    p: { ...CAT.kei, name: 'ワゴンR', L: 3.395, W: 1.489, H: 1.649, wb: 2.46, belt: 0.95, hood: 0.8, ws: 0.87, wsT: 1.42, rgb: 0.14, rg: 0.32, r: 0.279, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.1, 33, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK BL MG'),
    seatPos: { driver: [-0.34, 0.47, 0.019], front: [0.34, 0.47, 0.019], rearR: [-0.32, 0.45, -0.877], rearL: [0.32, 0.45, -0.877] },
    spec: {"dx": -0.34, "cowlFar": 1.214, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.141, 0.368], "backL": [-0.221, -0.161], "backU": [-0.271, -0.211], "head": [-0.291, -0.231], "stay": [-0.261, -0.241], "rail": [-0.121, 0.328]}, "seatR": {"bench": [-1.007, -0.498], "backL": [-1.117, -1.057], "backUHalf": 0.55, "backU": [-1.097, -1.047], "head": [-1.117, -1.072], "stay": [-1.117, -1.092]}, "floorInset": 0.08, "floorRear": -1.277, "panelInset": 0.11, "panelRear": -0.977, "ceilRear": -1.4, "mirror": {"y": [-0.22, -0.15], "z": [0.513, 0.553], "beam": [[-0.115, 0.413], [-0.16, 0.523]], "visorY": [-0.159, -0.137], "visorZ": [0.279, 0.559], "visorBeamZ": 0.319, "glassY": [-0.215, -0.155], "glassZ": 0.512}, "eye": [-0.34, 1.3, 0.029], "wheelPos": [[-0.634, 1.195, 1], [0.634, 1.195, 1], [-0.634, -1.265, 0], [0.634, -1.265, 0]], "steerPos": [-0.34, 0.87, 0.369], "flat": [0.66, 1.52]} },
  { id: 'yaris', cat: 'cmp', name: 'ヤリス', maker: 'トヨタ', data: 'yaris', mass: 1050, pt: 'hv',
    p: { ...CAT.cmp, name: 'ヤリス', L: 3.95, W: 1.721, H: 1.491, wb: 2.55, belt: 0.88, hood: 0.73, ws: 0.97, wsT: 1.91, rgb: 0.2, rg: 0.5, r: 0.308, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.5, 38, 1] }, // V4実測（fleet-v4）
    colors: cols('PW S BK R BL OR'),
    seatPos: { driver: [-0.39, 0.47, -0.039], front: [0.39, 0.47, -0.039], rearR: [-0.37, 0.45, -0.856], rearL: [0.37, 0.45, -0.856] },
    spec: {"dx": -0.39, "cowlFar": 1.179, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.199, 0.393], "backL": [-0.279, -0.219], "backU": [-0.329, -0.269], "head": [-0.349, -0.289], "stay": [-0.319, -0.299], "rail": [-0.179, 0.353]}, "seatR": {"bench": [-0.986, -0.394], "backL": [-1.096, -1.036], "backUHalf": 0.62, "backU": [-1.076, -1.026], "head": [-1.096, -1.051], "stay": [-1.096, -1.071]}, "floorInset": 0.08, "floorRear": -1.256, "panelInset": 0.11, "panelRear": -0.956, "ceilRear": -1.05, "mirror": {"y": [-0.22, -0.15], "z": [0.304, 0.344], "beam": [[-0.115, 0.204], [-0.16, 0.314]], "visorY": [-0.159, -0.137], "visorZ": [0.038, 0.318], "visorBeamZ": 0.078, "glassY": [-0.215, -0.155], "glassZ": 0.303}, "eye": [-0.39, 1.18, -0.029], "wheelPos": [[-0.7355, 1.185, 1], [0.7355, 1.185, 1], [-0.7355, -1.365, 0], [0.7355, -1.365, 0]], "steerPos": [-0.39, 0.87, 0.311], "flat": [0.78, 1.8]} },
  { id: 'alphard', cat: 'mv', pt: 'hv', name: 'アルファード', maker: 'トヨタ', data: 'alphard', mass: 2220,
    p: { ...CAT.mv, name: 'アルファード', L: 5.109, W: 1.909, H: 1.935, wb: 3, belt: 1.11, hood: 0.96, ws: 1.35, wsT: 2.26, rgb: 0.08, rg: 0.14, r: 0.3607, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW BK S DG'),
    seatPos: { driver: [-0.46, 0.47, -0.083], front: [0.46, 0.47, -0.083], rearR: [-0.44, 0.45, -1.607], rearL: [0.44, 0.45, -1.607] },
    spec: {"dx": -0.46, "cowlFar": 1.502, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.243, -0.047], "backL": [-0.323, -0.263], "backU": [-0.373, -0.313], "head": [-0.393, -0.333], "stay": [-0.363, -0.343], "rail": [-0.223, -0.087]}, "seatR": {"bench": [-1.737, -0.794], "backL": [-1.847, -1.787], "backUHalf": 0.62, "backU": [-1.827, -1.777], "head": [-1.847, -1.802], "stay": [-1.847, -1.822]}, "floorInset": 0.08, "floorRear": -2.007, "panelInset": 0.11, "panelRear": -1.707, "ceilRear": -2.145, "mirror": {"y": [-0.22, -0.15], "z": [0.561, 0.601], "beam": [[-0.115, 0.461], [-0.16, 0.571]], "visorY": [-0.159, -0.137], "visorZ": [0.319, 0.599], "visorBeamZ": 0.359, "glassY": [-0.215, -0.155], "glassZ": 0.56}, "eye": [-0.46, 1.38, -0.073], "wheelPos": [[-0.8114, 1.483, 1], [0.8114, 1.483, 1], [-0.8114, -1.517, 0], [0.8114, -1.517, 0]], "steerPos": [-0.46, 0.95, 0.367], "flat": [0.87, 2.37]} },
  { id: 'corollatouring', cat: 'wag', pt: 'hv', name: 'カローラツーリング', maker: 'トヨタ', data: 'corollatouring', mass: 1520,
    p: { ...CAT.wag, name: 'カローラツーリング', L: 4.623, W: 1.806, H: 1.46, wb: 2.64, belt: 0.9, hood: 0.75, ws: 1.67, wsT: 2.42, rgb: 0.14, rg: 0.35, r: 0.3156, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.7, 40, 1] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BL'),
    seatPos: { driver: [-0.44, 0.47, -0.346], front: [0.44, 0.47, -0.346], rearR: [-0.42, 0.45, -1.204], rearL: [0.42, 0.45, -1.204] },
    spec: {"dx": -0.44, "cowlFar": 0.987, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.506, -0.279], "backL": [-0.586, -0.526], "backU": [-0.636, -0.576], "head": [-0.656, -0.596], "stay": [-0.626, -0.606], "rail": [-0.486, -0.319]}, "seatR": {"bench": [-1.334, -1.107], "backL": [-1.444, -1.384], "backUHalf": 0.62, "backU": [-1.424, -1.374], "head": [-1.444, -1.399], "stay": [-1.444, -1.419]}, "floorInset": 0.08, "floorRear": -1.604, "panelInset": 0.11, "panelRear": -1.304, "ceilRear": -1.616, "mirror": {"y": [-0.22, -0.15], "z": [0.229, 0.269], "beam": [[-0.115, 0.129], [-0.16, 0.239]], "visorY": [-0.159, -0.137], "visorZ": [-0.033, 0.247], "visorBeamZ": 0.007, "glassY": [-0.215, -0.155], "glassZ": 0.228}, "eye": [-0.44, 1.15, -0.336], "wheelPos": [[-0.773, 1.301, 1], [0.773, 1.301, 1], [-0.773, -1.339, 0], [0.773, -1.339, 0]], "steerPos": [-0.44, 0.87, 0.004], "flat": [0.82, 2.13]} },
  { id: 'cx5', cat: 'suv', pt: 'ice', name: 'CX-5', maker: 'マツダ', data: 'cx5', mass: 1670,
    p: { ...CAT.suv, name: 'CX-5', L: 4.807, W: 1.944, H: 1.695, wb: 2.815, belt: 1.06, hood: 0.91, ws: 1.85, wsT: 2.59, rgb: 0.18, rg: 0.45, r: 0.3607, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.6, 39, 0.95] }, // V7実測（fleet-v7）
    colors: cols('W S BK DR G'),
    seatPos: { driver: [-0.47, 0.47, -0.44], front: [0.47, 0.47, -0.44], rearR: [-0.45, 0.45, -1.298], rearL: [0.45, 0.45, -1.298] },
    spec: {"dx": -0.47, "cowlFar": 0.912, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.6, -0.373], "backL": [-0.68, -0.62], "backU": [-0.73, -0.67], "head": [-0.75, -0.69], "stay": [-0.72, -0.7], "rail": [-0.58, -0.413]}, "seatR": {"bench": [-1.428, -1.201], "backL": [-1.538, -1.478], "backUHalf": 0.62, "backU": [-1.518, -1.468], "head": [-1.538, -1.493], "stay": [-1.538, -1.513]}, "floorInset": 0.08, "floorRear": -1.698, "panelInset": 0.11, "panelRear": -1.398, "ceilRear": -1.753, "mirror": {"y": [-0.22, -0.15], "z": [0.118, 0.158], "beam": [[-0.115, 0.018], [-0.16, 0.128]], "visorY": [-0.159, -0.137], "visorZ": [-0.134, 0.146], "visorBeamZ": -0.094, "glassY": [-0.215, -0.155], "glassZ": 0.117}, "eye": [-0.47, 1.34, -0.43], "wheelPos": [[-0.8164, 1.419, 1], [0.8164, 1.419, 1], [-0.8164, -1.396, 0], [0.8164, -1.396, 0]], "steerPos": [-0.47, 0.87, -0.09], "flat": [0.89, 2.22]} },
  { id: 'delivery', cat: 'trk', pt: 'ice', name: '宅配トラック(2tロング)', maker: 'いすゞ等', data: 'delivery', mass: 5600,
    p: { ...CAT.trk, name: '宅配トラック(2tロング)', L: 6.516, W: 2.002, H: 2.191, wb: 3.35, belt: 1.24, hood: 1.09, ws: 0.51, wsT: 0.81, rgb: 0.06, rg: 0.1, r: 0.37, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.7, 35, 0.8] }, // V7実測（fleet-v7）
    colors: cols('W S LB G'),
    seatPos: { driver: [-0.38, 0.47, 2.158], front: [0.38, 0.47, 2.158], rearR: [-0.36, 0.45, 1.578], rearL: [0.36, 0.45, 1.578] },
    spec: {"dx": -0.38, "cowlFar": 2.986, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [1.998, 2.498], "backL": [1.918, 1.978], "backU": [1.868, 1.928], "head": [1.848, 1.908], "stay": [1.878, 1.898], "rail": [2.018, 2.458]}, "seatR": {"bench": [1.448, 1.948], "backL": [1.338, 1.398], "backUHalf": 0.62, "backU": [1.358, 1.408], "head": [1.338, 1.383], "stay": [1.338, 1.363]}, "floorInset": 0.08, "floorRear": 1.49, "panelInset": 0.11, "panelRear": 1.54, "ceilRear": 1.49, "mirror": {"y": [-0.22, -0.15], "z": [2.625, 2.665], "beam": [[-0.115, 2.525], [-0.16, 2.635]], "visorY": [-0.159, -0.137], "visorZ": [2.431, 2.711], "visorBeamZ": 2.471, "glassY": [-0.215, -0.155], "glassZ": 2.624}, "eye": [-0.38, 1.66, 2.168], "wheelPos": [[-0.8758, 2.09, 1], [0.8758, 2.09, 1], [-0.8758, -1.26, 0], [0.8758, -1.26, 0]], "steerPos": [-0.38, 1.22, 2.798], "flat": [0.92, 3.08]} },
  { id: 'dump', cat: 'trk', pt: 'ice', name: 'ダンプカー', maker: '三菱ふそう等', data: 'dump', mass: 16200,
    p: { ...CAT.trk, name: 'ダンプカー', L: 7.826, W: 2.512, H: 3.05, wb: 4.795, belt: 1.74, hood: 1.59, ws: 0.53, wsT: 0.89, rgb: 0.06, rg: 0.1, r: 0.51, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.5, 28, 0.7] }, // V7実測（fleet-v7）
    colors: cols('W G LB KH'),
    seatPos: { driver: [-0.48, 0.47, 2.795], front: [0.48, 0.47, 2.795], rearR: [-0.46, 0.45, 2.215], rearL: [0.46, 0.45, 2.215] },
    spec: {"dx": -0.48, "cowlFar": 3.62, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [2.635, 3.135], "backL": [2.555, 2.615], "backU": [2.505, 2.565], "head": [2.485, 2.545], "stay": [2.515, 2.535], "rail": [2.655, 3.095]}, "seatR": {"bench": [2.085, 2.585], "backL": [1.975, 2.035], "backUHalf": 0.62, "backU": [1.995, 2.045], "head": [1.975, 2.02], "stay": [1.975, 2.0]}, "floorInset": 0.08, "floorRear": 1.635, "panelInset": 0.11, "panelRear": 1.685, "ceilRear": 1.635, "mirror": {"y": [-0.22, -0.15], "z": [3.191, 3.231], "beam": [[-0.115, 3.091], [-0.16, 3.201]], "visorY": [-0.159, -0.137], "visorZ": [2.998, 3.278], "visorBeamZ": 3.038, "glassY": [-0.215, -0.155], "glassZ": 3.19}, "eye": [-0.48, 2.16, 2.805], "wheelPos": [[-1.0895, 2.425, 1], [1.0895, 2.425, 1], [-1.0895, -1.725, 0], [1.0895, -1.725, 0], [-1.0895, -3.015, 0], [1.0895, -3.015, 0]], "steerPos": [-0.48, 1.72, 3.435], "flat": [1.18, 3.73]} },
  { id: 'every', cat: 'van', pt: 'ice', name: 'エブリイ', maker: 'スズキ', data: 'every', mass: 1020,
    p: { ...CAT.sh, name: 'エブリイ', L: 3.545, W: 1.556, H: 1.895, wb: 2.43, belt: 1.06, hood: 0.91, ws: 0.83, wsT: 1.27, rgb: 0.07, rg: 0.12, r: 0.2736, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 35, 0.9] }, // V7実測（fleet-v7）
    colors: cols('W S BK G'),
    seatPos: { driver: [-0.37, 0.47, 0.316], front: [0.37, 0.47, 0.316], rearR: [-0.35, 0.45, -0.461], rearL: [0.35, 0.45, -0.461] },
    spec: {"dx": -0.37, "cowlFar": 1.202, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [0.156, 0.351], "backL": [0.076, 0.136], "backU": [0.026, 0.086], "head": [0.006, 0.066], "stay": [0.036, 0.056], "rail": [0.176, 0.311]}, "seatR": {"bench": [-0.591, -0.396], "backL": [-0.701, -0.641], "backUHalf": 0.58, "backU": [-0.681, -0.631], "head": [-0.701, -0.656], "stay": [-0.701, -0.676]}, "floorInset": 0.08, "floorRear": -0.861, "panelInset": 0.11, "panelRear": -0.561, "ceilRear": -1.464, "mirror": {"y": [-0.22, -0.15], "z": [0.715, 0.755], "beam": [[-0.115, 0.615], [-0.16, 0.725]], "visorY": [-0.159, -0.137], "visorZ": [0.508, 0.788], "visorBeamZ": 0.548, "glassY": [-0.215, -0.155], "glassZ": 0.714}, "eye": [-0.37, 1.38, 0.326], "wheelPos": [[-0.6512, 1.115, 1], [0.6512, 1.115, 1], [-0.6512, -1.315, 0], [0.6512, -1.315, 0]], "steerPos": [-0.37, 0.95, 0.766], "flat": [0.7, 1.59]} },
  { id: 'freed', cat: 'mv', pt: 'hv', name: 'フリード', maker: 'ホンダ', data: 'freed', mass: 1470,
    p: { ...CAT.mv, name: 'フリード', L: 4.44, W: 1.746, H: 1.755, wb: 2.74, belt: 1.01, hood: 0.86, ws: 1.25, wsT: 2.01, rgb: 0.08, rg: 0.14, r: 0.3106, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BL BE'),
    seatPos: { driver: [-0.42, 0.47, -0.17], front: [0.42, 0.47, -0.17], rearR: [-0.4, 0.45, -0.947], rearL: [0.4, 0.45, -0.947] },
    spec: {"dx": -0.42, "cowlFar": 1.261, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.33, -0.135], "backL": [-0.41, -0.35], "backU": [-0.46, -0.4], "head": [-0.48, -0.42], "stay": [-0.45, -0.43], "rail": [-0.31, -0.175]}, "seatR": {"bench": [-1.077, -0.882], "backL": [-1.187, -1.127], "backUHalf": 0.62, "backU": [-1.167, -1.117], "head": [-1.187, -1.142], "stay": [-1.187, -1.162]}, "floorInset": 0.08, "floorRear": -1.347, "panelInset": 0.11, "panelRear": -1.047, "ceilRear": -1.864, "mirror": {"y": [-0.22, -0.15], "z": [0.47, 0.51], "beam": [[-0.115, 0.37], [-0.16, 0.48]], "visorY": [-0.159, -0.137], "visorZ": [0.233, 0.513], "visorBeamZ": 0.273, "glassY": [-0.215, -0.155], "glassZ": 0.469}, "eye": [-0.42, 1.38, -0.16], "wheelPos": [[-0.7496, 1.302, 1], [0.7496, 1.302, 1], [-0.7496, -1.438, 0], [0.7496, -1.438, 0]], "steerPos": [-0.42, 0.95, 0.28], "flat": [0.79, 2.04]} },
  { id: 'harrier', cat: 'suv', pt: 'hv', name: 'ハリアー', maker: 'トヨタ', data: 'harrier', mass: 1720,
    p: { ...CAT.suv, name: 'ハリアー', L: 4.867, W: 1.94, H: 1.66, wb: 2.69, belt: 1.02, hood: 0.87, ws: 1.82, wsT: 2.57, rgb: 0.18, rg: 0.45, r: 0.3658, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.6, 39, 0.95] }, // V7実測（fleet-v7）
    colors: cols('PW BK S DR'),
    seatPos: { driver: [-0.47, 0.47, -0.412], front: [0.47, 0.47, -0.412], rearR: [-0.45, 0.45, -1.27], rearL: [0.45, 0.45, -1.27] },
    spec: {"dx": -0.47, "cowlFar": 1.024, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.572, -0.344], "backL": [-0.652, -0.592], "backU": [-0.702, -0.642], "head": [-0.722, -0.662], "stay": [-0.692, -0.672], "rail": [-0.552, -0.384]}, "seatR": {"bench": [-1.4, -1.172], "backL": [-1.51, -1.45], "backUHalf": 0.62, "backU": [-1.49, -1.44], "head": [-1.51, -1.465], "stay": [-1.51, -1.485]}, "floorInset": 0.08, "floorRear": -1.67, "panelInset": 0.11, "panelRear": -1.37, "ceilRear": -1.493, "mirror": {"y": [-0.22, -0.15], "z": [0.181, 0.221], "beam": [[-0.115, 0.081], [-0.16, 0.191]], "visorY": [-0.159, -0.137], "visorZ": [-0.075, 0.205], "visorBeamZ": -0.035, "glassY": [-0.215, -0.155], "glassZ": 0.18}, "eye": [-0.47, 1.31, -0.402], "wheelPos": [[-0.8124, 1.309, 1], [0.8124, 1.309, 1], [-0.8124, -1.381, 0], [0.8124, -1.381, 0]], "steerPos": [-0.47, 0.87, -0.062], "flat": [0.89, 2.25]} },
  { id: 'heavy10t', cat: 'trk', pt: 'ice', name: '大型トラック(10t)', maker: '日野等', data: 'heavy10t', mass: 19800,
    p: { ...CAT.trk, name: '大型トラック(10t)', L: 12.066, W: 2.512, H: 3.1, wb: 5.75, belt: 1.77, hood: 1.62, ws: 0.53, wsT: 0.89, rgb: 0.06, rg: 0.1, r: 0.51, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.5, 28, 0.7] }, // V7実測（fleet-v7）
    colors: cols('W G LB S'),
    seatPos: { driver: [-0.48, 0.47, 4.915], front: [0.48, 0.47, 4.915], rearR: [-0.46, 0.45, 4.335], rearL: [0.46, 0.45, 4.335] },
    spec: {"dx": -0.48, "cowlFar": 5.739, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [4.755, 5.255], "backL": [4.675, 4.735], "backU": [4.625, 4.685], "head": [4.605, 4.665], "stay": [4.635, 4.655], "rail": [4.775, 5.215]}, "seatR": {"bench": [4.205, 4.705], "backL": [4.095, 4.155], "backUHalf": 0.62, "backU": [4.115, 4.165], "head": [4.095, 4.14], "stay": [4.095, 4.12]}, "floorInset": 0.08, "floorRear": 3.755, "panelInset": 0.11, "panelRear": 3.805, "ceilRear": 3.755, "mirror": {"y": [-0.22, -0.15], "z": [5.31, 5.35], "beam": [[-0.115, 5.21], [-0.16, 5.32]], "visorY": [-0.159, -0.137], "visorZ": [5.117, 5.397], "visorBeamZ": 5.157, "glassY": [-0.215, -0.155], "glassZ": 5.309}, "eye": [-0.48, 2.19, 4.925], "wheelPos": [[-1.0895, 4.545, 1], [1.0895, 4.545, 1], [-1.0895, 2.785, 0], [1.0895, 2.785, 0], [-1.0895, -2.555, 0], [1.0895, -2.555, 0], [-1.0895, -3.845, 0], [1.0895, -3.845, 0]], "steerPos": [-0.48, 1.75, 5.555], "flat": [1.18, 5.85]} },
  { id: 'hiace', cat: 'van', pt: 'ice', name: 'ハイエース', maker: 'トヨタ', data: 'hiace', mass: 1870,
    p: { ...CAT.van, name: 'ハイエース', L: 4.812, W: 1.777, H: 1.98, wb: 2.57, belt: 1.14, hood: 0.99, ws: 0.65, wsT: 1.15, rgb: 0.06, rg: 0.1, r: 0.3357, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2, 34, 0.9] }, // V7実測（fleet-v7）
    colors: cols('W S BK PW'),
    seatPos: { driver: [-0.42, 0.47, 0.828], front: [0.42, 0.47, 0.828], rearR: [-0.4, 0.45, 0.051], rearL: [0.4, 0.45, 0.051] },
    spec: {"dx": -0.42, "cowlFar": 2.03, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [0.668, 0.863], "backL": [0.588, 0.648], "backU": [0.538, 0.598], "head": [0.518, 0.578], "stay": [0.548, 0.568], "rail": [0.688, 0.823]}, "seatR": {"bench": [-0.079, 0.116], "backL": [-0.189, -0.129], "backUHalf": 0.62, "backU": [-0.169, -0.119], "head": [-0.189, -0.144], "stay": [-0.189, -0.164]}, "floorInset": 0.08, "floorRear": -0.349, "panelInset": 0.11, "panelRear": -0.049, "ceilRear": -2.096, "mirror": {"y": [-0.22, -0.15], "z": [1.483, 1.523], "beam": [[-0.115, 1.383], [-0.16, 1.493]], "visorY": [-0.159, -0.137], "visorZ": [1.272, 1.552], "visorBeamZ": 1.312, "glassY": [-0.215, -0.155], "glassZ": 1.482}, "eye": [-0.42, 1.38, 0.838], "wheelPos": [[-0.7418, 1.231, 1], [0.7418, 1.231, 1], [-0.7418, -1.339, 0], [0.7418, -1.339, 0]], "steerPos": [-0.42, 0.95, 1.278], "flat": [0.81, 2.23]} },
  { id: 'hijetcargo', cat: 'van', pt: 'ice', name: 'ハイゼットカーゴ', maker: 'ダイハツ', data: 'hijetcargo', mass: 1070,
    p: { ...CAT.sh, name: 'ハイゼットカーゴ', L: 3.528, W: 1.556, H: 1.89, wb: 2.45, belt: 1.07, hood: 0.92, ws: 0.78, wsT: 1.22, rgb: 0.07, rg: 0.12, r: 0.2736, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 35, 0.9] }, // V7実測（fleet-v7）
    colors: cols('W S LB G'),
    seatPos: { driver: [-0.37, 0.47, 0.317], front: [0.37, 0.47, 0.317], rearR: [-0.35, 0.45, -0.46], rearL: [0.35, 0.45, -0.46] },
    spec: {"dx": -0.37, "cowlFar": 1.237, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [0.157, 0.353], "backL": [0.077, 0.137], "backU": [0.027, 0.087], "head": [0.007, 0.067], "stay": [0.037, 0.057], "rail": [0.177, 0.313]}, "seatR": {"bench": [-0.59, -0.394], "backL": [-0.7, -0.64], "backUHalf": 0.58, "backU": [-0.68, -0.63], "head": [-0.7, -0.655], "stay": [-0.7, -0.675]}, "floorInset": 0.08, "floorRear": -0.86, "panelInset": 0.11, "panelRear": -0.56, "ceilRear": -1.467, "mirror": {"y": [-0.22, -0.15], "z": [0.754, 0.794], "beam": [[-0.115, 0.654], [-0.16, 0.764]], "visorY": [-0.159, -0.137], "visorZ": [0.547, 0.827], "visorBeamZ": 0.587, "glassY": [-0.215, -0.155], "glassZ": 0.753}, "eye": [-0.37, 1.38, 0.327], "wheelPos": [[-0.6512, 1.143, 1], [0.6512, 1.143, 1], [-0.6512, -1.307, 0], [0.6512, -1.307, 0]], "steerPos": [-0.37, 0.95, 0.767], "flat": [0.7, 1.58]} },
  { id: 'hijettruck', cat: 'trk', pt: 'ice', name: 'ハイゼットトラック', maker: 'ダイハツ', data: 'hijettruck', mass: 1450,
    p: { ...CAT.trk, name: 'ハイゼットトラック', L: 3.481, W: 1.512, H: 1.78, wb: 1.9, belt: 1.01, hood: 0.86, ws: 0.52, wsT: 0.86, rgb: 0.06, rg: 0.1, r: 0.275, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 35, 0.9] }, // V7実測（fleet-v7）
    colors: cols('W S LB G'),
    seatPos: { driver: [-0.34, 0.47, 0.633], front: [0.34, 0.47, 0.633], rearR: [-0.32, 0.45, 0.053], rearL: [0.32, 0.45, 0.053] },
    spec: {"dx": -0.34, "cowlFar": 1.462, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [0.473, 0.973], "backL": [0.393, 0.453], "backU": [0.343, 0.403], "head": [0.323, 0.383], "stay": [0.353, 0.373], "rail": [0.493, 0.933]}, "seatR": {"bench": [-0.077, 0.423], "backL": [-0.187, -0.127], "backUHalf": 0.43, "backU": [-0.167, -0.117], "head": [-0.187, -0.142], "stay": [-0.187, -0.162]}, "floorInset": 0.08, "floorRear": 0.372, "panelInset": 0.11, "panelRear": 0.422, "ceilRear": 0.372, "mirror": {"y": [-0.22, -0.15], "z": [1.073, 1.113], "beam": [[-0.115, 0.973], [-0.16, 1.083]], "visorY": [-0.159, -0.137], "visorZ": [0.871, 1.151], "visorBeamZ": 0.911, "glassY": [-0.215, -0.155], "glassZ": 1.072}, "eye": [-0.34, 1.43, 0.643], "wheelPos": [[-0.6514, 1.143, 1], [0.6514, 1.143, 1], [-0.6514, -0.757, 0], [0.6514, -0.757, 0]], "steerPos": [-0.34, 0.99, 1.273], "flat": [0.68, 1.56]} },
  { id: 'jimny', cat: 'suv', pt: 'ice', name: 'ジムニー', maker: 'スズキ', data: 'jimny', mass: 1120,
    p: { ...CAT.kei, name: 'ジムニー', L: 3.709, W: 1.567, H: 1.726, wb: 2.25, belt: 1.04, hood: 0.89, ws: 1.5, wsT: 1.83, rgb: 0.14, rg: 0.32, r: 0.3457, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.8, 32, 0.9] }, // V7実測（fleet-v7）
    colors: cols('KH W BK Y G'),
    seatPos: { driver: [-0.37, 0.47, -0.229], front: [0.37, 0.47, -0.229], rearR: [-0.35, 0.45, -1.087], rearL: [0.35, 0.45, -1.087] },
    spec: {"dx": -0.37, "cowlFar": 0.61, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.389, -0.194], "backL": [-0.469, -0.409], "backU": [-0.519, -0.459], "head": [-0.539, -0.479], "stay": [-0.509, -0.489], "rail": [-0.369, -0.234]}, "seatR": {"bench": [-1.217, -1.022], "backL": [-1.327, -1.267], "backUHalf": 0.58, "backU": [-1.307, -1.257], "head": [-1.327, -1.282], "stay": [-1.327, -1.302]}, "floorInset": 0.08, "floorRear": -1.487, "panelInset": 0.11, "panelRear": -1.187, "ceilRear": -1.35, "mirror": {"y": [-0.22, -0.15], "z": [0.235, 0.275], "beam": [[-0.115, 0.135], [-0.16, 0.245]], "visorY": [-0.159, -0.137], "visorZ": [0.032, 0.312], "visorBeamZ": 0.072, "glassY": [-0.215, -0.155], "glassZ": 0.234}, "eye": [-0.37, 1.36, -0.219], "wheelPos": [[-0.6286, 1.151, 1], [0.6286, 1.151, 1], [-0.6286, -1.099, 0], [0.6286, -1.099, 0]], "steerPos": [-0.37, 0.95, 0.221], "flat": [0.7, 1.67]} },
  { id: 'levorg', cat: 'wag', pt: 'ice', name: 'レヴォーグ', maker: 'スバル', data: 'levorg', mass: 1620,
    p: { ...CAT.wag, name: 'レヴォーグ', L: 4.878, W: 1.856, H: 1.502, wb: 2.67, belt: 0.91, hood: 0.76, ws: 1.75, wsT: 2.43, rgb: 0.14, rg: 0.35, r: 0.3306, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.7, 40, 1] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BL DG'),
    seatPos: { driver: [-0.45, 0.47, -0.362], front: [0.45, 0.47, -0.362], rearR: [-0.43, 0.45, -1.22], rearL: [0.43, 0.45, -1.22] },
    spec: {"dx": -0.45, "cowlFar": 1.031, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.522, -0.295], "backL": [-0.602, -0.542], "backU": [-0.652, -0.592], "head": [-0.672, -0.612], "stay": [-0.642, -0.622], "rail": [-0.502, -0.335]}, "seatR": {"bench": [-1.35, -1.123], "backL": [-1.46, -1.4], "backUHalf": 0.62, "backU": [-1.44, -1.39], "head": [-1.46, -1.415], "stay": [-1.46, -1.435]}, "floorInset": 0.08, "floorRear": -1.62, "panelInset": 0.11, "panelRear": -1.32, "ceilRear": -1.795, "mirror": {"y": [-0.22, -0.15], "z": [0.312, 0.352], "beam": [[-0.115, 0.212], [-0.16, 0.322]], "visorY": [-0.159, -0.137], "visorZ": [0.061, 0.341], "visorBeamZ": 0.101, "glassY": [-0.215, -0.155], "glassZ": 0.311}, "eye": [-0.45, 1.19, -0.352], "wheelPos": [[-0.7933, 1.318, 1], [0.7933, 1.318, 1], [-0.7933, -1.352, 0], [0.7933, -1.352, 0]], "steerPos": [-0.45, 0.87, -0.012], "flat": [0.85, 2.26]} },
  { id: 'light2t', cat: 'trk', pt: 'ice', name: '小型トラック(2t)', maker: 'いすゞ等', data: 'light2t', mass: 4200,
    p: { ...CAT.trk, name: '小型トラック(2t)', L: 4.776, W: 1.717, H: 1.99, wb: 2.49, belt: 1.13, hood: 0.98, ws: 0.5, wsT: 0.8, rgb: 0.06, rg: 0.1, r: 0.36, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.8, 35, 0.8] }, // V7実測（fleet-v7）
    colors: cols('W S LB G'),
    seatPos: { driver: [-0.34, 0.47, 1.303], front: [0.34, 0.47, 1.303], rearR: [-0.32, 0.45, 0.723], rearL: [0.32, 0.45, 0.723] },
    spec: {"dx": -0.34, "cowlFar": 2.13, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [1.143, 1.643], "backL": [1.063, 1.123], "backU": [1.013, 1.073], "head": [0.993, 1.053], "stay": [1.023, 1.043], "rail": [1.163, 1.603]}, "seatR": {"bench": [0.593, 1.093], "backL": [0.483, 0.543], "backUHalf": 0.53, "backU": [0.503, 0.553], "head": [0.483, 0.528], "stay": [0.483, 0.508]}, "floorInset": 0.08, "floorRear": 0.72, "panelInset": 0.11, "panelRear": 0.77, "ceilRear": 0.72, "mirror": {"y": [-0.22, -0.15], "z": [1.771, 1.811], "beam": [[-0.115, 1.671], [-0.16, 1.781]], "visorY": [-0.159, -0.137], "visorZ": [1.574, 1.854], "visorBeamZ": 1.614, "glassY": [-0.215, -0.155], "glassZ": 1.77}, "eye": [-0.34, 1.55, 1.313], "wheelPos": [[-0.7363, 1.31, 1], [0.7363, 1.31, 1], [-0.7363, -1.18, 0], [0.7363, -1.18, 0]], "steerPos": [-0.34, 1.11, 1.943], "flat": [0.78, 2.21]} },
  { id: 'medium4t', cat: 'trk', pt: 'ice', name: '中型トラック(4t)', maker: 'いすゞ等', data: 'medium4t', mass: 8200,
    p: { ...CAT.trk, name: '中型トラック(4t)', L: 8.586, W: 2.352, H: 2.66, wb: 4.85, belt: 1.51, hood: 1.36, ws: 0.53, wsT: 0.85, rgb: 0.06, rg: 0.1, r: 0.43, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.6, 31, 0.75] }, // V7実測（fleet-v7）
    colors: cols('W LB S G'),
    seatPos: { driver: [-0.45, 0.47, 3.177], front: [0.45, 0.47, 3.177], rearR: [-0.43, 0.45, 2.597], rearL: [0.43, 0.45, 2.597] },
    spec: {"dx": -0.45, "cowlFar": 4.004, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [3.017, 3.517], "backL": [2.937, 2.997], "backU": [2.887, 2.947], "head": [2.867, 2.927], "stay": [2.897, 2.917], "rail": [3.037, 3.477]}, "seatR": {"bench": [2.467, 2.967], "backL": [2.357, 2.417], "backUHalf": 0.62, "backU": [2.377, 2.427], "head": [2.357, 2.402], "stay": [2.357, 2.382]}, "floorInset": 0.08, "floorRear": 2.015, "panelInset": 0.11, "panelRear": 2.065, "ceilRear": 2.015, "mirror": {"y": [-0.22, -0.15], "z": [3.612, 3.652], "beam": [[-0.115, 3.512], [-0.16, 3.622]], "visorY": [-0.159, -0.137], "visorZ": [3.418, 3.698], "visorBeamZ": 3.458, "glassY": [-0.215, -0.155], "glassZ": 3.611}, "eye": [-0.45, 1.93, 3.187], "wheelPos": [[-1.0332, 2.935, 1], [1.0332, 2.935, 1], [-1.0332, -1.915, 0], [1.0332, -1.915, 0]], "steerPos": [-0.45, 1.49, 3.817], "flat": [1.1, 4.11]} },
  { id: 'noah', cat: 'mv', pt: 'hv', name: 'ノア', maker: 'トヨタ', data: 'noah', mass: 1740,
    p: { ...CAT.mv, name: 'ノア', L: 4.816, W: 1.789, H: 1.895, wb: 2.85, belt: 1.06, hood: 0.91, ws: 1.1, wsT: 2.01, rgb: 0.08, rg: 0.14, r: 0.3306, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW BK S NV'),
    seatPos: { driver: [-0.43, 0.47, -0.012], front: [0.43, 0.47, -0.012], rearR: [-0.41, 0.45, -1.536], rearL: [0.41, 0.45, -1.536] },
    spec: {"dx": -0.43, "cowlFar": 1.597, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.172, 0.023], "backL": [-0.252, -0.192], "backU": [-0.302, -0.242], "head": [-0.322, -0.262], "stay": [-0.292, -0.272], "rail": [-0.152, -0.017]}, "seatR": {"bench": [-1.666, -0.724], "backL": [-1.776, -1.716], "backUHalf": 0.62, "backU": [-1.756, -1.706], "head": [-1.776, -1.731], "stay": [-1.776, -1.751]}, "floorInset": 0.08, "floorRear": -1.936, "panelInset": 0.11, "panelRear": -1.636, "ceilRear": -2.041, "mirror": {"y": [-0.22, -0.15], "z": [0.66, 0.7], "beam": [[-0.115, 0.56], [-0.16, 0.67]], "visorY": [-0.159, -0.137], "visorZ": [0.419, 0.699], "visorBeamZ": 0.459, "glassY": [-0.215, -0.155], "glassZ": 0.659}, "eye": [-0.43, 1.38, -0.002], "wheelPos": [[-0.7608, 1.374, 1], [0.7608, 1.374, 1], [-0.7608, -1.476, 0], [0.7608, -1.476, 0]], "steerPos": [-0.43, 0.95, 0.438], "flat": [0.81, 2.23]} },
  { id: 'probox', cat: 'van', pt: 'ice', name: 'プロボックス', maker: 'トヨタ', data: 'probox', mass: 1220,
    p: { ...CAT.van, name: 'プロボックス', L: 4.364, W: 1.743, H: 1.525, wb: 2.55, belt: 0.89, hood: 0.74, ws: 1.54, wsT: 2.08, rgb: 0.06, rg: 0.1, r: 0.2956, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2, 34, 0.9] }, // V7実測（fleet-v7）
    colors: cols('W S PW G'),
    seatPos: { driver: [-0.42, 0.47, -0.317], front: [0.42, 0.47, -0.317], rearR: [-0.4, 0.45, -1.175], rearL: [0.4, 0.45, -1.175] },
    spec: {"dx": -0.42, "cowlFar": 0.953, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.477, -0.249], "backL": [-0.557, -0.497], "backU": [-0.607, -0.547], "head": [-0.627, -0.567], "stay": [-0.597, -0.577], "rail": [-0.457, -0.289]}, "seatR": {"bench": [-1.305, -1.077], "backL": [-1.415, -1.355], "backUHalf": 0.62, "backU": [-1.395, -1.345], "head": [-1.415, -1.37], "stay": [-1.415, -1.39]}, "floorInset": 0.08, "floorRear": -1.575, "panelInset": 0.11, "panelRear": -1.275, "ceilRear": -1.773, "mirror": {"y": [-0.22, -0.15], "z": [0.358, 0.398], "beam": [[-0.115, 0.258], [-0.16, 0.368]], "visorY": [-0.159, -0.137], "visorZ": [0.128, 0.408], "visorBeamZ": 0.168, "glassY": [-0.215, -0.155], "glassZ": 0.357}, "eye": [-0.42, 1.2, -0.307], "wheelPos": [[-0.7518, 1.28, 1], [0.7518, 1.28, 1], [-0.7518, -1.27, 0], [0.7518, -1.27, 0]], "steerPos": [-0.42, 0.87, 0.033], "flat": [0.79, 2.0]} },
  { id: 'raize', cat: 'suv', pt: 'ice', name: 'ライズ', maker: 'トヨタ', data: 'raize', mass: 1100,
    p: { ...CAT.suv, name: 'ライズ', L: 4.12, W: 1.783, H: 1.624, wb: 2.525, belt: 0.99, hood: 0.84, ws: 1.52, wsT: 2.17, rgb: 0.18, rg: 0.45, r: 0.3306, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.6, 39, 0.95] }, // V7実測（fleet-v7）
    colors: cols('PW S BK R BL'),
    seatPos: { driver: [-0.42, 0.47, -0.345], front: [0.42, 0.47, -0.345], rearR: [-0.4, 0.45, -1.203], rearL: [0.4, 0.45, -1.203] },
    spec: {"dx": -0.42, "cowlFar": 0.844, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.505, -0.278], "backL": [-0.585, -0.525], "backU": [-0.635, -0.575], "head": [-0.655, -0.595], "stay": [-0.625, -0.605], "rail": [-0.485, -0.318]}, "seatR": {"bench": [-1.333, -1.106], "backL": [-1.443, -1.383], "backUHalf": 0.62, "backU": [-1.423, -1.373], "head": [-1.443, -1.398], "stay": [-1.443, -1.418]}, "floorInset": 0.08, "floorRear": -1.603, "panelInset": 0.11, "panelRear": -1.303, "ceilRear": -1.572, "mirror": {"y": [-0.22, -0.15], "z": [0.163, 0.203], "beam": [[-0.115, 0.063], [-0.16, 0.173]], "visorY": [-0.159, -0.137], "visorZ": [-0.077, 0.203], "visorBeamZ": -0.037, "glassY": [-0.215, -0.155], "glassZ": 0.162}, "eye": [-0.42, 1.28, -0.335], "wheelPos": [[-0.7433, 1.197, 1], [0.7433, 1.197, 1], [-0.7433, -1.328, 0], [0.7433, -1.328, 0]], "steerPos": [-0.42, 0.87, 0.005], "flat": [0.81, 1.88]} },
  { id: 'semi', cat: 'trk', pt: 'ice', name: 'セミトレーラー(バン)', maker: '架空', data: 'semi', mass: 28500,
    p: { ...CAT.trk, name: 'セミトレーラー(バン)', L: 16.586, W: 2.512, H: 3.2, wb: 10.01, belt: 1.82, hood: 1.67, ws: 0.54, wsT: 0.9, rgb: 0.06, rg: 0.1, r: 0.51, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.4, 28, 0.6] }, // V7実測（fleet-v7）
    colors: cols('W G LB S'),
    seatPos: { driver: [-0.48, 0.47, 7.165], front: [0.48, 0.47, 7.165], rearR: [-0.46, 0.45, 6.585], rearL: [0.46, 0.45, 6.585] },
    spec: {"dx": -0.48, "cowlFar": 7.991, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [7.005, 7.505], "backL": [6.925, 6.985], "backU": [6.875, 6.935], "head": [6.855, 6.915], "stay": [6.885, 6.905], "rail": [7.025, 7.465]}, "seatR": {"bench": [6.455, 6.955], "backL": [6.345, 6.405], "backUHalf": 0.62, "backU": [6.365, 6.415], "head": [6.345, 6.39], "stay": [6.345, 6.37]}, "floorInset": 0.08, "floorRear": 5.815, "panelInset": 0.11, "panelRear": 5.865, "ceilRear": 5.815, "mirror": {"y": [-0.22, -0.15], "z": [7.559, 7.599], "beam": [[-0.115, 7.459], [-0.16, 7.569]], "visorY": [-0.159, -0.137], "visorZ": [7.367, 7.647], "visorBeamZ": 7.407, "glassY": [-0.215, -0.155], "glassZ": 7.558}, "eye": [-0.48, 2.24, 7.175], "wheelPos": [[-1.0895, 6.775, 1], [1.0895, 6.775, 1], [-1.0895, 3.425, 0], [1.0895, 3.425, 0], [-1.0895, -4.145, 0], [1.0895, -4.145, 0], [-1.0895, -5.455, 0], [1.0895, -5.455, 0], [-1.0895, -6.765, 0], [1.0895, -6.765, 0]], "steerPos": [-0.48, 1.8, 7.805], "flat": [1.18, 8.11]} },
  { id: 'serena', cat: 'mv', pt: 'hv', name: 'セレナ', maker: '日産', data: 'serena', mass: 1850,
    p: { ...CAT.mv, name: 'セレナ', L: 4.885, W: 1.766, H: 1.87, wb: 2.87, belt: 1.07, hood: 0.92, ws: 1.06, wsT: 2, rgb: 0.08, rg: 0.14, r: 0.3306, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BL BR'),
    seatPos: { driver: [-0.43, 0.47, 0.018], front: [0.43, 0.47, 0.018], rearR: [-0.41, 0.45, -1.506], rearL: [0.41, 0.45, -1.506] },
    spec: {"dx": -0.43, "cowlFar": 1.642, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.142, 0.053], "backL": [-0.222, -0.162], "backU": [-0.272, -0.212], "head": [-0.292, -0.232], "stay": [-0.262, -0.242], "rail": [-0.122, 0.013]}, "seatR": {"bench": [-1.636, -0.694], "backL": [-1.746, -1.686], "backUHalf": 0.62, "backU": [-1.726, -1.676], "head": [-1.746, -1.701], "stay": [-1.746, -1.721]}, "floorInset": 0.08, "floorRear": -1.906, "panelInset": 0.11, "panelRear": -1.606, "ceilRear": -2.081, "mirror": {"y": [-0.22, -0.15], "z": [0.708, 0.748], "beam": [[-0.115, 0.608], [-0.16, 0.718]], "visorY": [-0.159, -0.137], "visorZ": [0.464, 0.744], "visorBeamZ": 0.504, "glassY": [-0.215, -0.155], "glassZ": 0.707}, "eye": [-0.43, 1.38, 0.028], "wheelPos": [[-0.7533, 1.385, 1], [0.7533, 1.385, 1], [-0.7533, -1.485, 0], [0.7533, -1.485, 0]], "steerPos": [-0.43, 0.95, 0.468], "flat": [0.8, 2.26]} },
  { id: 'sienta', cat: 'mv', pt: 'hv', name: 'シエンタ', maker: 'トヨタ', data: 'sienta', mass: 1400,
    p: { ...CAT.mv, name: 'シエンタ', L: 4.393, W: 1.746, H: 1.695, wb: 2.75, belt: 0.98, hood: 0.83, ws: 1.23, wsT: 2.11, rgb: 0.08, rg: 0.14, r: 0.3066, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BE KH'),
    seatPos: { driver: [-0.42, 0.47, -0.163], front: [0.42, 0.47, -0.163], rearR: [-0.4, 0.45, -0.94], rearL: [0.4, 0.45, -0.94] },
    spec: {"dx": -0.42, "cowlFar": 1.279, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.323, -0.128], "backL": [-0.403, -0.343], "backU": [-0.453, -0.393], "head": [-0.473, -0.413], "stay": [-0.443, -0.423], "rail": [-0.303, -0.168]}, "seatR": {"bench": [-1.07, -0.875], "backL": [-1.18, -1.12], "backUHalf": 0.62, "backU": [-1.16, -1.11], "head": [-1.18, -1.135], "stay": [-1.18, -1.155]}, "floorInset": 0.08, "floorRear": -1.34, "panelInset": 0.11, "panelRear": -1.04, "ceilRear": -1.779, "mirror": {"y": [-0.22, -0.15], "z": [0.378, 0.418], "beam": [[-0.115, 0.278], [-0.16, 0.388]], "visorY": [-0.159, -0.137], "visorZ": [0.127, 0.407], "visorBeamZ": 0.167, "glassY": [-0.215, -0.155], "glassZ": 0.377}, "eye": [-0.42, 1.34, -0.153], "wheelPos": [[-0.7509, 1.266, 1], [0.7509, 1.266, 1], [-0.7509, -1.484, 0], [0.7509, -1.484, 0]], "steerPos": [-0.42, 0.87, 0.187], "flat": [0.79, 2.02]} },
  { id: 'tanker', cat: 'trk', pt: 'ice', name: 'タンクローリー', maker: '日野等', data: 'tanker', mass: 16500,
    p: { ...CAT.trk, name: 'タンクローリー', L: 9.686, W: 2.512, H: 3.05, wb: 5.995, belt: 1.74, hood: 1.59, ws: 0.53, wsT: 0.89, rgb: 0.06, rg: 0.1, r: 0.51, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.5, 28, 0.7] }, // V7実測（fleet-v7）
    colors: cols('W S LB G'),
    seatPos: { driver: [-0.48, 0.47, 3.725], front: [0.48, 0.47, 3.725], rearR: [-0.46, 0.45, 3.145], rearL: [0.46, 0.45, 3.145] },
    spec: {"dx": -0.48, "cowlFar": 4.55, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [3.565, 4.065], "backL": [3.485, 3.545], "backU": [3.435, 3.495], "head": [3.415, 3.475], "stay": [3.445, 3.465], "rail": [3.585, 4.025]}, "seatR": {"bench": [3.015, 3.515], "backL": [2.905, 2.965], "backUHalf": 0.62, "backU": [2.925, 2.975], "head": [2.905, 2.95], "stay": [2.905, 2.93]}, "floorInset": 0.08, "floorRear": 2.565, "panelInset": 0.11, "panelRear": 2.615, "ceilRear": 2.565, "mirror": {"y": [-0.22, -0.15], "z": [4.121, 4.161], "beam": [[-0.115, 4.021], [-0.16, 4.131]], "visorY": [-0.159, -0.137], "visorZ": [3.928, 4.208], "visorBeamZ": 3.968, "glassY": [-0.215, -0.155], "glassZ": 4.12}, "eye": [-0.48, 2.16, 3.735], "wheelPos": [[-1.0895, 3.355, 1], [1.0895, 3.355, 1], [-1.0895, -1.995, 0], [1.0895, -1.995, 0], [-1.0895, -3.285, 0], [1.0895, -3.285, 0]], "steerPos": [-0.48, 1.72, 4.365], "flat": [1.18, 4.66]} },
  { id: 'vezel', cat: 'suv', pt: 'hv', name: 'ヴェゼル', maker: 'ホンダ', data: 'vezel', mass: 1450,
    p: { ...CAT.suv, name: 'ヴェゼル', L: 4.457, W: 1.875, H: 1.58, wb: 2.61, belt: 0.99, hood: 0.84, ws: 1.66, wsT: 2.34, rgb: 0.18, rg: 0.45, r: 0.3507, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.6, 39, 0.95] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BL G'),
    seatPos: { driver: [-0.45, 0.47, -0.413], front: [0.45, 0.47, -0.413], rearR: [-0.43, 0.45, -1.271], rearL: [0.43, 0.45, -1.271] },
    spec: {"dx": -0.45, "cowlFar": 0.955, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.573, -0.346], "backL": [-0.653, -0.593], "backU": [-0.703, -0.643], "head": [-0.723, -0.663], "stay": [-0.693, -0.673], "rail": [-0.553, -0.386]}, "seatR": {"bench": [-1.401, -1.174], "backL": [-1.511, -1.451], "backUHalf": 0.62, "backU": [-1.491, -1.441], "head": [-1.511, -1.466], "stay": [-1.511, -1.486]}, "floorInset": 0.08, "floorRear": -1.671, "panelInset": 0.11, "panelRear": -1.371, "ceilRear": -1.463, "mirror": {"y": [-0.22, -0.15], "z": [0.208, 0.248], "beam": [[-0.115, 0.108], [-0.16, 0.218]], "visorY": [-0.159, -0.137], "visorZ": [-0.047, 0.233], "visorBeamZ": -0.007, "glassY": [-0.215, -0.155], "glassZ": 0.207}, "eye": [-0.45, 1.25, -0.403], "wheelPos": [[-0.7846, 1.234, 1], [0.7846, 1.234, 1], [-0.7846, -1.376, 0], [0.7846, -1.376, 0]], "steerPos": [-0.45, 0.87, -0.063], "flat": [0.86, 2.05]} },
  { id: 'voxy', cat: 'mv', pt: 'hv', name: 'ヴォクシー', maker: 'トヨタ', data: 'voxy', mass: 1750,
    p: { ...CAT.mv, name: 'ヴォクシー', L: 4.821, W: 1.789, H: 1.895, wb: 2.849, belt: 1.06, hood: 0.91, ws: 1.1, wsT: 2.02, rgb: 0.08, rg: 0.14, r: 0.3306, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.3, 38, 0.9] }, // V7実測（fleet-v7）
    colors: cols('PW BK S G'),
    seatPos: { driver: [-0.43, 0.47, -0.015], front: [0.43, 0.47, -0.015], rearR: [-0.41, 0.45, -1.539], rearL: [0.41, 0.45, -1.539] },
    spec: {"dx": -0.43, "cowlFar": 1.594, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.175, 0.02], "backL": [-0.255, -0.195], "backU": [-0.305, -0.245], "head": [-0.325, -0.265], "stay": [-0.295, -0.275], "rail": [-0.155, -0.02]}, "seatR": {"bench": [-1.669, -0.727], "backL": [-1.779, -1.719], "backUHalf": 0.62, "backU": [-1.759, -1.709], "head": [-1.779, -1.734], "stay": [-1.779, -1.754]}, "floorInset": 0.08, "floorRear": -1.939, "panelInset": 0.11, "panelRear": -1.639, "ceilRear": -2.043, "mirror": {"y": [-0.22, -0.15], "z": [0.657, 0.697], "beam": [[-0.115, 0.557], [-0.16, 0.667]], "visorY": [-0.159, -0.137], "visorZ": [0.416, 0.696], "visorBeamZ": 0.456, "glassY": [-0.215, -0.155], "glassZ": 0.656}, "eye": [-0.43, 1.38, -0.005], "wheelPos": [[-0.7608, 1.371, 1], [0.7608, 1.371, 1], [-0.7608, -1.478, 0], [0.7608, -1.478, 0]], "steerPos": [-0.43, 0.95, 0.435], "flat": [0.81, 2.23]} },
  { id: 'yariscross', cat: 'suv', pt: 'hv', name: 'ヤリスクロス', maker: 'トヨタ', data: 'yariscross', mass: 1250,
    p: { ...CAT.suv, name: 'ヤリスクロス', L: 4.295, W: 1.858, H: 1.59, wb: 2.56, belt: 0.98, hood: 0.83, ws: 1.68, wsT: 2.41, rgb: 0.18, rg: 0.45, r: 0.3457, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.6, 39, 0.95] }, // V7実測（fleet-v7）
    colors: cols('PW S BK BE KH OR'),
    seatPos: { driver: [-0.44, 0.47, -0.398], front: [0.44, 0.47, -0.398], rearR: [-0.42, 0.45, -1.256], rearL: [0.42, 0.45, -1.256] },
    spec: {"dx": -0.44, "cowlFar": 0.849, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.558, -0.33], "backL": [-0.638, -0.578], "backU": [-0.688, -0.628], "head": [-0.708, -0.648], "stay": [-0.678, -0.658], "rail": [-0.538, -0.37]}, "seatR": {"bench": [-1.386, -1.158], "backL": [-1.496, -1.436], "backUHalf": 0.62, "backU": [-1.476, -1.426], "head": [-1.496, -1.451], "stay": [-1.496, -1.471]}, "floorInset": 0.08, "floorRear": -1.656, "panelInset": 0.11, "panelRear": -1.356, "ceilRear": 0.096, "mirror": {"y": [-0.22, -0.15], "z": [0.052, 0.092], "beam": [[-0.115, -0.048], [-0.16, 0.062]], "visorY": [-0.159, -0.137], "visorZ": [-0.205, 0.075], "visorBeamZ": -0.165, "glassY": [-0.215, -0.155], "glassZ": 0.051}, "eye": [-0.44, 1.26, -0.388], "wheelPos": [[-0.7736, 1.225, 1], [0.7736, 1.225, 1], [-0.7736, -1.335, 0], [0.7736, -1.335, 0]], "steerPos": [-0.44, 0.87, -0.048], "flat": [0.85, 1.97]} },
  { id: 'ambulance', cat: 'spc', name: '救急車', maker: 'トヨタ', data: 'ambulance', mass: 2650, pt: 'ice',
    p: { ...CAT.van, name: '救急車', L: 5.65, W: 1.882, H: 2.542, wb: 3.11, belt: 1.2, hood: 1.05, ws: 0.71, wsT: 1.23, rgb: 0.06, rg: 0.1, r: 0.3486, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.6, 32, 0.8] }, // V8実測（fleet-v8）
    colors: [["救急車（白）", "#eff2ef"]],
    seatPos: { driver: [-0.45, 0.47, 1.194], front: [0.45, 0.47, 1.194], rearR: [-0.43, 0.45, 0.417], rearL: [0.43, 0.45, 0.417] },
    spec: {"dx": -0.45, "cowlFar": 2.404, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [1.034, 1.229], "backL": [0.954, 1.014], "backU": [0.904, 0.964], "head": [0.884, 0.944], "stay": [0.914, 0.934], "rail": [1.054, 1.189]}, "seatR": {"bench": [0.287, 0.482], "backL": [0.177, 0.237], "backUHalf": 0.62, "backU": [0.197, 0.247], "head": [0.177, 0.222], "stay": [0.177, 0.202]}, "floorInset": 0.08, "floorRear": 0.017, "panelInset": 0.11, "panelRear": 0.317, "ceilRear": -2.488, "mirror": {"y": [-0.22, -0.15], "z": [1.743, 1.783], "beam": [[-0.115, 1.643], [-0.16, 1.753]], "visorY": [-0.159, -0.137], "visorZ": [1.519, 1.799], "visorBeamZ": 1.559, "glassY": [-0.215, -0.155], "glassZ": 1.742}, "eye": [-0.45, 1.38, 1.204], "wheelPos": [[-0.7979, 1.645, 1], [0.7979, 1.645, 1], [-0.7979, -1.465, 0], [0.7979, -1.465, 0]], "steerPos": [-0.45, 0.95, 1.644], "flat": [0.86, 2.65]} },
  { id: 'citybus', cat: 'spc', name: '大型路線バス', maker: 'いすゞ等', data: 'citybus', mass: 10500, pt: 'ice',
    p: { ...CAT.trk, name: '大型路線バス', L: 10.736, W: 2.483, H: 2.969, wb: 5.3, belt: 1.18, hood: 1.03, ws: 0.62, wsT: 0.67, rgb: 0.06, rg: 0.1, r: 0.4857, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.4, 28, 0.6] }, // V8実測（fleet-v8）
    colors: [["路線バス（クリーム）", "#eeeade"]],
    seatPos: { driver: [-0.47, 0.47, 4.16], front: [0.47, 0.47, 4.16], rearR: [-0.45, 0.45, 3.58], rearL: [0.45, 0.45, 3.58] },
    spec: {"dx": -0.47, "cowlFar": 4.98, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [4.0, 4.5], "backL": [3.92, 3.98], "backU": [3.87, 3.93], "head": [3.85, 3.91], "stay": [3.88, 3.9], "rail": [4.02, 4.46]}, "seatR": {"bench": [3.45, 3.95], "backL": [3.34, 3.4], "backUHalf": 0.62, "backU": [3.36, 3.41], "head": [3.34, 3.385], "stay": [3.34, 3.365]}, "floorInset": 0.08, "floorRear": -5.26, "panelInset": 0.11, "panelRear": -5.21, "ceilRear": -5.26, "mirror": {"y": [-0.22, -0.15], "z": [4.85, 4.89], "beam": [[-0.115, 4.75], [-0.16, 4.86]], "visorY": [-0.159, -0.137], "visorZ": [4.67, 4.95], "visorBeamZ": 4.71, "glassY": [-0.215, -0.155], "glassZ": 4.849}, "eye": [-0.47, 1.6, 4.17], "wheelPos": [[-1.0359, 2.742, 1], [1.0359, 2.742, 1], [-1.0359, -2.558, 0], [1.0359, -2.558, 0]], "steerPos": [-0.47, 1.16, 4.8], "flat": [1.16, 5.19]} },
  { id: 'civic', cat: 'spt', name: 'シビック タイプR', maker: 'ホンダ', data: 'civic', mass: 1430, pt: 'ice',
    p: { ...CAT.cmp, name: 'シビック タイプR', L: 4.595, W: 1.88, H: 1.389, wb: 2.736, belt: 0.86, hood: 0.71, ws: 1.65, wsT: 2.38, rgb: 0.2, rg: 0.5, r: 0.324, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [4, 58, 1.15] }, // V8実測（fleet-v8）
    colors: cols('PW S BK R BL'),
    seatPos: { driver: [-0.46, 0.47, -0.361], front: [0.46, 0.47, -0.361], rearR: [-0.43, 0.45, -1.192], rearL: [0.43, 0.45, -1.192] },
    spec: {"dx": -0.46, "cowlFar": 1.023, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.521, -0.264], "backL": [-0.601, -0.541], "backU": [-0.651, -0.591], "head": [-0.671, -0.611], "stay": [-0.641, -0.621], "rail": [-0.501, -0.304]}, "seatR": {"bench": [-1.322, -1.065], "backL": [-1.432, -1.372], "backUHalf": 0.62, "backU": [-1.412, -1.362], "head": [-1.432, -1.387], "stay": [-1.432, -1.407]}, "floorInset": 0.08, "floorRear": -1.592, "panelInset": 0.11, "panelRear": -1.292, "ceilRear": -1.157, "mirror": {"y": [-0.22, -0.15], "z": [0.276, 0.316], "beam": [[-0.115, 0.176], [-0.16, 0.286]], "visorY": [-0.159, -0.137], "visorZ": [0.008, 0.288], "visorBeamZ": 0.048, "glassY": [-0.215, -0.155], "glassZ": 0.275}, "eye": [-0.46, 1.1, -0.351], "wheelPos": [[-0.8087, 1.329, 1], [0.8087, 1.329, 1], [-0.8087, -1.407, 0], [0.8087, -1.407, 0]], "steerPos": [-0.46, 0.87, -0.011], "flat": [0.86, 2.12]} },
  { id: 'copen', cat: 'spt', name: 'コペン セロ', maker: 'ダイハツ', data: 'copen', mass: 850, pt: 'ice',
    p: { ...CAT.kei, name: 'コペン セロ', L: 3.395, W: 1.483, H: 1.28, wb: 2.23, belt: 0.8, hood: 0.65, ws: 1.41, wsT: 1.93, rgb: 0.14, rg: 0.32, r: 0.2875, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.2, 38, 1.05] }, // V8実測（fleet-v8）
    colors: cols('GR MG W BK S'),
    seatPos: { driver: [-0.35, 0.47, -0.618], front: [0.35, 0.47, -0.618], rearR: [-0.33, 0.45, -1.268], rearL: [0.33, 0.45, -1.268] },
    spec: {"dx": -0.35, "cowlFar": 0.633, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.778, -0.513], "backL": [-0.858, -0.798], "backU": [-0.908, -0.848], "head": [-0.928, -0.868], "stay": [-0.898, -0.878], "rail": [-0.758, -0.553]}, "seatR": {"bench": [-1.398, -0.898], "backL": [-1.508, -1.448], "backUHalf": 0.55, "backU": [-1.488, -1.438], "head": [-1.508, -1.463], "stay": [-1.508, -1.483]}, "floorInset": 0.08, "floorRear": -1.5775000000000001, "panelInset": 0.11, "panelRear": -1.368, "ceilRear": -0.69, "mirror": {"y": [-0.22, -0.15], "z": [0.083, 0.123], "beam": [[-0.115, -0.017], [-0.16, 0.093]], "visorY": [-0.159, -0.137], "visorZ": [-0.168, 0.112], "visorBeamZ": -0.128, "glassY": [-0.215, -0.155], "glassZ": 0.082}, "eye": [-0.35, 1.08, -0.608], "wheelPos": [[-0.6198, 1.085, 1], [0.6198, 1.085, 1], [-0.6198, -1.145, 0], [0.6198, -1.145, 0]], "steerPos": [-0.35, 0.87, -0.268], "flat": [0.66, 1.52]} },
  { id: 'fairladyz', cat: 'spt', name: 'フェアレディZ', maker: '日産', data: 'fairladyz', mass: 1590, pt: 'ice',
    p: { ...CAT.sed, name: 'フェアレディZ', L: 4.38, W: 1.837, H: 1.299, wb: 2.55, belt: 0.83, hood: 0.68, ws: 1.99, wsT: 2.63, rgb: 0.95, rg: 1.55, r: 0.3356, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [4, 58, 1.12] }, // V8実測（fleet-v8）
    colors: cols('Y S BK BL R'),
    seatPos: { driver: [-0.44, 0.47, -1.027], front: [0.44, 0.47, -1.027], rearR: [-0.42, 0.45, -1.677], rearL: [0.42, 0.45, -1.677] },
    spec: {"dx": -0.44, "cowlFar": 0.558, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-1.187, -0.922], "backL": [-1.267, -1.207], "backU": [-1.317, -1.257], "head": [-1.337, -1.277], "stay": [-1.307, -1.287], "rail": [-1.167, -0.962]}, "seatR": {"bench": [-1.807, -1.307], "backL": [-1.917, -1.857], "backUHalf": 0.62, "backU": [-1.897, -1.847], "head": [-1.917, -1.872], "stay": [-1.917, -1.892]}, "floorInset": 0.08, "floorRear": -2.07, "panelInset": 0.11, "panelRear": -1.777, "ceilRear": -0.035, "mirror": {"y": [-0.22, -0.15], "z": [-0.075, -0.035], "beam": [[-0.115, -0.175], [-0.16, -0.065]], "visorY": [-0.159, -0.137], "visorZ": [-0.343, -0.063], "visorBeamZ": -0.303, "glassY": [-0.215, -0.155], "glassZ": -0.076}, "eye": [-0.44, 1.08, -1.017], "wheelPos": [[-0.7796, 1.3, 1], [0.7796, 1.3, 1], [-0.7796, -1.25, 0], [0.7796, -1.25, 0]], "steerPos": [-0.44, 0.87, -0.677], "flat": [0.84, 2.01]} },
  { id: 'fireengine', cat: 'spc', name: '消防ポンプ車', maker: '日野等', data: 'fireengine', mass: 5800, pt: 'ice',
    p: { ...CAT.trk, name: '消防ポンプ車', L: 5.75, W: 2.054, H: 2.402, wb: 2.85, belt: 1.26, hood: 1.11, ws: 0.31, wsT: 0.36, rgb: 0.06, rg: 0.1, r: 0.375, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.5, 31, 0.65] }, // V8実測（fleet-v8）
    colors: [["消防車（赤）", "#cf101b"]],
    seatPos: { driver: [-0.39, 0.47, 1.97], front: [0.39, 0.47, 1.97], rearR: [-0.37, 0.45, 1.39], rearL: [0.37, 0.45, 1.39] },
    spec: {"dx": -0.39, "cowlFar": 2.79, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [1.81, 2.31], "backL": [1.73, 1.79], "backU": [1.68, 1.74], "head": [1.66, 1.72], "stay": [1.69, 1.71], "rail": [1.83, 2.27]}, "seatR": {"bench": [1.26, 1.76], "backL": [1.15, 1.21], "backUHalf": 0.62, "backU": [1.17, 1.22], "head": [1.15, 1.195], "stay": [1.15, 1.175]}, "floorInset": 0.08, "floorRear": -2.667, "panelInset": 0.11, "panelRear": -2.616, "ceilRear": -2.667, "mirror": {"y": [-0.22, -0.15], "z": [2.66, 2.7], "beam": [[-0.115, 2.56], [-0.16, 2.67]], "visorY": [-0.159, -0.137], "visorZ": [2.48, 2.76], "visorBeamZ": 2.52, "glassY": [-0.215, -0.155], "glassZ": 2.659}, "eye": [-0.39, 1.68, 1.98], "wheelPos": [[-0.8582, 1.835, 1], [0.8582, 1.835, 1], [-0.8582, -1.015, 0], [0.8582, -1.015, 0]], "steerPos": [-0.39, 1.24, 2.61], "flat": [0.95, 2.69]} },
  { id: 'gr86', cat: 'spt', name: 'GR86', maker: 'トヨタ', data: 'gr86', mass: 1270, pt: 'ice',
    p: { ...CAT.sed, name: 'GR86', L: 4.265, W: 1.772, H: 1.294, wb: 2.576, belt: 0.81, hood: 0.66, ws: 1.78, wsT: 2.43, rgb: 0.95, rg: 1.55, r: 0.3128, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [3.6, 55, 1.15] }, // V8実測（fleet-v8）
    colors: cols('BL S BK R W'),
    seatPos: { driver: [-0.43, 0.47, -0.859], front: [0.43, 0.47, -0.859], rearR: [-0.41, 0.45, -1.509], rearL: [0.41, 0.45, -1.509] },
    spec: {"dx": -0.43, "cowlFar": 0.708, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-1.019, -0.791], "backL": [-1.099, -1.039], "backU": [-1.149, -1.089], "head": [-1.169, -1.109], "stay": [-1.139, -1.119], "rail": [-0.999, -0.831]}, "seatR": {"bench": [-1.639, -1.139], "backL": [-1.749, -1.689], "backUHalf": 0.62, "backU": [-1.729, -1.679], "head": [-1.749, -1.704], "stay": [-1.749, -1.724]}, "floorInset": 0.08, "floorRear": -1.909, "panelInset": 0.11, "panelRear": -1.609, "ceilRear": 0.084, "mirror": {"y": [-0.22, -0.15], "z": [0.056, 0.096], "beam": [[-0.115, -0.044], [-0.16, 0.066]], "visorY": [-0.159, -0.137], "visorZ": [-0.21, 0.07], "visorBeamZ": -0.17, "glassY": [-0.215, -0.155], "glassZ": 0.055}, "eye": [-0.43, 1.08, -0.849], "wheelPos": [[-0.7543, 1.288, 1], [0.7543, 1.288, 1], [-0.7543, -1.288, 0], [0.7543, -1.288, 0]], "steerPos": [-0.43, 0.87, -0.509], "flat": [0.81, 1.95]} },
  { id: 'hilux', cat: 'trk', name: 'ハイラックス', maker: 'トヨタ', data: 'hilux', mass: 2050, pt: 'ice',
    p: { ...CAT.trk, name: 'ハイラックス', L: 5.32, W: 1.935, H: 1.808, wb: 3.085, belt: 1.1, hood: 0.95, ws: 1.81, wsT: 2.48, rgb: 0.06, rg: 0.1, r: 0.3821, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 36, 0.85] }, // V8実測（fleet-v8）
    colors: cols('G S BK W R'),
    seatPos: { driver: [-0.44, 0.47, 0.187], front: [0.44, 0.47, 0.187], rearR: [-0.42, 0.45, -0.671], rearL: [0.42, 0.45, -0.671] },
    spec: {"dx": -0.44, "cowlFar": 1.152, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [0.027, 0.254], "backL": [-0.053, 0.007], "backU": [-0.103, -0.043], "head": [-0.123, -0.063], "stay": [-0.093, -0.073], "rail": [0.047, 0.214]}, "seatR": {"bench": [-0.801, -0.574], "backL": [-0.911, -0.851], "backUHalf": 0.62, "backU": [-0.891, -0.841], "head": [-0.911, -0.866], "stay": [-0.911, -0.886]}, "floorInset": 0.08, "floorRear": -1.071, "panelInset": 0.11, "panelRear": -0.771, "ceilRear": -0.822, "mirror": {"y": [-0.22, -0.15], "z": [0.438, 0.478], "beam": [[-0.115, 0.338], [-0.16, 0.448]], "visorY": [-0.159, -0.137], "visorZ": [0.203, 0.483], "visorBeamZ": 0.243, "glassY": [-0.215, -0.155], "glassZ": 0.437}, "eye": [-0.44, 1.38, 0.197], "wheelPos": [[-0.7579, 1.662, 1], [0.7579, 1.662, 1], [-0.7579, -1.423, 0], [0.7579, -1.423, 0]], "steerPos": [-0.44, 0.95, 0.637], "flat": [0.89, 2.48]} },
  { id: 'jimnysierra', cat: 'suv', name: 'ジムニーシエラ', maker: 'スズキ', data: 'jimnysierra', mass: 1090, pt: 'ice',
    p: { ...CAT.kei, name: 'ジムニーシエラ', L: 3.55, W: 1.645, H: 1.73, wb: 2.25, belt: 1.05, hood: 0.9, ws: 1.48, wsT: 1.83, rgb: 0.14, rg: 0.32, r: 0.3525, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [1.9, 34, 0.9] }, // V8実測（fleet-v8）
    colors: cols('G W BK S Y'),
    seatPos: { driver: [-0.35, 0.47, -0.376], front: [0.35, 0.47, -0.376], rearR: [-0.33, 0.45, -1.234], rearL: [0.33, 0.45, -1.234] },
    spec: {"dx": -0.35, "cowlFar": 0.539, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.536, -0.309], "backL": [-0.616, -0.556], "backU": [-0.666, -0.606], "head": [-0.686, -0.626], "stay": [-0.656, -0.636], "rail": [-0.516, -0.349]}, "seatR": {"bench": [-1.364, -1.137], "backL": [-1.474, -1.414], "backUHalf": 0.55, "backU": [-1.454, -1.404], "head": [-1.474, -1.429], "stay": [-1.474, -1.449]}, "floorInset": 0.08, "floorRear": -1.634, "panelInset": 0.11, "panelRear": -1.334, "ceilRear": -1.479, "mirror": {"y": [-0.22, -0.15], "z": [0.157, 0.197], "beam": [[-0.115, 0.057], [-0.16, 0.167]], "visorY": [-0.159, -0.137], "visorZ": [-0.047, 0.233], "visorBeamZ": -0.007, "glassY": [-0.215, -0.155], "glassZ": 0.156}, "eye": [-0.35, 1.37, -0.366], "wheelPos": [[-0.6762, 1.082, 1], [0.6762, 1.082, 1], [-0.6762, -1.168, 0], [0.6762, -1.168, 0]], "steerPos": [-0.35, 0.95, 0.074], "flat": [0.74, 1.59]} },
  { id: 'jpntaxi', cat: 'spc', name: 'ジャパンタクシー', maker: 'トヨタ', data: 'jpntaxi', mass: 1490, pt: 'hv',
    p: { ...CAT.mv, name: 'ジャパンタクシー', L: 4.4, W: 1.689, H: 1.788, wb: 2.75, belt: 0.99, hood: 0.84, ws: 1.33, wsT: 1.94, rgb: 0.08, rg: 0.14, r: 0.3126, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.2, 36, 0.9] }, // V8実測（fleet-v8）
    colors: [["ジャパンタクシー（深藍）", "#0f1e40"]],
    seatPos: { driver: [-0.41, 0.47, -0.141], front: [0.41, 0.47, -0.141], rearR: [-0.39, 0.45, -0.918], rearL: [0.39, 0.45, -0.918] },
    spec: {"dx": -0.41, "cowlFar": 1.16, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.301, -0.106], "backL": [-0.381, -0.321], "backU": [-0.431, -0.371], "head": [-0.451, -0.391], "stay": [-0.421, -0.401], "rail": [-0.281, -0.146]}, "seatR": {"bench": [-1.048, -0.853], "backL": [-1.158, -1.098], "backUHalf": 0.6, "backU": [-1.138, -1.088], "head": [-1.158, -1.113], "stay": [-1.158, -1.133]}, "floorInset": 0.08, "floorRear": -1.318, "panelInset": 0.11, "panelRear": -1.018, "ceilRear": -1.797, "mirror": {"y": [-0.22, -0.15], "z": [0.462, 0.502], "beam": [[-0.115, 0.362], [-0.16, 0.472]], "visorY": [-0.159, -0.137], "visorZ": [0.237, 0.517], "visorBeamZ": 0.277, "glassY": [-0.215, -0.155], "glassZ": 0.461}, "eye": [-0.41, 1.38, -0.131], "wheelPos": [[-0.7173, 1.373, 1], [0.7173, 1.373, 1], [-0.7173, -1.377, 0], [0.7173, -1.377, 0]], "steerPos": [-0.41, 0.95, 0.309], "flat": [0.76, 2.02]} },
  { id: 'landcruiser', cat: 'suv', name: 'ランドクルーザー250', maker: 'トヨタ', data: 'landcruiser', mass: 2450, pt: 'ice',
    p: { ...CAT.suv, name: 'ランドクルーザー250', L: 4.925, W: 1.978, H: 1.897, wb: 2.849, belt: 1.18, hood: 1.03, ws: 1.82, wsT: 2.32, rgb: 0.18, rg: 0.45, r: 0.3938, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.2, 38, 0.85] }, // V8実測（fleet-v8）
    colors: cols('BE S BK PW G'),
    seatPos: { driver: [-0.47, 0.47, -0.319], front: [0.47, 0.47, -0.319], rearR: [-0.45, 0.45, -1.177], rearL: [0.45, 0.45, -1.177] },
    spec: {"dx": -0.47, "cowlFar": 0.93, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.479, -0.284], "backL": [-0.559, -0.499], "backU": [-0.609, -0.549], "head": [-0.629, -0.569], "stay": [-0.599, -0.579], "rail": [-0.459, -0.324]}, "seatR": {"bench": [-1.307, -1.112], "backL": [-1.417, -1.357], "backUHalf": 0.62, "backU": [-1.397, -1.347], "head": [-1.417, -1.372], "stay": [-1.417, -1.392]}, "floorInset": 0.08, "floorRear": -1.577, "panelInset": 0.11, "panelRear": -1.277, "ceilRear": -1.976, "mirror": {"y": [-0.22, -0.15], "z": [0.378, 0.418], "beam": [[-0.115, 0.278], [-0.16, 0.388]], "visorY": [-0.159, -0.137], "visorZ": [0.159, 0.439], "visorBeamZ": 0.199, "glassY": [-0.215, -0.155], "glassZ": 0.377}, "eye": [-0.47, 1.38, -0.309], "wheelPos": [[-0.8145, 1.518, 1], [0.8145, 1.518, 1], [-0.8145, -1.331, 0], [0.8145, -1.331, 0]], "steerPos": [-0.47, 0.95, 0.131], "flat": [0.91, 2.28]} },
  { id: 'leaf', cat: 'cmp', name: 'リーフ', maker: '日産', data: 'leaf', mass: 1490, pt: 'ev',
    p: { ...CAT.cmp, name: 'リーフ', L: 4.36, W: 1.816, H: 1.544, wb: 2.69, belt: 0.95, hood: 0.8, ws: 1.52, wsT: 2.32, rgb: 0.2, rg: 0.5, r: 0.3521, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [3.2, 40, 1] }, // V8実測（fleet-v8）
    colors: cols('BL S BK PW R'),
    seatPos: { driver: [-0.43, 0.47, -0.272], front: [0.43, 0.47, -0.272], rearR: [-0.41, 0.45, -1.13], rearL: [0.41, 0.45, -1.13] },
    spec: {"dx": -0.43, "cowlFar": 1.034, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.432, -0.205], "backL": [-0.512, -0.452], "backU": [-0.562, -0.502], "head": [-0.582, -0.522], "stay": [-0.552, -0.532], "rail": [-0.412, -0.245]}, "seatR": {"bench": [-1.26, -1.033], "backL": [-1.37, -1.31], "backUHalf": 0.62, "backU": [-1.35, -1.3], "head": [-1.37, -1.325], "stay": [-1.37, -1.345]}, "floorInset": 0.08, "floorRear": -1.53, "panelInset": 0.11, "panelRear": -1.23, "ceilRear": -1.362, "mirror": {"y": [-0.22, -0.15], "z": [0.2, 0.24], "beam": [[-0.115, 0.1], [-0.16, 0.21]], "visorY": [-0.159, -0.137], "visorZ": [-0.064, 0.216], "visorBeamZ": -0.024, "glassY": [-0.215, -0.155], "glassZ": 0.199}, "eye": [-0.43, 1.22, -0.262], "wheelPos": [[-0.7467, 1.288, 1], [0.7467, 1.288, 1], [-0.7467, -1.402, 0], [0.7467, -1.402, 0]], "steerPos": [-0.43, 0.87, 0.078], "flat": [0.83, 2.0]} },
  { id: 'patrol', cat: 'spc', name: 'クラウン パトカー', maker: 'トヨタ', data: 'patrol', mass: 1780, pt: 'ice',
    p: { ...CAT.sed, name: 'クラウン パトカー', L: 4.91, W: 1.801, H: 1.587, wb: 2.92, belt: 0.9, hood: 0.75, ws: 1.82, wsT: 2.59, rgb: 0.95, rg: 1.55, r: 0.3326, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [3.4, 55, 1] }, // V8実測（fleet-v8）
    colors: [["パトカー（白黒）", "#f4f6f5"]],
    seatPos: { driver: [-0.43, 0.47, -0.249], front: [0.43, 0.47, -0.249], rearR: [-0.41, 0.45, -0.94], rearL: [0.41, 0.45, -0.94] },
    spec: {"dx": -0.43, "cowlFar": 0.985, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.409, -0.182], "backL": [-0.489, -0.429], "backU": [-0.539, -0.479], "head": [-0.559, -0.499], "stay": [-0.529, -0.509], "rail": [-0.389, -0.222]}, "seatR": {"bench": [-1.07, -0.843], "backL": [-1.18, -1.12], "backUHalf": 0.62, "backU": [-1.16, -1.11], "head": [-1.18, -1.135], "stay": [-1.18, -1.155]}, "floorInset": 0.08, "floorRear": -1.34, "panelInset": 0.11, "panelRear": -1.04, "ceilRear": -0.938, "mirror": {"y": [-0.22, -0.15], "z": [0.016, 0.056], "beam": [[-0.115, -0.084], [-0.16, 0.026]], "visorY": [-0.159, -0.137], "visorZ": [-0.292, -0.012], "visorBeamZ": -0.252, "glassY": [-0.215, -0.155], "glassZ": 0.015}, "eye": [-0.43, 1.25, -0.239], "wheelPos": [[-0.7622, 1.504, 1], [0.7622, 1.504, 1], [-0.7622, -1.416, 0], [0.7622, -1.416, 0]], "steerPos": [-0.43, 0.87, 0.101], "flat": [0.82, 2.27]} },
  { id: 'roadster', cat: 'spt', name: 'ロードスター', maker: 'マツダ', data: 'roadster', mass: 1030, pt: 'ice',
    p: { ...CAT.cmp, name: 'ロードスター', L: 3.915, W: 1.728, H: 1.226, wb: 2.311, belt: 0.81, hood: 0.66, ws: 1.79, wsT: 2.28, rgb: 0.2, rg: 0.5, r: 0.3084, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [3.4, 52, 1.15] }, // V8実測（fleet-v8）
    colors: cols('R S BK BL W'),
    seatPos: { driver: [-0.41, 0.47, -0.809], front: [0.41, 0.47, -0.809], rearR: [-0.39, 0.45, -1.459], rearL: [0.39, 0.45, -1.459] },
    spec: {"dx": -0.41, "cowlFar": 0.49, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.969, -0.712], "backL": [-1.049, -0.989], "backU": [-1.099, -1.039], "head": [-1.119, -1.059], "stay": [-1.089, -1.069], "rail": [-0.949, -0.752]}, "seatR": {"bench": [-1.589, -1.089], "backL": [-1.699, -1.639], "backUHalf": 0.61, "backU": [-1.679, -1.629], "head": [-1.699, -1.654], "stay": [-1.699, -1.674]}, "floorInset": 0.08, "floorRear": -1.8375, "panelInset": 0.11, "panelRear": -1.559, "ceilRear": 0.074, "mirror": {"y": [-0.22, -0.15], "z": [0.036, 0.076], "beam": [[-0.115, -0.064], [-0.16, 0.046]], "visorY": [-0.159, -0.137], "visorZ": [-0.213, 0.067], "visorBeamZ": -0.173, "glassY": [-0.215, -0.155], "glassZ": 0.035}, "eye": [-0.41, 1.08, -0.799], "wheelPos": [[-0.7336, 1.188, 1], [0.7336, 1.188, 1], [-0.7336, -1.123, 0], [0.7336, -1.123, 0]], "steerPos": [-0.41, 0.87, -0.459], "flat": [0.78, 1.78]} },
  { id: 'sakura', cat: 'kei', name: 'サクラ', maker: '日産', data: 'sakura', mass: 1070, pt: 'ev',
    p: { ...CAT.kei, name: 'サクラ', L: 3.395, W: 1.467, H: 1.655, wb: 2.496, belt: 0.95, hood: 0.8, ws: 1.06, wsT: 1.7, rgb: 0.14, rg: 0.32, r: 0.2854, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [2.2, 36, 1] }, // V8実測（fleet-v8）
    colors: cols('PK S W BK LB'),
    seatPos: { driver: [-0.35, 0.47, -0.153], front: [0.35, 0.47, -0.153], rearR: [-0.33, 0.45, -1.011], rearL: [0.33, 0.45, -1.011] },
    spec: {"dx": -0.35, "cowlFar": 0.92, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-0.313, -0.118], "backL": [-0.393, -0.333], "backU": [-0.443, -0.383], "head": [-0.463, -0.403], "stay": [-0.433, -0.413], "rail": [-0.293, -0.158]}, "seatR": {"bench": [-1.141, -0.946], "backL": [-1.251, -1.191], "backUHalf": 0.55, "backU": [-1.231, -1.181], "head": [-1.251, -1.206], "stay": [-1.251, -1.226]}, "floorInset": 0.08, "floorRear": -1.411, "panelInset": 0.11, "panelRear": -1.111, "ceilRear": -1.362, "mirror": {"y": [-0.22, -0.15], "z": [0.249, 0.289], "beam": [[-0.115, 0.149], [-0.16, 0.259]], "visorY": [-0.159, -0.137], "visorZ": [0.018, 0.298], "visorBeamZ": 0.058, "glassY": [-0.215, -0.155], "glassZ": 0.248}, "eye": [-0.35, 1.31, -0.143], "wheelPos": [[-0.6188, 1.155, 1], [0.6188, 1.155, 1], [-0.6188, -1.341, 0], [0.6188, -1.341, 0]], "steerPos": [-0.35, 0.87, 0.197], "flat": [0.65, 1.52]} },
  { id: 'supra', cat: 'spt', name: 'GRスープラ', maker: 'トヨタ', data: 'supra', mass: 1490, pt: 'ice',
    p: { ...CAT.sed, name: 'GRスープラ', L: 4.38, W: 1.862, H: 1.274, wb: 2.47, belt: 0.81, hood: 0.66, ws: 2.04, wsT: 2.63, rgb: 0.95, rg: 1.55, r: 0.3336, light: 'slim', grille: 0.15, _zf: 1.2, _zr: -1.255, perf: [4.2, 60, 1.15] }, // V8実測（fleet-v8）
    colors: cols('Y S BK R BL'),
    seatPos: { driver: [-0.45, 0.47, -1.061], front: [0.45, 0.47, -1.061], rearR: [-0.43, 0.45, -1.711], rearL: [0.43, 0.45, -1.711] },
    spec: {"dx": -0.45, "cowlFar": 0.522, "meterHoodTop": 0.05, "meterY": [-0.09, 0.04], "glowY": [-0.095, 0.045], "meterPosY": -0.025, "seatF": {"cush": [-1.221, -0.956], "backL": [-1.301, -1.241], "backU": [-1.351, -1.291], "head": [-1.371, -1.311], "stay": [-1.341, -1.321], "rail": [-1.201, -0.996]}, "seatR": {"bench": [-1.841, -1.341], "backL": [-1.951, -1.891], "backUHalf": 0.62, "backU": [-1.931, -1.881], "head": [-1.951, -1.906], "stay": [-1.951, -1.926]}, "floorInset": 0.08, "floorRear": -2.07, "panelInset": 0.11, "panelRear": -1.811, "ceilRear": -0.04, "mirror": {"y": [-0.22, -0.15], "z": [-0.086, -0.046], "beam": [[-0.115, -0.186], [-0.16, -0.076]], "visorY": [-0.159, -0.137], "visorZ": [-0.35, -0.07], "visorBeamZ": -0.31, "glassY": [-0.215, -0.155], "glassZ": -0.087}, "eye": [-0.45, 1.08, -1.051], "wheelPos": [[-0.7926, 1.245, 1], [0.7926, 1.245, 1], [-0.7926, -1.225, 0], [0.7926, -1.225, 0]], "steerPos": [-0.45, 0.87, -0.711], "flat": [0.85, 2.01]} },
];
export let currentPlayerCar = 0; // 既定はミライース（V4車種追加に伴い変更。NPC の buildMiraNPC もこの既定＝ミライースを使う）
export const MIRA = {}; // 現在のプレイヤー車の寸法。オブジェクト自体は差し替えず中身だけ入れ替える（player.js・main.js の参照を生かすため）
export const MIRA_COLORS = []; // 現在のプレイヤー車の色（配列自体は維持し中身を入れ替える）
export function selectPlayerCar(i) {
  currentPlayerCar = Math.max(0, Math.min(PLAYER_CARS.length - 1, i | 0));
  const d = PLAYER_CARS[currentPlayerCar];
  for (const k of Object.keys(MIRA)) delete MIRA[k];
  Object.assign(MIRA, d.p);
  MIRA_COLORS.splice(0, MIRA_COLORS.length, ...d.colors.map(([name, hx]) => ({ name, hex: hx, rgb: hex(hx) })));
  return d;
}
selectPlayerCar(1);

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
  const N = (STYLES[p.name] && STYLES[p.name].geo) || {}, nk = N.nose || [0.95, 0.89, 0.82], nd = N.noseD || [0.14, 0.05], ny = N.noseY || [0.07, 0.15], nb = N.noseB || [0.03, 0.07, 0.12];
  const tk = N.tail || [0.9, 0.97], tb = N.tailB || [0.12, 0.07], Lr = Lh - (N.rearIn || 0); // rearIn：背面スペア等のぶん車体後端を前へ（全長 L は据え置き）
  const box = p.rear === 'box', sed = p.rear === 'sedan', trk = p.rear === 'truck';
  const zW = Lh - p.ws, zFt = Lh - p.wsT;
  const zR = trk ? Lh - p.cab : -Lr;                 // 車体（キャビン）後端
  const zRt = trk ? zR + 0.06 : -Lr + p.rg, zRb = trk ? zR + 0.03 : -Lr + p.rgb;
  const deck = belt + 0.03;
  const S = [], add = (z, k, ybz, top, key) => { if (S.length && z <= S[S.length - 1][0] + 0.005) return; S.push([z, Wh * k, ybz, Math.max(ybz + 0.25, top), key || 0]); };
  if (trk) { add(zR, 0.99, yb + 0.02, H - 0.01, 2); add(zR + 0.04, 1, yb, H, 1); }
  else if (sed) {
    add(-Lh, 0.88, yb + 0.14, deck - 0.03, 2); add(-Lh + 0.07, 0.96, yb + 0.06, deck, 0); add(zRb - 0.03, 1, yb, deck + 0.02, 2);
    add(zRb + (zRt - zRb) * 0.45, 1, yb, deck + (H - deck) * 0.62, 1); add(zRt, 1, yb, H - 0.012, 2);
  } else {
    add(-Lr, tk[0], yb + tb[0], belt + 0.01, 2); add(-Lr + 0.035, tk[1], yb + tb[1], belt + 0.05, 0);
    if (zRb > -Lr + 0.05) add(zRb, 1, yb, belt + 0.07, 2);
    if (!box) add(zRb + (zRt - zRb) * 0.5, 1, yb, belt + (H - belt) * 0.6, 0);
    add(zRt, 1, yb, H - 0.012, 2);
  }
  add(zRt + 0.12, 1, yb, H, 0); add((zRt + zFt) / 2, 1, yb, H, 1); add(zFt - 0.04, 1, yb, H - 0.004, 2);
  const wsy = f => belt + 0.015 + (H - 0.01 - belt - 0.015) * (1 - f);
  add(zFt + (zW - zFt) * 0.35, 1, yb, wsy(0.35) + 0.02, 0); add(zFt + (zW - zFt) * 0.7, 1, yb, wsy(0.7) + 0.015, 0); add(zW, 1, yb, belt + 0.015, 2);
  const hd = (Lh - zW);
  add(zW + Math.min(0.04, hd * 0.2), 1, yb, belt - 0.012, 0);
  add(zW + hd * 0.5, 0.99, yb, belt + (hood - belt) * 0.55, 1);
  add(Lh - Math.min(nd[0], hd * 0.3), nk[0], yb + nb[0], hood, 2);
  add(Lh - Math.min(nd[1], hd * 0.12), nk[1], yb + nb[1], hood - ny[0], 0);
  add(Lh, nk[2], yb + nb[2], hood - ny[1], 2);
  return { S, Lh, Wh, H, belt, hood, yb, zW, zFt, zR, zRt, zRb, deck, box, sed, trk };
}
export function buildHull(p, gb, opt = {}) {
  if (PRO[p.name]) return buildPro(p, gb, opt, PRO[p.name]); // 専用モデル（2026-12-11 基準試作。末尾の PRO）
  const lod = opt.lod || 0, G = hullGeom(p), { Lh, Wh, H, belt, hood, yb, zW, zFt, zR, zRt, zRb, box, sed, trk } = G;
  const paint = opt.paint ? { c: opt.paint, mat: 0 } : { c: [1, 1, 1], mat: 1 };
  const roofC = p.two ? { c: p.cat === 'kei' && /N-ONE/.test(p.name) ? [0.1, 0.1, 0.11] : [0.94, 0.94, 0.92] } : paint;
  const black = { c: [0.05, 0.05, 0.06] }, under = { c: [0.08, 0.08, 0.09] }, glass = { c: [0.12, 0.15, 0.19] };
  const st = !trk && STYLES[p.name];
  const tum = st && st.geo && st.geo.tum != null ? st.geo.tum : box ? 0.05 : p.cat === 'suv' ? 0.09 : 0.12;
  let secs = lod === 2 ? G.S.filter(s => s[4] >= 2) : lod ? G.S.filter(s => s[4]) : G.S;
  // v0.5 高ポリ化（近距離用 lod 0）：隣り合う断面の間に、少し膨らませた中間断面を入れて面の流れを滑らかにする
  if (lod === 0) { const out = []; for (let i = 0; i < secs.length; i++) { out.push(secs[i]); const a = secs[i], b = secs[i + 1]; if (b && b[0] - a[0] > 0.12) out.push([(a[0] + b[0]) / 2, Math.max(a[1], b[1]) * 0.997 + Math.min(a[1], b[1]) * 0.003 + (Math.abs(a[1] - b[1]) < 0.02 ? 0.004 : 0), (a[2] + b[2]) / 2, (a[3] + b[3]) / 2 + Math.abs(a[3] - b[3]) * 0.12, 0]); } secs = out; }
  const pts = secs.map(s => hullSecPts(s[1], s[2], belt, s[3], H, tum));
  const HT = st ? [] : null, hi0 = gb.a.length; // 実車化：外板の三角形（部品を表面へ載せるレイ判定用）
  const use = lod === 2 ? [1, 3, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const zB = zW - (zW - zRt) * (p.cat === 'sh' || p.cat === 'mv' || p.slide ? 0.36 : 0.45);
  const zC = box ? zRt + 0.1 : zRt + Math.min(0.32, (zFt - zRt) * 0.18);
  const BC = st && st.band && { paint, glass, black, roofC, white: { c: [0.94, 0.94, 0.92] }, zW, zFt, zRt, zRb, zB, zC };
  const band = (b, zm) => { const o = band0(b, zm); if (BC) { const r = st.band(b, zm, o, BC); if (r) return r; } return o; };
  const band0 = (b, zm) => {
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
    const z0 = secs[i][0], z1 = secs[i + 1][0], zm = (z0 + z1) / 2, A = pts[i], B = pts[i + 1], hint = p.name === 'ミライース' ? [0, (yb + H) / 2, zm] : [0, (secs[i][2] + secs[i][3] + secs[i + 1][2] + secs[i + 1][3]) / 4, zm]; // 修正（実車化 stage1）：外向き判定の中心を断面ごとの高さ中央に（旧 (yb+H)/2 では背の高い車の低いボンネット先端の法線が下向きに反転していた）
    for (let u = 0; u < use.length - 1; u++) {
      const a0 = use[u], a1 = use[u + 1], o = band(a0, zm);
      for (const s of [1, -1]) {
        // 近距離（lod 0）は断面の各辺を3分割し、外側へわずかに膨らませる（面取り・ボディ側面の丸み）
        const ns = lod === 0 && a0 > 0 ? 3 : 1, P = (Q, t) => { const fe = (Q === A && i === 0) || (Q === B && i + 1 === secs.length - 1) ? 0 : 1; const x = Q[a0][0] + (Q[a1][0] - Q[a0][0]) * t, y = Q[a0][1] + (Q[a1][1] - Q[a0][1]) * t, bl = Math.sin(Math.PI * t) * Math.hypot(Q[a1][0] - Q[a0][0], Q[a1][1] - Q[a0][1]) * 0.05 * fe; return [s * (x + bl * (a0 < 5 ? 1 : 0.5)), y + bl * (a0 >= 5 ? 0.6 : 0)]; }; // 前後の端の断面は膨らませない（端面とすき間ができないように）
        for (let k = 0; k < ns; k++) {
          const ta = k / ns, tb = (k + 1) / ns, pa = P(A, ta), pb = P(A, tb), qa = P(B, ta), qb = P(B, tb);
          const q0 = [pa[0], pa[1], z0], q1 = [pb[0], pb[1], z0], q2 = [qb[0], qb[1], z1], q3 = [qa[0], qa[1], z1];
          gb.tri(q0, q1, q2, o, [0, 0], [0, 0], [0, 0], hint); gb.tri(q0, q2, q3, o, [0, 0], [0, 0], [0, 0], hint);
          if (HT) HT.push(...q0, ...q1, ...q2, ...q0, ...q2, ...q3);
        }
      }
    }
  }
  for (const [idx, z, sg] of [[0, secs[0][0], -1], [secs.length - 1, secs[secs.length - 1][0], 1]]) {
    const P = pts[idx], c = [0, (yb + P[P.length - 1][1]) / 2, z], hint = [0, c[1], z - sg];
    for (let u = 0; u < use.length - 1; u++) for (const s of [1, -1]) { const A = [s * P[use[u]][0], P[use[u]][1], z], B = [s * P[use[u + 1]][0], P[use[u + 1]][1], z]; gb.tri(c, A, B, paint, [0, 0], [0, 0], [0, 0], hint); if (HT) HT.push(...c, ...A, ...B); }
  }
  const ZF = Lh + 0.004, frontTop = hood - 0.14, fb = yb + 0.12;
  const q = (x0, y0, x1, y1, z, o, nz = 1, uv) => gb.quadN([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, nz], o, uv);
  const plateL = p.plate === 'k' ? L.PLATE_K : L.PLATE_W;
  // ナンバー：共有メッシュは描画時に車両ごとの番号を選ぶ（mat 19）。焼き込み駐車車両はアトラスの1枚を直接参照
  const pu = opt.plateUV, PO = { c: [1, 1, 1], mat: pu ? 0 : 19, lay: pu ? pu[2] : plateL };
  const puv = flip => { const b = flip ? [[1, 1], [0, 1], [0, 0], [1, 0]] : [[0, 1], [1, 1], [1, 0], [0, 0]]; return pu ? b.map(([u, v]) => [pu[0] + u * 0.5, pu[1] + v * 0.25]) : b; };
  if (st) { // ---- 実車化：車種別スタイル（汎用のライト・グリル・アーチ・ドア線・ミラー・ホイールは描かない） ----
    const zf = Lh - (p.L - p.wb) / 2 + 0.05, zr = zf - p.wb;
    if (lod < 2) smoothHull(gb, hi0, gb.a.length, 0.85); // 外板の陰影を滑らかに（断面のねじれによるまだらを消す）
    Object.assign(G, { HT, hi0, zB, zC, zf, zr, r: p.r, axles: [zf, zr], capTop: pts[pts.length - 1][pts[0].length - 1][1], rTop: pts[0][pts[0].length - 1][1], zMax: secs[secs.length - 1][0], zMin: secs[0][0] });
    const K = hullKit(gb, p, G, secs, pts, use, lod, paint, roofC);
    st.build(K);
    for (const fr of [1, -1]) { // ナンバーは平板なので、4隅と中央の外板位置のいちばん外側に置く（浮き・埋まりを防ぐ）
      const y0 = fr > 0 ? (st.plateF ?? fb + 0.02) : (st.plateR ?? fb + 0.17), y1 = y0 + 0.165; let z = null;
      for (const x of [-0.165, 0, 0.165]) for (const y of [y0, (y0 + y1) / 2, y1]) { const v = fr > 0 ? K.frontZ(x, y) : K.rearZ(x, y); if (v != null) z = z == null ? v : fr > 0 ? Math.max(z, v) : Math.min(z, v); }
      if (z == null) z = fr > 0 ? G.zMax : G.zMin;
      q(-0.165, y0, 0.165, y1, z + fr * 0.02, PO, fr, puv(fr < 0)); // 盛り上げたバンパー部品（最大 1.6cm）より手前
      if (lod === 0) q(-0.18, y0 - 0.012, 0.18, y1 + 0.012, z + fr * 0.017, { c: [0.1, 0.1, 0.11] }, fr);
    }
    gb.flat(-Wh + 0.1, -Lh + 0.2, Wh - 0.1, Lh - 0.2, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
    G.HT = null; return G;
  }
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

// ===== 実車化（2026-12-11 stage1〜）：車種別スタイル定義（STYLES）と表面密着キット（hullKit） =====
// 使い方は work-shots/cars-opus-20261211/stage-1.md。要点：
//  STYLES['車種名'] = { gen: '想定世代', geo: { nose, noseD, noseY, noseB, tail, tailB, rearIn, tum }, plateF, plateR, build(K) { ... } }
//  ・geo は hullGeom の鼻先/尾部の断面形（省略時は従来どおり）。
//  ・build(K) は buildHull から呼ばれ、ライト・グリル・バンパー・側面部品・ホイールをすべて車種別に描く
//    （スタイルのある車種では汎用のライト/グリル/アーチ/ドア線/ミラー/ホイールは描かない＝二重描画なし）。
//  ・部品は K.F / K.R / K.S / K.T（前・後・側・上面への投影デカール）で、実際に描いた外板（断面列）へ
//    レイを当てて表面点と法線を求め、法線方向に数mm浮かせて貼る。外板に当たらない頂点の三角形は捨てる（浮きを作らない）。
//  ・形状は 2D 多角形（SHP.rect/rr/ell/arc/trap など）で与え、F2/R2/S（左右）で鏡像に作るので左右対称が保証される。
const STYLES = {};
export const carStyle = name => STYLES[name];
const SHP = {
  rect: (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
  ell: (cx, cy, rx, ry, n = 16) => Array.from({ length: n }, (_, k) => [cx + Math.cos(k / n * Math.PI * 2) * rx, cy + Math.sin(k / n * Math.PI * 2) * ry]),
  rr: (x0, y0, x1, y1, r, n = 3) => { // 角丸長方形
    r = Math.min(r, (x1 - x0) / 2 - 1e-4, (y1 - y0) / 2 - 1e-4); const P = [];
    for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]])
      for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; P.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
    return P;
  },
  arc: (cx, cy, r0, r1, a0, a1, n = 12) => { const P = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; P.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]); } for (let k = n; k >= 0; k--) { const a = a0 + (a1 - a0) * k / n; P.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0]); } return P; },
  trap: (xb0, xb1, y0, xt0, xt1, y1) => [[xb0, y0], [xb1, y0], [xt1, y1], [xt0, y1]],
  mx: P => P.map(([x, y]) => [-x, y]) // 頂点順は保つ（遠景の間引きで左右が同じ点を拾うように。向きは三角形分割側で揃える）
};
// 多角形の耳切り＋最長辺分割（surfPatch と同じ手順で 2D 三角形だけ返す）
function earTris(poly, maxL) {
  const out = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let area = 0; for (let i = 1; i < poly.length - 1; i++) area += cross(poly[0], poly[i], poly[i + 1]);
  const V = area < 0 ? [...poly].reverse() : [...poly];
  const emit = (a, b, c, d) => {
    const E = [[a, b, c], [b, c, a], [c, a, b]].map(e => [Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]), e]).sort((p, q) => q[0] - p[0])[0];
    if (E[0] > maxL && d < 12) { const [p, q, r] = E[1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; emit(p, m, r, d + 1); emit(m, q, r, d + 1); return; }
    out.push([a, b, c]);
  };
  let guard = 0;
  while (V.length > 3 && guard++ < 400) {
    let cut = false;
    for (let i = 0; i < V.length && !cut; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cross(a, b, c) <= 1e-10) continue;
      if (V.some(p => p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0)) continue;
      emit(a, b, c, 0); V.splice(i, 1); cut = true;
    }
    if (!cut) break;
  }
  if (V.length === 3) emit(V[0], V[1], V[2], 0);
  return out;
}
// 外板の頂点法線の平滑化（smoothNormals と同じ規則を数値キーで高速に。位置は ±16m 以内、0.002m 単位で同一視）
function smoothHull(gb, i0, i1, cosT) {
  const a = gb.a, V = 13, groups = new Map(), fn = new Float64Array((i1 - i0) / V * 4);
  for (let i = i0; i < i1; i += V * 3) {
    const ux = a[i + V] - a[i], uy = a[i + V + 1] - a[i + 1], uz = a[i + V + 2] - a[i + 2], vx = a[i + 2 * V] - a[i], vy = a[i + 2 * V + 1] - a[i + 1], vz = a[i + 2 * V + 2] - a[i + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * a[i + 3] + ny * a[i + 4] + nz * a[i + 5] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    for (let k = 0; k < 3; k++) { const j = i + k * V, q = (j - i0) / V * 4; fn[q] = nx; fn[q + 1] = ny; fn[q + 2] = nz; fn[q + 3] = l;
      const key = (Math.round(a[j] * 500) + 8192) * 268435456 + (Math.round(a[j + 1] * 500) + 8192) * 16384 + Math.round(a[j + 2] * 500) + 8192; let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(j); }
  }
  const out = [];
  for (const g of groups.values()) for (const j of g) { const f = (j - i0) / V * 4; let sx = 0, sy = 0, sz = 0;
    for (const q of g) { const h = (q - i0) / V * 4; if (fn[h] * fn[f] + fn[h + 1] * fn[f + 1] + fn[h + 2] * fn[f + 2] > cosT && a[q + 6] === a[j + 6] && a[q + 7] === a[j + 7]) { sx += fn[h] * fn[h + 3]; sy += fn[h + 1] * fn[h + 3]; sz += fn[h + 2] * fn[h + 3]; } }
    const l = Math.hypot(sx, sy, sz) || 1; out.push(j, sx / l, sy / l, sz / l); }
  for (let k = 0; k < out.length; k += 4) { const j = out[k]; a[j + 3] = out[k + 1]; a[j + 4] = out[k + 2]; a[j + 5] = out[k + 3]; }
}
// 輪郭の間引き（lim 点以下へ）。元の形が左右対称なら、間引いた後も対称になる間引き幅を選ぶ
function decim(poly, lim) {
  if (poly.length <= lim) return poly;
  let x0 = Infinity, x1 = -Infinity; for (const [x] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const cx = (x0 + x1) / 2, symm = P => P.every(([x, y]) => P.some(([u, v]) => Math.abs(u - (2 * cx - x)) < 1e-6 && Math.abs(v - y) < 1e-6)), want = symm(poly);
  let first = null;
  for (let k = Math.ceil(poly.length / lim); k <= poly.length / 3; k++) { const P = poly.filter((_, i) => i % k === 0); if (P.length < 3) break; if (!first) first = P; if (!want || symm(P)) return P; }
  return first || poly;
}
// 格子分割：多角形を一辺 maxL の格子で切り分けて三角形にする（細長い形でも三角形数が面積と周長に比例するだけで済む）
function gridTris(poly, maxL) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nx = Math.max(1, Math.ceil((x1 - x0) / maxL - 1e-6)), ny = Math.max(1, Math.ceil((y1 - y0) / maxL - 1e-6)), dx = (x1 - x0) / nx, dy = (y1 - y0) / ny;
  if (nx * ny === 1) return earTris(poly, 1e9);
  const clip = (P, ax, v, keepGE) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = keepGE ? a[ax] >= v : a[ax] <= v, ib = keepGE ? b[ax] >= v : b[ax] <= v; if (ia) out.push(a); if (ia !== ib) { const t = (v - a[ax]) / (b[ax] - a[ax]), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; q[ax] = v; out.push(q); } } return out; };
  const out = [], snap = q => [Math.round(q[0] * 1e5) / 1e5, Math.round(q[1] * 1e5) / 1e5];
  for (let i = 0; i < nx; i++) {
    const cx0 = i ? x0 + dx * i : -Infinity, cx1 = i < nx - 1 ? x0 + dx * (i + 1) : Infinity;
    let col = poly; if (i) col = clip(col, 0, cx0, true); if (i < nx - 1) col = clip(col, 0, cx1, false); if (col.length < 3) continue;
    for (let j = 0; j < ny; j++) {
      let c = col; if (j) c = clip(c, 1, y0 + dy * j, true); if (j < ny - 1) c = clip(c, 1, y0 + dy * (j + 1), false); if (c.length < 3) continue;
      c = c.map(snap).filter((q, k, A) => { const r = A[(k + A.length - 1) % A.length]; return q[0] !== r[0] || q[1] !== r[1]; });
      if (c.length >= 3) for (const t of earTris(c, 1e9)) out.push(t);
    }
  }
  return out;
}
// Z軸方向の円柱（背面スペアタイヤ等）。z0→z1、caps：両端のふた
function cylZ(gb, cx, cy, z0, z1, r, seg, o, capO) {
  const h = [cx, cy, (z0 + z1) / 2];
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, P = (a, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
    gb.tri(P(a0, z0), P(a1, z0), P(a1, z1), o, [0, 0], [0, 0], [0, 0], h); gb.tri(P(a0, z0), P(a1, z1), P(a0, z1), o, [0, 0], [0, 0], [0, 0], h);
    if (capO) for (const z of [z0, z1]) gb.tri([cx, cy, z], P(a0, z), P(a1, z), capO, [0, 0], [0, 0], [0, 0], [cx, cy, z - Math.sign(z1 - z0) * (z === z1 ? 1 : -1)]);
  }
}
// ホイール意匠（D.t：'cover' 樹脂フルキャップ／'steel' 鉄チン＋センターキャップ／'alloy' アルミ（n本スポーク）／'mesh'）
function styledWheel(gb, x, y, z, r, s, lod, D) {
  const w = 0.16, seg = lod === 2 ? 6 : lod ? 12 : 20;
  gb.cylX(x, y, z, r, w, seg, { c: TIRE }, lod === 0, { c: TIRE });
  if (lod === 2) return;
  const fx = x + s * (w / 2 + 0.003), t = D.t || 'cover', n = D.n || 5;
  const base = D.base || (t === 'steel' ? [0.2, 0.21, 0.23] : t === 'cover' ? [0.66, 0.67, 0.7] : [0.1, 0.1, 0.11]);
  const sc = D.sc || [0.78, 0.79, 0.81], rr = r * (D.rr || (t === 'steel' ? 0.6 : 0.68));
  const disc = (cx, q, n, o) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; gb.tri([cx, y, z], [cx, y + Math.cos(a0) * q, z + Math.sin(a0) * q], [cx, y + Math.cos(a1) * q, z + Math.sin(a1) * q], o, [0, 0], [0, 0], [0, 0], [cx - s, y, z]); } };
  disc(fx, rr, lod ? 10 : 16, { c: base });
  if (lod) return;
  const px = fx + s * 0.004, P = (a, q) => [px, y + Math.cos(a) * q, z + Math.sin(a) * q];
  const spoke = (a, q0, q1, wd, o) => { const c = Math.cos(a), sn = Math.sin(a), h = wd / 2, Q = (q, e) => [px, y + c * q - sn * e, z + sn * q + c * e]; gb.quadN(Q(q0, -h), Q(q1, -h), Q(q1, h), Q(q0, h), [s, 0, 0], o); };
  if (t === 'cover') { // フルキャップ：穴（スロット）を n 個
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; spoke(a, rr * 0.45, rr * 0.82, D.sw || 0.03, { c: D.slot || [0.12, 0.12, 0.13] }); }
  } else if (t === 'steel') { // 鉄ホイール：飾り穴とハブ
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; spoke(a, rr * 0.55, rr * 0.72, 0.03, { c: [0.05, 0.05, 0.05] }); }
  } else { // アルミ：スポーク（太さ sw）とリム
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; spoke(a, 0.035, rr * 0.96, D.sw || 0.022, { c: sc }); }
    for (let i = 0; i < 12; i++) { const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2; gb.quadN(P(a0, rr * 0.93), P(a0, rr * 1.0), P(a1, rr * 1.0), P(a1, rr * 0.93), [s, 0, 0], { c: sc }); }
  }
  disc(px + s * 0.003, D.cap || 0.045, 8, { c: D.capC || (t === 'steel' ? [0.62, 0.63, 0.65] : sc) });
}
const KCACHE = new Map(); // 駐車車両（lod 2）は同じ車種を何台も焼くので、表面の問い合わせ結果を車種ごとに使い回す
function hullKit(gb, p, G, secs, pts, use, lod, paint, roofC) {
  const { Lh, Wh, H } = G, Z0 = G.zMin, Z1 = G.zMax, ML = [0.06, 0.22, 0.8][lod], OFF = [0.004, 0.007, 0.012][lod];
  const ck = lod === 2 ? p.name + '|' + p.L : null;
  let CC = ck && KCACHE.get(ck);
  if (!CC) { // 実際に描いた外板の三角形（HT）を、水平レイ用に高さの帯、垂直レイ用に xz の格子へ振り分ける
    const T = G.HT, NT = T.length / 9, BY = 0.02, GC = 0.1; let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < T.length; i += 3) { y0 = Math.min(y0, T[i]); y1 = Math.max(y1, T[i]); }
    const bands = new Map(), ZC = 0.25, grid = new Map();
    for (let t = 0; t < NT; t++) {
      const o = t * 9, ya = Math.min(T[o + 1], T[o + 4], T[o + 7]), yb2 = Math.max(T[o + 1], T[o + 4], T[o + 7]);
      const zc0 = Math.floor(Math.min(T[o + 2], T[o + 5], T[o + 8]) / ZC), zc1 = Math.floor(Math.max(T[o + 2], T[o + 5], T[o + 8]) / ZC);
      for (let b = Math.floor((ya - y0) / BY); b <= Math.floor((yb2 - y0) / BY); b++) for (let zc = zc0; zc <= zc1; zc++) { const k = b * 1000 + zc + 500; let c = bands.get(k); if (!c) bands.set(k, c = []); c.push(o); }
      const xa = Math.floor(Math.min(T[o], T[o + 3], T[o + 6]) / GC), xb = Math.floor(Math.max(T[o], T[o + 3], T[o + 6]) / GC), za = Math.floor(Math.min(T[o + 2], T[o + 5], T[o + 8]) / GC), zb = Math.floor(Math.max(T[o + 2], T[o + 5], T[o + 8]) / GC);
      for (let x = xa; x <= xb; x++) for (let z = za; z <= zb; z++) { const k = x * 1000 + z; let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(o); }
    }
    CC = { T, bands, grid, y0, BY, GC, ZC, memo: new Map(), ax: [] }; if (ck) KCACHE.set(ck, CC);
  }
  const { T: HT, bands, grid } = CC;
  // 外板の平滑化済み頂点法線（HT と同じ並び）。gb に座標変換がある（駐車車両の焼き込み）ときは面法線を使う
  let HN = null;
  if (!gb.xf && G.hi0 != null) { HN = new Float32Array(HT.length); const a = gb.a;
    for (let t = 0, g = G.hi0; t < HT.length; t += 9, g += 39) { const sw = Math.abs(a[g + 13] - HT[t + 3]) + Math.abs(a[g + 14] - HT[t + 4]) + Math.abs(a[g + 15] - HT[t + 5]) > 1e-6;
      for (let k = 0; k < 3; k++) { const src = g + (sw && k ? 3 - k : k) * 13; HN[t + k * 3] = a[src + 3]; HN[t + k * 3 + 1] = a[src + 4]; HN[t + k * 3 + 2] = a[src + 5]; } } }
  const AC = 0.06, axisCell = (a, o) => { // x 軸・z 軸に平行なレイ用：残り2軸（y と z／x と y）の格子
    let g = CC.ax[a]; const i1 = a === 0 ? 2 : 0;
    if (!g) { g = CC.ax[a] = new Map(); for (let t = 0; t < HT.length; t += 9) {
      const pa = Math.floor(Math.min(HT[t + 1], HT[t + 4], HT[t + 7]) / AC), pb = Math.floor(Math.max(HT[t + 1], HT[t + 4], HT[t + 7]) / AC), qa = Math.floor(Math.min(HT[t + i1], HT[t + 3 + i1], HT[t + 6 + i1]) / AC), qb = Math.floor(Math.max(HT[t + i1], HT[t + 3 + i1], HT[t + 6 + i1]) / AC);
      for (let p = pa; p <= pb; p++) for (let q = qa; q <= qb; q++) { const k = p * 4096 + q; let c = g.get(k); if (!c) g.set(k, c = []); c.push(t); } } }
    return g.get(Math.floor(o[1] / AC) * 4096 + Math.floor(o[i1] / AC));
  };
  const bandCand = (o, d, maxD) => { // 水平レイ：高さの帯 × レイが通る z の区間
    const b = Math.floor((o[1] - CC.y0) / CC.BY), za = Math.floor(Math.min(o[2], o[2] + d[2] * maxD) / CC.ZC), zb = Math.floor(Math.max(o[2], o[2] + d[2] * maxD) / CC.ZC);
    const out = []; for (let z = za; z <= zb; z++) { const c = bands.get(b * 1000 + z + 500); if (c) out.push(c); } return out; // 重複は判定が2回になるだけで結果は同じ
  };
  const cast = (o, d, maxD, grazeK) => { // o から d 方向へ、外板の三角形に最初に当たる点（Möller–Trumbore）
    const axn = Math.abs(d[0]) > 0.9999 ? 0 : Math.abs(d[2]) > 0.9999 ? 2 : -1;
    const cand = axn >= 0 ? [axisCell(axn, o)] : Math.abs(d[1]) < 1e-6 ? bandCand(o, d, maxD) : Math.abs(d[0]) + Math.abs(d[2]) < 1e-6 ? [grid.get(Math.floor(o[0] / CC.GC) * 1000 + Math.floor(o[2] / CC.GC))] : null;
    if (!cand) return null; let best = maxD, bt = -1, bu = 0, bv = 0;
    for (const cl of cand) if (cl) for (const t of cl) {
      const ax = HT[t], ay = HT[t + 1], az = HT[t + 2], e1x = HT[t + 3] - ax, e1y = HT[t + 4] - ay, e1z = HT[t + 5] - az, e2x = HT[t + 6] - ax, e2y = HT[t + 7] - ay, e2z = HT[t + 8] - az;
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue; const inv = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) * inv;
      if (u < -1e-7 || u > 1 + 1e-7) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (v < -1e-7 || u + v > 1 + 1e-7) continue; const tt = (e2x * qx + e2y * qy + e2z * qz) * inv; if (tt > 0 && tt < best) { best = tt; bt = t; bu = u; bv = v; }
    }
    if (bt < 0) return null;
    { // かすめ当たり（面とレイが75°以上ずれる：床下・ボンネット上面など）は採用しない
      const t = bt, e1x = HT[t + 3] - HT[t], e1y = HT[t + 4] - HT[t + 1], e1z = HT[t + 5] - HT[t + 2], e2x = HT[t + 6] - HT[t], e2y = HT[t + 7] - HT[t + 1], e2z = HT[t + 8] - HT[t + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, l = Math.hypot(nx, ny, nz) || 1;
      if (Math.abs(nx * d[0] + ny * d[1] + nz * d[2]) / l < (grazeK ?? 0.26)) return null;
      if (HN) { const w = 1 - bu - bv; nx = HN[t] * w + HN[t + 3] * bu + HN[t + 6] * bv; ny = HN[t + 1] * w + HN[t + 4] * bu + HN[t + 7] * bv; nz = HN[t + 2] * w + HN[t + 5] * bu + HN[t + 8] * bv; l = Math.hypot(nx, ny, nz) || 1; }
      nx /= l; ny /= l; nz /= l; if (nx * d[0] + ny * d[1] + nz * d[2] > 0) { nx = -nx; ny = -ny; nz = -nz; }
      return [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best, nx, ny, nz];
    }
  };
  const fromC = (C, P) => { const v = [C[0] - P[0], C[1] - P[1], C[2] - P[2]], l = Math.hypot(...v); const d = v.map(e => e / l); return [[P[0] - d[0] * 0.35, P[1] - d[1] * 0.35, P[2] - d[2] * 0.35], d, l + 0.5]; };
  const maps = {};
  const mapOf = (id, fn) => maps[id] || (maps[id] = (() => {
    let memo = CC.memo.get(id); if (!memo) CC.memo.set(id, memo = new Map());
    const S = (u, v) => { const k = (Math.round(u * 1e4) + 50000) * 100000 + Math.round(v * 1e4) + 50000; let r = memo.get(k); if (r === undefined) { const [o, d, mD] = fn(u, v); const q = cast(o, d, mD || 1.6); r = q ? { p: q, n: [q[3], q[4], q[5]] } : null; memo.set(k, r); } return r; };
    const N = (u, v) => { const c = S(u, v); return c && c.n; };
    return { S, N };
  })());
  const mF = (w) => mapOf('F' + (w || ''), w ? (u, v) => fromC([0, v, Z1 - w], [u, v, Z1]) : (u, v) => [[u, v, Z1 + 0.35], [0, 0, -1], 1.8]);
  const mR = (w) => mapOf('R' + (w || ''), w ? (u, v) => fromC([0, v, Z0 + w], [u, v, Z0]) : (u, v) => [[u, v, Z0 - 0.35], [0, 0, 1], 1.8]);
  const mS = s => mapOf('S' + s, (u, v) => [[s * (Wh + 0.35), v, u], [-s, 0, 0], 1.2]);
  const mT = mapOf('T', (u, v) => [[u, H + 0.4, v], [0, -1, 0], 1.5]);
  const V = (m, q, h) => { const s = m.S(q[0], q[1]); if (!s) return null; const n = m.N(q[0], q[1]); return [[s.p[0] + n[0] * h, s.p[1] + n[1] * h, s.p[2] + n[2] * h], n]; };
  const tri3 = (A, B, C, o) => {
    const c = o.c || [1, 1, 1], mt = o.mat || 0, ly = o.lay ?? 0, u = [B[0][0] - A[0][0], B[0][1] - A[0][1], B[0][2] - A[0][2]], v = [C[0][0] - A[0][0], C[0][1] - A[0][1], C[0][2] - A[0][2]];
    const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (g[0] * (A[1][0] + B[1][0] + C[1][0]) + g[1] * (A[1][1] + B[1][1] + C[1][1]) + g[2] * (A[1][2] + B[1][2] + C[1][2]) < 0) [B, C] = [C, B];
    gb.vert(A[0], A[1], c, [0, 0], mt, ly); gb.vert(B[0], B[1], c, [0, 0], mt, ly); gb.vert(C[0], C[1], c, [0, 0], mt, ly);
  };
  // 投影デカール。opt：off（浮かせ量）、raise（厚み：縁にスカートを付けて外板の内側まで下ろす）、maxL（分割長）、skirt（縁の色）
  const patch = (m, poly, o, opt = {}) => {
    if (lod === 2 && opt.l2 === false) return;
    if (lod) poly = decim(poly, lod === 2 ? 8 : 16); // 遠景は輪郭の頂点を間引く
    const off = (opt.off ?? 1) * OFF, raise = opt.raise || 0, maxL = opt.maxL ?? (opt.fine ? ML * 0.6 : ML);
    let gx = 0, gy = 0; for (const q of poly) { gx += q[0]; gy += q[1]; } gx /= poly.length; gy /= poly.length;
    const VV = (q, h) => { for (let k = 0; k <= 8; k++) { const t = k / 10, r = V(m, k ? [q[0] + (gx - q[0]) * t, q[1] + (gy - q[1]) * t] : q, h); if (r) return r; } return null; }; // 外板から外れた頂点は中心へ寄せて縁を外板の輪郭に合わせる
    for (const [a, b, c] of gridTris(poly, maxL)) { const A = VV(a, off + raise), B = VV(b, off + raise), C = VV(c, off + raise); if (A && B && C) tri3(A, B, C, o); }
    if (raise && lod < 2) {
      let cx = 0, cy = 0; for (const q of poly) { cx += q[0]; cy += q[1]; } cx /= poly.length; cy /= poly.length;
      const ce = V(m, [cx, cy], 0); if (!ce) return; const hint = [ce[0][0] - ce[1][0] * 0.3, ce[0][1] - ce[1][1] * 0.3, ce[0][2] - ce[1][2] * 0.3], so = opt.skirt || o;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxL));
        for (let k = 0; k < n; k++) {
          const q0 = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q1 = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
          const t0 = V(m, q0, off + raise), t1 = V(m, q1, off + raise), b0 = V(m, q0, -0.003), b1 = V(m, q1, -0.003);
          if (t0 && t1 && b0 && b1) { gb.tri(b0[0], b1[0], t1[0], so, [0, 0], [0, 0], [0, 0], hint); gb.tri(b0[0], t1[0], t0[0], so, [0, 0], [0, 0], [0, 0], hint); }
        }
      }
    }
  };
  const oo = (o, s) => typeof o === 'function' ? o(s) : o;
  const pt = (m, u, v) => { const s = m.S(u, v); return s && s.p; };
  const M = {
    head: { c: [1, 1, 0.93], mat: 2 }, drl: { c: [0.97, 0.98, 1], mat: 2 }, tail: { c: [0.82, 0.05, 0.06], mat: 4 }, tailD: { c: [0.42, 0.04, 0.05] },
    turn: s => ({ c: [1, 0.55, 0.05], mat: s > 0 ? 10 : 11 }), rev: { c: [0.95, 0.95, 0.95], mat: 20 },
    black: { c: [0.05, 0.05, 0.06] }, resin: { c: [0.17, 0.17, 0.18] }, dark: { c: [0.08, 0.08, 0.09] }, well: { c: [0.03, 0.03, 0.035] },
    chrome: { c: [0.74, 0.76, 0.8] }, silver: { c: [0.6, 0.62, 0.65] }, housing: { c: [0.18, 0.19, 0.21] }, refl: { c: [0.62, 0.64, 0.68] },
    glass: { c: [0.12, 0.15, 0.19] }, white: { c: [0.94, 0.94, 0.92] }, paint, roof: roofC
  };
  const K = {
    G, lod, M, SHP, paint, OFF, ML, gb,
    // 前（F）・後（R）：poly は正面視の (x, y)。wrap=D を与えると車体中心から距離 D 内側の点へ向かうレイで角を回り込む
    F: (poly, o, opt = {}) => patch(mF(opt.wrap), poly, o, opt),
    R: (poly, o, opt = {}) => patch(mR(opt.wrap), poly, o, opt),
    F2: (poly, o, opt = {}) => { for (const s of [1, -1]) patch(mF(opt.wrap), s > 0 ? poly : SHP.mx(poly), oo(o, s), opt); },
    R2: (poly, o, opt = {}) => { for (const s of [1, -1]) patch(mR(opt.wrap), s > 0 ? poly : SHP.mx(poly), oo(o, s), opt); },
    // 側面（S）：poly は (z, y)。左右両側に同じ形で貼る
    S: (poly, o, opt = {}) => { for (const s of [1, -1]) patch(mS(s), poly, oo(o, s), opt); },
    // 上面（T）：poly は (x, z)
    T: (poly, o, opt = {}) => patch(mT, poly, o, opt),
    T2: (poly, o, opt = {}) => { for (const s of [1, -1]) patch(mT, s > 0 ? poly : SHP.mx(poly), oo(o, s), opt); },
    frontZ: (x, y, w) => { const q = pt(mF(w), x, y); return q && q[2]; },
    rearZ: (x, y, w) => { const q = pt(mR(w), x, y); return q && q[2]; },
    sideX: (y, z) => { const q = pt(mS(1), z, y); return q && q[0]; },
    topY: (x, z) => { const q = pt(mT, x, z); return q && q[1]; },
    // 縦の継ぎ目（ドア見切り）・横の帯
    seam: (z, y0, y1, w = 0.007) => { if (lod === 0) K.S(SHP.rect(z - w / 2, y0, z + w / 2, y1), M.dark, { off: 1.5, maxL: 0.1 }); },
    hline: (z0, z1, y, w = 0.007, o = M.dark) => { if (lod === 0) K.S(SHP.rect(Math.min(z0, z1), y - w / 2, Math.max(z0, z1), y + w / 2), o, { off: 1.5, maxL: 0.4 }); },
    // ドアハンドル（バー型：塗装/メッキ、ポケット付き）
    handle: (z, y, o = paint, l = 0.11) => { if (lod) return; K.S(SHP.rr(z - l / 2 - 0.01, y - 0.026, z + l / 2 + 0.01, y + 0.022, 0.02, 1), M.dark, { off: 0.7, maxL: 0.2 }); K.S(SHP.rr(z - l / 2, y - 0.014, z + l / 2, y + 0.014, 0.012, 1), o, { raise: 0.008, skirt: M.dark, maxL: 0.2 }); },
    // ホイールアーチ：暗い開口（タイヤの後ろ）＋任意で樹脂フェンダー（flare：幅、sq：角型）
    arch: (z, opt = {}) => {
      const r = p.r, ra = r + (opt.gap ?? 0.05), yb0 = G.yb + 0.015, n = lod === 2 ? 4 : lod ? 6 : 10;
      const well = [[z + ra, yb0], ...Array.from({ length: n + 1 }, (_, k) => [z + Math.cos(k / n * Math.PI) * ra, r + Math.sin(k / n * Math.PI) * ra]), [z - ra, yb0]];
      if (opt.sq) { well.length = 0; const q = ra * 0.42; well.push([z + ra, yb0], [z + ra, r + q * 0.4], [z + ra - q, r + ra], [z - ra + q, r + ra], [z - ra, r + q * 0.4], [z - ra, yb0]); }
      K.S(well, M.well, { maxL: lod ? 0.8 : 0.16, off: 1.6 });
      if (opt.flare && lod < 2) {
        const fw = opt.flare, fo = opt.fc || M.resin;
        if (opt.sq) { const q = ra * 0.42, R2 = ra + fw, q2 = q + fw * 0.45;
          K.S([[z + ra, yb0 + 0.02], [z + R2, yb0 + 0.02], [z + R2, r + q2 * 0.4], [z + R2 - q2, r + R2], [z - R2 + q2, r + R2], [z - R2, r + q2 * 0.4], [z - R2, yb0 + 0.02], [z - ra, yb0 + 0.02], [z - ra, r + q * 0.4], [z - ra + q, r + ra], [z + ra - q, r + ra], [z + ra, r + q * 0.4]], fo, { raise: lod ? 0 : 0.012, maxL: lod ? 0.4 : 0.12 });
        } else { const A = SHP.arc(z, r, ra, ra + fw, 0, Math.PI, n), yl = yb0 + 0.02; K.S([[z + ra + fw, yl], ...A.slice(1, n), [z - ra - fw, yl], [z - ra, yl], ...A.slice(n + 2, 2 * n + 1), [z + ra, yl]], fo, { raise: lod ? 0 : 0.012, maxL: lod ? 0.4 : 0.12 }); }
      }
    },
    // ドアミラー：外板の表面（sideX）から生やす。door=ドア付け根の三角板、c=ハウジング色、turn=ウインカー内蔵
    mirror: (opt = {}) => {
      if (lod) return; const z = opt.z ?? G.zW - 0.1, y = opt.y ?? G.belt + 0.03, w = opt.w ?? 0.14, h = opt.h ?? 0.1, d = opt.d ?? 0.075, c = opt.c || paint;
      const xs = K.sideX(y + 0.03, z - 0.02); if (xs == null) return;
      for (const s of [1, -1]) {
        const bx = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
        let [x0, x1] = bx(xs - 0.02, xs + 0.025); gb.box(x0, y - 0.005, z - 0.03, x1, y + 0.07, z + 0.07, M.black); // 付け根
        [x0, x1] = bx(xs + 0.02, xs + 0.05); gb.box(x0, y + 0.02, z - d * 0.7, x1, y + 0.055, z - 0.005, M.black); // アーム
        [x0, x1] = bx(xs + 0.045, xs + 0.045 + w); gb.box(x0, y + 0.005, z - d, x1, y + 0.005 + h, z, c); // ハウジング
        gb.quadN([x0 + 0.008, y + 0.015, z - d - 0.002], [x1 - 0.008, y + 0.015, z - d - 0.002], [x1 - 0.008, y + h - 0.005, z - d - 0.002], [x0 + 0.008, y + h - 0.005, z - d - 0.002], [0, 0, -1], { c: [0.45, 0.5, 0.56] });
        if (opt.turn) { const xa = s > 0 ? x1 - 0.06 : x0 + 0.002, xb = s > 0 ? x1 - 0.002 : x0 + 0.06; gb.quadN([xa, y + 0.03, z + 0.002], [xb, y + 0.03, z + 0.002], [xb, y + 0.045, z + 0.002], [xa, y + 0.045, z + 0.002], [0, 0, 1], M.turn(s)); }
      }
    },
    // ドア・ハンドル・ミラー・アーチ・ホイールの標準セット。opt：handle色、slide（スライドドア）、mirror{}、arch{}、wheel{}
    side: (opt = {}) => {
      const { zW, zB, zC, zf, zr, belt, yb } = G, r = p.r, slide = opt.slide ?? p.slide;
      for (const z of G.axles) K.arch(z, opt.arch || {});
      const zD = slide ? zC + 0.05 : Math.max(zr + r + 0.1, zC - 0.05), yl = yb + (opt.sill ?? 0.1);
      K.seam(zW - 0.04, yl, belt - 0.005); K.seam(zB, yl, belt - 0.005); K.seam(zD, yl + 0.05, belt - 0.005);
      K.hline(zW - 0.04, zD, yl);
      if (slide) K.hline(zB + 0.02, zC + 0.04, belt - 0.07, 0.014, M.dark);
      const hy = belt - (opt.hy ?? 0.1), ho = opt.handle || paint; K.handle(zB - 0.14, hy, ho); K.handle(slide ? zB + 0.12 : zD - 0.14, hy, ho);
      K.mirror(opt.mirror || {});
      K.wheels(opt.wheel || {});
    },
    // ホイール位置は外板（アーチ周り）の最も外側＋数mmに合わせる（ドア側面の膨らみにタイヤが埋まらないように）
    wheels: (D) => {
      const r = p.r, w = 0.16;
      for (const z of G.axles) {
        let xm = 0; for (let iy = 0; iy <= 4; iy++) for (const dz of [-0.8, -0.4, 0, 0.4, 0.8]) { const y = r * (0.35 + iy * 0.4), q = K.sideX(y, z + dz * r * Math.sqrt(Math.max(0, 1 - ((y - r) / r) ** 2))); if (q != null) xm = Math.max(xm, q); }
        const x = Math.max(Wh - 0.075, xm + OFF * 1.6 + 0.004 - w / 2);
        for (const s of [1, -1]) styledWheel(gb, s * x, r, z, r, s, lod, D);
      }
    }
  };
  return K;
}

// ---- 共通の灯火ヘルパー（ハウジング→レンズ→内部の順に、少しずつ外側へ重ねる） ----
const grow = (P, d) => { let cx = 0, cy = 0; for (const q of P) { cx += q[0]; cy += q[1]; } cx /= P.length; cy /= P.length; return P.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) / l * d, y + (y - cy) / l * d]; }); };
function lampF(K, poly, o = {}) { // 前照灯（左右）。inner：[[poly, mat], ...] は lod 0 のみ
  const { M, lod } = K, w = { wrap: o.wrap };
  if (lod < 2 && o.bezel !== false) K.F2(grow(poly, o.bw ?? 0.012), o.bezel || M.housing, { ...w });
  K.F2(poly, o.lens || M.head, { ...w, off: 2.3 });
  if (lod === 0 && o.inner) for (const [q, m, f] of o.inner) K.F2(q, m, { ...w, off: f || 3.3 });
}
function lampR(K, poly, o = {}) { // テールランプ（左右）。turn・rev：ウインカー・後退灯の多角形
  const { M, lod } = K, w = { wrap: o.wrap };
  if (lod < 2 && o.bezel !== false) K.R2(grow(poly, o.bw ?? 0.01), o.bezel || M.tailD, { ...w });
  K.R2(poly, M.tail, { ...w, off: 2.3 });
  if (lod < 2 && o.turn) K.R2(o.turn, M.turn, { ...w, off: 3.3 });
  if (lod < 2 && o.rev) K.R2(o.rev, M.rev, { ...w, off: 3.3 });
  if (lod === 0 && o.inner) for (const [q, m] of o.inner) K.R2(q, m, { ...w, off: 3.3 });
}
const hbars = (K, x0, x1, y0, y1, n, o, opt = {}) => { if (K.lod) return; for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + 0.5) / n; K.F(K.SHP.rect(x0, y - 0.006, x1, y + 0.006), o, { off: 3, ...opt }); } };
const vbars = (K, x0, x1, y0, y1, n, o, opt = {}) => { if (K.lod) return; for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; K.F(K.SHP.rect(x - 0.008, y0, x + 0.008, y1), o, { off: 3, ...opt }); } };
// ハイマウントストップ付きルーフスポイラー（ルーフ後端の上面に密着）
const spoiler = (K, w = 0.42, l = 0.12, o) => { const { G, lod, gb } = K; if (lod === 2) return; const y = K.topY(0, G.zRt + 0.04) ?? G.H; gb.box(-w, y - 0.03, G.zRt - 0.1, w, y + 0.018, G.zRt - 0.1 + l, o || K.paint); if (lod === 0) gb.quadN([-0.12, y - 0.015, G.zRt - 0.102], [0.12, y - 0.015, G.zRt - 0.102], [0.12, y + 0.008, G.zRt - 0.102], [-0.12, y + 0.008, G.zRt - 0.102], [0, 0, -1], K.M.tail); };

// ===== 軽自動車（stage1）=====
// ミライース（DEFS の NPC LOD1/2・駐車）は千葉の決定（2026-12-11）により作業前（backup-src）の汎用 hull のまま。STYLES は付けない
STYLES['アルト'] = { gen: 'スズキ HA37S（9代目・2021年〜）', geo: { nose: [0.93, 0.86, 0.78], noseD: [0.16, 0.06] }, build(K) {
  const { G, M, SHP: P } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 丸みのある横長楕円ライト＋内側に丸いレンズ、細い横長グリル、口を開けたような下部開口
  lampF(K, P.ell(0.47, ct + 0.06, 0.14, 0.065, 18), { wrap: 0.5, bezel: M.housing, inner: [[P.ell(0.43, ct + 0.06, 0.045, 0.045, 12), M.refl]] });
  K.F(P.rr(-0.24, ct + 0.02, 0.24, ct + 0.07, 0.025), M.dark, { wrap: 0.5 });
  if (K.lod === 0) K.F(P.rect(-0.2, ct + 0.04, 0.2, ct + 0.052), M.silver, { off: 3 });
  K.F([[-0.34, yb + 0.1], [0.34, yb + 0.1], [0.44, yb + 0.2], [0.42, yb + 0.31], [-0.42, yb + 0.31], [-0.44, yb + 0.2]], M.dark, { wrap: 0.6, l2: false });
  if (K.lod < 2) K.F2(P.ell(0.52, yb + 0.22, 0.035, 0.035, 10), M.turn, { wrap: 0.6, off: 2 });
  // リア：縦長の角丸ランプ（後部の角）
  lampR(K, P.rr(0.6, bt - 0.3, 0.76, bt + 0.0, 0.05), { wrap: 0.45, turn: P.rect(0.63, bt - 0.22, 0.75, bt - 0.17) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 6, sw: 0.03 } });
} };
STYLES['ワゴンR'] = { gen: 'スズキ MH95S（6代目・2017年〜／2022年改良の標準顔）', geo: { nose: [0.96, 0.92, 0.86], noseD: [0.1, 0.04], noseY: [0.05, 0.12] }, plateR: 0.62, build(K) {
  const { G, M, SHP: P } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 横一文字：横長の角形ライトと、その間をつなぐ横桟グリル
  lampF(K, P.rr(0.4, ct + 0.02, 0.74, hd - 0.02, 0.02), { wrap: 0.45, inner: [[P.rect(0.44, ct + 0.035, 0.6, ct + 0.06), M.refl]] });
  K.F(P.rect(-0.4, ct - 0.01, 0.4, hd - 0.02), M.dark, { wrap: 0.45 });
  hbars(K, -0.38, 0.38, ct - 0.01, hd - 0.02, 3, M.chrome, { wrap: 0.45 });
  K.F(P.trap(-0.3, 0.3, yb + 0.12, -0.4, 0.4, yb + 0.3), M.dark, { wrap: 0.6, l2: false });
  if (K.lod < 2) K.F2(P.rect(0.48, yb + 0.22, 0.6, yb + 0.26), M.turn, { wrap: 0.6, off: 2 });
  // リア：ランプはバンパー内（低い位置の横長）、ナンバーはバックドア
  lampR(K, P.rr(0.44, yb + 0.15, 0.74, yb + 0.25, 0.03), { wrap: 0.5, turn: P.rect(0.47, yb + 0.17, 0.56, yb + 0.23) });
  if (K.lod < 2) K.R(P.rect(-0.25, bt - 0.12, 0.25, bt - 0.09), M.chrome, { off: 2 });
  spoiler(K, 0.42, 0.12);
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 10, sw: 0.02 }, mirror: { turn: true } });
} };
STYLES['ムーヴ'] = { gen: 'ダイハツ LA150S（6代目・2014〜2023年、2017年改良後の標準）', build(K) {
  const { G, M, SHP: P } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 大きく吊り上がった三角形ライト、細いメッキ横桟の上部グリル、台形の下部グリル＋丸フォグ
  lampF(K, [[0.24, ct + 0.0], [0.6, ct - 0.06], [0.76, hd - 0.06], [0.74, hd - 0.02], [0.36, ct + 0.09]], { wrap: 0.5, inner: [[P.ell(0.56, ct - 0.0, 0.05, 0.035, 10), M.refl], [[[0.3, ct + 0.02], [0.6, ct + 0.075], [0.6, ct + 0.09], [0.3, ct + 0.035]], M.drl]] });
  K.F(P.rr(-0.24, ct + 0.01, 0.24, ct + 0.075, 0.02), M.dark, { wrap: 0.5 });
  hbars(K, -0.22, 0.22, ct + 0.01, ct + 0.075, 2, M.chrome, { wrap: 0.5 });
  K.F(P.trap(-0.34, 0.34, yb + 0.1, -0.44, 0.44, yb + 0.32), M.dark, { wrap: 0.6, l2: false });
  if (K.lod < 2) K.F2(P.ell(0.55, yb + 0.2, 0.04, 0.04, 10), M.refl, { wrap: 0.6, off: 2 });
  // リア：ハッチ両端の高い位置の縦長ランプ
  lampR(K, [[0.56, bt - 0.2], [0.74, bt - 0.2], [0.74, bt + 0.0], [0.6, bt + 0.0]], { wrap: 0.45, turn: P.rect(0.6, bt - 0.14, 0.72, bt - 0.1) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.42, 0.12);
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 7, sw: 0.025 } });
} };
STYLES['ムーヴキャンバス'] = { gen: 'ダイハツ LA850S（2代目・2022年〜、ストライプス）', geo: { nose: [0.95, 0.9, 0.84], noseD: [0.12, 0.05], tum: 0.07 },
  band: (b, zm, o, C) => o === C.paint && b >= 3 ? C.white : null, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // ストライプス：上半分ホワイト（外板の帯の色を band で切り替え）＋境目のメッキモール
  const ys = yb + (bt - yb) * 0.55;
  if (lod < 2) { K.S(P.rect(G.zMin + 0.03, ys - 0.012, G.zMax - 0.03, ys + 0.004), M.chrome, { off: 1.2, maxL: 0.3 }); K.F(P.rect(-0.7, ct - 0.012, 0.7, ct + 0.004), M.chrome, { off: 1.2, wrap: 0.55 }); }
  // 横長の楕円ライト（内側に丸いリング）と、ライトをつなぐメッキの横バー
  lampF(K, P.ell(0.48, ct + 0.075, 0.14, 0.07, 18), { wrap: 0.5, bezel: M.chrome, inner: [[P.ell(0.44, ct + 0.075, 0.05, 0.05, 12), M.refl]] });
  if (lod < 2) K.F(P.rr(-0.33, ct + 0.05, 0.33, ct + 0.075, 0.012), M.chrome, { off: 1.8, wrap: 0.5 });
  K.F(P.rr(-0.38, yb + 0.1, 0.38, yb + 0.28, 0.06), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.ell(0.53, yb + 0.2, 0.035, 0.035, 10), M.turn, { wrap: 0.6, off: 2 });
  lampR(K, P.rr(0.58, bt - 0.3, 0.76, bt - 0.02, 0.07), { wrap: 0.45, turn: P.ell(0.67, bt - 0.2, 0.035, 0.035, 10) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  K.side({ handle: M.chrome, slide: true, wheel: { t: 'cover', n: 12, sw: 0.018, base: [0.86, 0.86, 0.84] } });
} };
STYLES['N-WGN'] = { gen: 'ホンダ JH3/JH4（2代目・2019年〜）', geo: { nose: [0.95, 0.9, 0.84], noseD: [0.12, 0.05] }, build(K) {
  const { G, M, SHP: P } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 角の丸い四角ライト（内側に丸いリング）＋ライト間はボディ色の面、細いスリットグリル
  lampF(K, P.rr(0.4, ct - 0.01, 0.72, hd - 0.0, 0.07), { wrap: 0.45, inner: [[P.ell(0.5, ct + 0.06, 0.06, 0.06, 14), M.refl], [P.arc(0.5, ct + 0.06, 0.06, 0.075, -1.2, 1.2, 8), M.drl]] });
  K.F(P.rr(-0.3, ct - 0.0, 0.3, ct + 0.03, 0.012), M.dark, { wrap: 0.5 });
  K.F(P.rr(-0.42, yb + 0.1, 0.42, yb + 0.3, 0.04), M.dark, { wrap: 0.6, l2: false });
  if (K.lod === 0) K.F(P.rect(-0.4, yb + 0.235, 0.4, yb + 0.25), M.silver, { off: 3, wrap: 0.6 });
  if (K.lod < 2) K.F2(P.rect(0.5, yb + 0.14, 0.6, yb + 0.18), M.turn, { wrap: 0.6, off: 2 });
  // リア：ピラーに沿った細い縦長ランプ、低い位置のバンパー
  lampR(K, P.rr(0.62, bt - 0.22, 0.76, bt + 0.0, 0.03), { wrap: 0.45, turn: P.rect(0.64, bt - 0.16, 0.74, bt - 0.12) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.42, 0.1);
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 5, sw: 0.035 } });
} };
STYLES['N-ONE'] = { gen: 'ホンダ JG3/JG4（2代目・2020年〜）', geo: { nose: [0.95, 0.92, 0.88], noseD: [0.09, 0.035], noseY: [0.035, 0.085] }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 丸目（外周リングのDRL＋中の丸）と、その間の台形グリル（N360由来の顔）
  const cy = ct - 0.085, cx = 0.5, R = 0.095;
  lampF(K, P.ell(cx, cy, R, R, 20), { wrap: 0.45, bezel: M.chrome, lens: M.drl, inner: [[P.ell(cx, cy, R * 0.72, R * 0.72, 16), M.housing, 3], [P.ell(cx, cy, R * 0.42, R * 0.42, 12), M.head, 4.3]] });
  K.F(P.trap(-0.2, 0.2, ct - 0.2, -0.29, 0.29, ct - 0.02), M.dark, { wrap: 0.5 });
  if (lod < 2) K.F(P.rect(-0.27, ct - 0.04, 0.27, ct - 0.02), M.chrome, { off: 2, wrap: 0.5 });
  K.F(P.rr(-0.32, yb + 0.04, 0.32, yb + 0.12, 0.03), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.rect(0.44, yb + 0.1, 0.56, yb + 0.14), M.turn, { wrap: 0.6, off: 2 });
  // リア：角丸の縦長ランプ（中に丸）
  lampR(K, P.rr(0.56, bt - 0.25, 0.76, bt - 0.0, 0.06), { wrap: 0.45, turn: P.rect(0.6, bt - 0.21, 0.72, bt - 0.17), inner: [[P.ell(0.66, bt - 0.08, 0.045, 0.045, 12), M.tailD]] });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  // 太いCピラー（ボディ色）
  if (lod < 2) K.S([[G.zRt + 0.06, bt + 0.0], [G.zC + 0.18, bt + 0.0], [G.zC + 0.05, G.H - 0.06], [G.zRt + 0.12, G.H - 0.06]], K.paint, { off: 1.2, maxL: lod ? 0.4 : 0.07 });
  K.side({ handle: K.paint, wheel: { t: 'alloy', n: 8, sw: 0.02, base: [0.12, 0.12, 0.13] } });
} };
STYLES['デイズ'] = { gen: '日産 B43W（2代目・2019年〜／2023年改良）', build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 細く吊り上がったライト＋Vモーション（メッキのV字）＋台形グリル
  lampF(K, [[0.3, ct + 0.02], [0.62, ct - 0.02], [0.76, hd - 0.05], [0.72, hd - 0.02], [0.34, ct + 0.065]], { wrap: 0.5, inner: [[[[0.34, ct + 0.035], [0.66, ct + 0.0], [0.67, ct + 0.015], [0.34, ct + 0.05]], M.drl]] });
  K.F(P.trap(-0.16, 0.16, yb + 0.22, -0.3, 0.3, ct + 0.06), M.dark, { wrap: 0.5 });
  if (lod < 2) K.F2([[0.3, ct + 0.06], [0.34, ct + 0.06], [0.2, yb + 0.2], [0.0, yb + 0.17], [0.0, yb + 0.2], [0.17, yb + 0.23]].map(([x, y]) => [x, y]), M.chrome, { off: 2.2, wrap: 0.5 });
  K.F2(P.trap(0.36, 0.56, yb + 0.12, 0.38, 0.6, yb + 0.24), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.rect(0.44, yb + 0.15, 0.54, yb + 0.19), M.turn, { wrap: 0.6, off: 2 });
  // リア：ブーメラン形の縦長ランプ
  lampR(K, [[0.62, bt - 0.28], [0.76, bt - 0.28], [0.77, bt + 0.0], [0.5, bt + 0.0], [0.5, bt - 0.05], [0.66, bt - 0.06]], { wrap: 0.45, turn: P.rect(0.66, bt - 0.22, 0.75, bt - 0.16) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.42, 0.1);
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 6, sw: 0.03 } });
} };
STYLES['eKワゴン'] = { gen: '三菱 B33W（4代目・2019年〜）', build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // ダイナミックシールド：中央の黒いグリルを、ライト内端から下へ伸びるメッキの縦帯がはさむ
  lampF(K, [[0.34, ct + 0.03], [0.64, ct + 0.0], [0.76, hd - 0.05], [0.72, hd - 0.02], [0.36, ct + 0.07]], { wrap: 0.5, inner: [[P.rect(0.4, ct + 0.035, 0.62, ct + 0.05), M.drl]] });
  K.F(P.rr(-0.3, yb + 0.12, 0.3, ct + 0.065, 0.03), M.dark, { wrap: 0.5 });
  hbars(K, -0.28, 0.28, ct - 0.1, ct + 0.06, 3, M.housing, { wrap: 0.5 });
  if (lod < 2) K.F2([[0.3, ct + 0.07], [0.36, ct + 0.07], [0.36, yb + 0.16], [0.32, yb + 0.1], [0.24, yb + 0.1], [0.3, yb + 0.16]], M.chrome, { off: 2.2, wrap: 0.5 });
  K.F2(P.rr(0.42, yb + 0.1, 0.58, yb + 0.22, 0.03), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.rect(0.45, yb + 0.14, 0.55, yb + 0.18), M.turn, { wrap: 0.6, off: 2 });
  // リア：縦長ランプ＋内側へ伸びる横の帯
  lampR(K, [[0.64, bt - 0.26], [0.76, bt - 0.26], [0.77, bt + 0.0], [0.64, bt + 0.0]], { wrap: 0.45, turn: P.rect(0.66, bt - 0.2, 0.75, bt - 0.15) });
  if (lod < 2) K.R(P.rect(-0.6, bt - 0.04, 0.6, bt - 0.0), M.chrome, { off: 1.5, wrap: 0.45 });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.42, 0.1);
  K.side({ handle: M.chrome, wheel: { t: 'cover', n: 5, sw: 0.04, slot: [0.2, 0.2, 0.22] } });
} };
STYLES['ハスラー'] = { gen: 'スズキ MR52S（2代目・2020年〜）', geo: { nose: [0.97, 0.95, 0.92], noseD: [0.07, 0.025], noseY: [0.025, 0.06], tail: [0.95, 0.99], tum: 0.05 }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 丸目（外周にC字のDRL）を四角い枠に収め、ボディ色の面に横スリット2本、黒樹脂の下部とシルバーのスキッド
  const cx = 0.53, cy = ct - 0.085, R = 0.08;
  if (lod < 2) K.F2(P.rr(cx - 0.12, cy - 0.11, cx + 0.12, cy + 0.11, 0.03), M.housing, { wrap: 0.45, raise: lod ? 0 : 0.004 });
  K.F2(P.ell(cx, cy, R, R, 20), M.head, { wrap: 0.45, off: 2.3, fine: true });
  if (lod === 0) { K.F2(P.arc(cx, cy, R + 0.008, R + 0.024, 0.5, 2 * Math.PI - 0.5, 12), M.drl, { wrap: 0.45, off: 2.3 }); K.F2(P.ell(cx, cy, R * 0.45, R * 0.45, 12), M.refl, { wrap: 0.45, off: 3.3 }); }
  K.F(P.rr(-0.3, cy + 0.015, 0.3, cy + 0.05, 0.015), M.dark, { wrap: 0.5 }); K.F(P.rr(-0.3, cy - 0.05, 0.3, cy - 0.015, 0.015), M.dark, { wrap: 0.5 });
  K.F(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.3), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.1, l2: false });
  if (lod < 2) { K.F(P.trap(-0.3, 0.3, yb + 0.1, -0.36, 0.36, yb + 0.15), M.silver, { wrap: 0.6, off: 2 }); K.F2(P.rect(0.46, yb + 0.2, 0.6, yb + 0.24), M.turn, { wrap: 0.6, off: 2 }); }
  // リア：角丸の四角いランプ（中に丸）、黒樹脂バンパー
  lampR(K, P.rr(0.56, bt - 0.24, 0.76, bt + 0.0, 0.04), { wrap: 0.45, turn: P.rect(0.6, bt - 0.21, 0.72, bt - 0.17), inner: [[P.ell(0.66, bt - 0.08, 0.05, 0.05, 12), M.tailD]] });
  K.R(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.26), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.1, l2: false });
  if (lod < 2) K.R(P.trap(-0.3, 0.3, yb + 0.12, -0.34, 0.34, yb + 0.16), M.silver, { wrap: 0.6, off: 2 });
  if (lod < 2) K.S(P.rect(G.zr + p_r(K) + 0.12, yb + 0.0, G.zf - p_r(K) - 0.12, yb + 0.07), M.resin, { off: 1, maxL: lod ? 0.6 : 0.1 }); // サイドシル
  K.side({ handle: K.paint, arch: { flare: 0.05 }, wheel: { t: 'alloy', n: 6, sw: 0.03, sc: [0.8, 0.81, 0.83] } });
} };
const p_r = K => K.G.r;
STYLES['タフト'] = { gen: 'ダイハツ LA900S（2020年〜）', geo: { nose: [0.98, 0.96, 0.93], noseD: [0.07, 0.025], noseY: [0.03, 0.09], tail: [0.96, 0.99], tum: 0.04 }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 四角いライト（コの字のDRL）、ライト間の黒い横長グリル、四角い黒樹脂フェンダー、スカイフィールトップ（前席上のガラスルーフ）
  lampF(K, P.rect(0.44, ct - 0.1, 0.72, ct + 0.02), { wrap: 0.4, bw: 0.012, inner: [[P.rect(0.47, ct - 0.075, 0.6, ct - 0.02), M.refl], [[[0.63, ct - 0.09], [0.69, ct - 0.09], [0.69, ct + 0.0], [0.63, ct + 0.0]], M.drl]] });
  K.F(P.rect(-0.43, ct - 0.08, 0.43, ct + 0.0), M.dark, { wrap: 0.45 });
  hbars(K, -0.41, 0.41, ct - 0.08, ct + 0.0, 2, M.housing, { wrap: 0.45 });
  K.F(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.3), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.1, l2: false });
  if (lod < 2) { K.F(P.rect(-0.34, yb + 0.12, 0.34, yb + 0.17), M.silver, { wrap: 0.6, off: 2 }); K.F2(P.rect(0.5, yb + 0.19, 0.64, yb + 0.23), M.turn, { wrap: 0.6, off: 2 }); }
  K.T(P.rect(-0.5, G.zFt - 0.85, 0.5, G.zFt - 0.08), M.glass, { maxL: lod ? 0.6 : 0.1 });
  if (lod < 2) K.T(P.rect(-0.52, G.zFt - 0.87, 0.52, G.zFt - 0.06), M.black, { off: 0.6, maxL: lod ? 0.6 : 0.1 });
  // リア：四角いランプを黒いガーニッシュでつなぐ
  lampR(K, P.rect(0.56, bt - 0.22, 0.76, bt + 0.0), { wrap: 0.45, turn: P.rect(0.6, bt - 0.18, 0.72, bt - 0.14) });
  if (lod < 2) K.R(P.rect(-0.56, bt - 0.12, 0.56, bt - 0.06), M.resin, { off: 1.5, wrap: 0.45 });
  K.R(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.26), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.1, l2: false });
  if (lod < 2) K.S(P.rect(G.zr + G.r + 0.15, yb + 0.0, G.zf - G.r - 0.15, yb + 0.07), M.resin, { off: 1, maxL: lod ? 0.6 : 0.1 });
  K.side({ handle: K.paint, arch: { flare: 0.06, sq: true }, wheel: { t: 'alloy', n: 6, sw: 0.035, base: [0.15, 0.15, 0.16], sc: [0.55, 0.56, 0.58] } });
} };
STYLES['ラパン'] = { gen: 'スズキ HE33S（3代目・2015年〜／2022年改良）', geo: { nose: [0.95, 0.92, 0.88], noseD: [0.09, 0.035], noseY: [0.03, 0.08], tail: [0.94, 0.985], tum: 0.06 }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 大きな丸目、横長の小さな楕円グリル（メッキ縁）、丸みのある箱形
  const cx = 0.5, cy = ct - 0.095, R = 0.09;
  lampF(K, P.ell(cx, cy, R * 1.12, R, 20), { wrap: 0.45, bezel: M.housing, inner: [[P.ell(cx, cy, R * 0.5, R * 0.5, 12), M.refl]] });
  if (lod < 2) K.F(P.ell(0, cy - 0.01, 0.2, 0.05, 16), M.chrome, { wrap: 0.5 });
  K.F(P.ell(0, cy - 0.01, 0.185, 0.037, 16), M.dark, { wrap: 0.5, off: 2 });
  K.F(P.rr(-0.3, yb + 0.04, 0.3, yb + 0.12, 0.04), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.ell(0.5, yb + 0.14, 0.03, 0.03, 10), M.turn, { wrap: 0.6, off: 2 });
  // リア：縦長の角丸ランプ（上が丸い）
  lampR(K, P.rr(0.6, bt - 0.26, 0.76, bt + 0.0, 0.07), { wrap: 0.45, turn: P.rect(0.63, bt - 0.2, 0.74, bt - 0.16) });
  K.R(P.rect(-0.6, yb + 0.08, 0.6, yb + 0.13), M.dark, { wrap: 0.6, l2: false });
  K.side({ handle: K.paint, wheel: { t: 'cover', n: 12, sw: 0.016, base: [0.82, 0.82, 0.8] } });
} };
STYLES['ジムニー（軽SUV）'] = { gen: 'スズキ JB64（4代目・2018年〜）', geo: { nose: [0.985, 0.975, 0.96], noseD: [0.05, 0.015], noseY: [0.02, 0.06], noseB: [0.02, 0.04, 0.06], tail: [0.97, 0.99], tailB: [0.06, 0.03], rearIn: 0.2, tum: 0.035 }, plateR: 0.36, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 丸目＋5本の縦スリットのグリル、黒い樹脂バンパー（ウインカー内蔵）、直立したAピラー、背面スペアタイヤ
  const cx = 0.5, cy = ct - 0.1, R = 0.088;
  if (lod < 2) K.F(P.rect(-0.31, cy - 0.09, 0.31, cy + 0.09), M.dark, { wrap: 0.6, l2: false });
  lampF(K, P.ell(cx, cy, R, R, 20), { wrap: 0.6, bezel: M.chrome, bw: 0.014, inner: [[P.ell(cx, cy, R * 0.5, R * 0.5, 12), M.refl]] });
  for (let i = 0; i < 5; i++) { const x = -0.2 + i * 0.1; K.F(P.rr(x - 0.032, cy - 0.08, x + 0.032, cy + 0.08, 0.01), M.paint, { wrap: 0.6, off: 2, raise: lod ? 0 : 0.006 }); }
  K.F(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.25), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.15, raise: lod ? 0 : 0.01 });
  if (lod < 2) K.F2(P.rr(0.5, yb + 0.15, 0.64, yb + 0.21, 0.02), M.turn, { wrap: 0.6, off: 4 });
  // リア：バンパー内の横長ランプ、背面スペアタイヤ（後端の外板から生やす）
  K.R(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.3), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.1, l2: false });
  K.R2(P.rect(0.48, yb + 0.16, 0.72, yb + 0.25), M.tail, { wrap: 0.6, off: 2.3 });
  if (lod < 2) K.R2(P.rect(0.52, yb + 0.18, 0.6, yb + 0.23), M.turn, { wrap: 0.6, off: 3.3 });
  { const cyS = 0.86, rS = p_r(K) * 0.98, z0 = K.rearZ(0, cyS) ?? G.zMin, zb = z0 + 0.01, ze = -G.Lh + 0.005;
    if (lod < 2) gb_box(K, -0.08, cyS - 0.08, z0 - 0.06, 0.08, cyS + 0.08, z0 + 0.02, M.black);
    cylZ(K.gb, 0, cyS, zb, ze + 0.02, rS, lod === 2 ? 8 : lod ? 12 : 20, { c: TIRE }, { c: TIRE });
    if (lod < 2) cylZ(K.gb, 0, cyS, ze + 0.02, ze, rS * 0.7, lod ? 10 : 16, { c: [0.15, 0.15, 0.16] }, { c: [0.15, 0.15, 0.16] }); }
  // 屋根の両端の雨どい、黒い樹脂の角型フェンダー
  if (lod === 0) { const x = G.Wh * 0.86, y = K.topY(x, (G.zRt + G.zFt) / 2) ?? G.H; for (const s of [1, -1]) K.gb.box(Math.min(s * x, s * (x + 0.03)), y - 0.012, G.zRt + 0.05, Math.max(s * x, s * (x + 0.03)), y + 0.018, G.zFt - 0.02, M.black); }
  K.side({ handle: M.black, arch: { flare: 0.06, sq: true }, mirror: { c: M.black.c ? M.black : undefined }, wheel: { t: 'alloy', n: 5, sw: 0.05, base: [0.14, 0.14, 0.15], sc: [0.66, 0.67, 0.7], cap: 0.05 } });
} };
const gb_box = (K, x0, y0, z0, x1, y1, z1, o) => K.gb.box(x0, y0, z0, x1, y1, z1, o);

// ===== 軽スーパーハイト・軽バン（stage2A）=====
// スライドドア後方のレール（リアクォーター下端の黒い溝）：実車のスライドレール位置
const slideRail = K => { if (K.lod === 0) K.hline(K.G.zC - 0.03, K.G.zRb + 0.12, K.G.belt - 0.035, 0.016, K.M.dark); };
const SH_GEO = { nose: [0.97, 0.93, 0.88], noseD: [0.09, 0.035], noseY: [0.035, 0.09], tail: [0.93, 0.985], tum: 0.05 };
const VAN_GEO = { nose: [0.985, 0.97, 0.95], noseD: [0.05, 0.018], noseY: [0.02, 0.055], noseB: [0.02, 0.04, 0.07], tail: [0.97, 0.99], tailB: [0.07, 0.035], tum: 0.03 };
// メッキ縁付きの黒い大型グリル（カスタム系）。frame：縁の太さ
const bigGrille = (K, x0, y0, x1, y1, r, frame, wrap) => { const P = K.SHP; if (K.lod < 2) K.F(P.rr(x0 - frame, y0 - frame, x1 + frame, y1 + frame, r + frame), K.M.chrome, { wrap }); K.F(P.rr(x0, y0, x1, y1, r), K.M.dark, { wrap, off: K.lod < 2 ? 1.8 : 1 }); };
STYLES['タント'] = { gen: 'ダイハツ LA650S（4代目・2019年〜／2022年改良後の標準）', geo: SH_GEO, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 標準：角の丸い大きめのライト（下辺にDRL）、ライト間はボディ色の面に細い黒スリット、台形の下部開口＋丸フォグ
  lampF(K, P.rr(0.4, ct - 0.07, 0.73, ct + 0.06, 0.05), { wrap: 0.5, inner: [[P.ell(0.52, ct - 0.005, 0.05, 0.045, 12), M.refl], [P.rr(0.44, ct - 0.06, 0.7, ct - 0.04, 0.008), M.drl]] });
  K.F(P.rr(-0.34, ct - 0.03, 0.34, ct + 0.015, 0.015), M.dark, { wrap: 0.5 });
  if (lod === 0) K.F(P.rect(-0.3, ct - 0.012, 0.3, ct - 0.003), M.silver, { off: 3, wrap: 0.5 });
  K.F(P.trap(-0.36, 0.36, yb + 0.1, -0.46, 0.46, yb + 0.31), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.ell(0.58, yb + 0.2, 0.04, 0.04, 10), M.refl, { wrap: 0.6, off: 2 });
  // リア：バックドア両端の縦長ランプ（上が細い）、ハッチ下のボディ色ガーニッシュ
  lampR(K, [[0.6, bt - 0.26], [0.75, bt - 0.26], [0.75, bt + 0.14], [0.66, bt + 0.14]], { wrap: 0.45, turn: P.rect(0.64, bt - 0.12, 0.74, bt - 0.07), rev: P.rect(0.64, bt - 0.22, 0.74, bt - 0.17) });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.1); slideRail(K);
  K.side({ handle: K.paint, slide: true, wheel: { t: 'cover', n: 8, sw: 0.024 } });
} };
STYLES['タントカスタム'] = { gen: 'ダイハツ LA650S（4代目・2019年〜／2022年改良後のカスタム）', geo: SH_GEO, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // カスタム：細く鋭い3連LEDライト、ライト間〜バンパーまで続くメッキ縁の大型グリル（メッキ横桟）、メッキの上辺バー
  lampF(K, [[0.38, ct - 0.005], [0.74, ct - 0.035], [0.75, ct + 0.05], [0.42, ct + 0.055]], { wrap: 0.5, inner: [[P.ell(0.5, ct + 0.025, 0.028, 0.022, 8), M.refl], [P.ell(0.58, ct + 0.02, 0.028, 0.022, 8), M.refl], [P.ell(0.66, ct + 0.015, 0.028, 0.022, 8), M.refl], [[[0.42, ct - 0.0], [0.72, ct - 0.028], [0.72, ct - 0.016], [0.42, ct + 0.012]], M.drl]] });
  if (lod < 2) K.F(P.rect(-0.4, ct + 0.04, 0.4, ct + 0.065), M.chrome, { wrap: 0.5, off: 1.8 });
  bigGrille(K, -0.36, yb + 0.12, 0.36, ct + 0.025, 0.03, 0.018, 0.55);
  hbars(K, -0.33, 0.33, yb + 0.15, ct + 0.01, 5, M.chrome, { wrap: 0.55 });
  if (lod < 2) { K.F2(P.rr(0.5, yb + 0.12, 0.66, yb + 0.26, 0.03), M.dark, { wrap: 0.6 }); K.F2(P.rr(0.53, yb + 0.16, 0.63, yb + 0.21, 0.02), M.chrome, { wrap: 0.6, off: 2 }); }
  // リア：縦長ランプ（内側に暗い縦帯）＋ハッチ中央のメッキガーニッシュ
  lampR(K, [[0.6, bt - 0.26], [0.75, bt - 0.26], [0.75, bt + 0.14], [0.66, bt + 0.14]], { wrap: 0.45, turn: P.rect(0.64, bt - 0.12, 0.74, bt - 0.07), rev: P.rect(0.64, bt - 0.22, 0.74, bt - 0.17), inner: [[P.rect(0.665, bt - 0.04, 0.705, bt + 0.12), M.tailD]] });
  if (lod < 2) K.R(P.rect(-0.45, bt - 0.11, 0.45, bt - 0.08), M.chrome, { off: 2 });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.12); slideRail(K);
  K.side({ handle: M.chrome, slide: true, mirror: { turn: true }, wheel: { t: 'alloy', n: 10, sw: 0.022, sc: [0.72, 0.73, 0.76] } });
} };
STYLES['N-BOX'] = { gen: 'ホンダ JF5/JF6（3代目・2023年〜、標準）', geo: { ...SH_GEO, nose: [0.975, 0.945, 0.9], noseY: [0.03, 0.075] }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 標準：大径の丸目（外周リングDRL）と、その間をつなぐボディ色の横バー（上下に黒スリット）
  const cx = 0.53, cy = ct - 0.04, R = 0.105;
  lampF(K, P.ell(cx, cy, R, R * 0.95, 20), { wrap: 0.5, bw: 0.014, inner: [[P.arc(cx, cy, R * 0.72, R * 0.86, 0, 2 * Math.PI, 18), M.drl], [P.ell(cx, cy, R * 0.42, R * 0.4, 12), M.refl]] });
  K.F(P.rr(-0.38, cy + 0.035, 0.38, cy + 0.06, 0.012), M.dark, { wrap: 0.5 });
  K.F(P.rr(-0.38, cy - 0.06, 0.38, cy - 0.035, 0.012), M.dark, { wrap: 0.5 });
  K.F(P.rr(-0.4, yb + 0.1, 0.4, yb + 0.26, 0.05), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.rect(0.5, yb + 0.16, 0.62, yb + 0.2), M.turn, { wrap: 0.6, off: 2 });
  // リア：Dピラーに沿う細長い縦ランプ（高い位置）、低いバンパーの反射板
  lampR(K, P.rr(0.64, bt - 0.12, 0.75, bt + 0.3, 0.03), { wrap: 0.45, turn: P.rect(0.66, bt + 0.12, 0.74, bt + 0.18), rev: P.rect(0.66, bt - 0.08, 0.74, bt - 0.02) });
  if (lod < 2) K.R2(P.rect(0.5, yb + 0.12, 0.66, yb + 0.15), M.tailD, { wrap: 0.6, off: 2 });
  K.R(P.rect(-0.62, yb + 0.06, 0.62, yb + 0.11), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.1); slideRail(K);
  K.side({ handle: K.paint, slide: true, wheel: { t: 'cover', n: 6, sw: 0.03 } });
} };
STYLES['N-BOXカスタム'] = { gen: 'ホンダ JF5/JF6（3代目・2023年〜、カスタム）', geo: { ...SH_GEO, nose: [0.98, 0.955, 0.92], noseY: [0.03, 0.075] }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // カスタム：細い横長ライトを全幅の発光ライン（ライトバー）でつなぎ、その下に黒い大型グリル（メッキ横桟）
  lampF(K, P.rr(0.42, ct - 0.035, 0.75, ct + 0.035, 0.015), { wrap: 0.5, inner: [[P.rect(0.47, ct - 0.02, 0.58, ct + 0.02), M.refl], [P.rect(0.6, ct - 0.02, 0.71, ct + 0.02), M.refl]] });
  if (lod < 2) K.F(P.rect(-0.42, ct + 0.045, 0.42, ct + 0.062), M.drl, { wrap: 0.5, off: 2 });
  bigGrille(K, -0.4, yb + 0.1, 0.4, ct - 0.05, 0.04, 0.012, 0.55);
  hbars(K, -0.37, 0.37, yb + 0.14, ct - 0.07, 4, M.chrome, { wrap: 0.55 });
  if (lod < 2) K.F2(P.rr(0.52, yb + 0.1, 0.68, yb + 0.15, 0.015), M.turn, { wrap: 0.6, off: 2 });
  // リア：縦ランプ＋ハッチの黒いガーニッシュにメッキ
  lampR(K, P.rr(0.64, bt - 0.12, 0.75, bt + 0.3, 0.03), { wrap: 0.45, turn: P.rect(0.66, bt + 0.12, 0.74, bt + 0.18), rev: P.rect(0.66, bt - 0.08, 0.74, bt - 0.02), inner: [[P.rect(0.675, bt + 0.0, 0.715, bt + 0.1), M.tailD]] });
  if (lod < 2) { K.R(P.rect(-0.5, bt - 0.13, 0.5, bt - 0.06), M.dark, { off: 1.5 }); K.R(P.rect(-0.48, bt - 0.105, 0.48, bt - 0.09), M.chrome, { off: 2.5 }); }
  K.R(P.rect(-0.62, yb + 0.06, 0.62, yb + 0.11), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.12); slideRail(K);
  K.side({ handle: M.chrome, slide: true, mirror: { turn: true }, wheel: { t: 'alloy', n: 7, sw: 0.03, base: [0.16, 0.16, 0.17], sc: [0.75, 0.76, 0.78] } });
} };
STYLES['スペーシア'] = { gen: 'スズキ MK94S（3代目・2023年〜、標準）', geo: SH_GEO, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 標準：角丸四角のライト（中に丸リング）、ライト間はボディ色の面に3本の横スリット（コンテナ意匠）
  lampF(K, P.rr(0.44, ct - 0.1, 0.72, ct + 0.05, 0.055), { wrap: 0.5, inner: [[P.ell(0.56, ct - 0.025, 0.055, 0.055, 14), M.refl], [P.arc(0.56, ct - 0.025, 0.06, 0.072, 0, 2 * Math.PI, 14), M.drl]] });
  for (let i = 0; i < 3; i++) { const y = ct - 0.08 + i * 0.045; K.F(P.rr(-0.34, y, 0.34, y + 0.022, 0.011), M.dark, { wrap: 0.5, l2: i === 1 }); }
  K.F(P.rr(-0.44, yb + 0.1, 0.44, yb + 0.25, 0.06), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) K.F2(P.rr(0.52, yb + 0.14, 0.62, yb + 0.19, 0.02), M.turn, { wrap: 0.6, off: 2 });
  // リア：縦長ランプ（横リブ入り）＋バックドアの横ビード
  lampR(K, P.rr(0.6, bt - 0.24, 0.75, bt + 0.08, 0.03), { wrap: 0.45, turn: P.rect(0.63, bt - 0.2, 0.73, bt - 0.16), rev: P.rect(0.63, bt - 0.13, 0.73, bt - 0.1), inner: [[P.rect(0.62, bt - 0.04, 0.74, bt - 0.03), M.tailD], [P.rect(0.62, bt + 0.02, 0.74, bt + 0.03), M.tailD]] });
  if (lod === 0) for (const y of [bt - 0.28, bt - 0.32]) K.R(P.rect(-0.5, y, 0.5, y + 0.008), M.dark, { off: 1.5 });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  // 側面：スライドドアのコンテナ風ビード（横2本）
  if (lod === 0) for (const y of [bt - 0.22, bt - 0.26]) K.hline(G.zB + 0.05, G.zC - 0.05, y, 0.008, M.dark);
  spoiler(K, 0.44, 0.1); slideRail(K);
  K.side({ handle: K.paint, slide: true, wheel: { t: 'cover', n: 12, sw: 0.016 } });
} };
STYLES['スペーシアカスタム'] = { gen: 'スズキ MK94S（3代目・2023年〜、カスタム）', geo: { ...SH_GEO, nose: [0.98, 0.955, 0.92] }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // カスタム：顔の上半分を占めるメッキ縁の大型グリル（太いメッキ横桟）、その両肩に細いライト
  lampF(K, [[0.44, ct + 0.0], [0.75, ct - 0.02], [0.75, ct + 0.06], [0.46, ct + 0.06]], { wrap: 0.5, inner: [[P.rect(0.5, ct + 0.015, 0.7, ct + 0.035), M.drl]] });
  bigGrille(K, -0.42, ct - 0.17, 0.42, ct + 0.045, 0.03, 0.02, 0.55);
  if (lod === 0) for (let i = 0; i < 4; i++) { const y = ct - 0.15 + i * 0.05; K.F(P.rect(-0.39, y, 0.39, y + 0.016), M.chrome, { off: 3, wrap: 0.55 }); }
  K.F(P.rr(-0.36, yb + 0.1, 0.36, yb + 0.22, 0.04), M.dark, { wrap: 0.6, l2: false });
  if (lod < 2) { K.F2(P.rr(0.46, yb + 0.1, 0.64, yb + 0.24, 0.03), M.dark, { wrap: 0.6 }); K.F2(P.rect(0.48, yb + 0.2, 0.62, yb + 0.215), M.chrome, { wrap: 0.6, off: 2 }); K.F2(P.rect(0.5, yb + 0.13, 0.6, yb + 0.17), M.turn, { wrap: 0.6, off: 2 }); }
  lampR(K, P.rr(0.6, bt - 0.24, 0.75, bt + 0.08, 0.03), { wrap: 0.45, turn: P.rect(0.63, bt - 0.2, 0.73, bt - 0.16), rev: P.rect(0.63, bt - 0.13, 0.73, bt - 0.1), inner: [[P.rect(0.62, bt - 0.04, 0.74, bt - 0.03), M.tailD], [P.rect(0.62, bt + 0.02, 0.74, bt + 0.03), M.tailD]] });
  if (lod < 2) K.R(P.rect(-0.5, bt - 0.12, 0.5, bt - 0.09), M.chrome, { off: 2 });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.12); slideRail(K);
  K.side({ handle: M.chrome, slide: true, mirror: { turn: true }, wheel: { t: 'alloy', n: 8, sw: 0.026, base: [0.2, 0.2, 0.21], sc: [0.78, 0.79, 0.81] } });
} };
STYLES['ルークス'] = { gen: '日産 B44A/B45A（2代目・2020年〜／2023年改良の標準）', geo: SH_GEO, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 日産：細い吊り目ライト、ライトの内端から中央下へ降りるメッキのVモーション、V内側の台形グリル
  lampF(K, [[0.32, ct + 0.01], [0.74, ct - 0.03], [0.75, ct + 0.055], [0.36, ct + 0.06]], { wrap: 0.5, inner: [[P.ell(0.56, ct + 0.02, 0.04, 0.025, 10), M.refl], [[[0.38, ct + 0.035], [0.72, ct + 0.02], [0.72, ct + 0.032], [0.38, ct + 0.047]], M.drl]] });
  K.F(P.trap(-0.14, 0.14, yb + 0.2, -0.3, 0.3, ct + 0.0), M.dark, { wrap: 0.55 });
  hbars(K, -0.26, 0.26, yb + 0.24, ct - 0.02, 3, M.silver, { wrap: 0.55 });
  if (lod < 2) K.F2([[0.3, ct + 0.0], [0.345, ct + 0.0], [0.17, yb + 0.17], [0.0, yb + 0.17], [0.0, yb + 0.2], [0.14, yb + 0.2]], M.chrome, { wrap: 0.55, off: 2 });
  if (lod < 2) { K.F2(P.rr(0.5, yb + 0.1, 0.62, yb + 0.28, 0.03), M.dark, { wrap: 0.6 }); K.F2(P.rect(0.53, yb + 0.2, 0.59, yb + 0.26), M.turn, { wrap: 0.6, off: 2 }); }
  // リア：ピラー沿いのブーメラン形縦ランプ、ナンバー上のメッキ
  lampR(K, [[0.6, bt - 0.24], [0.75, bt - 0.24], [0.75, bt + 0.22], [0.69, bt + 0.22], [0.66, bt - 0.08]], { wrap: 0.45, turn: P.rect(0.64, bt - 0.2, 0.74, bt - 0.15), rev: P.rect(0.69, bt + 0.0, 0.74, bt + 0.06) });
  if (lod < 2) K.R(P.rect(-0.32, bt - 0.11, 0.32, bt - 0.085), M.chrome, { off: 2 });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.1); slideRail(K);
  K.side({ handle: K.paint, slide: true, wheel: { t: 'cover', n: 9, sw: 0.022 } });
} };
STYLES['eKスペース'] = { gen: '三菱 B34A/B35A（2代目・2020年〜）', geo: { ...SH_GEO, nose: [0.98, 0.95, 0.91] }, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 三菱：ダイナミックシールド（中央の黒グリルを左右から挟むメッキのC形）、上段の細いライト、バンパー端の縦型ランプ
  lampF(K, P.rr(0.38, ct - 0.0, 0.75, ct + 0.055, 0.015), { wrap: 0.5, inner: [[P.rect(0.44, ct + 0.012, 0.7, ct + 0.025), M.drl]] });
  K.F(P.rr(-0.3, yb + 0.12, 0.3, ct - 0.01, 0.025), M.dark, { wrap: 0.55 });
  hbars(K, -0.28, 0.28, yb + 0.15, ct - 0.03, 4, M.silver, { wrap: 0.55 });
  if (lod < 2) K.F2([[0.3, ct - 0.01], [0.36, ct - 0.01], [0.36, yb + 0.16], [0.46, yb + 0.1], [0.46, yb + 0.14], [0.39, yb + 0.19], [0.39, ct - 0.0], [0.3, ct + 0.0]].map(q => q), M.chrome, { wrap: 0.55, off: 2 });
  if (lod < 2) { K.F2(P.rr(0.56, yb + 0.1, 0.68, yb + 0.34, 0.02), M.dark, { wrap: 0.6 }); K.F2(P.rect(0.585, yb + 0.14, 0.655, yb + 0.3), M.turn, { wrap: 0.6, off: 2 }); }
  // リア：縦長ランプ（上下2段）＋ハッチ全幅のメッキ帯
  lampR(K, P.rr(0.6, bt - 0.24, 0.75, bt + 0.12, 0.02), { wrap: 0.45, turn: P.rect(0.63, bt - 0.2, 0.73, bt - 0.15), rev: P.rect(0.63, bt - 0.12, 0.73, bt - 0.08), inner: [[P.rect(0.62, bt + 0.0, 0.74, bt + 0.012), M.tailD]] });
  if (lod < 2) K.R(P.rect(-0.56, bt - 0.1, 0.56, bt - 0.075), M.chrome, { off: 2 });
  K.R(P.rect(-0.62, yb + 0.07, 0.62, yb + 0.12), M.dark, { wrap: 0.6, l2: false });
  spoiler(K, 0.44, 0.1); slideRail(K);
  K.side({ handle: M.chrome, slide: true, wheel: { t: 'cover', n: 14, sw: 0.014 } });
} };
// 軽バン共通：黒い無塗装バンパー、樋（ルーフの雨どい）、スチールホイール、スライドレール、荷室窓のゴム枠
function vanBody(K) {
  const { G, M, SHP: P, lod, gb } = K, yb = G.yb, bt = G.belt;
  K.F(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.22), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.15, raise: lod ? 0 : 0.008 });
  K.R(P.rect(-0.95, yb - 0.02, 0.95, yb + 0.18), M.resin, { wrap: 0.6, maxL: lod ? 0.8 : 0.15, raise: lod ? 0 : 0.008, l2: false });
  if (lod < 2) K.R2(P.rect(0.12, yb + 0.06, 0.22, yb + 0.1), M.refl, { wrap: 0.6, off: 2 });
  if (lod === 0) { const x = G.Wh * 0.9, y = K.topY(x, (G.zRt + G.zFt) / 2) ?? G.H; for (const s of [1, -1]) gb.box(Math.min(s * x, s * (x + 0.025)), y - 0.012, G.zRt + 0.05, Math.max(s * x, s * (x + 0.025)), y + 0.014, G.zFt - 0.04, M.black); }
  slideRail(K);
  if (lod === 0) { K.hline(G.zC - 0.02, G.zRb + 0.1, bt + 0.012, 0.012, M.black); K.seam(G.zC - 0.02, bt - 0.2, bt - 0.005); }
}
STYLES['エブリイ（軽バン）'] = { gen: 'スズキ DA17V（6代目・2015年〜／2024年改良）', geo: VAN_GEO, plateF: 0.3, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 商用の簡素な顔：横長の角形ライト（外側下にウインカー）、ライト間の黒い樹脂グリル（横桟2本）、黒バンパー
  lampF(K, P.rr(0.46, ct - 0.14, 0.74, ct - 0.02, 0.02), { wrap: 0.5, bezel: M.black, inner: [[P.ell(0.56, ct - 0.08, 0.045, 0.04, 12), M.refl], [P.rect(0.66, ct - 0.13, 0.73, ct - 0.09), M.turn]] });
  K.F(P.trap(-0.36, 0.36, ct - 0.13, -0.42, 0.42, ct - 0.03), M.resin, { wrap: 0.5 });
  hbars(K, -0.36, 0.36, ct - 0.12, ct - 0.04, 2, M.dark, { wrap: 0.5 });
  vanBody(K);
  if (lod < 2) K.F(P.rect(-0.32, yb + 0.06, 0.32, yb + 0.1), M.dark, { wrap: 0.6, off: 2 });
  // リア：角の縦長ランプ（中段、上からテール／ウインカー／後退灯）、大きなバックドアガラスの下
  lampR(K, P.rect(0.62, bt - 0.36, 0.745, bt - 0.04), { wrap: 0.45, bezel: M.black, turn: P.rect(0.635, bt - 0.2, 0.735, bt - 0.13), rev: P.rect(0.635, bt - 0.3, 0.735, bt - 0.23) });
  K.side({ handle: M.black, slide: true, sill: 0.08, mirror: { c: M.black, h: 0.13 }, wheel: { t: 'steel', n: 4, cap: 0.06 } });
} };
STYLES['ハイゼットカーゴ（軽バン）'] = { gen: 'ダイハツ S700V（11代目・2021年〜）', geo: VAN_GEO, plateF: 0.3, build(K) {
  const { G, M, SHP: P, lod } = K, ct = G.capTop, hd = G.hood, yb = G.yb, bt = G.belt;
  // 商用の簡素な顔：縦にやや高い四角いライト（下部にウインカー）、幅広の黒い台形グリル（横桟3本）、黒バンパー
  lampF(K, P.rr(0.5, ct - 0.2, 0.745, ct - 0.02, 0.02), { wrap: 0.5, bezel: M.black, inner: [[P.ell(0.61, ct - 0.085, 0.05, 0.05, 12), M.refl], [P.rect(0.52, ct - 0.19, 0.73, ct - 0.155), M.turn]] });
  K.F(P.trap(-0.4, 0.4, ct - 0.19, -0.46, 0.46, ct - 0.03), M.resin, { wrap: 0.5 });
  hbars(K, -0.4, 0.4, ct - 0.18, ct - 0.04, 3, M.dark, { wrap: 0.5 });
  if (lod === 0) K.F(P.rect(-0.12, ct - 0.13, 0.12, ct - 0.09), M.silver, { wrap: 0.5, off: 3.5 });
  vanBody(K);
  if (lod < 2) K.F2(P.rect(0.5, yb + 0.06, 0.64, yb + 0.12), M.dark, { wrap: 0.6, off: 2 });
  // リア：バンパー直上からベルトまで伸びる縦長ランプ（エブリイより下まで長い）
  lampR(K, P.rect(0.63, yb + 0.2, 0.745, bt - 0.02), { wrap: 0.45, bezel: M.black, turn: P.rect(0.645, bt - 0.2, 0.735, bt - 0.13), rev: P.rect(0.645, yb + 0.24, 0.735, yb + 0.31) });
  K.side({ handle: M.black, slide: true, sill: 0.08, mirror: { c: M.black, h: 0.13 }, wheel: { t: 'steel', n: 5, cap: 0.075 } });
} };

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
// ---- GLB変換モデル共通（修正133・v0.9.35で3車種化→V4で32車種化） ----
// 変換データ形式：1頂点 = Int16×9 [x,y,z(×4000), 法線(×32767), rgb(×1000)] + Uint8 mat、base64同梱。
// グループ body/glass/wheels/wheelF。材料：1=塗装tint、2=ヘッドライト明部、4=テール赤、10/11=ウインカー（±x側）、20=リバース、0=焼き込み色。
//  kei（ミライース）：kei-hatch GLB 変換（修正131）。ウインカー・リバース材料あり。起動時に静的読み込みする唯一の車種。
//  V4車種（31台）：形式 v2（頂点溶接＋Uint32インデックス付き、グループに i を持つ）。データが約10MB/台と大きいため
//   選択時に ensureCarData() で動的 import してから使う。ウインカー専用材料があるのは12台のみ（他は点滅未対応、プリウスと同じ）。
// 全車ともモデルの自前内装は変換時に落としてあり、ゲーム側内装（buildPlayerCar）を車種定義 spec で調整する。
// 旧 buildMira 一式（MIRA_SEC 等）は不使用として残置。関数名 buildMira/buildMiraNPC は呼び出し側の互換のため維持。
const GLB_DATA = { kei: KEIG };
const _glbLoad = {};
// V4車種データの遅延読み込み（選択時）。読み込み済みなら即解決する。
export function ensureCarData(key) {
  if (key === 'kei') return Promise.resolve(GLB_DATA.kei);
  if (_glb3[key]) return Promise.resolve(_glb3[key]);
  if (!_glbLoad[key]) _glbLoad[key] = fetch(new URL(`./${key}_data.bin?v=0.9.41`, import.meta.url)).then(r => {
    if (!r.ok) throw new Error('car data ' + r.status);
    return r.arrayBuffer();
  }).then(buf => { const g = parseGlb3(buf); _glb3[key] = g; return g; });
  return _glbLoad[key];
}
// v3バイナリ形式（MDV3：pos Int16×4000 / nrm Int8×127 / col Uint8×255 / mat Uint8 / idx Uint32）
const _glb3 = {};
function parseGlb3(buf) {
  const dv = new DataView(buf); let o = 0;
  const u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  if (dv.getUint8(0) !== 0x4D || dv.getUint8(1) !== 0x44 || dv.getUint8(2) !== 0x56 || dv.getUint8(3) !== 0x33) throw new Error('bad MDV3');
  o = 4; const ng = u32(), out = {};
  for (let gi = 0; gi < ng; gi++) {
    const nl = u32(); let name = ''; for (let i = 0; i < nl; i++) name += String.fromCharCode(dv.getUint8(o++));
    const n = u32(), ic = u32();
    const pos = new Int16Array(buf.slice(o, o + n * 6)); o += n * 6;
    const nrm = new Int8Array(buf, o, n * 3); o += n * 3;
    const col = new Uint8Array(buf, o, n * 3); o += n * 3;
    const mat = new Uint8Array(buf, o, n); o += n;
    const idx = ic ? new Uint32Array(buf.slice(o, o + ic * 4)) : null; if (ic) o += ic * 4;
    out[name] = { n, pos, nrm, col, mat, idx };
  }
  return out;
}
function glbPush3(key, gb, grp, mirrorX = false) {
  const G = _glb3[key] && _glb3[key][grp]; if (!G) return;
  const { n, pos, nrm, col, mat, idx } = G, sx = mirrorX ? -1 : 1;
  const V = i => { const q = i * 3; return [[sx * pos[q] / 4000, pos[q + 1] / 4000, pos[q + 2] / 4000], [sx * nrm[q] / 127, nrm[q + 1] / 127, nrm[q + 2] / 127], [col[q] / 255, col[q + 1] / 255, col[q + 2] / 255], mat[i]]; };
  if (idx) {
    for (let t = 0; t < idx.length; t += 3) {
      const a = V(idx[t]), b = V(idx[t + 1]), c = V(idx[t + 2]);
      for (const v of (mirrorX ? [a, c, b] : [a, b, c])) gb.vert(v[0], v[1], v[2], [0, 0], v[3], 0);
    }
    return;
  }
  for (let t = 0; t < n; t += 3) {
    const a = V(t), b = V(t + 1), c = V(t + 2);
    for (const v of (mirrorX ? [a, c, b] : [a, b, c])) gb.vert(v[0], v[1], v[2], [0, 0], v[3], 0);
  }
}
function pushG(key, gb, grp, mirrorX = false) { if (_glb3[key]) glbPush3(key, gb, grp, mirrorX); else glbPush(key, gb, grp, mirrorX); }
const _glbCache = {};
function glbData(key) {
  if (_glbCache[key]) return _glbCache[key];
  const dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const src = GLB_DATA[key], out = {};
  for (const k of Object.keys(src)) { const g = src[k]; out[k] = { n: g.n, d: new Int16Array(dec(g.d)), m: new Uint8Array(dec(g.m)), i: g.i ? new Uint32Array(dec(g.i)) : null }; }
  return _glbCache[key] = out;
}
function glbPush(key, gb, grp, mirrorX = false) {
  const G = glbData(key)[grp], { n, d, m } = G, sx = mirrorX ? -1 : 1;
  const V = i => { const q = i * 9; return [[sx * d[q] / 4000, d[q + 1] / 4000, d[q + 2] / 4000], [sx * d[q + 3] / 32767, d[q + 4] / 32767, d[q + 5] / 32767], [d[q + 6] / 1000, d[q + 7] / 1000, d[q + 8] / 1000], m[i]]; };
  if (G.i) { // v2形式（インデックス付き）：インデックス順に頂点を引く
    const ix = G.i;
    for (let t = 0; t < ix.length; t += 3) {
      const a = V(ix[t]), b = V(ix[t + 1]), c = V(ix[t + 2]);
      for (const v of (mirrorX ? [a, c, b] : [a, b, c])) gb.vert(v[0], v[1], v[2], [0, 0], v[3], 0);
    }
    return;
  }
  for (let t = 0; t < n; t += 3) {
    const a = V(t), b = V(t + 1), c = V(t + 2);
    for (const v of (mirrorX ? [a, c, b] : [a, b, c])) gb.vert(v[0], v[1], v[2], [0, 0], v[3], 0);
  }
}
export function buildMira(gb, glassGB, opt = {}) {
  const key = PLAYER_CARS[currentPlayerCar].data;
  pushG(key, gb, 'body');
  if (glassGB) pushG(key, glassGB, 'glass'); else pushG(key, gb, 'glass');
  if (!opt.player) pushG(key, gb, 'wheels');
}
// アルミ調ホイール（8本スポーク。GLB車では wheelF を使うため未使用だが互換のため残置）
export function miraWheel(gb, side) {
  const r = MIRA.r, w = 0.155, x = side * (w / 2 + 0.001), sv = [0.78, 0.79, 0.81];
  gb.cylX(0, 0, 0, r, w, 24, { c: TIRE }, true, { c: TIRE });
  gb.cylX(x, 0, 0, r * 0.7, 0.003, 24, { c: [0.12, 0.12, 0.13] }, true);
  gb.cylX(x + side * 0.004, 0, 0, 0.058, 0.006, 8, { c: sv }, true);
  const f = x + side * 0.0035, P = (a, rr, off = 0) => [f, Math.cos(a) * rr - Math.sin(a) * off, Math.sin(a) * rr + Math.cos(a) * off], n = [side, 0, 0];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; gb.quadN(P(a, 0.04, -0.017), P(a, r * 0.66, -0.012), P(a, r * 0.66, 0.012), P(a, 0.04, 0.017), n, { c: sv }); } // 三面図の8本スポーク
  for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2; gb.quadN(P(a0, r * 0.63), P(a0, r * 0.72), P(a1, r * 0.72), P(a1, r * 0.63), n, { c: sv }); }
}
// NPC用（MODELS[0] の近距離LOD0）：従来どおりプレイヤー車と同じ車体を使う（v0.9.33=kei／v0.9.34=prius と同じ構成）。
// ハイゼットカーゴ選択時もこの関数経由ではあるが、npcworker 側は選択状態を持たず既定（プリウス）で生成するため、
// ハイゼットの NPC 専用化は行わない（理由は publish-v0935 の報告書参照）。DEFS のハイゼットカーゴは従来のパラメトリックモデルのまま。
export function buildMiraNPC(gb) {
  buildMira(gb, null);
  const f = PLAYER_CARS[currentPlayerCar].spec.flat;
  gb.flat(-f[0], -f[1], f[0], f[1], 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
}

// プレイヤー車両：外装・ガラス・内装・ホイール・ステアリング・メーター針を個別メッシュで生成（車種定義 spec で内装を調整）
export function buildPlayerCar() {
  const def = PLAYER_CARS[currentPlayerCar], S = def.spec, p = MIRA, key = def.data;
  const body = new GB(), glass = new GB(), interior = new GB(), wheelG = new GB(), wheelR = new GB(), steer = new GB(), needle = new GB();
  buildMira(body, glass, { player: true });
  body.flat(-S.flat[0], -S.flat[1], S.flat[0], S.flat[1], 0.05, { c: [0.05, 0.05, 0.055], mat: 5 });
  pushG(key, wheelG, 'wheelF'); pushG(key, wheelR, 'wheelF', true);
  const Wh = p.W / 2, belt = p.belt, zW = p.L / 2 - p.ws;
  const zD = zW + 0.55;
  const trim = { c: [0.16, 0.16, 0.17] }, beige = { c: [0.3, 0.3, 0.31] };
  // 内装：ダッシュボード
  interior.box(-Wh + 0.085, belt - 0.32, zD - 0.62, Wh - 0.085, belt - 0.02, zD - 0.33, trim);
  // 修正93-5：ダッシュボード上面はフロントガラスへ向かって下がる斜面（平板な箱にしない）。中央にディスプレイと空調吹き出し口
  { const dk = { c: [0.2, 0.2, 0.21] }, yR = belt + 0.04, yF = belt - 0.03, /* 修正114：ダッシュボード上面を 3cm 下げる */ zR = zD - 0.62, zF = zD - 0.33;
    interior.quadN([-Wh + 0.085, yR, zR], [Wh - 0.085, yR, zR], [Wh - 0.085, yF, zF], [-Wh + 0.085, yF, zF], [0, 1, 0.2], dk);
    interior.quadN([-Wh + 0.085, belt - 0.32, zR], [Wh - 0.085, belt - 0.32, zR], [Wh - 0.085, yR, zR], [-Wh + 0.085, yR, zR], [0, 0, -1], { c: [0.17, 0.17, 0.18] });
    interior.quadN([-0.13, belt - 0.12, zR - 0.006], [0.13, belt - 0.12, zR - 0.006], [0.13, belt + 0.03, zR - 0.006], [-0.13, belt + 0.03, zR - 0.006], [0, 0, -1], { c: [0.06, 0.09, 0.12], mat: 5 }); // ディスプレイ
    for (const vx of [-0.2, 0.2, Wh - 0.16, -Wh + 0.16]) for (let k = 0; k < 3; k++) interior.quadN([vx - 0.05, belt - 0.07 + k * 0.025, zR - 0.006], [vx + 0.05, belt - 0.07 + k * 0.025, zR - 0.006], [vx + 0.05, belt - 0.058 + k * 0.025, zR - 0.006], [vx - 0.05, belt - 0.058 + k * 0.025, zR - 0.006], [0, 0, -1], { c: [0.05, 0.05, 0.05] }); // 吹き出し口
    interior.quadN([0.2, belt - 0.27, zR - 0.006], [Wh - 0.12, belt - 0.27, zR - 0.006], [Wh - 0.12, belt - 0.265, zR - 0.006], [0.2, belt - 0.265, zR - 0.006], [0, 0, -1], { c: [0.08, 0.08, 0.08] }); } // グローブボックスの見切り
  // フロントガラス下端まで、ダッシュボード先端からカウルを覆う（遠端は車種 spec.cowlFar＝ガラス面の内側で実測確認済み）
  interior.quadN([-Wh + 0.12, belt - 0.03, zD - 0.33], [Wh - 0.12, belt - 0.03, zD - 0.33], [Wh - 0.14, belt + 0.008, S.cowlFar], [-Wh + 0.14, belt + 0.008, S.cowlFar], [0, 1, 0], { c: [0.14, 0.14, 0.15] });
  // メーターフード（右ハンドル：運転席は -x 側）。メーターはハンドルの上から見える高さに置く
  const dx = S.dx;
  interior.box(dx - 0.12, belt + 0.03, zD - 0.68, dx + 0.12, belt + S.meterHoodTop, zD - 0.56, { c: [0.1, 0.1, 0.11] });
  for (const sx of [dx - 0.12, dx + 0.1]) interior.box(sx, belt - 0.1, zD - 0.68, sx + 0.02, belt + 0.03, zD - 0.57, { c: [0.1, 0.1, 0.11] });
  interior.quadN([dx - 0.065, belt + S.meterY[0], zD - 0.651], [dx + 0.065, belt + S.meterY[0], zD - 0.651], [dx + 0.065, belt + S.meterY[1], zD - 0.651], [dx - 0.065, belt + S.meterY[1], zD - 0.651], [0, 0, -1], { c: [0.9, 0.9, 0.9], lay: L.METER, mat: 0 }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  // センターパネル
  interior.quadN([-0.14, belt - 0.32, zD - 0.63], [0.14, belt - 0.32, zD - 0.63], [0.14, belt - 0.06, zD - 0.63], [-0.14, belt - 0.06, zD - 0.63], [0, 0, -1], { c: [1, 1, 1], lay: L.PANEL }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
  interior.box(-0.14, 0.25, zD - 1.2, 0.14, belt - 0.32, zD - 0.6, trim); // センターコンソール
  // シート（寸法は車種 spec。座面 y0.30〜0.47・背もたれ・ヘッドレストの構造は3車共通）
  const seat = { c: [1, 1, 1], side: { lay: L.SEAT, tw: 0.5, th: 0.5 }, top: { lay: L.SEAT, tw: 0.5 } }, seatD = { c: [0.78, 0.78, 0.8], side: { lay: L.SEAT, tw: 0.5, th: 0.5 }, top: { lay: L.SEAT, tw: 0.5 } };
  const SF = S.seatF, SR = S.seatR;
  for (const sx of [dx, -dx]) {
    interior.box(sx - 0.23, 0.3, SF.cush[0], sx + 0.23, 0.47, SF.cush[1], seat); // 座面（前席）
    interior.box(sx - 0.23, 0.44, SF.backL[0], sx + 0.23, 0.82, SF.backL[1], seat); // 背もたれ（下）
    interior.box(sx - 0.22, 0.82, SF.backU[0], sx + 0.22, 1.12, SF.backU[1], seat); // 背もたれ（上・少し後ろへ寝かせる）
    interior.box(sx - 0.13, 1.16, SF.head[0], sx + 0.13, 1.31, SF.head[1], seatD); // ヘッドレスト
    for (const hx of [-0.08, 0.08]) interior.box(sx + hx - 0.008, 1.12, SF.stay[0], sx + hx + 0.008, 1.16, SF.stay[1], { c: [0.6, 0.6, 0.62] });
    interior.box(sx - 0.18, 0.26, SF.rail[0], sx + 0.18, 0.3, SF.rail[1], { c: [0.1, 0.1, 0.1] }); // シートレール・脚
  }
  interior.box(-Wh + 0.1, 0.28, SR.bench[0], Wh - 0.1, 0.45, SR.bench[1], seat); // 後席の座面（ベンチ）
  interior.box(-Wh + 0.1, 0.42, SR.backL[0], Wh - 0.1, 0.66, SR.backL[1], seat); // 後席の背もたれ（下）
  interior.box(-SR.backUHalf, 0.66, SR.backU[0], SR.backUHalf, 0.94, SR.backU[1], seat); // 後席の背もたれ（上・幅を絞ってゲートの隅を避ける）
  for (const sx of [-0.34, 0.34]) { interior.box(sx - 0.11, 0.94, SR.head[0], sx + 0.11, 1.03, SR.head[1], seatD); for (const hx of [-0.07, 0.07]) interior.box(sx + hx - 0.008, 0.92, SR.stay[0], sx + hx + 0.008, 0.94, SR.stay[1], { c: [0.6, 0.6, 0.62] }); } // 後席のヘッドレスト（ステー付き）
  // 床・内張り・天井（寸法は車種 spec。外板を貫通しないことを各車の実測で確認済み）
  interior.box(-Wh + S.floorInset, 0.22, S.floorRear, Wh - S.floorInset, 0.26, zW - 0.1, { c: [0.12, 0.12, 0.12] });
  for (const s of [1, -1]) interior.box(s * (Wh - S.panelInset) - 0.02, 0.3, S.panelRear, s * (Wh - S.panelInset) + 0.02, belt + 0.03, zW - 0.2, beige);
  interior.box(-Wh + 0.28, p.H - 0.14, S.ceilRear, Wh - 0.28, p.H - 0.11, p.L / 2 - p.wsT - 0.05, { c: [0.75, 0.73, 0.68] });
  // ルームミラー・サンバイザー（寸法は車種 spec。フロントガラス面の内側に収まることを各車の実測で確認済み）
  const MR = S.mirror;
  interior.box(-0.11, p.H + MR.y[0], MR.z[0], 0.11, p.H + MR.y[1], MR.z[1], { c: [0.1, 0.1, 0.1] });
  interior.beam([0, p.H + MR.beam[0][0], MR.beam[0][1]], [0, p.H + MR.beam[1][0], MR.beam[1][1]], 0.012, { c: [0.12, 0.12, 0.12] }); // ミラーの支柱（天井から）
  for (const sx of [-1, 1]) { interior.box(sx > 0 ? 0.06 : -0.45, p.H + MR.visorY[0], MR.visorZ[0], sx > 0 ? 0.45 : -0.06, p.H + MR.visorY[1], MR.visorZ[1], { c: [0.72, 0.7, 0.65] }); interior.beam([sx * 0.08, p.H - 0.11, MR.visorBeamZ], [sx * 0.08, p.H - 0.148, MR.visorBeamZ], 0.008, { c: [0.3, 0.3, 0.3] }); } // サンバイザー（天井に付く）
  interior.box(-0.1, p.H + MR.glassY[0], MR.glassZ, 0.1, p.H + MR.glassY[1], MR.glassZ + 0.002, { c: [0.6, 0.7, 0.8], mat: 5 });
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
  const meterGlow = new GB(); meterGlow.quadN([dx - 0.07, belt + S.glowY[0], zD - 0.653], [dx + 0.07, belt + S.glowY[0], zD - 0.653], [dx + 0.07, belt + S.glowY[1], zD - 0.653], [dx - 0.07, belt + S.glowY[1], zD - 0.653], [0, 0, -1], { c: [0.2, 1, 0.45], mat: 8 }); // エコ運転中のグリーン照明
  return { p, body, glass, interior, wheel: wheelG, wheelR, steer, needle, driverX: dx, eye: S.eye.slice(), wheelPos: S.wheelPos, steerPos: S.steerPos.slice(), meterGlow, meterPos: [dx, belt + S.meterPosY, zD - 0.656], pt: def.pt || 'gas' }; // pt: パワートレイン種別 'gas'|'hv'|'ev'（走行音の切替用。未指定は通常）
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

// ===== 専用モデル共通道具 PRO（2026-12-11 基準試作。ミライース専用部 buildMira の方式を一般化した新規コード。ミライース側は一切変更しない） =====
// 使い方（次の車種を足す手順は work-shots/cars-opus-20261211/pilot-1.md）：
//  PRO['車種名'] = { gen, zf, zr, tireR, tireW, track, sec: [[z, hw, yb, belt, top, wtop, k], ...], section(row) → 半断面の点列,
//    band(b, zm, f) → 'paint'|'glass'|'black'|'under'|'frame'|'dark'（b は断面の辺番号、f は辺の中の位置 0..1）,
//    lod2: [LOD2 で使う断面点の番号], bowF/bowR（平面視の前後端の反り）, arch: { r, lip }, wheel: {...}, plateF, plateR, build(K) }
//  断面表・断面関数・帯・前後面の部品データは車種専用に書く。カテゴリ共通の箱に小物を貼る方式（STYLES）は使わない。
//  k：0=LOD0のみ、1=LOD0/1、2=全LOD で使う断面。buildHull は PRO にある車種をここへ回す（G の形・影・ナンバー・ライトの mat は従来互換）。
const PRO = {};
export const proModel = name => PRO[name];
const proClamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 断面表の補間（Catmull-Rom。z は線形、半幅は隣の最大を超えない）。間隔に応じて分割数を決める
function proRows(D, lod) {
  const T = lod === 2 ? D.sec.filter(r => r[6] >= 2) : lod === 1 ? D.sec.filter(r => r[6] >= 1) : D.sec;
  const g = k => T[Math.max(0, Math.min(T.length - 1, k))], step = lod === 0 ? (D.step0 || 0.1) : 9;
  const lerp = (i, t) => { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), t2 = t * t, t3 = t2 * t;
    return b.map((_, j) => j === 0 ? b[0] + (c[0] - b[0]) * t : j === 6 ? 0 : j === 1 ? Math.min(Math.max(b[1], c[1]), 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3))
      : 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)); };
  const sub = lod === 0 ? P => proSubP(P, D.bulge ?? 0.03) : P => P, use = lod === 2 && D.lod2 ? D.lod2 : null;
  const mk = m => { let P = D.section(m), idx = P.map((_, i) => i); if (use) { P = use.map(i => P[i]); idx = use.slice(); } const Q = sub(P); return { z: m[0], P: Q, bi: lod === 0 ? Q.map((_, i) => idx[i >> 1]) : idx, sub: lod === 0 }; };
  const rows = [];
  for (let i = 0; i < T.length - 1; i++) { const n = Math.max(1, Math.ceil((T[i + 1][0] - T[i][0]) / step - 1e-6)); for (let q = 0; q < n; q++) rows.push(mk(q ? lerp(i, q / n) : T[i])); }
  rows.push(mk(T[T.length - 1]));
  return rows;
}
// 断面の各辺を中点で2分割し、外側へ少し膨らませる（角の丸み）
function proSubP(P, k) {
  const o = [P[0]];
  for (let i = 0; i < P.length - 1; i++) { const A = P[i], B = P[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); const b = (i === 0 || i === P.length - 2) ? 0 : l * k; o.push([(A[0] + B[0]) / 2 + (l ? dy / l : 0) * b, (A[1] + B[1]) / 2 - (l ? dx / l : 0) * b], B); }
  return o;
}
// 平面視の反り：前端（z>zF0）・後端（z<zR0）で中央が張り出し両端が後退する（z の順序は崩れない）
function proWarp(D, Lh, Wh) {
  const bf = D.bowF || 0, br = D.bowR || 0, f0 = D.bowFz ?? Lh - 0.3, r0 = D.bowRz ?? -Lh + 0.3;
  const rf = z => { const k = proClamp((z - f0) / (Lh - f0), 0, 1); return k * k * (3 - 2 * k); }, rr = z => { const k = proClamp((r0 - z) / (r0 + Lh), 0, 1); return k * k * (3 - 2 * k); };
  const off = (x, z) => { const q = (x / Wh) * (x / Wh); return -bf * q * rf(z) + br * q * rr(z); };
  const zA = r0 + br + 1e-3, zB = f0 - bf - 1e-3;
  return { w: (x, z) => z + off(x, z), inv: (x, zw) => { if (zw > zA && zw < zB) return zw; let z = zw; for (let k = 0; k < 6; k++) z = zw - off(x, z); return z; } };
}
// 頂点ごとの色つき三角形（hint で外向き）
function proTri(gb, p0, p1, p2, o0, o1, o2, hint) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) return; nx /= l; ny /= l; nz /= l;
  if (nx * ((p0[0] + p1[0] + p2[0]) / 3 - hint[0]) + ny * ((p0[1] + p1[1] + p2[1]) / 3 - hint[1]) + nz * ((p0[2] + p1[2] + p2[2]) / 3 - hint[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; [p1, p2] = [p2, p1]; [o1, o2] = [o2, o1]; }
  const n = [nx, ny, nz];
  for (const [p, o] of [[p0, o0], [p1, o1], [p2, o2]]) gb.vert(p, n, o.c, [0, 0], o.mat || 0, o.lay ?? 0);
}
// 外板のロフト（断面列 → 三角形）。ホイールアーチは外板を実際に切り欠く（切り口の頂点を円へ寄せ、内側の三角形を捨てる）
function proLoft(gb, D, rows, M, lod, W, Wh, cut) {
  const hy = D.hintY ?? 0.75;
  for (let r = 0; r < rows.length - 1; r++) {
    const R0 = rows[r], R1 = rows[r + 1], z0 = R0.z, z1 = R1.z, zm = (z0 + z1) / 2, A = R0.P, B = R1.P, hint = [0, hy, zm], n = A.length;
    for (let sb = 0; sb < n - 1; sb++) {
      const b = R0.bi[sb], f = R0.sub ? (sb & 1) * 0.5 + 0.25 : 0.5, key = D.band(b, zm, f), mo = M[key] || M.paint;
      const Q = [[A[sb], z0], [A[sb + 1], z0], [B[sb + 1], z1], [B[sb], z1]];
      for (const s of [1, -1]) {
        const V = Q.map(([q, z]) => { let zz = z; const x = q[0]; if (cut && x >= Wh * 0.84) for (const c of cut) { const dy = q[1] - c.y; if (dy < c.r && (z - c.z) ** 2 + dy * dy < c.r * c.r) zz = c.z + (z >= c.z ? 1 : -1) * Math.sqrt(c.r * c.r - dy * dy); } return [s * x, q[1], W.w(s * x, zz)]; });
        const O = V.map(v => typeof mo === 'function' ? mo(v) : mo);
        for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
          if (cut) {             if (Math.min(Q[i][0][0], Q[j][0][0], Q[k][0][0]) >= Wh * 0.84 && cut.some(c => [i, j, k].every(v => (Q[v][1] - c.z) ** 2 + (Q[v][0][1] - c.y) ** 2 < c.r * c.r - 1e-9))) continue; } // 3頂点とも円の内側＝切り欠きの中
          proTri(gb, V[i], V[j], V[k], O[i], O[j], O[k], hint);
        }
      }
    }
  }
  // 前後端のふた（断面の輪郭から中心への扇。反りに沿わせる）
  for (const [R, sg] of [[rows[0], -1], [rows[rows.length - 1], 1]]) {
    const P = R.P, z = R.z, cy = (P[0][1] + P[P.length - 1][1]) / 2, c = [0, cy, W.w(0, z)], hint = [0, cy, z - sg];
    for (let i = 0; i < P.length - 1; i++) for (const s of [1, -1]) { const a = [s * P[i][0], P[i][1], W.w(s * P[i][0], z)], b = [s * P[i + 1][0], P[i + 1][1], W.w(s * P[i + 1][0], z)]; const o = M.paint; proTri(gb, c, a, b, o, o, o, hint); }
  }
}
// 描いた外板への問い合わせ（ミライースの miraSurface を一般化：反り W を考慮）
function proSurface(rows, W) {
  const RN = rows.length, zMin = rows[0].z, zMax = rows[RN - 1].z;
  const at = z => { let lo = 0, hi = RN - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].z <= z) lo = m; else hi = m; }
    const A = rows[lo].P, B = rows[hi].P, t = proClamp((z - rows[lo].z) / ((rows[hi].z - rows[lo].z) || 1), 0, 1); return A.map((a, i) => [a[0] + (B[i][0] - a[0]) * t, a[1] + (B[i][1] - a[1]) * t]); };
  const inside = (x, y, zw) => { const z = W.inv(x, zw); if (z < zMin || z > zMax) return false;
    let lo = 0, hi = RN - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].z <= z) lo = m; else hi = m; }
    const A = rows[lo].P, B = rows[hi].P, t = proClamp((z - rows[lo].z) / ((rows[hi].z - rows[lo].z) || 1), 0, 1), n = A.length, ax = Math.abs(x); let c = false;
    let xj = A[n - 1][0] + (B[n - 1][0] - A[n - 1][0]) * t, yj = A[n - 1][1] + (B[n - 1][1] - A[n - 1][1]) * t;
    for (let i = 0; i < n; i++) { const xi = A[i][0] + (B[i][0] - A[i][0]) * t, yi = A[i][1] + (B[i][1] - A[i][1]) * t; if ((yi > y) !== (yj > y) && ax < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; xj = xi; yj = yi; } return c; };
  const ray = (x, y, from, dir) => { let out = from, z = from; while (!inside(x, y, z)) { out = z; z += dir * 0.012; if (Math.abs(z - from) > 1.2) return null; } for (let k = 0; k < 14; k++) { const m = (out + z) / 2; if (inside(x, y, m)) z = m; else out = m; } return out; };
  return { inside, at, zMin, zMax,
    frontZ: (x, y) => ray(x, y, zMax + 0.08, -1) ?? zMax, rearZ: (x, y) => ray(x, y, zMin - 0.08, 1) ?? zMin,
    sideX: (y, z) => { const P = at(z); let x = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[1] - y) * (b[1] - y) <= 0) x = Math.max(x, Math.abs(b[1] - a[1]) < 1e-6 ? Math.max(a[0], b[0]) : a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return x; },
    topY: (x, z) => { const P = at(z), ax = Math.abs(x); let y = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[0] - ax) * (b[0] - ax) <= 0 && Math.abs(b[0] - a[0]) > 1e-6) y = Math.max(y, a[1] + (b[1] - a[1]) * (ax - a[0]) / (b[0] - a[0])); } return y; } };
}
// 回り込み写像（miraWrap の一般化）：高さ y ごとに軸 (AX, y, AZ) から水平に扇状のレイを出し、外板を抜ける点を弧長 u で引く表
function proWrap(inside, AX, AZ, dir, Y0, NY, DY = 0.01, lod = 0, T0 = -0.6) {
  const NT = lod ? 44 : 110, DT = lod ? 0.0475 : 0.019; if (lod) { NY = Math.ceil((NY - 1) / 2) + 1; DY *= 2; }
  const tab = [];
  for (let iy = 0; iy < NY; iy++) {
    const y = Y0 + iy * DY, row = []; let u = 0, prev = null;
    for (let it = 0; it < NT; it++) {
      const th = T0 + it * DT, dx = Math.sin(th), dz = dir * Math.cos(th); let a = 0, b = 0.03;
      while (b < 1.4 && inside(AX + dx * b, y, AZ + dz * b)) { a = b; b += 0.03; }
      for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (inside(AX + dx * m, y, AZ + dz * m)) a = m; else b = m; }
      const p = [AX + dx * a, y, AZ + dz * a]; u = prev ? u + Math.hypot(p[0] - prev[0], p[2] - prev[2]) : p[0]; prev = p; row.push([u, p]);
    }
    tab.push(row);
  }
  const rowAt = (row, u) => { let lo = 0, hi = row.length - 1; if (u <= row[0][0]) hi = 1; else if (u >= row[hi][0]) lo = hi - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (row[m][0] <= u) lo = m; else hi = m; }
    const A = row[lo], B = row[hi], t = (u - A[0]) / ((B[0] - A[0]) || 1); return [A[1][0] + (B[1][0] - A[1][0]) * t, A[1][2] + (B[1][2] - A[1][2]) * t]; };
  const S = (u, y) => { const f = proClamp((y - Y0) / DY, 0, NY - 1.001), i = Math.floor(f), t = f - i, a = rowAt(tab[i], u), b = rowAt(tab[i + 1], u); return [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]; };
  const N = (u, y) => { const e = 0.005, a = S(u + e, y), b = S(u - e, y), c = S(u, y + e), d = S(u, y - e), pu = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], py = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [pu[1] * py[2] - pu[2] * py[1], pu[2] * py[0] - pu[0] * py[2], pu[0] * py[1] - pu[1] * py[0]]; const p = S(u, y); if (n[0] * (p[0] - AX) + n[2] * (p[2] - AZ) < 0) n = n.map(v => -v); const l = Math.hypot(...n) || 1; return n.map(v => v / l); };
  return { S, N };
}
// 灯火（buildMiraHeadlights の一般化）：(u, y) の輪郭 HP（角丸 HR）を回り込み写像 Wr で外板に載せ、
//  外板の内側から立ち上がるハウジング（スカート）→ ベゼル → 同心リングのドーム状レンズ → 内部部品（丸素子・区画・帯）。
//  L: { HP, HR, bez, bezIn, lens(t)→色, mat, dome:[縁, 中央の追加], discs:[{u,y,ru,ry,lift,cIn,cOut,mat,n}], zones:[{poly,c,mat,lift}], lines:[{pts,w,c,mat,lift}] }
function proLamp(gb, Wr, sg, L, lod) {
  const HP = L.HP, NH = HP.length, HR = L.HR || HP.map(() => 0.02), HK = lod ? 2 : 4;
  const hE = HP.map((p, i) => { const q = HP[(i + 1) % NH], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], l }; });
  const hM = hE.map(e => Math.max(lod ? 0 : 1, Math.round(e.l / ((L.seg || 0.014) * (lod ? 4 : 1)))));
  const shape = d => { const P = HP.map((v, i) => { const a = hE[(i - 1 + NH) % NH].d, b = hE[i].d, na = [-a[1], a[0]], nb = [-b[1], b[0]], k = d / (1 + na[0] * nb[0] + na[1] * nb[1]); return [v[0] + (na[0] + nb[0]) * k, v[1] + (na[1] + nb[1]) * k]; });
    const T = P.map((v, i) => { const a = hE[(i - 1 + NH) % NH], b = hE[i], cr = a.d[0] * b.d[1] - a.d[1] * b.d[0], r = cr > 0 ? Math.max(HR[i] - d, 0.0015) : HR[i] + d, th = Math.acos(proClamp(a.d[0] * b.d[0] + a.d[1] * b.d[1], -1, 1)), t = Math.min(r * Math.tan(th / 2), 0.45 * a.l, 0.45 * b.l); return [[v[0] - a.d[0] * t, v[1] - a.d[1] * t], v, [v[0] + b.d[0] * t, v[1] + b.d[1] * t]]; });
    const o = []; for (let i = 0; i < NH; i++) { const [t1, v, t2] = T[i]; for (let k = 0; k < HK; k++) { const s = k / (HK - 1), w = 1 - s; o.push([w * w * t1[0] + 2 * w * s * v[0] + s * s * t2[0], w * w * t1[1] + 2 * w * s * v[1] + s * s * t2[1]]); } const nx = T[(i + 1) % NH][0]; for (let j = 1; j <= hM[i]; j++) { const s = j / (hM[i] + 1); o.push([t2[0] + (nx[0] - t2[0]) * s, t2[1] + (nx[1] - t2[1]) * s]); } }
    return o; };
  // 輪郭は内側向き正（CCW）を前提に、向きを揃える
  { let A = 0; for (let i = 0; i < NH; i++) { const p = HP[i], q = HP[(i + 1) % NH]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) return proLamp(gb, Wr, sg, { ...L, HP: [...HP].reverse(), HR: [...HR].reverse() }, lod); }
  const OL = shape(0), IN = shape(L.bezW ?? 0.008), n2 = OL.length;
  const cen = (() => { let A = 0, cx = 0, cy = 0; for (let i = 0; i < NH; i++) { const p = HP[i], q = HP[(i + 1) % NH], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } return [cx / (3 * A), cy / (3 * A)]; })();
  const dm0 = L.dome || [0.005, 0.006], dm = lod ? [dm0[0] + 0.005, dm0[1]] : dm0, dome = t => dm[0] + dm[1] * (1 - t * t);
  const tOf = (u, y) => { const dx = u - cen[0], dy = y - cen[1], r = Math.hypot(dx, dy); if (r < 1e-6) return 0; let best = 1e9;
    for (let i = 0; i < n2; i++) { const A = IN[i], B = IN[(i + 1) % n2], ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue; const s = ((A[0] - cen[0]) * ey - (A[1] - cen[1]) * ex) / den, w = ((A[0] - cen[0]) * dy - (A[1] - cen[1]) * dx) / den; if (s > 0 && w >= -1e-9 && w <= 1 + 1e-9) best = Math.min(best, s); }
    return best > 1e8 ? 1 : Math.min(1, 1 / best); };
  const V = (u, y, off) => { const p = Wr.S(u, y), n = Wr.N(u, y); return { p: [sg * (p[0] + n[0] * off), p[1] + n[1] * off, p[2] + n[2] * off], n: [sg * n[0], n[1], n[2]] }; };
  const T3 = (a, b, c, ca, cb, cc, mat) => { const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; if (fx * (a.n[0] + b.n[0] + c.n[0]) + fy * (a.n[1] + b.n[1] + c.n[1]) + fz * (a.n[2] + b.n[2] + c.n[2]) < 0) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; }
    gb.vert(a.p, a.n, ca, [0, 0], mat, 0); gb.vert(b.p, b.n, cb, [0, 0], mat, 0); gb.vert(c.p, c.n, cc, [0, 0], mat, 0); };
  const strip = (A, B, cA, cB, mat, closed = true) => { for (let i = 0; i < A.length - (closed ? 0 : 1); i++) { const j = (i + 1) % A.length; T3(A[i], A[j], B[j], cA, cA, cB, mat); T3(A[i], B[j], B[i], cA, cB, cB, mat); } };
  const onDome = ([u, y], lift) => V(u, y, dome(tOf(u, y)) + lift);
  const bez = L.bez || [0.09, 0.09, 0.1], mat = L.mat ?? 0, lens = L.lens || (t => { const k = 0.16 - 0.03 * t; return [k, k + 0.01, k + 0.02]; });
  strip(OL.map(([u, y]) => V(u, y, -0.008)), OL.map(([u, y]) => V(u, y, dm[0] - 0.001)), bez, bez, 0); // ハウジングの縁（外板の内側から立ち上げる＝隙間・浮きなし）
  strip(OL.map(([u, y]) => V(u, y, dm[0] - 0.001)), IN.map(([u, y]) => V(u, y, dome(1))), bez, L.bezIn || bez, 0);
  const TS = lod ? [1, 0.5] : [1, 0.75, 0.45, 0.18], ring = t => IN.map(([u, y]) => V(cen[0] + (u - cen[0]) * t, cen[1] + (y - cen[1]) * t, dome(t)));
  for (let r = 0; r < TS.length - 1; r++) strip(ring(TS[r]), ring(TS[r + 1]), lens(TS[r]), lens(TS[r + 1]), mat);
  { const C = V(cen[0], cen[1], dome(0)), R = ring(TS[TS.length - 1]); for (let i = 0; i < n2; i++) T3(C, R[i], R[(i + 1) % n2], lens(0), lens(TS[TS.length - 1]), lens(TS[TS.length - 1]), mat); }
  for (const d of L.discs || []) { if (lod && d.mat !== 2) continue; const n = lod ? 8 : d.n || 18, P = (k, s) => { const a = k / n * Math.PI * 2; return onDome([d.u + Math.cos(a) * d.ru * s, d.y + Math.sin(a) * d.ry * s], d.lift ?? 0.002); };
    const Cc = onDome([d.u, d.y], d.lift ?? 0.002), mix = s => d.cIn.map((v, j) => v + (d.cOut[j] - v) * s), m = d.mat ?? 0;
    for (let k = 0; k < n; k++) { T3(Cc, P(k, 0.5), P(k + 1, 0.5), d.cIn, mix(0.5), mix(0.5), m); T3(P(k, 0.5), P(k, 1), P(k + 1, 1), mix(0.5), d.cOut, d.cOut, m); T3(P(k, 0.5), P(k + 1, 1), P(k + 1, 0.5), mix(0.5), d.cOut, mix(0.5), m); } }
  for (const z of L.zones || []) { const pl = proDens(z.poly, lod ? 0.035 : 0.01), m = pl.length, c = pl.reduce((q, v) => [q[0] + v[0] / m, q[1] + v[1] / m], [0, 0]), lf = z.lift ?? 0.0025, mt = typeof z.mat === 'function' ? z.mat(sg) : z.mat ?? 0;
    const rg = s => pl.map(([u, y]) => onDome([c[0] + (u - c[0]) * s, c[1] + (y - c[1]) * s], lf)), R1 = rg(1), R2 = rg(0.55), Cc = onDome(c, lf);
    strip(R1, R2, z.c, z.c2 || z.c, mt); for (let i = 0; i < m; i++) T3(Cc, R2[i], R2[(i + 1) % m], z.c2 || z.c, z.c2 || z.c, z.c2 || z.c, mt); }
  if (lod) return;
  for (const ln of L.lines || []) { const P = proDensO(ln.pts, 0.01), w = ln.w / 2, mt = typeof ln.mat === 'function' ? ln.mat(sg) : ln.mat ?? 0;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, lf = ln.lift ?? 0.0018;
      const A0 = onDome([a[0] - nx, a[1] - ny], lf), A1 = onDome([b[0] - nx, b[1] - ny], lf), B0 = onDome([a[0] + nx, a[1] + ny], lf), B1 = onDome([b[0] + nx, b[1] + ny], lf); T3(A0, A1, B1, ln.c, ln.c, ln.c, mt); T3(A0, B1, B0, ln.c, ln.c, ln.c, mt); } }
}
// ホイールハウス（外板の切り欠きの奥）：アーチの円に沿う暗い筒＋奥の壁＋外板から少し張り出すアーチの縁（リップ）
function proArch(gb, S, zc, yc, ra, s, lod, Wh, o) {
  const N = lod === 0 ? 22 : lod === 1 ? 10 : 6, yMin = o.yMin ?? 0.16, a0 = Math.asin(proClamp((yMin - yc) / ra, -1, 1)), dark = o.dark || { c: [0.035, 0.035, 0.04] }, xin = o.xin ?? Wh - 0.24;
  const sx = (y, z) => Math.min(S.sideX(y, z), Wh) - 0.004, ang = i => a0 + (Math.PI - 2 * a0) * i / N, P = (a, r) => [zc + Math.cos(a) * r, yc + Math.sin(a) * r];
  for (let i = 0; i < N; i++) { const [za, ya] = P(ang(i), ra), [zb, yb] = P(ang(i + 1), ra);
    const A = [s * sx(ya, za), ya, za], B = [s * sx(yb, zb), yb, zb], A2 = [s * xin, ya, za], B2 = [s * xin, yb, zb];
    proTri(gb, A, B, B2, dark, dark, dark, [s * (xin + 0.1), yc, zc]); proTri(gb, A, B2, A2, dark, dark, dark, [s * (xin + 0.1), yc, zc]); // 筒（内向き）
    if (lod < 2) { const c = [s * xin, yc, zc]; proTri(gb, c, A2, B2, dark, dark, dark, [s * (xin - 1), yc, zc]); } }
  if (lod < 2 && o.lip) { // リップ：切り口の円に沿って、外板の表面から張り出す帯（断面は外へ丸い）
    const lw = o.lip.w || 0.03, lo = o.lip.o || 0.008, M = o.lip.m;
    for (let i = 0; i < N; i++) { const Q = [[ang(i), ra - 0.002], [ang(i + 1), ra - 0.002], [ang(i + 1), ra + lw], [ang(i), ra + lw]].map(([a, r]) => { const [z, y] = P(a, r); return [s * (sx(y, z) + 0.004 + lo * (r < ra ? 1 : 0.15)), y, z]; });
      gb.quadN(Q[0], Q[1], Q[2], Q[3], [s, 0, 0], M); }
  }
}
// タイヤ（丸いショルダーの回転体）＋ホイール（ディスク面の皿形状＋スポーク/穴＋センター）。x はタイヤ中心、s は外側の向き
function proWheel(gb, x, y, z, r, w, s, lod, Wd) {
  const seg = lod === 0 ? 28 : lod === 1 ? 12 : 8, tire = { c: [0.055, 0.055, 0.06] }, side = { c: [0.075, 0.075, 0.08] }, rim = Wd.rim || 0.64 * r;
  const prof = lod ? [[rim, -w / 2], [r, -w / 2], [r, w / 2], [rim, w / 2]] : [[rim, -w / 2 + 0.006], [r - 0.035, -w / 2], [r - 0.012, -w / 2 + 0.01], [r, -w / 2 + 0.03], [r, w / 2 - 0.03], [r - 0.012, w / 2 - 0.01], [r - 0.035, w / 2], [rim, w / 2 - 0.006]];
  const pt = (a, [rr, xx]) => [x + s * xx, y + Math.cos(a) * rr, z + Math.sin(a) * rr];
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    for (let j = 0; j < prof.length - 1; j++) { const o = j === 0 || j === prof.length - 2 ? side : tire, h = [x + s * (prof[j][1] + prof[j + 1][1]) / 2 * 0.5, y, z]; const A = pt(a0, prof[j]), B = pt(a1, prof[j]), C = pt(a1, prof[j + 1]), Dd = pt(a0, prof[j + 1]); proTri(gb, A, B, C, o, o, o, h); proTri(gb, A, C, Dd, o, o, o, h); } }
  const fx = x + s * (w / 2 - 0.006), disc = (rr, dx, o, n = seg) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; proTri(gb, [fx + s * dx, y, z], [fx + s * dx, y + Math.cos(a0) * rr, z + Math.sin(a0) * rr], [fx + s * dx, y + Math.cos(a1) * rr, z + Math.sin(a1) * rr], o, o, o, [fx - s, y, z]); } };
  const cone = (r0, d0, r1, d1, o, n = seg) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, A = [fx + s * d0, y + Math.cos(a0) * r0, z + Math.sin(a0) * r0], B = [fx + s * d0, y + Math.cos(a1) * r0, z + Math.sin(a1) * r0], C = [fx + s * d1, y + Math.cos(a1) * r1, z + Math.sin(a1) * r1], Dd = [fx + s * d1, y + Math.cos(a0) * r1, z + Math.sin(a0) * r1]; proTri(gb, A, B, C, o, o, o, [fx - s, y, z]); proTri(gb, A, C, Dd, o, o, o, [fx - s, y, z]); } };
  const met = { c: Wd.col || [0.74, 0.75, 0.77] }, dk = { c: [0.07, 0.07, 0.08] };
  if (lod) { disc(rim, -0.01, met, seg); if (lod === 1) disc(rim * 0.62, -0.006, dk, seg); return; }
  cone(rim, -0.002, rim * 0.93, -0.016, met); // リム（外周の段）
  disc(rim * 0.93, -0.03, dk); // 奥（スポークの間から見える暗部）
  const n = Wd.n || 8, sw = Wd.sw || 0.3; // スポーク：中心から外周へ、少し皿状に奥へ
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, da = Math.PI / n * sw, Q = (aa, rr, d) => [fx + s * d, y + Math.cos(aa) * rr, z + Math.sin(aa) * rr];
    const r0 = rim * 0.3, r1 = rim * 0.92, A = Q(a - da * 1.4, r0, -0.006), B = Q(a + da * 1.4, r0, -0.006), C = Q(a + da, r1, -0.016), Dd = Q(a - da, r1, -0.016); proTri(gb, A, B, C, met, met, met, [fx - s, y, z]); proTri(gb, A, C, Dd, met, met, met, [fx - s, y, z]); }
  if (Wd.cover) cone(rim * 0.93, -0.016, rim * 0.78, -0.012, met); // フルホイールキャップの外周リング
  cone(rim * 0.32, -0.006, rim * 0.18, -0.001, met, 12); disc(rim * 0.18, -0.001, { c: Wd.cap || [0.55, 0.56, 0.58] }, 12);
}
const proDensO = (P, d) => { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
const proDens = (P, d) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); return o; };
// 楕円体（超楕円体）の部品：ミラー・スポイラー端などの丸い塊。e<1 で角ばる
function proBlob(gb, c, ax, ay, az, o, nu = 12, nv = 8, e = 0.6, clip) {
  const sp = (t, p) => Math.sign(t) * Math.pow(Math.abs(t), p), P = (u, v) => { const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v); return [c[0] + ax * sp(cv, e) * sp(cu, e), c[1] + ay * sp(sv, e), c[2] + az * sp(cv, e) * sp(su, e)]; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = i / nu * Math.PI * 2, u1 = (i + 1) / nu * Math.PI * 2, v0 = -Math.PI / 2 + j / nv * Math.PI, v1 = -Math.PI / 2 + (j + 1) / nv * Math.PI;
    const A = P(u0, v0), B = P(u1, v0), C = P(u1, v1), Dd = P(u0, v1), oo = clip ? clip(A, B, C, Dd) : o; if (!oo) continue; proTri(gb, A, B, C, oo, oo, oo, c); proTri(gb, A, C, Dd, oo, oo, oo, c); }
}
// 専用モデルの生成（buildHull から呼ばれる）。戻り値は従来の G 互換の要点
function buildPro(p, gb, opt, D) {
  const lod = opt.lod || 0, Lh = p.L / 2, Wh = p.W / 2;
  const paint = opt.paint ? { c: opt.paint, mat: 0 } : { c: [1, 1, 1], mat: 1 };
  const shade = k => ({ c: paint.c.map(v => v * k), mat: paint.mat });
  const gl = D.glass || [[0.085, 0.1, 0.125], [0.2, 0.24, 0.3]];
  const M = { paint, under: { c: [0.07, 0.07, 0.08] }, black: { c: [0.045, 0.045, 0.05] }, frame: { c: [0.07, 0.072, 0.08] }, dark: { c: [0.025, 0.025, 0.03] }, resin: { c: [0.11, 0.11, 0.12] },
    glass: v => { const t = proClamp((v[1] - (D.glassY0 || 1)) / (D.glassY1 - (D.glassY0 || 1) || 0.6), 0, 1); return { c: gl[0].map((a, i) => a + (gl[1][i] - a) * t) }; } };
  if (D.mats) Object.assign(M, D.mats); // 車種固有の固定色パーツ（ツートンの屋根など。塗装色の tint は受けない）
  const W = proWarp(D, Lh, Wh), rows = proRows(D, lod), i0 = gb.a.length;
  const cut = lod < 2 ? [D.zf, D.zr].map(z => ({ z, y: D.tireR, r: D.arch.r })) : null;
  proLoft(gb, D, rows, M, lod, W, Wh, cut);
  if (lod < 2) smoothNormals(gb, i0, gb.a.length, D.smooth ?? 0.88);
  const S = proSurface(rows, W), pk = gb.patchK; gb.patchK = lod === 0 ? (D.patchK ?? 1.6) : lod === 1 ? 5 : 4;
  const onF = d => (x, y) => [x, y, S.frontZ(x, y) + d], onR = d => (x, y) => [x, y, S.rearZ(x, y) - d];
  const onS = (s, d) => (z, y) => [s * (S.sideX(y, z) + d), y, z], onT = d => (x, z) => [x, S.topY(x, W.inv(x, z)) + d, z];
  const K = { gb, p, D, lod, S, M, W, Lh, Wh, paint, shade, onF, onR, onS, onT, opt,
    FP: (poly, d, o, maxL) => surfPatch(gb, poly, onF(d), o, [0, 0.7, 0], maxL), RP: (poly, d, o, maxL) => surfPatch(gb, poly, onR(d), o, [0, 0.7, 0], maxL),
    SP: (s, poly, d, o, maxL = 0.07) => surfPatch(gb, poly, onS(s, d), o, [0, 0.7, 0], maxL), TP: (poly, d, o, maxL) => surfPatch(gb, poly, onT(d), o, [0, 0.3, 0], maxL),
    FL: (pts, w, d, o) => ribbon(gb, pts, w, onF(d), o, [0, 0.7, 0]), RL: (pts, w, d, o) => ribbon(gb, pts, w, onR(d), o, [0, 0.7, 0]), SL: (s, pts, w, d, o) => ribbon(gb, pts, w, onS(s, d), o, [0, 0.7, 0]),
    both: f => { for (const s of [1, -1]) f(s, pts => pts.map(([x, y]) => [s * x, y])); } };
  D.build(K);
  for (const z of [D.zf, D.zr]) for (const s of [1, -1]) {
    if (lod < 2) proArch(gb, S, z, D.tireR, D.arch.r, s, lod, Wh, { lip: D.arch.lip && { ...D.arch.lip, m: D.arch.lip.m === 'paint' ? shade(D.arch.lip.k || 0.92) : M[D.arch.lip.m] || M.black } });
    else { const sx = Wh + 0.002, ra = D.arch.r, n = 6; for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n; gb.tri([s * sx, D.tireR, z], [s * sx, D.tireR + Math.sin(a0) * ra, z + Math.cos(a0) * ra], [s * sx, D.tireR + Math.sin(a1) * ra, z + Math.cos(a1) * ra], M.dark, [0, 0], [0, 0], [0, 0], [0, D.tireR, z]); } }
    proWheel(gb, s * D.track / 2, D.tireR, z, D.tireR, D.tireW, s, lod, D.wheel);
  }
  // ナンバー（共有メッシュは mat 19＝描画時に車両ごとの番号。焼き込み駐車車両は plateUV でアトラスを直接参照）
  const pu = opt.plateUV, PO = { c: [1, 1, 1], mat: pu ? 0 : 19, lay: pu ? pu[2] : (p.plate === 'k' ? L.PLATE_K : L.PLATE_W) };
  const puv = flip => { const b = flip ? [[1, 1], [0, 1], [0, 0], [1, 0]] : [[0, 1], [1, 1], [1, 0], [0, 0]]; return pu ? b.map(([u, v]) => [pu[0] + u * 0.5, pu[1] + v * 0.25]) : b; };
  for (const fr of [1, -1]) { const y0 = fr > 0 ? D.plateF : D.plateR, y1 = y0 + 0.165, w = 0.165; let z = null;
    for (const x of [-w, 0, w]) for (let k = 0; k <= 4; k++) { const v = fr > 0 ? S.frontZ(x, y0 + (y1 - y0) * k / 4) : S.rearZ(x, y0 + (y1 - y0) * k / 4); z = z == null ? v : fr > 0 ? Math.max(z, v) : Math.min(z, v); }
    z += fr * 0.012; gb.quadN([-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z], [0, 0, fr], PO, puv(fr < 0));
    if (lod === 0) gb.box(-w + 0.006, y0 + 0.006, Math.min(z - fr * 0.03, z - fr * 0.002), w - 0.006, y1 - 0.006, Math.max(z - fr * 0.03, z - fr * 0.002), { c: [0.1, 0.1, 0.11] }); }
  gb.flat(-Wh + 0.1, -Lh + 0.2, Wh - 0.1, Lh - 0.2, 0.05, { c: [0.05, 0.05, 0.055], mat: 5 }); // 床下の暗がり（従来と同じ）
  gb.patchK = pk;
  return { pro: true, Lh, Wh, H: p.H, belt: p.belt, hood: p.hood, yb: D.sec[0][2], zf: D.zf, zr: D.zr, axles: [D.zf, D.zr], r: D.tireR, rows: rows.length };
}

// ---- ホンダ N-BOX（JF5/JF6 3代目・2023年〜、標準系）専用モデル。L3.395 W1.475 H1.79、wb は実寸 2.52（描画位置のみ。DEFS は不変） ----
//  直立した箱だが角を大きく丸めた造形：短いボンネット、ほぼ直立の前後面、平らで広い側面、低いベルトラインと大きなガラス面積。
//  断面：床 → サイドシル（内へ絞る）→ ドア下部（プレスラインで面が折れる）→ 平らな側面 → ショルダー → ベルトの段 → 側面ガラス（わずかなタンブルホーム）
//        → ルーフレール（Aピラー）→ ルーフ肩の丸み → ほぼ平らなルーフ（中央 1.2cm のクラウン）。ボンネット断面はフェンダーの稜からクラウンのある面へ。
function nboxSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.045), s = proClamp((tb - 0.055 - yb) / 0.755, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.972, x11 = x10 - (wtop - tb) * 0.075;
  const y12 = Math.max(wtop + 0.006, top - (0.035 + 0.012 * g)), x12 = hw * 0.95 + (x11 - 0.012 - hw * 0.95) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.007 - 0.006 * g), x13 = hw * (0.70 + 0.13 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.962, Y(0.235)], [hw * 0.983, Y(0.32)], [hw * 0.991, Y(0.39)], [hw, Y(0.47)], [hw, Y(0.54)], [hw, Y(0.60)], [hw * 0.999, Y(0.68)],
    [hw * 0.993, tb - 0.05 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
// 側面ガラス（辺10）の区画：前三角窓｜仕切り｜前ドア｜Bピラー（黒）｜スライドドア｜Cピラー（ボディ色）｜リアクォーター｜Dピラー
const NBOX_WIN = [[1.10, 'paint'], [0.968, 'glass'], [0.945, 'black'], [-0.10, 'glass'], [-0.19, 'black'], [-0.965, 'glass'], [-1.085, 'paint'], [-1.55, 'glass']];
function nboxBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > 0.40 && zm < 1.10; // フロントガラスの断面
  if (b === 10) { for (const [z, k] of NBOX_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws ? 'black' : 'paint'; // Aピラーは黒（ガラスとつながって見える3代目の窓まわり）
  if (b === 12) return ws ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws ? 'glass' : 'paint';
}
PRO['N-BOX'] = { gen: 'ホンダ JF5/JF6（3代目・2023年〜、標準系）', wb: 2.52, zf: 1.2075, zr: -1.3125, tireR: 0.279, tireW: 0.155, track: 1.307,
  bowF: 0.06, bowFz: 1.35, bowR: 0.03, bowRz: -1.45, step0: 0.11, bulge: 0.028, glassY0: 1.0, glassY1: 1.72,
  sec: [
    [-1.6975, 0.640, 0.300, 0.96, 1.590, 1.50, 2], [-1.6955, 0.680, 0.258, 1.00, 1.672, 1.60, 1], [-1.690, 0.708, 0.230, 1.02, 1.722, 1.65, 2],
    [-1.676, 0.726, 0.208, 1.03, 1.755, 1.68, 0], [-1.650, 0.734, 0.196, 1.03, 1.775, 1.69, 1], [-1.600, 0.737, 0.190, 1.03, 1.785, 1.70, 2],
    [-1.45, 0.7375, 0.19, 1.029, 1.789, 1.705, 0], [-1.20, 0.7375, 0.19, 1.026, 1.79, 1.705, 2], [-0.85, 0.7375, 0.19, 1.022, 1.79, 1.705, 2],
    [-0.45, 0.7375, 0.19, 1.018, 1.79, 1.705, 2], [-0.05, 0.7375, 0.19, 1.014, 1.789, 1.705, 1], [0.28, 0.7375, 0.19, 1.012, 1.778, 1.703, 2],
    [0.40, 0.7375, 0.19, 1.011, 1.745, 1.670, 1], [0.575, 0.7375, 0.19, 1.010, 1.591, 1.516, 0], [0.75, 0.7375, 0.19, 1.008, 1.437, 1.362, 2],
    [0.925, 0.7375, 0.19, 1.005, 1.284, 1.209, 0], [1.10, 0.7375, 0.19, 1.0, 1.13, 1.055, 2], [1.16, 0.7375, 0.19, 1.0, 1.10, 1.0, 1],
    [1.30, 0.7375, 0.19, 1.0, 1.078, 1.0, 2], [1.40, 0.737, 0.192, 0.995, 1.050, 0.995, 1], [1.54, 0.734, 0.196, 0.985, 1.032, 0.985, 2],
    [1.615, 0.726, 0.202, 0.965, 1.010, 0.965, 0], [1.655, 0.712, 0.212, 0.930, 0.978, 0.930, 1], [1.680, 0.692, 0.226, 0.870, 0.915, 0.870, 0],
    [1.692, 0.668, 0.243, 0.780, 0.825, 0.780, 2], [1.6975, 0.628, 0.27, 0.620, 0.665, 0.620, 2]],
  section: nboxSection, band: nboxBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.33, lip: { w: 0.028, o: 0.006, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.178, n: 8, sw: 0.34, cover: 1, col: [0.77, 0.78, 0.8], cap: [0.5, 0.51, 0.53] },
  plateF: 0.445, plateR: 0.60,
  build: buildNboxParts };
function buildNboxParts(K, cu) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K;
  const rr = (x0, y0, x1, y1, r, n = 4) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.16 + 0.05 * (1 - t), 0.17 + 0.05 * (1 - t), 0.19 + 0.05 * (1 - t)];
  // ===== フロント =====
  if (cu) nboxCuFront(K, rr); else if (lod < 2) {
    const HW = proWrap(S.inside, 0.28, 1.35, 1, 0.76, 23, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, { // 横長の角丸ヘッドライト（車幅いっぱい・角を回り込む）
      HP: [[0.32, 0.83], [0.40, 0.778], [0.66, 0.782], [0.785, 0.83], [0.80, 0.92], [0.64, 0.968], [0.38, 0.962], [0.315, 0.91]],
      HR: [0.03, 0.05, 0.05, 0.04, 0.045, 0.06, 0.04, 0.03], bez: [0.07, 0.07, 0.08], bezIn: [0.13, 0.135, 0.145], lens, mat: 2, dome: [0.005, 0.007], seg: 0.024,
      discs: [{ u: 0.47, y: 0.872, ru: 0.064, ry: 0.06, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.25, 0.26, 0.28], mat: 0, n: 20 },
        { u: 0.47, y: 0.872, ru: 0.047, ry: 0.045, lift: 0.0025, cIn: [0.95, 0.96, 0.98], cOut: [0.62, 0.64, 0.68], mat: 2, n: 20 },
        { u: 0.598, y: 0.872, ru: 0.035, ry: 0.034, lift: 0.002, cIn: [0.82, 0.84, 0.87], cOut: [0.4, 0.42, 0.45], mat: 2, n: 16 }],
      zones: [{ poly: [[0.678, 0.818], [0.77, 0.842], [0.783, 0.912], [0.688, 0.906]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.39, 0.945], [0.5, 0.952], [0.63, 0.948], [0.74, 0.925]], w: 0.008, c: [0.9, 0.91, 0.93], mat: 2 }] }, lod);
    // ライトの間をつなぐ横バー（黒い艶の帯＋中央にボディ色の細いバー）
    FP([[-0.33, 0.842], [0.33, 0.842], [0.338, 0.918], [-0.338, 0.918]], 0.004, { c: [0.035, 0.035, 0.04] });
    if (lod === 0) FP(rr(-0.335, 0.868, 0.335, 0.889, 0.01), 0.008, shade(1.02));
    // 下部：大きな横長の吸気口（外枠の樹脂 → 奥の暗部 → 上の内壁 → 横桟）
    FP(rr(-0.47, 0.255, 0.47, 0.425, 0.05, 3), 0.003, resin);
    FP(rr(-0.448, 0.27, 0.448, 0.405, 0.04, 3), 0.0045, dark);
    if (lod === 0) { FP([[-0.44, 0.383], [0.44, 0.383], [0.43, 0.403], [-0.43, 0.403]], 0.0055, { c: [0.1, 0.1, 0.11] }); // 開口の天井（奥行きの陰影）
      for (const y of [0.318, 0.352]) FP([[-0.43, y], [0.43, y], [0.43, y + 0.011], [-0.43, y + 0.011]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
    // ナンバーまわりの凹み・バンパーの折れ・コーナーの縦の吸気（エアカーテン風）
    FP(rr(-0.2, 0.43, 0.2, 0.628, 0.02), 0.002, shade(0.86));
    if (lod === 0) { FL([[-0.62, 0.64], [-0.3, 0.655], [0.3, 0.655], [0.62, 0.64]], 0.01, 0.003, shade(1.14)); FL([[-0.6, 0.627], [-0.3, 0.64], [0.3, 0.64], [0.6, 0.627]], 0.008, 0.003, shade(0.8)); }
    both((s, m) => { FP(m(rr(0.52, 0.29, 0.62, 0.43, 0.025)), 0.003, resin); if (lod === 0) FP(m(rr(0.535, 0.305, 0.605, 0.415, 0.02)), 0.0045, dark); });
    FP([[-0.6, 0.272], [0.6, 0.272], [0.62, 0.3], [-0.62, 0.3]], 0.003, resin); // 下端のリップ
    if (lod === 0) { FL([[-0.62, 0.968], [-0.3, 0.98], [0.3, 0.98], [0.62, 0.968]], 0.012, 0.002, shade(1.12)); // ボンネット先端の稜
      // カウル（フロントガラス下端の黒い樹脂）とワイパー2本
      TP([[-0.66, 1.088], [0.66, 1.088], [0.66, 1.14], [-0.66, 1.14]], 0.004, resin);
      for (const [x0, x1] of [[-0.05, -0.62], [0.45, -0.05]]) { const y = x => S.topY(x, W.inv(x, 1.09)) + 0.02; gb.beam([x0, y(x0), 1.115], [x0 + 0.04, y(x0) + 0.01, 1.095], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.012, 1.095], [x1, y(x1) + 0.012, 1.07], 0.009, black); } }
  } else {
    both((s, m) => { FP(m(rr(0.33, 0.79, 0.69, 0.955, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.4, 0.83, 0.62, 0.915, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.34, 0.838], [0.34, 0.838], [0.35, 0.925], [-0.35, 0.925]], 0.008, { c: [0.035, 0.035, 0.04] });
    FP(rr(-0.47, 0.255, 0.47, 0.425, 0.05, 2), 0.004, dark);
  }
  // ===== リア =====
  RP(rr(-0.592, 1.075, 0.592, 1.70, 0.07), 0.003, M.frame, 0.16); // リアガラスの黒縁
  RP(rr(-0.565, 1.10, 0.565, 1.675, 0.05), 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) { RP(rr(-0.55, 1.52, 0.55, 1.66, 0.04), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16); // 空の映り込み（上部）
    RP(rr(-0.14, 1.708, 0.14, 1.732, 0.01), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.125, 1.712, 0.125, 1.728, 0.008), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウントストップ
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.012]; gb.beam(w(0.02, 1.13), w(-0.36, 1.2), 0.008, black); gb.beam([0.02, 1.13, S.rearZ(0.02, 1.13) + 0.004], w(0.02, 1.13), 0.014, black); } // リアワイパー
  if (cu) nboxCuRear(K, rr); else if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.76, 59, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, { // 両端の縦長テールランプ（角を回り込む）
      HP: [[0.602, 0.80], [0.735, 0.80], [0.79, 0.835], [0.80, 1.27], [0.765, 1.31], [0.625, 1.31], [0.598, 1.28]],
      HR: [0.02, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02], bez: [0.12, 0.03, 0.035], lens: t => [0.48 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      zones: [{ poly: [[0.625, 1.07], [0.765, 1.07], [0.77, 1.14], [0.627, 1.14]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.625, 0.9], [0.76, 0.9], [0.765, 0.97], [0.627, 0.97]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.69, 0.83], [0.695, 1.05]], w: 0.012, c: [0.9, 0.1, 0.12], mat: 4 }, { pts: [[0.695, 1.16], [0.70, 1.28]], w: 0.012, c: [0.9, 0.1, 0.12], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.6, 0.8, 0.70, 1.3, 0.02)), 0.025, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.58, 0.22, 0.79, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.3], [0.6, 0.3], [0.62, 0.345], [-0.62, 0.345]], 0.003, resin); // バンパー下部
  if (lod === 0) {
    RP(rr(-0.1, 0.8, 0.1, 0.826, 0.01), 0.004, resin); // バックドアのハンドル（ガーニッシュ）
    RL([[-0.58, 0.985], [0.58, 0.985]], 0.012, 0.003, shade(1.15)); RL([[-0.58, 0.972], [0.58, 0.972]], 0.008, 0.003, shade(0.78)); // 横長のプレス（面の折れ）
    RL([[-0.64, 0.56], [0.64, 0.56]], 0.01, 0.003, shade(1.12)); RL([[-0.64, 0.548], [0.64, 0.548]], 0.007, 0.003, shade(0.78)); // バンパーの上端の折れ
    both((s, m) => { RP(m(rr(0.5, 0.39, 0.63, 0.425, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] }); // 反射板
      RL(m([[0.585, 0.58], [0.585, 1.69], [0.5, 1.735], [0, 1.742]]), 0.006, 0.003, shade(0.5)); }); // バックドアの見切り
  }
  // ===== 側面 =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.56, 1.703], [-0.5, 1.703], [0.40, 1.676], [0.75, 1.368], [1.09, 1.065]], 0.026, 0.003, black); // 窓枠の上縁（ルーフレール下の黒）
    SL(s, [[1.09, 1.004], [0, 1.016], [-0.965, 1.024], [-1.56, 1.031]], 0.014, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.955, 0.995], [0.955, 0.58], [0.86, 0.42], [0.86, 0.3]], 0.006, 0.003, ln); // 前ドア前端（前輪アーチを避けて段になる）
      SL(s, [[-0.148, 0.99], [-0.148, 0.3]], 0.006, 0.003, ln); // 前ドア後端＝スライドドア前端
      SL(s, [[-0.958, 0.995], [-0.958, 0.3]], 0.006, 0.003, ln); // スライドドア後端
      SL(s, [[0.86, 0.3], [-0.958, 0.3]], 0.006, 0.003, ln); // ドア下端
      { const sash = { c: [0.15, 0.155, 0.165] }; // ドアのサッシ（窓枠の縦。黒いBピラーとガラスを見分ける）
        for (const [z, y1] of [[-0.098, 1.69], [-0.192, 1.69], [-0.963, 1.69], [0.946, 1.17], [0.968, 1.15]]) SL(s, [[z, 1.018], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[-0.975, 0.985], [-1.56, 0.988]], 0.016, 0.003, { c: [0.05, 0.05, 0.055] }); SL(s, [[-0.975, 0.97], [-1.56, 0.973]], 0.005, 0.003, shade(1.12)); // スライドレール
      SL(s, [[0.85, 0.473], [-0.96, 0.471]], 0.01, 0.002, shade(1.1)); // ドア下部のプレスの光（前後アーチの間だけ）
      for (const z of [0.1, -0.31]) { SP(s, ellipse(z, 0.925, 0.07, 0.03, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.925, z) + 0.012), 0.928, z], 0.011, 0.014, 0.065, paint, 10, 5, 0.5); } // ドアハンドル
      if (s > 0) SL(s, [[-1.2, 0.76], [-1.2, 0.87], [-1.36, 0.87], [-1.36, 0.76], [-1.2, 0.76]], 0.005, 0.003, ln); // 給油口
    }
  }
  // ドアミラー（ドアに付く台座＋ボディ色のハウジング＋鏡＋ウインカー。ミラー間の全幅 約1.74m）。LOD1 は形だけ
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(1.03, 0.93), Z = 0.87, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.015), 1.045, Z + 0.04], 0.03, 0.028, 0.06, black, 8, 5, 0.6); gb.beam([s * (bx + 0.02), 1.05, Z + 0.03], [s * (bx + 0.055), 1.075, Z + 0.005], 0.022, black); }
    proBlob(gb, [s * (bx + 0.08), 1.1, Z], 0.075, 0.056, 0.046, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.032 ? { c: [0.45, 0.52, 0.6] } : paint);
    if (lod === 0) proBlob(gb, [s * (bx + 0.095), 1.083, Z + 0.036], 0.045, 0.008, 0.008, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -1.42) + 0.02, -1.42], 0.022, 0.025, 0.06, black, 8, 5, 0.7); // ルーフアンテナ
  if (cu && lod < 2) { const zt = -1.625, yt = S.topY(0, zt) + 0.012; // カスタム：ルーフエンド（ボディ色）スポイラー
    proBlob(gb, [0, yt + 0.002, zt - 0.02], 0.57, 0.022, 0.08, paint, lod ? 12 : 22, lod ? 4 : 6, 0.42); }
}
// ---- N-BOXカスタム（JF5/JF6）の顔と後ろ：細いスリットのLEDライト＋ライト間の大型グリル、メッキ縁の下部開口とフォグ。標準の車体・断面・側面は共通 ----
const CHR = { c: [0.84, 0.86, 0.9] }, CHRD = { c: [0.5, 0.52, 0.56] };
function nboxCuFront(K, rr) {
  const { gb, lod, S, M, shade, FP, FL, TP, both, W } = K, resin = M.resin, dark = M.dark, black = M.black, gloss = { c: [0.03, 0.03, 0.036] };
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.28, 1.35, 1, 0.76, 23, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, { // 細いスリットのLEDヘッドライト（上寄り・角を回り込む）
      HP: [[0.33, 0.885], [0.42, 0.862], [0.64, 0.868], [0.775, 0.9], [0.795, 0.945], [0.66, 0.966], [0.42, 0.958], [0.325, 0.935]],
      HR: [0.02, 0.02, 0.03, 0.025, 0.025, 0.03, 0.02, 0.02], bez: [0.05, 0.05, 0.055], bezIn: [0.09, 0.09, 0.1], lens: t => [0.05 + 0.05 * (1 - t), 0.06 + 0.05 * (1 - t), 0.09 + 0.07 * (1 - t)], mat: 2, dome: [0.005, 0.006], seg: 0.02,
      discs: [0.44, 0.525, 0.61].map((u, i) => ({ u, y: 0.917, ru: 0.027, ry: 0.027, lift: 0.002 + 0.0005 * i, cIn: [0.95, 0.96, 0.99], cOut: [0.45, 0.5, 0.58], mat: 2, n: 16 })),
      zones: [{ poly: [[0.69, 0.895], [0.765, 0.915], [0.775, 0.945], [0.70, 0.945]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.36, 0.877], [0.5, 0.872], [0.64, 0.878], [0.74, 0.897]], w: 0.007, c: [0.95, 0.96, 0.98], mat: 2 }] }, lod);
    // ライト間の大型グリル（黒の艶面＋メッキ縁＋メッキ横桟＋中央のエンブレム台座）
    FP(rr(-0.318, 0.775, 0.318, 0.948, 0.03), 0.0028, CHR);
    FP(rr(-0.30, 0.79, 0.30, 0.935, 0.022), 0.0045, gloss);
    if (lod === 0) { for (const y of [0.822, 0.858, 0.894]) FP([[-0.29, y], [0.29, y], [0.29, y + 0.011], [-0.29, y + 0.011]], 0.0058, CHRD);
      FP(rr(-0.05, 0.847, 0.05, 0.905, 0.016), 0.0066, CHR); FP(rr(-0.036, 0.858, 0.036, 0.894, 0.012), 0.0076, { c: [0.1, 0.1, 0.12] }); }
    // 上段の黒い艶面（グリル下〜ナンバー上）
    FP(rr(-0.42, 0.652, 0.42, 0.768, 0.04), 0.0025, gloss);
    if (lod === 0) { FL([[-0.42, 0.765], [-0.2, 0.772], [0.2, 0.772], [0.42, 0.765]], 0.007, 0.004, CHR); for (const y of [0.675, 0.7, 0.725]) FP([[-0.4, y], [0.4, y], [0.4, y + 0.008], [-0.4, y + 0.008]], 0.0045, CHRD); }
    // 下部：メッキ縁の大きな横長開口（奥の暗部・天井の陰影・縦メッシュ）
    FP(rr(-0.49, 0.245, 0.49, 0.432, 0.05, 3), 0.003, CHR);
    FP(rr(-0.468, 0.262, 0.468, 0.414, 0.04, 3), 0.0045, dark);
    if (lod === 0) { FP([[-0.46, 0.392], [0.46, 0.392], [0.45, 0.412], [-0.45, 0.412]], 0.0055, { c: [0.09, 0.09, 0.1] });
      for (let x = -0.43; x <= 0.431; x += 0.043) FP([[x, 0.275], [x + 0.012, 0.275], [x + 0.012, 0.39], [x, 0.39]], 0.0062, { c: [0.13, 0.13, 0.145] }); }
    FP(rr(-0.2, 0.43, 0.2, 0.628, 0.02), 0.002, shade(0.86));
    if (lod === 0) { FL([[-0.62, 0.64], [-0.3, 0.655], [0.3, 0.655], [0.62, 0.64]], 0.01, 0.003, shade(1.14)); FL([[-0.6, 0.627], [-0.3, 0.64], [0.3, 0.64], [0.6, 0.627]], 0.008, 0.003, shade(0.8)); }
    // コーナーのフォグ（メッキの縁取りに丸いLED）
    both((s, m) => { FP(m(rr(0.53, 0.285, 0.625, 0.43, 0.03)), 0.003, resin); FP(m(rr(0.545, 0.3, 0.61, 0.415, 0.024)), 0.0045, dark);
      if (lod === 0) { FP(m(ellipse(0.578, 0.358, 0.026, 0.026, 14)), 0.0058, CHR); FP(m(ellipse(0.578, 0.358, 0.018, 0.018, 12)), 0.0068, { c: [0.95, 0.96, 0.98], mat: 2 }); } });
    FP([[-0.6, 0.262], [0.6, 0.262], [0.62, 0.3], [-0.62, 0.3]], 0.003, CHRD); // 下端のリップ（シルバー）
    if (lod === 0) { FL([[-0.62, 0.968], [-0.3, 0.98], [0.3, 0.98], [0.62, 0.968]], 0.012, 0.002, shade(1.12));
      TP([[-0.66, 1.088], [0.66, 1.088], [0.66, 1.14], [-0.66, 1.14]], 0.004, resin);
      for (const [x0, x1] of [[-0.05, -0.62], [0.45, -0.05]]) { const y = x => S.topY(x, W.inv(x, 1.09)) + 0.02; gb.beam([x0, y(x0), 1.115], [x0 + 0.04, y(x0) + 0.01, 1.095], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.012, 1.095], [x1, y(x1) + 0.012, 1.07], 0.009, black); } }
  } else {
    both((s, m) => { FP(m(rr(0.33, 0.86, 0.69, 0.96, 0.03)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.4, 0.88, 0.62, 0.94, 0.02)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP(rr(-0.32, 0.78, 0.32, 0.945, 0.03), 0.008, { c: [0.045, 0.045, 0.05] });
    FP(rr(-0.42, 0.652, 0.42, 0.768, 0.04), 0.005, gloss);
    FP(rr(-0.49, 0.245, 0.49, 0.432, 0.05, 2), 0.004, dark);
  }
}
function nboxCuRear(K, rr) {
  const { gb, lod, S, FP, RP, RL, both, shade } = K;
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.76, 59, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, { // L字のテールランプ（縦の本体＋上端から内側へ伸びる横の腕。角を回り込む）
      HP: [[0.602, 0.80], [0.735, 0.80], [0.79, 0.835], [0.80, 1.30], [0.765, 1.335], [0.44, 1.335], [0.44, 1.255], [0.598, 1.255]],
      HR: [0.02, 0.03, 0.03, 0.03, 0.03, 0.012, 0.012, 0.02], bez: [0.1, 0.03, 0.035], lens: t => [0.42 + 0.14 * (1 - t), 0.025, 0.04], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      zones: [{ poly: [[0.625, 1.02], [0.765, 1.02], [0.77, 1.09], [0.627, 1.09]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.625, 0.88], [0.76, 0.88], [0.765, 0.945], [0.627, 0.945]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.69, 0.83], [0.695, 1.0]], w: 0.012, c: [0.95, 0.1, 0.12], mat: 4 }, { pts: [[0.695, 1.12], [0.70, 1.26]], w: 0.012, c: [0.95, 0.1, 0.12], mat: 4 }, { pts: [[0.47, 1.295], [0.6, 1.296], [0.74, 1.296]], w: 0.014, c: [1, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.6, 0.8, 0.70, 1.3, 0.02)), 0.025, { c: [0.6, 0.04, 0.05], mat: 4 }));
  if (lod === 0) { RP(rr(-0.42, 1.262, 0.42, 1.33, 0.01), 0.004, { c: [0.04, 0.04, 0.045] }); RP([[-0.42, 1.285], [0.42, 1.285], [0.42, 1.296], [-0.42, 1.296]], 0.006, CHR); // 灯火の腕の間の黒い艶バー＋メッキ線
    RP(rr(-0.36, 0.935, 0.36, 1.0, 0.02), 0.004, { c: [0.045, 0.045, 0.05] }); RP([[-0.34, 0.962], [0.34, 0.962], [0.34, 0.972], [-0.34, 0.972]], 0.006, CHR); // 中段の黒いガーニッシュ＋メッキ線
  }
}

PRO['N-BOXカスタム'] = { ...PRO['N-BOX'], gen: 'ホンダ JF5/JF6（3代目・2023年〜、カスタム。標準とは顔・後ろ・足まわりを別に作る）', tireR: 0.283, tireW: 0.165,
  wheel: { rim: 0.2, n: 7, sw: 0.5, cover: 0, col: [0.8, 0.81, 0.84], cap: [0.18, 0.18, 0.2] },
  build: K => buildNboxParts(K, true) };
// ---- トヨタ プリウス（XW60 5代目・2023年〜）専用モデル。L4.6 W1.78 H1.43、wb は実寸 2.75（描画位置のみ。DEFS は不変） ----
//  低く長いモノフォルム：鋭く低い鼻先（ハンマーヘッド）、約23°まで寝たフロントガラス、B ピラー付近を頂点にしたアーチ状ルーフから
//  一直線に落ちるリアガラス、ダックテール、全幅テールバー。強いタンブルホーム（キャビンを絞りフェンダーを張り出す）。
//  断面（半分、床中央→屋根中央の16点）：床 → サイドシル → ロッカーの折れ → ドア下部の抉り（lw）→ 最大幅 → キャラクターラインの稜（cl）
//   → ショルダー上面 → ベルト → ベルトモール → 側面ガラス（gw＝ガラス上端の半幅比、タンブルホーム）→ 窓枠/Aピラー → ルーフ肩 → ルーフ中央。
//  表の列：[z, 半幅, 床高, ベルト(ボンネット域はフェンダー稜), 中央の高さ, 窓上端, k, キャラクターライン高, gw, lw]
function priusSection([z, hw, yb, belt, top, wt, , cl, gw, lw]) {
  const tb = Math.min(belt, top - 0.012), clE = Math.max(yb + 0.03, Math.min(cl, tb - 0.035)), Yl = a => yb + (a - 0.19) / (0.80 - 0.19) * (clE - yb);
  const g = proClamp((wt - tb) / 0.05, 0, 1), wtop = Math.max(wt, tb + 0.004);
  const x11 = hw * 0.918, x12 = hw * (0.905 + (gw - 0.905) * g), x13 = x12 - 0.005 - 0.03 * g, y13 = Math.min(top - 0.006, wtop + 0.004 + 0.026 * g);
  const x14 = hw * 0.6 + (x12 * 0.74 - hw * 0.6) * g, y14 = Math.max(y13 + 0.002, top - (0.006 + 0.012 * g + 0.2 * (1 - g) * Math.max(0, top - tb)));
  const li = 1 - lw;
  return [[0, yb], [hw * 0.93, yb], [hw * 0.962, Yl(0.235)], [hw * 0.982, Yl(0.30)], [hw * (0.975 - li), Yl(0.40)], [hw * (0.99 - li * 0.5), Yl(0.53)], [hw * 0.998, Yl(0.665)],
    [hw * 0.992, clE - 0.022], [hw * 1.0, clE], [hw * 0.952, tb - 0.03], [hw * 0.926, tb], [x11, tb + 0.006], [x12, wtop], [x13, y13], [x14, y14], [0, top]];
}
// 側面ガラス（辺11）の区画：前三角窓｜仕切り｜前ドア｜Bピラー（黒）｜後ドア（先細り）｜Cピラー（黒のガーニッシュ＝隠しドアハンドル）｜ボディ色の帆
const PRIUS_WIN = [[1.07, 'paint'], [0.935, 'glass'], [0.912, 'black'], [0.02, 'glass'], [-0.085, 'black'], [-0.80, 'glass'], [-1.03, 'black']];
const PRIUS_WS = [0.05, 1.13], PRIUS_RG = [-1.84, -0.86]; // フロントガラスとリアガラスの z 範囲
function priusBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const cab = zm > -1.03 && zm < 1.10, ws = zm > PRIUS_WS[0] && zm < PRIUS_WS[1], rg = zm > PRIUS_RG[0] && zm < PRIUS_RG[1];
  if (b === 10) return cab ? 'black' : 'paint'; // ベルトモール
  if (b === 11) { for (const [z, k] of PRIUS_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 12) return cab || ws || rg ? 'black' : 'paint'; // 窓枠の黒（Aピラー・リアガラスの縁を含む）
  if (b === 13) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
}
PRO['プリウス'] = { gen: 'トヨタ XW60（5代目・2023年〜）', wb: 2.75, zf: 1.37, zr: -1.38, tireR: 0.339, tireW: 0.195, track: 1.54,
  bowF: 0.17, bowFz: 1.86, bowR: 0.11, bowRz: -1.92, step0: 0.11, bulge: 0.026, glassY0: 0.95, glassY1: 1.42, hintY: 0.45,
  sec: [
    [-2.300, 0.56, 0.37, 0.52, 0.535, 0.52, 2, 0.47, 0.7, 1], [-2.290, 0.67, 0.32, 0.63, 0.645, 0.63, 1, 0.58, 0.7, 1], [-2.265, 0.745, 0.285, 0.76, 0.775, 0.76, 0, 0.70, 0.7, 1],
    [-2.215, 0.80, 0.26, 0.87, 0.885, 0.87, 2, 0.80, 0.7, 1], [-2.14, 0.83, 0.24, 0.94, 0.958, 0.94, 1, 0.85, 0.7, 1], [-2.06, 0.85, 0.225, 0.975, 0.995, 0.985, 2, 0.87, 0.7, 1],
    [-1.95, 0.866, 0.21, 0.985, 1.008, 0.995, 1, 0.872, 0.7, 1], [-1.82, 0.878, 0.20, 0.99, 1.02, 1.005, 2, 0.87, 0.70, 1], [-1.65, 0.886, 0.192, 0.99, 1.075, 1.012, 1, 0.865, 0.76, 1],
    [-1.45, 0.889, 0.19, 0.986, 1.15, 1.045, 2, 0.858, 0.77, 1], [-1.25, 0.889, 0.19, 0.982, 1.225, 1.10, 1, 0.852, 0.765, 1], [-1.05, 0.888, 0.19, 0.978, 1.295, 1.19, 2, 0.845, 0.76, 1],
    [-0.85, 0.886, 0.19, 0.973, 1.355, 1.285, 1, 0.836, 0.755, 0.997], [-0.65, 0.883, 0.19, 0.968, 1.395, 1.325, 2, 0.828, 0.762, 0.99], [-0.45, 0.880, 0.19, 0.963, 1.42, 1.35, 1, 0.82, 0.768, 0.982],
    [-0.25, 0.879, 0.19, 0.957, 1.43, 1.36, 2, 0.812, 0.772, 0.978], [-0.10, 0.879, 0.19, 0.952, 1.425, 1.355, 1, 0.807, 0.775, 0.976], [0.05, 0.879, 0.19, 0.947, 1.395, 1.33, 2, 0.803, 0.776, 0.976],
    [0.18, 0.879, 0.19, 0.943, 1.35, 1.295, 1, 0.80, 0.778, 0.976], [0.35, 0.879, 0.19, 0.938, 1.285, 1.235, 2, 0.796, 0.78, 0.976], [0.55, 0.879, 0.19, 0.932, 1.205, 1.155, 1, 0.793, 0.785, 0.976],
    [0.75, 0.880, 0.19, 0.925, 1.12, 1.07, 2, 0.79, 0.79, 0.978], [0.95, 0.882, 0.19, 0.915, 1.03, 0.98, 1, 0.785, 0.80, 0.982], [1.12, 0.884, 0.19, 0.903, 0.95, 0.923, 2, 0.782, 0.82, 0.99],
    [1.20, 0.886, 0.19, 0.89, 0.915, 0.89, 0, 0.78, 0.9, 0.995], [1.35, 0.888, 0.19, 0.865, 0.885, 0.865, 1, 0.775, 0.9, 1], [1.60, 0.888, 0.19, 0.825, 0.845, 0.825, 2, 0.765, 0.9, 1],
    [1.85, 0.886, 0.19, 0.78, 0.80, 0.78, 1, 0.745, 0.9, 1], [2.05, 0.874, 0.195, 0.74, 0.76, 0.74, 2, 0.715, 0.9, 1], [2.16, 0.85, 0.212, 0.715, 0.735, 0.715, 1, 0.69, 0.9, 1],
    [2.225, 0.81, 0.245, 0.695, 0.712, 0.695, 0, 0.66, 0.9, 1], [2.265, 0.745, 0.30, 0.672, 0.688, 0.672, 2, 0.63, 0.9, 1], [2.290, 0.64, 0.39, 0.648, 0.662, 0.648, 1, 0.60, 0.9, 1],
    [2.300, 0.50, 0.49, 0.615, 0.628, 0.615, 2, 0.56, 0.9, 1]],
  section: priusSection, band: priusBand, lod2: [0, 2, 6, 8, 10, 11, 12, 13, 15],
  arch: { r: 0.372, lip: { w: 0.02, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.241, n: 10, sw: 0.36, col: [0.52, 0.53, 0.555], cap: [0.2, 0.2, 0.22] },
  plateF: 0.285, plateR: 0.465,
  build: buildPriusParts };
function buildPriusParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, FL, RL, SL, both, paint, W, onT } = K;
  const rr = (x0, y0, x1, y1, r, n = 4) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
  const resin = M.resin, dark = M.dark, black = M.black, TL = (pts, w, d, o) => ribbon(gb, pts, w, onT(d), o, [0, 0.3, 0]);
  // ===== フロント：ハンマーヘッド（細い横一文字のDRL＋外端で下へ折れるC字）、ボディ色の低い鼻、大きな台形の下部吸気口 =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.15, 1.75, 1, 0.55, 17, 0.01, lod, -0.6);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.10, 0.667], [0.55, 0.646], [0.80, 0.604], [0.90, 0.574], [0.925, 0.60], [0.93, 0.668], [0.90, 0.692], [0.10, 0.685]],
      HR: [0.004, 0.03, 0.03, 0.012, 0.012, 0.015, 0.012, 0.004], bez: [0.05, 0.05, 0.055], bezIn: [0.09, 0.095, 0.105], mat: 2, dome: [0.004, 0.004], seg: 0.02,
      lens: t => [0.1 + 0.04 * (1 - t), 0.105 + 0.04 * (1 - t), 0.12 + 0.045 * (1 - t)],
      discs: [{ u: 0.67, y: 0.634, ru: 0.034, ry: 0.026, lift: 0.001, cIn: [0.16, 0.17, 0.19], cOut: [0.24, 0.25, 0.27], mat: 0, n: 16 },
        { u: 0.67, y: 0.634, ru: 0.022, ry: 0.017, lift: 0.0025, cIn: [0.95, 0.96, 0.99], cOut: [0.55, 0.58, 0.64], mat: 2, n: 16 },
        { u: 0.77, y: 0.617, ru: 0.03, ry: 0.024, lift: 0.001, cIn: [0.16, 0.17, 0.19], cOut: [0.24, 0.25, 0.27], mat: 0, n: 16 },
        { u: 0.77, y: 0.617, ru: 0.019, ry: 0.016, lift: 0.0025, cIn: [0.92, 0.93, 0.96], cOut: [0.5, 0.53, 0.58], mat: 2, n: 16 }],
      zones: [{ poly: [[0.12, 0.6715], [0.89, 0.6755], [0.89, 0.6855], [0.12, 0.6815]], c: [0.97, 0.98, 1], mat: 2, lift: 0.005 }, // 横一文字のDRL
        { poly: [[0.886, 0.588], [0.912, 0.584], [0.917, 0.6855], [0.886, 0.6855]], c: [0.97, 0.98, 1], mat: 2, lift: 0.005 }, // C字の縦（角で下へ折れる）
        { poly: [[0.79, 0.606], [0.886, 0.588], [0.888, 0.599], [0.79, 0.616]], c: [0.97, 0.98, 1], mat: 2, lift: 0.005 }, // C字の下の腕
        { poly: [[0.47, 0.651], [0.58, 0.644], [0.58, 0.658], [0.47, 0.664]], c: [1, 0.6, 0.12], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }] }, lod);
    FP([[-0.24, 0.601], [0.24, 0.601], [0.25, 0.614], [-0.25, 0.614]], 0.003, dark); // 鼻先の細いスリット
    // 下部：大きな台形の吸気口（外枠の樹脂 → 奥の暗部 → 天井の陰影 → 横桟）
    const trap = (a, b, c, d) => [[-b, a], [b, a], [d, c], [-d, c]]; // 下辺 y=a 半幅 b、上辺 y=c 半幅 d
    FP(trap(0.235, 0.645, 0.495, 0.42), 0.003, resin);
    FP(trap(0.25, 0.615, 0.48, 0.405), 0.0045, dark);
    if (lod === 0) { FP(trap(0.452, 0.43, 0.478, 0.41), 0.0055, { c: [0.1, 0.1, 0.11] });
      for (const y of [0.30, 0.345, 0.39, 0.435]) { const hw = 0.615 - (y - 0.25) / 0.23 * 0.21; FP([[-hw, y], [hw, y], [hw, y + 0.008], [-hw, y + 0.008]], 0.0065, { c: [0.13, 0.13, 0.14] }); } }
    both((s, m) => { FP(m([[0.625, 0.285], [0.705, 0.31], [0.735, 0.505], [0.66, 0.49]]), 0.003, resin); if (lod === 0) FP(m([[0.638, 0.302], [0.695, 0.322], [0.72, 0.49], [0.672, 0.478]]), 0.0045, dark); }); // コーナーの縦の開口
    FP([[-0.68, 0.212], [0.68, 0.212], [0.70, 0.238], [-0.70, 0.238]], 0.003, resin); // 下端のリップ
    if (lod === 0) {
      FL([[-0.8, 0.545], [-0.5, 0.56], [0.5, 0.56], [0.8, 0.545]], 0.008, 0.003, shade(1.13)); FL([[-0.8, 0.533], [-0.5, 0.548], [0.5, 0.548], [0.8, 0.533]], 0.008, 0.003, shade(0.8)); // バンパーの折れ
      both((s, m) => { TL(m([[0.36, 2.13], [0.45, 1.75], [0.58, 1.2]]), 0.012, 0.003, shade(1.07)); TL(m([[0.382, 2.12], [0.472, 1.75], [0.602, 1.2]]), 0.01, 0.003, shade(0.88)); }); // ボンネットのプレス（2本）
      TL([[-0.74, 1.135], [0.74, 1.135], [0.74, 1.135]], 0.05, 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.06, -0.66], [0.52, -0.04]]) { const y = x => S.topY(x, W.inv(x, 1.14)) + 0.018; gb.beam([x0, y(x0), 1.15], [x0 + 0.04, y(x0) + 0.01, 1.13], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.012, 1.13], [x1, y(x1) + 0.016, 1.10], 0.009, black); } // ワイパー
    }
  } else {
    both((s, m) => { FP(m([[0.12, 0.665], [0.6, 0.64], [0.78, 0.6], [0.8, 0.69], [0.12, 0.69]]), 0.014, { c: [0.08, 0.08, 0.09] }); FP(m([[0.14, 0.672], [0.76, 0.672], [0.76, 0.686], [0.14, 0.686]]), 0.02, { c: [0.9, 0.91, 0.94], mat: 2 }); });
    FP([[-0.62, 0.25], [0.62, 0.25], [0.405, 0.48], [-0.405, 0.48]], 0.006, dark);
  }
  // ===== リア：ダックテール、全幅の一文字テールバー（両端は角を回り込む）、寝たリアガラス、下部の黒いディフューザー =====
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.15, -1.75, -1, 0.83, 14, 0.01, lod, -0.6);
    for (const sg of [1, -1]) {
      proLamp(gb, TW, sg, { HP: [[0.0005, 0.904], [0.655, 0.904], [0.655, 0.934], [0.0005, 0.934]], HR: [0.0015, 0.008, 0.008, 0.0015], bezW: 0.003, bez: [0.06, 0.02, 0.025], lens: t => [0.42 + 0.14 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.003], seg: 0.03,
        lines: [{ pts: [[0.003, 0.919], [0.65, 0.919]], w: 0.008, c: [0.95, 0.12, 0.12], mat: 4, lift: 0.002 }] }, lod);
      proLamp(gb, TW, sg, { // 両端のコンビネーションランプ（角を回り込む）
        HP: [[0.63, 0.898], [0.70, 0.872], [0.88, 0.862], [0.94, 0.874], [0.95, 0.928], [0.91, 0.946], [0.63, 0.94]], HR: [0.006, 0.02, 0.02, 0.012, 0.012, 0.015, 0.006],
        bez: [0.08, 0.02, 0.025], lens: t => [0.46 + 0.14 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.025,
        zones: [{ poly: [[0.70, 0.879], [0.78, 0.874], [0.78, 0.893], [0.70, 0.897]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 },
          { poly: [[0.80, 0.873], [0.875, 0.87], [0.88, 0.889], [0.80, 0.892]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
        lines: [{ pts: [[0.64, 0.919], [0.80, 0.921], [0.92, 0.923], [0.94, 0.915]], w: 0.009, c: [0.95, 0.12, 0.12], mat: 4, lift: 0.006 }] }, lod);
    }
  } else { RP([[-0.77, 0.9], [0.77, 0.9], [0.77, 0.94], [-0.77, 0.94]], 0.02, { c: [0.62, 0.04, 0.05], mat: 4 }); }
  // ダックテール：ハッチ上端から後ろへ跳ね上がるリップ（上面ボディ色、下面黒）
  if (lod < 2) { const n = lod ? 8 : 20, X = 0.75;
    for (let i = 0; i < n; i++) { const xs = [-X + 2 * X * i / n, -X + 2 * X * (i + 1) / n];
      const P = xs.map(x => { const k = 1 - Math.pow(Math.abs(x) / X, 4), za = -1.96, ya = S.topY(x, W.inv(x, za)), zr = S.rearZ(x, 0.975);
        return { A: [x, ya + 0.002, za], B: [x, ya + 0.004 + 0.012 * k, zr - 0.006 - 0.026 * k], C: [x, 0.976, S.rearZ(x, 0.976) + 0.003] }; });
      proTri(gb, P[0].A, P[1].A, P[1].B, paint, paint, paint, [0, 0.5, -1.9]); proTri(gb, P[0].A, P[1].B, P[0].B, paint, paint, paint, [0, 0.5, -1.9]);
      const ud = shade(0.9), hm = { c: [0.75, 0.05, 0.06], mat: 4 }, L3 = (a, b, t) => a.map((v, j) => v + (b[j] - v) * t); // 後ろ向きの面（中央にハイマウントストップ）
      const Q = P.map(q => [q.B, L3(q.B, q.C, 0.3), L3(q.B, q.C, 0.7), q.C]), mid = Math.abs(xs[0] + xs[1]) / 2 < 0.3 && lod === 0;
      for (let j = 0; j < 3; j++) { const o = j === 1 && mid ? hm : ud, e = o === hm ? 0.0015 : 0, off = v => [v[0], v[1] + e * 0.6, v[2] - e * 0.8];
        proTri(gb, off(Q[0][j]), off(Q[1][j]), off(Q[1][j + 1]), o, o, o, [0, 1.2, -1.9]); proTri(gb, off(Q[0][j]), off(Q[1][j + 1]), off(Q[0][j + 1]), o, o, o, [0, 1.2, -1.9]); } }
  }
  RP(rr(-0.23, 0.445, 0.23, 0.655, 0.02), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.70, 0.27], [0.70, 0.27], [0.74, 0.40], [-0.74, 0.40]], 0.003, resin); // 下部の黒いディフューザー
  if (lod === 0) {
    RP([[-0.5, 0.29], [0.5, 0.29], [0.52, 0.31], [-0.52, 0.31]], 0.0045, dark);
    both((s, m) => { RP(m(rr(0.56, 0.415, 0.72, 0.432, 0.008)), 0.004, { c: [0.5, 0.03, 0.04] }); // 反射板
    });
    RL([[-0.76, 0.735], [0.76, 0.735]], 0.01, 0.003, shade(1.13)); RL([[-0.76, 0.723], [0.76, 0.723]], 0.007, 0.003, shade(0.78)); // ハッチ下端の折れ
    RL([[-0.80, 0.85], [0.80, 0.85]], 0.006, 0.003, shade(0.62)); // ハッチの見切り（テールバーの下）
  }
  // ===== 側面：鋭いキャラクターライン（前フェンダーからテールへ上がる）、ドアの見切り、隠しリアドアハンドル =====
  if (lod < 2) for (const s of [1, -1]) {
    const cl = [[2.05, 0.715], [1.6, 0.765], [1.0, 0.785], [0.0, 0.803], [-1.0, 0.843], [-1.6, 0.865], [-2.02, 0.871]];
    SL(s, cl.map(([z, y]) => [z, y + 0.009]), 0.012, 0.003, shade(1.15)); // 稜の上の光
    if (lod === 0) {
      SL(s, cl.map(([z, y]) => [z, y - 0.012]), 0.012, 0.003, shade(0.8)); // 稜の下の陰
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.965, 0.905], [0.965, 0.27]], 0.006, 0.003, ln); SL(s, [[-0.035, 0.95], [-0.035, 0.27]], 0.006, 0.003, ln); SL(s, [[-0.985, 0.975], [-0.985, 0.27]], 0.006, 0.003, ln);
      SL(s, [[0.965, 0.27], [-0.985, 0.27]], 0.006, 0.003, ln); // ドア下端
      SL(s, [[0.95, 0.30], [-1.0, 0.30]], 0.01, 0.003, shade(1.12)); // ロッカーの折れの光
      SL(s, [[0.9, 0.44], [0.2, 0.425], [-0.6, 0.43], [-0.98, 0.45]], 0.03, 0.002, shade(0.88)); // ドア下部の抉りの陰
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y0, y1] of [[0.015, 0.96, 1.33], [-0.082, 0.96, 1.33], [0.93, 0.93, 1.03], [-0.80, 0.985, 1.26]]) SL(s, [[z, y0], [z, y1]], 0.008, 0.004, sash); }
      SP(s, ellipse(0.30, 0.875, 0.065, 0.016, 14), 0.002, shade(0.72)); proBlob(gb, [s * (S.sideX(0.878, 0.30) + 0.008), 0.879, 0.30], 0.008, 0.011, 0.058, paint, 10, 5, 0.5); // 前ドアハンドル
      SP(s, rr(-0.95, 1.035, -0.915, 1.11, 0.008), 0.005, { c: [0.2, 0.2, 0.22] }); // Cピラーの隠しリアドアハンドル
      if (s > 0) SL(s, [[-1.30, 0.885], [-1.30, 0.975], [-1.46, 0.975], [-1.46, 0.885], [-1.30, 0.885]], 0.005, 0.003, ln); // 給油口
    }
  }
  // ドアミラー（ドアに付く黒い台座＋ボディ色のハウジング＋鏡＋ウインカー）
  if (lod < 2) for (const s of [1, -1]) { const Z = 0.88, bx = S.sideX(0.935, Z), q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx - 0.005), 0.955, Z + 0.03], 0.025, 0.028, 0.06, black, 8, 5, 0.6); gb.beam([s * (bx + 0.0), 0.965, Z + 0.01], [s * (bx + 0.06), 1.0, Z - 0.01], 0.022, black); }
    proBlob(gb, [s * (bx + 0.1), 1.03, Z - 0.02], 0.085, 0.05, 0.05, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.055 ? { c: [0.45, 0.52, 0.6] } : paint);
    if (lod === 0) proBlob(gb, [s * (bx + 0.115), 1.01, Z + 0.014], 0.05, 0.007, 0.008, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -0.72) + 0.03, -0.72], 0.025, 0.04, 0.085, black, 10, 6, 0.75, (A, B, C, D) => (A[1] + B[1] + C[1] + D[1]) / 4 < S.topY(0, -0.72) ? null : black); // シャークフィンアンテナ
}

// ---- トヨタ ハイエース（H200系バン 標準ボディ・標準ルーフ、2013年以降の改良型）専用モデル。L4.695 W1.695 H1.98、wb 2.57（DEFS は不変） ----
//  キャブオーバー：前輪は座席の下、短く傾いた鼻先、約28°（垂直から）の大きなフロントガラス、平らで高い側面、ほぼ垂直のバックドア。
//  前軸は前端から 0.965、後ろのオーバーハング 1.16。タイヤは 195/80R15 LT 相当（r=0.3465）、トレッド 1.46、スチールホイール。
//  断面（半分、床中央→屋根中央の17点）：床 → サイドシル → ロッカーの段 → ドア下部 → プレスラインの稜（面の折れ）→ 平らな上部側面
//   → ベルト → 側面ガラス（タンブルホーム 5.5%）→ 窓上の帯 → 雨どい（外へ張り出す縁）→ ルーフの縁 → ルーフ肩 → ルーフ中央。
//  表の列：[z, 半幅, 床高, ベルト(ボンネット域はフェンダーの稜), 中央の高さ, 窓上端(フロントガラス域はAピラー線), k, プレスライン高]
function hiaceSection([z, hw, yb, belt, top, wt, , pl]) {
  const tb = Math.min(belt, top - 0.012), s = proClamp((tb - yb) / 0.79, 0.08, 1), Y = a => yb + (a - 0.36) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.002), av = Math.max(top - wtop, 0.006);
  const gr = proClamp((top - 1.93) / 0.03, 0, 1), P = pl ?? 0.90; // gr：雨どい（ルーフ全高の区間だけ）
  const x10 = hw * 0.984, x11 = x10 - (wtop - tb) * 0.055;
  return [[0, yb], [hw * 0.92, yb], [hw * 0.958, Y(0.40)], [hw * 0.977, Y(0.47)], [hw * 0.986, Y(0.54)], [hw * 0.994, Y(P - 0.014)], [hw, Y(P)], [hw * 0.996, Y(P + 0.022)],
    [hw * 0.995, Y(1.06)], [hw * 0.99, tb - 0.014 * s], [x10, tb], [x11, wtop], [x11 - 0.002 * g, wtop + av * 0.42], [x11 + 0.009 * gr, wtop + av * 0.5], [x11 - 0.004 - 0.012 * gr, wtop + av * 0.6],
    [hw * (0.70 + 0.14 * g), top - av * 0.05], [0, top]];
}
// 側面ガラス（辺10）の区画：Aピラー根元｜ミラー台座の三角｜前ドア｜Bピラー＋スライドドアの前枠（黒）｜スライドドアの窓｜Cピラー（ボディ色）｜リアクォーター｜Dピラー
const HIACE_WIN = [[1.93, 'paint'], [1.80, 'black'], [0.785, 'glass'], [0.66, 'black'], [-0.385, 'glass'], [-0.52, 'paint'], [-1.985, 'glass']];
function hiaceBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > 1.53 && zm < 1.965; // フロントガラスの断面
  if (b === 10) { for (const [z, k] of HIACE_WIN) if (zm > z) return k; return 'paint'; }
  if (b <= 12) return 'paint'; // Aピラー・窓上の帯はボディ色
  if (b === 13) return ws ? 'black' : 'paint';
  if (b === 14) return ws ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws ? 'glass' : 'paint';
}
PRO['ハイエース'] = { gen: 'トヨタ H200系バン 標準ボディ・標準ルーフ（2013年以降の改良型）', wb: 2.57, zf: 1.3825, zr: -1.1875, tireR: 0.3465, tireW: 0.195, track: 1.46,
  bowF: 0.06, bowFz: 2.05, bowR: 0.015, bowRz: -2.2, step0: 0.12, bulge: 0.02, glassY0: 1.15, glassY1: 1.95, hintY: 0.45,
  sec: [
    [-2.3475, 0.745, 0.40, 0.595, 0.605, 0.595, 2, 0.5], [-2.345, 0.785, 0.39, 0.625, 0.635, 0.625, 1, 0.52], [-2.338, 0.808, 0.383, 0.645, 0.655, 0.645, 0, 0.55],
    [-2.326, 0.822, 0.378, 0.655, 0.665, 0.655, 2, 0.58], [-2.313, 0.836, 0.372, 0.90, 0.91, 0.90, 1, 0.75], [-2.309, 0.840, 0.368, 1.15, 1.40, 1.245, 0, 0.90],
    [-2.302, 0.843, 0.364, 1.155, 1.80, 1.645, 2, 0.90], [-2.291, 0.8455, 0.362, 1.155, 1.925, 1.77, 0, 0.90], [-2.272, 0.847, 0.36, 1.155, 1.958, 1.80, 2, 0.90],
    [-2.235, 0.8475, 0.36, 1.155, 1.970, 1.80, 0, 0.90], [-2.15, 0.8475, 0.36, 1.155, 1.975, 1.80, 0, 0.90], [-1.985, 0.8475, 0.36, 1.154, 1.975, 1.80, 2, 0.90],
    [-1.45, 0.8475, 0.36, 1.153, 1.975, 1.80, 1, 0.90], [-1.00, 0.8475, 0.36, 1.152, 1.975, 1.80, 0, 0.90], [-0.52, 0.8475, 0.36, 1.151, 1.975, 1.80, 2, 0.90],
    [-0.385, 0.8475, 0.36, 1.15, 1.975, 1.80, 2, 0.90], [0.10, 0.8475, 0.36, 1.15, 1.975, 1.80, 1, 0.90], [0.66, 0.8475, 0.36, 1.15, 1.975, 1.80, 2, 0.90],
    [0.785, 0.8475, 0.36, 1.15, 1.975, 1.80, 2, 0.90], [1.20, 0.8475, 0.36, 1.15, 1.975, 1.80, 2, 0.90], [1.38, 0.8475, 0.36, 1.15, 1.968, 1.80, 0, 0.90],
    [1.47, 0.8475, 0.36, 1.15, 1.955, 1.80, 1, 0.90], [1.53, 0.8475, 0.36, 1.15, 1.928, 1.80, 0, 0.90], [1.58, 0.8475, 0.36, 1.15, 1.875, 1.795, 2, 0.90],
    [1.68, 0.8475, 0.36, 1.15, 1.68, 1.60, 0, 0.90], [1.80, 0.8475, 0.36, 1.15, 1.446, 1.366, 1, 0.90], [1.88, 0.8472, 0.36, 1.148, 1.29, 1.21, 0, 0.90],
    [1.965, 0.8465, 0.36, 1.14, 1.158, 1.14, 2, 0.90], [2.06, 0.845, 0.36, 1.115, 1.135, 1.115, 0, 0.90], [2.15, 0.842, 0.358, 1.09, 1.108, 1.09, 1, 0.90],
    [2.215, 0.837, 0.356, 1.065, 1.08, 1.065, 0, 0.89], [2.25, 0.830, 0.355, 1.038, 1.05, 1.038, 2, 0.88], [2.268, 0.821, 0.354, 0.985, 0.995, 0.985, 0, 0.86],
    [2.28, 0.813, 0.352, 0.87, 0.88, 0.87, 1, 0.80], [2.292, 0.805, 0.35, 0.71, 0.72, 0.71, 0, 0.66], [2.300, 0.799, 0.345, 0.645, 0.655, 0.645, 2, 0.60],
    [2.312, 0.790, 0.338, 0.63, 0.64, 0.63, 0, 0.58], [2.326, 0.780, 0.33, 0.618, 0.628, 0.618, 1, 0.56], [2.338, 0.766, 0.325, 0.602, 0.612, 0.602, 0, 0.55],
    [2.3445, 0.748, 0.322, 0.575, 0.585, 0.575, 1, 0.52], [2.3475, 0.722, 0.325, 0.545, 0.555, 0.545, 2, 0.5]],
  section: hiaceSection, band: hiaceBand, lod2: [0, 2, 4, 6, 9, 10, 11, 14, 16],
  arch: { r: 0.40, lip: { w: 0.024, o: 0.006, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.19, n: 6, sw: 0.78, col: [0.66, 0.67, 0.69], cap: [0.62, 0.63, 0.65] },
  plateF: 0.45, plateR: 0.72,
  build: buildHiaceParts };
function buildHiaceParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K;
  const rr = (x0, y0, x1, y1, r, n = 4) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
  const trap = (a, b, c, d) => [[-b, a], [b, a], [d, c], [-d, c]]; // 下辺 y=a 半幅 b、上辺 y=c 半幅 d
  const resin = M.resin, dark = M.dark, black = M.black, silver = { c: [0.6, 0.61, 0.63] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const lf = lod === 2 ? 0.012 : lod ? 0.006 : 0; // LOD1/2 は面パッチが粗いので少し浮かせて埋没を防ぐ
  // ===== フロント：短く傾いた鼻、大きなヘッドライト（角を回り込む）、台形グリル（横桟）、大きなバンパー =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.3, 1.85, 1, 0.76, 26, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.425, 0.805], [0.70, 0.778], [0.855, 0.788], [0.905, 0.83], [0.905, 0.975], [0.83, 0.992], [0.45, 0.99], [0.418, 0.955]],
      HR: [0.02, 0.04, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02], bez: [0.07, 0.07, 0.08], bezIn: [0.15, 0.155, 0.165], lens, mat: 2, dome: [0.005, 0.007], seg: 0.024,
      discs: [{ u: 0.545, y: 0.893, ru: 0.078, ry: 0.07, lift: 0.001, cIn: [0.22, 0.23, 0.25], cOut: [0.3, 0.31, 0.33], mat: 0, n: 22 }, // 主反射鏡のリング
        { u: 0.545, y: 0.893, ru: 0.058, ry: 0.052, lift: 0.0025, cIn: [0.97, 0.97, 0.99], cOut: [0.6, 0.62, 0.66], mat: 2, n: 22 },
        { u: 0.69, y: 0.895, ru: 0.05, ry: 0.048, lift: 0.001, cIn: [0.22, 0.23, 0.25], cOut: [0.3, 0.31, 0.33], mat: 0, n: 18 },
        { u: 0.69, y: 0.895, ru: 0.036, ry: 0.034, lift: 0.0025, cIn: [0.9, 0.91, 0.94], cOut: [0.5, 0.52, 0.56], mat: 2, n: 18 }],
      zones: [{ poly: [[0.775, 0.80], [0.85, 0.797], [0.895, 0.835], [0.895, 0.885], [0.78, 0.885]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.46, 0.972], [0.6, 0.976], [0.75, 0.976], [0.88, 0.962]], w: 0.008, c: [0.92, 0.93, 0.95], mat: 2 }] }, lod);
    // 台形グリル：樹脂の外枠 → 奥の暗部 → 横桟（銀）
    FP(trap(0.752, 0.345, 0.982, 0.415), 0.003, resin);
    FP(trap(0.768, 0.325, 0.962, 0.392), 0.0045, dark);
    for (const y of lod ? [0.83, 0.9] : [0.795, 0.835, 0.875, 0.915]) { const hw = 0.325 + (y - 0.768) / 0.194 * 0.067; FP([[-hw, y], [hw, y], [hw + 0.002, y + 0.016], [-hw - 0.002, y + 0.016]], 0.007, silver); }
    if (lod === 0) { FP(trap(0.948, 0.39, 0.962, 0.392), 0.0055, { c: [0.1, 0.1, 0.11] }); // グリル開口の天井（奥行きの陰影）
      FL([[-0.42, 0.99], [0.42, 0.99]], 0.01, 0.003, silver); } // グリル上端のメッキ
    // バンパー：上面の折れ、ナンバー台座、下部の横長吸気口、コーナーの凹み（フォグ位置）、下端のリップ
    FP(rr(-0.21, 0.385, 0.21, 0.585, 0.015), 0.002 + lf * 0.5, shade(0.86));
    FP(trap(0.335, 0.53, 0.375, 0.5), 0.003, resin); FP(trap(0.343, 0.51, 0.369, 0.485), 0.0045, dark);
    both((s, m) => { FP(m(rr(0.5, 0.39, 0.665, 0.48, 0.025)), 0.003, resin); if (lod === 0) { FP(m(rr(0.515, 0.402, 0.65, 0.468, 0.02)), 0.0045, dark); FP(m(ellipse(0.6, 0.435, 0.03, 0.022, 12)), 0.006, { c: [0.75, 0.76, 0.78] }); } });
    if (lod === 0) {
      FL([[-0.74, 0.62], [-0.4, 0.636], [0.4, 0.636], [0.74, 0.62]], 0.01, 0.003, shade(1.14)); FL([[-0.74, 0.606], [-0.4, 0.622], [0.4, 0.622], [0.74, 0.606]], 0.008, 0.003, shade(0.8)); // バンパー上端の稜
      FL([[-0.79, 0.722], [0.79, 0.722]], 0.008, 0.003, shade(0.72)); // バンパーと車体の見切り
      FL([[-0.80, 1.005], [-0.45, 1.012], [0.45, 1.012], [0.80, 1.005]], 0.012, 0.002, shade(1.12)); // ボンネット先端の稜
      // カウル（フロントガラス下端の黒い樹脂）とワイパー2本（ほぼ垂直のガラスに沿って横たわる）
      TP([[-0.76, 1.94], [0.76, 1.94], [0.76, 1.985], [-0.76, 1.985]], 0.004, resin);
      const wy = x => S.topY(x, W.inv(x, 1.935)) + 0.016;
      for (const [x0, x1] of [[-0.1, -0.72], [0.52, -0.08]]) { gb.beam([x0, wy(x0) - 0.01, 1.955], [x0 + 0.04, wy(x0), 1.94], 0.016, black); gb.beam([x0 + 0.04, wy(x0) + 0.004, 1.94], [x1, wy(x1) + 0.022, 1.928], 0.01, black); }
      // アンダーミラー（助手席側＝左の前端。補助確認用の小さな凸面鏡）
      { const x = 0.74, z = 2.14, y0 = S.topY(x, W.inv(x, z)); gb.beam([x, y0 - 0.005, z], [x + 0.01, y0 + 0.09, z + 0.02], 0.012, black); proBlob(gb, [x + 0.01, y0 + 0.11, z + 0.03], 0.035, 0.028, 0.022, black, 10, 6, 0.7, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 > z + 0.04 ? { c: [0.45, 0.52, 0.6] } : black); }
    }
  } else {
    both((s, m) => { FP(m(rr(0.42, 0.78, 0.84, 0.99, 0.03)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.47, 0.83, 0.74, 0.96, 0.03)), 0.022, { c: [0.82, 0.83, 0.85], mat: 2 }); });
    FP(trap(0.76, 0.33, 0.975, 0.40), 0.012, { c: [0.1, 0.1, 0.11] });
    FP(trap(0.335, 0.52, 0.375, 0.5), 0.008, dark);
  }
  // ===== リア：垂直のバックドア、大きなリアガラス、両端の縦長テールランプ、ナンバーとガーニッシュ、ステップ付きバンパー =====
  RP(rr(-0.69, 1.245, 0.69, 1.885, 0.06), 0.003 + lf, M.frame, 0.16); // リアガラスの黒縁
  RP(rr(-0.66, 1.27, 0.66, 1.86, 0.045), 0.0045 + lf * 1.3, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) { RP(rr(-0.645, 1.70, 0.645, 1.845, 0.035), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16); // 空の映り込み（上部）
    RP(rr(-0.15, 1.895, 0.15, 1.918, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.135, 1.899, 0.135, 1.914, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウントストップ
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.012]; gb.beam(w(0.0, 1.3), w(-0.5, 1.36), 0.009, black); gb.beam([0.0, 1.29, S.rearZ(0, 1.29) + 0.004], w(0.0, 1.3), 0.016, black); } // リアワイパー
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.8, -1, 0.68, 56, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, { // 両端の縦長テールランプ（角を回り込む）
      HP: [[0.712, 0.70], [0.83, 0.70], [0.89, 0.72], [0.89, 1.17], [0.83, 1.19], [0.712, 1.19]],
      HR: [0.015, 0.02, 0.02, 0.02, 0.02, 0.015], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.04,
      zones: [{ poly: [[0.728, 0.86], [0.875, 0.86], [0.875, 0.965], [0.728, 0.965]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 },
        { poly: [[0.728, 0.72], [0.875, 0.722], [0.875, 0.84], [0.728, 0.84]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.75, 1.0], [0.75, 1.165]], w: 0.012, c: [0.92, 0.1, 0.12], mat: 4 }, { pts: [[0.84, 1.0], [0.84, 1.165]], w: 0.012, c: [0.92, 0.1, 0.12], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.71, 0.70, 0.835, 1.19, 0.02)), 0.025, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.23, 0.70, 0.23, 0.90, 0.02), 0.002 + lf * 0.5, shade(0.86)); // ナンバーの凹み（バックドア下部）
  RP(rr(-0.24, 0.915, 0.24, 0.975, 0.015), 0.003 + lf, lod ? resin : { c: [0.55, 0.56, 0.58] }); // ガーニッシュ（ハンドル・ナンバー灯）
  RP([[-0.80, 0.40], [0.80, 0.40], [0.80, 0.47], [-0.80, 0.47]], 0.003 + lf, resin); // バンパー下部
  if (lod === 0) {
    RP(rr(-0.12, 0.928, 0.12, 0.962, 0.01), 0.0045, dark); // ハンドルの手掛け
    RL([[-0.76, 0.672], [0.76, 0.672]], 0.012, 0.002, { c: [0.3, 0.3, 0.32] }); // バンパー上面のステップ（滑り止め）
    RL([[-0.80, 0.628], [0.80, 0.628]], 0.01, 0.003, shade(1.12)); RL([[-0.80, 0.615], [0.80, 0.615]], 0.007, 0.003, shade(0.78)); // バンパーの稜
    both((s, m) => { RP(m(rr(0.56, 0.48, 0.74, 0.505, 0.01)), 0.004, { c: [0.5, 0.03, 0.04] }); // 反射板
      RL(m([[0.695, 0.685], [0.695, 1.90], [0.6, 1.925], [0, 1.93]]), 0.006, 0.003, shade(0.5)); }); // バックドアの見切り
    RL([[-0.695, 0.685], [0.695, 0.685]], 0.006, 0.003, shade(0.5));
    RL([[-0.66, 1.215], [0.66, 1.215]], 0.01, 0.003, shade(1.13)); RL([[-0.66, 1.203], [0.66, 1.203]], 0.007, 0.003, shade(0.8)); // リアガラス下の横プレス
  }
  // ===== 側面：平らで高い側面、プレスライン（面の折れ）、雨どい、前ドア／スライドドア／リアクォーター、スライドレール =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[2.23, 0.906], [1.0, 0.906], [-1.6, 0.906], [-2.29, 0.906]], 0.01, 0.003, shade(1.13)); // プレスラインの稜の光
    SL(s, [[1.93, 1.155], [-1.985, 1.16]], 0.016, 0.004, black); // ベルトモール（窓の下端）
    SL(s, [[1.88, 1.205], [1.80, 1.36], [1.68, 1.595], [1.58, 1.79], [1.5, 1.80], [-1.985, 1.80]], 0.02, 0.004, black); // 窓の上枠（前はAピラー沿い）
    if (lod === 0) {
      SL(s, [[2.23, 0.888], [1.0, 0.888], [-1.6, 0.888], [-2.29, 0.888]], 0.012, 0.003, shade(0.78)); // 稜の下の陰
      for (const [z0, z1] of [[0.93, -0.74], [-1.635, -2.28]]) { SL(s, [[z0, 0.475], [z1, 0.475]], 0.008, 0.003, shade(1.1)); SL(s, [[z0, 0.463], [z1, 0.463]], 0.006, 0.003, shade(0.82)); } // ロッカーの段（前後アーチの間と後ろだけ）
      SL(s, [[1.48, 1.905], [0, 1.905], [-2.27, 1.905]], 0.008, 0.003, shade(1.18)); SL(s, [[1.48, 1.885], [0, 1.885], [-2.27, 1.885]], 0.006, 0.002, shade(0.7)); // 雨どいの光と陰
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      { const A = [[1.93, 1.14], [1.93, 0.80], [1.40, 0.80]]; for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 + k / 6 * Math.PI * 0.42; A.push([1.3825 + Math.cos(a) * 0.45, 0.3465 + Math.sin(a) * 0.45]); } A.push([0.95, 0.42], [0.785, 0.42], [0.785, 1.15]); SL(s, A, 0.006, 0.003, ln); } // 前ドアの見切り（前輪アーチの上を回る）
      SL(s, [[0.74, 1.87], [0.74, 0.42], [-0.43, 0.42], [-0.43, 1.87], [0.74, 1.87]], 0.006, 0.003, ln); // スライドドアの見切り
      SL(s, [[-0.50, 1.115], [-1.99, 1.115]], 0.03, 0.004, { c: [0.06, 0.06, 0.065] }); SL(s, [[-0.50, 1.097], [-1.99, 1.097]], 0.006, 0.003, shade(1.12)); // スライドレール（リアクォーター下の溝）
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const z of [0.79, 0.655, -0.38]) SL(s, [[z, 1.16], [z, 1.795]], 0.008, 0.004, sash); }
      for (const [z, w] of [[0.93, 0.075], [0.62, 0.07]]) { SP(s, ellipse(z, 1.06, w, 0.026, 14), 0.002, shade(0.68)); proBlob(gb, [s * (S.sideX(1.06, z) + 0.012), 1.062, z], 0.011, 0.015, w * 0.85, black, 10, 5, 0.5); } // ドアハンドル（黒い樹脂）
      SP(s, rr(2.03, 0.955, 2.11, 0.985, 0.012), 0.004, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }); // フェンダーのサイドターン
      if (s > 0) SL(s, [[-1.66, 0.88], [-1.66, 1.02], [-1.84, 1.02], [-1.84, 0.88], [-1.66, 0.88]], 0.005, 0.003, ln); // 給油口
    }
  }
  // 商用の大型ドアミラー（ドアの前角に黒い台座＋アーム、縦長のハウジング＋鏡＋ウインカー）。LOD1 は形だけ
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(1.2, 1.86), Z = 1.83, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), 1.22, 1.865], 0.022, 0.05, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.02), 1.22, 1.86], [s * (bx + 0.1), 1.26, Z + 0.01], 0.026, black); }
    proBlob(gb, [s * (bx + 0.16), 1.28, Z], 0.085, 0.118, 0.048, black, q[0], q[1], 0.5, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : black);
    if (lod === 0) proBlob(gb, [s * (bx + 0.16), 1.175, Z + 0.012], 0.06, 0.008, 0.022, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); }
  if (lod === 2) both((s, m) => { const bx = S.sideX(1.2, 1.86); gb.box(s > 0 ? bx : -bx - 0.2, 1.17, 1.80, s > 0 ? bx + 0.2 : -bx, 1.39, 1.86, black); });
}

// ---- 駐車車両の焼き込み（LOD2）の雛形キャッシュ（2026-12-12 stage-perf） ----
//  車種ごとに LOD2 を1回だけ原点で生成して保持し、焼き込みのたびに「位置・向きの変換（GB.setXf と同じ式）／塗装色（mat1 の頂点 → 色×塗装、mat0）
//  ／ナンバーのアトラス位置」だけを書き換えて写す。buildHull(m, gb, { lod: 2, paint, plateUV }) を setXf 付きで呼んだ結果と頂点配列が完全一致する
//  （全車種×塗装×ナンバー×位置で検証：work-shots/cars-opus-20261211/pilot-tools/verify-bake.mjs）。
const BAKE_LAY = -7777, bakeTpl = new Map();
export function bakeHull(p, gb, paint, pu) {
  if (gb.patchK != null || !paint || !pu) { buildHull(p, gb, { paint, lod: 2, plateUV: pu }); return; } // 雛形と条件が違う場合（面パッチの細かさを持ち込む GB 等）は従来どおり
  let t = bakeTpl.get(p);
  if (!t) { const g = new GB(); buildHull(p, g, { lod: 2, plateUV: [0, 0, BAKE_LAY] }); t = Float64Array.from(g.a); bakeTpl.set(p, t); }
  const a = gb.a, X = gb.xf;
  for (let i = 0; i < t.length; i += 13) {
    let px = t[i], py = t[i + 1], pz = t[i + 2], nx = t[i + 3], ny = t[i + 4], nz = t[i + 5], c0 = t[i + 6], c1 = t[i + 7], c2 = t[i + 8], u = t[i + 9], v = t[i + 10], mat = t[i + 11], lay = t[i + 12];
    if (X) { const qx = px * X.c + pz * X.s + X.x, qz = -px * X.s + pz * X.c + X.z; px = qx; py = py + X.y; pz = qz; const mx = nx * X.c + nz * X.s, mz = -nx * X.s + nz * X.c; nx = mx; nz = mz; }
    if (mat === 1) { c0 = paint[0] * c0; c1 = paint[1] * c1; c2 = paint[2] * c2; mat = 0; }
    if (lay === BAKE_LAY) { u = pu[0] + u; v = pu[1] + v; lay = pu[2]; }
    a.push(px, py, pz, nx, ny, nz, c0, c1, c2, u, v, mat, lay);
  }
}


// ---- 軽A（2026-12-12）共通の小道具：角丸長方形の輪郭（N-BOX/プリウスの局所関数 rr と同じ形。既存出力には使わない新規関数） ----
const proRR = (x0, y0, x1, y1, r, n = 4) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };

// ---- スズキ アルト（HA37S 9代目・2021年〜）専用モデル。L3.395 W1.475 H1.525、wb は実寸 2.46（DEFS と同じ） ----
//  背の低い5ドアハッチ。丸く柔らかい「やさしい」造形：やや長めのボンネット、丸いショルダーと強めのタンブルホーム、
//  後ろへ少し下がる丸いルーフ、立ち気味のリアガラスと直立したバックドア下部。6ライト（小さなリアクォーター窓）。
//  断面（半分、床中央→屋根中央の15点）：床 → シル → ドア下部の丸い膨らみ → 最大幅 → 丸いショルダー → ベルトの段
//   → 側面ガラス（タンブルホーム 21%）→ 窓枠 → 大きく丸いルーフ肩 → ルーフ中央（2.5cm のクラウン）。
function altoSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.935, x11 = x10 - (wtop - tb) * 0.21;
  const y12 = Math.max(wtop + 0.006, top - (0.05 + 0.016 * g)), x12 = hw * 0.9 + (x11 - 0.016 - hw * 0.9) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.012 - 0.012 * g), x13 = hw * (0.66 + 0.16 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.952, Y(0.235)], [hw * 0.978, Y(0.31)], [hw * 0.993, Y(0.40)], [hw, Y(0.50)], [hw * 0.999, Y(0.58)], [hw * 0.993, Y(0.66)],
    [hw * 0.98, tb - 0.075 * s], [hw * 0.958, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
// 側面ガラス（辺10）：前ドア｜Bピラー（黒）｜後ドア｜後ドアのサッシ｜リアクォーター（小窓）｜Dピラー（ボディ色）
const ALTO_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.165, 'black'], [-0.86, 'glass'], [-0.905, 'black'], [-1.06, 'glass']];
const ALTO_WS = [0.17, 0.985], ALTO_RG = [-1.655, -1.38];
function altoBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > ALTO_WS[0] && zm < ALTO_WS[1], rg = zm > ALTO_RG[0] && zm < ALTO_RG[1];
  if (b === 10) { for (const [z, k] of ALTO_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return rg ? 'black' : 'paint'; // Aピラーはボディ色
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
}
PRO['アルト'] = { gen: 'スズキ HA37S（9代目・2021年〜）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.281, tireW: 0.145, track: 1.295,
  bowF: 0.09, bowFz: 1.30, bowR: 0.05, bowRz: -1.40, step0: 0.11, bulge: 0.03, glassY0: 0.95, glassY1: 1.48,
  sec: [
    [-1.6975, 0.625, 0.30, 0.86, 0.92, 0.86, 2], [-1.695, 0.665, 0.262, 0.92, 0.965, 0.9, 1], [-1.688, 0.698, 0.232, 0.955, 1.0, 0.935, 2],
    [-1.672, 0.72, 0.205, 0.985, 1.05, 0.975, 2], [-1.645, 0.731, 0.188, 1.0, 1.1, 1.025, 2], [-1.60, 0.736, 0.178, 1.015, 1.16, 1.085, 2],
    [-1.52, 0.7375, 0.175, 1.02, 1.235, 1.16, 1], [-1.43, 0.7375, 0.175, 1.02, 1.31, 1.235, 2], [-1.335, 0.7375, 0.175, 1.02, 1.365, 1.29, 1],
    [-1.20, 0.7375, 0.175, 1.015, 1.405, 1.33, 2], [-0.90, 0.7375, 0.175, 1.005, 1.46, 1.385, 1], [-0.55, 0.7375, 0.175, 0.995, 1.5, 1.423, 2],
    [-0.20, 0.7375, 0.175, 0.985, 1.525, 1.448, 1], [0.05, 0.7375, 0.175, 0.975, 1.512, 1.437, 2], [0.17, 0.7375, 0.175, 0.97, 1.485, 1.41, 1],
    [0.36, 0.7375, 0.175, 0.962, 1.395, 1.32, 0], [0.56, 0.7375, 0.175, 0.953, 1.28, 1.205, 2], [0.76, 0.7375, 0.175, 0.945, 1.15, 1.075, 0],
    [0.985, 0.7375, 0.175, 0.935, 0.985, 0.935, 2], [1.06, 0.7375, 0.175, 0.92, 0.945, 0.92, 1], [1.20, 0.7375, 0.175, 0.9, 0.92, 0.9, 2],
    [1.36, 0.737, 0.177, 0.876, 0.895, 0.876, 0], [1.48, 0.734, 0.18, 0.858, 0.875, 0.858, 1], [1.565, 0.728, 0.186, 0.838, 0.855, 0.838, 2],
    [1.615, 0.718, 0.196, 0.812, 0.846, 0.812, 0], [1.65, 0.703, 0.21, 0.775, 0.81, 0.775, 2], [1.675, 0.682, 0.228, 0.72, 0.755, 0.72, 0],
    [1.69, 0.655, 0.25, 0.645, 0.68, 0.645, 2], [1.6975, 0.605, 0.282, 0.53, 0.565, 0.53, 2]],
  section: altoSection, band: altoBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.325, lip: { w: 0.022, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.165, n: 6, sw: 0.5, cover: 1, col: [0.74, 0.75, 0.77], cap: [0.45, 0.46, 0.48] },
  plateF: 0.335, plateR: 0.585,
  build: buildAltoParts };
function buildAltoParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：横長で内側が少し下がる角丸ライト（丸いリフレクター＋外側のウインカー）、間に細い横長グリル、下部に口を開けた大きな台形グリル =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.3, 1, 0.66, 21, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.30, 0.715], [0.42, 0.688], [0.66, 0.70], [0.80, 0.74], [0.825, 0.81], [0.74, 0.87], [0.50, 0.882], [0.32, 0.848]],
      HR: [0.03, 0.05, 0.06, 0.035, 0.03, 0.06, 0.05, 0.03], bez: [0.08, 0.08, 0.09], bezIn: [0.14, 0.145, 0.155], lens, mat: 2, dome: [0.005, 0.007], seg: 0.024,
      discs: [{ u: 0.47, y: 0.782, ru: 0.074, ry: 0.07, lift: 0.001, cIn: [0.22, 0.23, 0.25], cOut: [0.3, 0.31, 0.33], mat: 0, n: 22 },
        { u: 0.47, y: 0.782, ru: 0.052, ry: 0.048, lift: 0.0025, cIn: [0.96, 0.97, 0.99], cOut: [0.6, 0.62, 0.66], mat: 2, n: 18 }],
      zones: [{ poly: [[0.665, 0.725], [0.785, 0.752], [0.795, 0.82], [0.67, 0.835]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.56, 0.735], [0.63, 0.74], [0.64, 0.815], [0.56, 0.82]], w: 0.006, c: [0.55, 0.56, 0.6], mat: 0 }] }, lod);
    // ライトの間：細い横長グリル（黒の開口＋メッキの横桟）と、その上のボディ色の面
    FP(rr(-0.33, 0.725, 0.33, 0.792, 0.025, 3), 0.003, resin);
    FP(rr(-0.315, 0.733, 0.315, 0.784, 0.02, 3), 0.0045, dark);
    if (lod === 0) FP(rr(-0.30, 0.754, 0.30, 0.764, 0.004, 2), 0.007, { c: [0.72, 0.73, 0.76] });
    // 下部：口を開けた大きな台形グリル（外枠 → 奥の暗部 → 天井の陰影 → 横桟）。ナンバーはこの前に付く
    FP([[-0.36, 0.255], [0.36, 0.255], [0.45, 0.33], [0.44, 0.50], [0.30, 0.525], [0, 0.535], [-0.30, 0.525], [-0.44, 0.50], [-0.45, 0.33]], 0.003, resin);
    FP([[-0.34, 0.27], [0.34, 0.27], [0.425, 0.335], [0.418, 0.485], [0.29, 0.508], [0, 0.518], [-0.29, 0.508], [-0.418, 0.485], [-0.425, 0.335]], 0.0045, dark);
    if (lod === 0) { FP([[-0.41, 0.47], [0.41, 0.47], [0.29, 0.493], [0, 0.503], [-0.29, 0.493]], 0.0055, { c: [0.1, 0.1, 0.11] });
      for (const y of [0.33, 0.39, 0.445]) FP([[-0.41, y], [0.41, y], [0.41, y + 0.01], [-0.41, y + 0.01]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
    // バンパーの角：縦の小さな凹み（反射板風）と、ライト下の折れ
    both((s, m) => { FP(m(rr(0.52, 0.36, 0.60, 0.46, 0.02)), 0.003, resin); if (lod === 0) FP(m(rr(0.533, 0.375, 0.588, 0.445, 0.015)), 0.0045, { c: [0.35, 0.36, 0.38] }); });
    if (lod === 0) { FL([[-0.66, 0.62], [-0.3, 0.635], [0.3, 0.635], [0.66, 0.62]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.606], [-0.3, 0.62], [0.3, 0.62], [0.64, 0.606]], 0.008, 0.003, shade(0.8));
      FL([[-0.58, 0.855], [-0.3, 0.862], [0.3, 0.862], [0.58, 0.855]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      // カウルとワイパー2本
      TP([[-0.64, 0.975], [0.64, 0.975], [0.64, 1.03], [-0.64, 1.03]], 0.004, resin);
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.97)) + 0.02; gb.beam([x0, y(x0), 1.0], [x0 + 0.04, y(x0) + 0.012, 0.98], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.98], [x1, y(x1) + 0.03, 0.93], 0.009, black); }
      // ボンネットの2本のプレス（中央の膨らみの縁）
      for (const s of [1, -1]) TP([[s * 0.36, 1.0], [s * 0.37, 1.0], [s * 0.42, 1.58], [s * 0.41, 1.58]], 0.003, shade(1.1)); }
  } else {
    both((s, m) => { FP(m(rr(0.33, 0.70, 0.68, 0.84, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.42, 0.73, 0.55, 0.81, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.33, 0.73], [0.33, 0.73], [0.33, 0.79], [-0.33, 0.79]], 0.008, dark);
    FP([[-0.34, 0.27], [0.34, 0.27], [0.42, 0.335], [0.42, 0.49], [-0.42, 0.49], [-0.42, 0.335]], 0.006, dark);
  }
  // ===== リア：立ち気味のリアガラス（バンドで描く）、角を回り込む縦長の角丸テール、バックドアのナンバーとガーニッシュ =====
  if (lod === 0) { RP(rr(-0.11, 1.255, 0.11, 1.275, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.1, 1.258, 0.1, 1.272, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウントストップ
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.02), w(-0.38, 1.16), 0.008, black); gb.beam([0.02, 1.02, S.rearZ(0.02, 1.02) + 0.004], w(0.02, 1.02), 0.014, black); } // リアワイパー
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.72, 40, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.585, 0.77], [0.72, 0.77], [0.79, 0.80], [0.80, 1.06], [0.76, 1.09], [0.61, 1.075], [0.58, 1.04]],
      HR: [0.03, 0.04, 0.04, 0.04, 0.035, 0.03, 0.03], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.61, 0.985], [0.76, 0.99], [0.77, 1.05], [0.615, 1.04]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.61, 0.80], [0.74, 0.80], [0.75, 0.86], [0.61, 0.86]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.63, 0.92], [0.70, 0.93], [0.77, 0.935]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.59, 0.78, 0.65, 1.07, 0.02)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.565, 0.22, 0.775, 0.025), 0.002, shade(0.86)); // ナンバーの凹み（バックドア下部）
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin); // バンパー下部
  if (lod === 0) {
    RP(rr(-0.2, 0.80, 0.2, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] }); // ハンドルのガーニッシュ（メッキ）
    RL([[-0.56, 0.935], [0.56, 0.935]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.922], [0.56, 0.922]], 0.008, 0.003, shade(0.78)); // ガラス下の折れ
    RL([[-0.66, 0.50], [0.66, 0.50]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.488], [0.66, 0.488]], 0.007, 0.003, shade(0.78)); // バンパー上端
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] }); // 反射板
      RL(m([[0.56, 0.52], [0.56, 0.97], [0.535, 1.02]]), 0.006, 0.003, shade(0.5)); }); // バックドアの見切り
  }
  // ===== 側面 =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.17, 1.415], [-0.6, 1.428], [0.12, 1.405], [0.45, 1.245], [0.93, 0.98]], 0.022, 0.003, black); // 窓枠の上縁（ドアサッシの黒）
    SL(s, [[0.95, 0.94], [0, 0.97], [-0.88, 0.989], [-1.16, 0.993]], 0.012, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.945, 0.94], [0.92, 0.62], [0.83, 0.46], [0.83, 0.25]], 0.006, 0.003, ln); // 前ドア前端
      SL(s, [[-0.115, 0.97], [-0.115, 0.25]], 0.006, 0.003, ln); // 前ドア後端＝後ドア前端
      SL(s, [[-0.885, 0.985], [-0.92, 0.7], [-0.93, 0.58], [-0.98, 0.5], [-1.04, 0.47]], 0.006, 0.003, ln); // 後ドア後端（後輪アーチを避ける）
      SL(s, [[0.83, 0.25], [-0.78, 0.25]], 0.006, 0.003, ln); // ドア下端
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of [[-0.068, 1.43], [-0.168, 1.43], [-0.862, 1.43], [-0.902, 1.43]]) SL(s, [[z, 0.99], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[1.45, 0.86], [0.6, 0.905], [-0.4, 0.93], [-1.4, 0.955]], 0.011, 0.002, shade(1.13)); SL(s, [[1.45, 0.848], [0.6, 0.892], [-0.4, 0.917], [-1.4, 0.942]], 0.007, 0.002, shade(0.8)); // ショルダーのプレス（前から後ろへ）
      SL(s, [[0.84, 0.43], [-0.92, 0.425]], 0.01, 0.002, shade(1.1)); // ドア下部の膨らみの光
      for (const z of [0.15, -0.36]) { SP(s, ellipse(z, 0.875, 0.065, 0.026, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.875, z) + 0.011), 0.878, z], 0.01, 0.013, 0.06, paint, 10, 5, 0.5); } // ドアハンドル
      if (s < 0) SL(s, [[-1.2, 0.72], [-1.2, 0.83], [-1.35, 0.83], [-1.35, 0.72], [-1.2, 0.72]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.72, 1.36) + 0.004), 0.72, 1.36], 0.006, 0.014, 0.032, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); // フェンダーのサイドウインカー
    }
  }
  // ドアミラー（ドアに付く台座＋ボディ色のハウジング＋鏡）。全幅 約1.68m
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(0.96, 0.9), Z = 0.84, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), 0.985, Z + 0.04], 0.026, 0.026, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.018), 0.99, Z + 0.03], [s * (bx + 0.05), 1.01, Z + 0.005], 0.02, black); }
    proBlob(gb, [s * (bx + 0.075), 1.035, Z], 0.07, 0.05, 0.042, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : paint); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -0.9) + 0.016, -0.9], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ（ベース）
}


// ---- スズキ ワゴンR（MH95S 6代目・2017年〜／2022年改良の標準顔）専用モデル。L3.395 W1.475 H1.65、wb は実寸 2.46（DEFS と同じ） ----
//  背の高い5ドアのスーパーハイト手前の箱形ワゴン：高く平らなルーフ、立ったフロントガラスと短めのボンネット、ほぼ直立したバックドア、
//  平らで広い側面（ショルダーの面取り）、低いベルトと大きな窓、細いBピラー。顔は横長の薄いライトを黒帯＋メッキ桁でつなぐ「横一文字」、下に幅広の開口。
function wagonSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.962, x11 = x10 - (wtop - tb) * 0.13;
  const y12 = Math.max(wtop + 0.006, top - (0.04 + 0.014 * g)), x12 = hw * 0.93 + (x11 - 0.014 - hw * 0.93) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.009 - 0.009 * g), x13 = hw * (0.68 + 0.14 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.958, Y(0.235)], [hw * 0.982, Y(0.31)], [hw * 0.994, Y(0.39)], [hw, Y(0.47)], [hw, Y(0.56)], [hw * 0.998, Y(0.64)],
    [hw * 0.99, tb - 0.07 * s], [hw * 0.975, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
// 側面ガラス（辺10）：Aピラー付け根（ボディ色）｜前ドア｜Bピラー（細い黒）｜後ドア｜Dピラー（ボディ色）
const WAG_WIN = [[0.985, 'paint'], [0.95, 'black'], [-0.055, 'glass'], [-0.17, 'black'], [-1.19, 'glass']];
const WAG_WS = [0.30, 1.01];
function wagonBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > WAG_WS[0] && zm < WAG_WS[1];
  if (b === 10) { for (const [z, k] of WAG_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws ? 'black' : 'paint';
  if (b === 12) return ws ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws ? 'glass' : 'paint';
}
PRO['ワゴンR'] = { gen: 'スズキ MH95S（6代目・2017年〜／2022年改良の標準顔）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.07, bowFz: 1.32, bowR: 0.035, bowRz: -1.43, step0: 0.11, bulge: 0.028, glassY0: 0.98, glassY1: 1.64,
  sec: [
    [-1.6975, 0.625, 0.30, 0.80, 1.42, 1.34, 2], [-1.695, 0.665, 0.262, 0.86, 1.50, 1.42, 1], [-1.688, 0.698, 0.232, 0.90, 1.55, 1.47, 2],
    [-1.672, 0.72, 0.205, 0.93, 1.585, 1.51, 2], [-1.645, 0.731, 0.188, 0.95, 1.612, 1.54, 2], [-1.60, 0.736, 0.178, 0.96, 1.636, 1.56, 2],
    [-1.45, 0.7375, 0.175, 0.975, 1.646, 1.571, 0], [-1.2, 0.7375, 0.175, 0.98, 1.649, 1.574, 2], [-0.9, 0.7375, 0.175, 0.98, 1.650, 1.575, 1],
    [-0.55, 0.7375, 0.175, 0.98, 1.650, 1.575, 2], [-0.2, 0.7375, 0.175, 0.98, 1.649, 1.574, 1], [0.05, 0.7375, 0.175, 0.98, 1.645, 1.57, 2],
    [0.22, 0.7375, 0.175, 0.98, 1.636, 1.561, 1], [0.36, 0.7375, 0.175, 0.98, 1.585, 1.51, 2], [0.52, 0.7375, 0.175, 0.98, 1.445, 1.37, 0],
    [0.70, 0.7375, 0.175, 0.98, 1.285, 1.21, 0], [0.88, 0.7375, 0.175, 0.98, 1.125, 1.05, 1], [1.02, 0.7375, 0.175, 0.985, 1.04, 0.985, 2],
    [1.10, 0.7375, 0.175, 0.97, 1.03, 0.97, 1], [1.22, 0.7375, 0.175, 0.95, 1.005, 0.95, 2], [1.38, 0.737, 0.177, 0.925, 0.975, 0.925, 0],
    [1.50, 0.734, 0.18, 0.90, 0.95, 0.90, 1], [1.575, 0.728, 0.186, 0.88, 0.93, 0.88, 2], [1.625, 0.718, 0.196, 0.855, 0.90, 0.855, 0],
    [1.655, 0.703, 0.21, 0.82, 0.86, 0.82, 2], [1.678, 0.682, 0.228, 0.77, 0.805, 0.77, 0], [1.692, 0.655, 0.25, 0.69, 0.725, 0.69, 2],
    [1.6975, 0.605, 0.282, 0.55, 0.59, 0.55, 2]],
  section: wagonSection, band: wagonBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.325, lip: { w: 0.024, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.172, n: 5, sw: 0.62, cover: 1, col: [0.76, 0.77, 0.79], cap: [0.48, 0.49, 0.51] },
  plateF: 0.355, plateR: 0.62,
  build: buildWagonParts };
function buildWagonParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：薄い横長ライト（丸いプロジェクター＋外側ウインカー）、間は黒い帯とメッキの横桁（横一文字）、下に幅広の開口と両端の縦スリット =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.32, 1, 0.72, 20, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.28, 0.815], [0.38, 0.775], [0.68, 0.783], [0.80, 0.815], [0.828, 0.875], [0.74, 0.935], [0.42, 0.93], [0.29, 0.885]],
      HR: [0.03, 0.04, 0.04, 0.035, 0.03, 0.04, 0.04, 0.03], bez: [0.08, 0.08, 0.09], bezIn: [0.14, 0.145, 0.155], lens, mat: 2, dome: [0.005, 0.006], seg: 0.024,
      discs: [{ u: 0.52, y: 0.855, ru: 0.072, ry: 0.05, lift: 0.001, cIn: [0.22, 0.23, 0.25], cOut: [0.3, 0.31, 0.33], mat: 0, n: 20 },
        { u: 0.52, y: 0.855, ru: 0.053, ry: 0.036, lift: 0.0025, cIn: [0.96, 0.97, 0.99], cOut: [0.6, 0.62, 0.66], mat: 2, n: 18 }],
      zones: [{ poly: [[0.675, 0.80], [0.795, 0.825], [0.81, 0.875], [0.69, 0.915]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.40, 0.884], [0.52, 0.888], [0.64, 0.888]], w: 0.006, c: [0.9, 0.91, 0.93], mat: 2 }] }, lod);
    // ライトの間：黒い帯＋メッキの横桁
    FP(rr(-0.325, 0.805, 0.325, 0.892, 0.022, 3), 0.003, resin);
    FP(rr(-0.31, 0.815, 0.31, 0.88, 0.018, 3), 0.0045, dark);
    if (lod === 0) { FP(rr(-0.30, 0.842, 0.30, 0.854, 0.004, 2), 0.007, { c: [0.74, 0.75, 0.78] }); FP(rr(-0.30, 0.822, 0.30, 0.829, 0.003, 2), 0.0065, { c: [0.6, 0.61, 0.64] }); }
    // 下部：幅広の台形の開口（外枠 → 奥の暗部 → 天井の陰影 → 縦のルーバー）。ナンバーは開口の前
    FP([[-0.50, 0.26], [0.50, 0.26], [0.52, 0.34], [0.47, 0.52], [0.28, 0.545], [0, 0.553], [-0.28, 0.545], [-0.47, 0.52], [-0.52, 0.34]], 0.003, resin);
    FP([[-0.48, 0.275], [0.48, 0.275], [0.50, 0.345], [0.455, 0.505], [0.27, 0.528], [0, 0.536], [-0.27, 0.528], [-0.455, 0.505], [-0.50, 0.345]], 0.0045, dark);
    if (lod === 0) { FP([[-0.45, 0.49], [0.45, 0.49], [0.27, 0.512], [0, 0.52], [-0.27, 0.512]], 0.0055, { c: [0.1, 0.1, 0.11] });
      for (const x of [-0.40, -0.30, 0.30, 0.40]) FP([[x - 0.006, 0.29], [x + 0.006, 0.29], [x + 0.006, 0.48], [x - 0.006, 0.48]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
    // バンパーの両端：縦スリット（エアカーテン風）とフォグ座
    both((s, m) => { FP(m(rr(0.555, 0.30, 0.63, 0.47, 0.022)), 0.003, resin); if (lod === 0) { FP(m(rr(0.566, 0.315, 0.62, 0.455, 0.016)), 0.0045, { c: [0.06, 0.06, 0.065] }); FP(m(rr(0.575, 0.33, 0.61, 0.345, 0.004)), 0.006, { c: [0.14, 0.14, 0.15] }); } });
    if (lod === 0) { FL([[-0.66, 0.63], [-0.3, 0.645], [0.3, 0.645], [0.66, 0.63]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.616], [-0.3, 0.63], [0.3, 0.63], [0.64, 0.616]], 0.008, 0.003, shade(0.8));
      FL([[-0.6, 0.9], [-0.3, 0.909], [0.3, 0.909], [0.6, 0.9]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.64, 1.0], [0.64, 1.0], [0.64, 1.055], [-0.64, 1.055]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.995)) + 0.02; gb.beam([x0, y(x0), 1.025], [x0 + 0.04, y(x0) + 0.012, 1.005], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 1.005], [x1, y(x1) + 0.03, 0.96], 0.009, black); } }
  } else {
    both((s, m) => { FP(m(rr(0.31, 0.795, 0.68, 0.9, 0.03)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.42, 0.82, 0.58, 0.88, 0.025)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.33, 0.808], [0.33, 0.808], [0.33, 0.89], [-0.33, 0.89]], 0.008, dark);
    FP([[-0.48, 0.275], [0.48, 0.275], [0.50, 0.345], [0.45, 0.51], [-0.45, 0.51], [-0.50, 0.345]], 0.006, dark);
  }
  // ===== リア：ほぼ直立の大きなリアガラス（黒縁・映り込み）、両端の縦長テール、ナンバーはバックドア下部 =====
  RP(lod ? rr(-0.55, 0.95, 0.55, 1.50, 0.07) : rr(-0.605, 0.92, 0.605, 1.6, 0.07), lod ? 0.012 : 0.003, M.frame, 0.16);
  RP(lod ? rr(-0.53, 0.97, 0.53, 1.48, 0.05) : rr(-0.535, 0.985, 0.535, 1.545, 0.05), lod ? 0.016 : 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) { RP(rr(-0.52, 1.42, 0.52, 1.53, 0.04), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16);
    RP(rr(-0.14, 1.598, 0.14, 1.618, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.125, 1.601, 0.125, 1.615, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウントストップ
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.012]; gb.beam(w(0.02, 0.99), w(-0.38, 1.1), 0.008, black); gb.beam([0.02, 0.99, S.rearZ(0.02, 0.99) + 0.004], w(0.02, 0.99), 0.014, black); } // リアワイパー
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 48, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.60, 0.80], [0.735, 0.80], [0.785, 0.83], [0.80, 1.19], [0.765, 1.225], [0.625, 1.225], [0.595, 1.19]],
      HR: [0.02, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      zones: [{ poly: [[0.62, 1.01], [0.765, 1.01], [0.77, 1.07], [0.625, 1.07]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.62, 0.84], [0.755, 0.84], [0.76, 0.9], [0.625, 0.9]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.69, 0.92], [0.695, 1.0]], w: 0.012, c: [0.92, 0.12, 0.14], mat: 4 }, { pts: [[0.695, 1.09], [0.70, 1.17]], w: 0.012, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.6, 0.8, 0.65, 1.2, 0.015)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.60, 0.22, 0.81, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.29], [0.6, 0.29], [0.63, 0.34], [-0.63, 0.34]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.16, 0.835, 0.16, 0.865, 0.01), 0.004, { c: [0.6, 0.61, 0.64] }); // ハンドルのガーニッシュ（メッキ）
    RL([[-0.58, 0.925], [0.58, 0.925]], 0.011, 0.003, shade(1.14)); RL([[-0.58, 0.912], [0.58, 0.912]], 0.008, 0.003, shade(0.78)); // ガラス下の折れ
    RL([[-0.66, 0.54], [0.66, 0.54]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.528], [0.66, 0.528]], 0.007, 0.003, shade(0.78)); // バンパー上端
    both((s, m) => { RP(m(rr(0.48, 0.38, 0.6, 0.415, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] });
      RL(m([[0.58, 0.58], [0.58, 1.45], [0.5, 1.60], [0, 1.62]]), 0.006, 0.003, shade(0.5)); });
  }
  // ===== 側面 =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.19, 1.562], [-0.6, 1.565], [0.12, 1.558], [0.34, 1.505], [0.5, 1.36], [0.9, 1.03]], 0.036, 0.003, black); // 窓枠の上縁
    SL(s, [[0.95, 0.985], [0, 0.982], [-0.9, 0.978], [-1.3, 0.975]], 0.019, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.945, 0.985], [0.92, 0.62], [0.83, 0.46], [0.83, 0.25]], 0.006, 0.003, ln); // 前ドア前端
      SL(s, [[-0.108, 0.985], [-0.108, 0.25]], 0.006, 0.003, ln); // 前ドア後端
      SL(s, [[-1.0, 0.985], [-1.0, 0.7], [-1.0, 0.58], [-1.04, 0.5], [-1.08, 0.47]], 0.006, 0.003, ln); // 後ドア後端（後輪アーチ手前）
      SL(s, [[0.83, 0.25], [-0.95, 0.25]], 0.006, 0.003, ln); // ドア下端
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of [[-0.052, 1.56], [-0.172, 1.56], [-1.0, 1.55]]) SL(s, [[z, 0.985], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[1.40, 0.835], [0.6, 0.892], [-0.4, 0.912], [-1.45, 0.93]], 0.011, 0.002, shade(1.13)); SL(s, [[1.40, 0.823], [0.6, 0.88], [-0.4, 0.9], [-1.45, 0.918]], 0.007, 0.002, shade(0.8)); // ショルダーの面取り
      SL(s, [[0.84, 0.43], [-0.95, 0.43]], 0.01, 0.002, shade(1.1)); // ドア下部の光
      for (const z of [0.17, -0.34]) { SP(s, ellipse(z, 0.915, 0.065, 0.026, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.915, z) + 0.011), 0.918, z], 0.01, 0.013, 0.06, paint, 10, 5, 0.5); } // ドアハンドル
      if (s < 0) SL(s, [[-1.25, 0.72], [-1.25, 0.83], [-1.4, 0.83], [-1.4, 0.72], [-1.25, 0.72]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.74, 1.38) + 0.004), 0.74, 1.38], 0.006, 0.014, 0.032, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); // サイドウインカー
    }
  }
  // ドアミラー（台座＋ボディ色のハウジング＋鏡）。全幅 約1.70m
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(1.0, 0.93), Z = 0.9, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), 1.02, Z + 0.04], 0.026, 0.026, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.018), 1.025, Z + 0.03], [s * (bx + 0.05), 1.045, Z + 0.005], 0.02, black); }
    proBlob(gb, [s * (bx + 0.078), 1.07, Z], 0.07, 0.054, 0.044, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : paint); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -1.0) + 0.016, -1.0], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ
}

// ---- ダイハツ ムーヴ（LA150S 6代目・2014〜2023年、2017年改良後の標準）専用モデル。L3.395 W1.475 H1.63、wb は DEFS と同じ 2.46 ----
//  丸みのある背高ハッチ：アルトより一段高く、寝かせたフロントガラスと後ろへ緩く下がる丸いルーフ、大きく傾斜したリアガラスと短いハッチ、
//  ベルトが後ろへ向かってわずかに上がる楔形の側面（キャラクターライン）、フェンダーを張った丸い肩。顔は外側が吊り上がった細いライトと上下2段のグリル。
function moveSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.8, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.94, x11 = x10 - (wtop - tb) * 0.18;
  const y12 = Math.max(wtop + 0.006, top - (0.05 + 0.014 * g)), x12 = hw * 0.905 + (x11 - 0.016 - hw * 0.905) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.012 - 0.012 * g), x13 = hw * (0.66 + 0.16 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.955, Y(0.235)], [hw * 0.98, Y(0.31)], [hw * 0.994, Y(0.40)], [hw, Y(0.50)], [hw * 0.999, Y(0.585)], [hw * 0.994, Y(0.665)],
    [hw * 0.982, tb - 0.075 * s], [hw * 0.962, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
// 側面ガラス（辺10）：前ドア｜Bピラー（黒）｜後ドア｜Dピラー（ボディ色。ここから大きなリアガラスの縁へ）
const MOVE_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-1.12, 'glass']];
const MOVE_WS = [0.19, 1.0], MOVE_RG = [-1.655, -1.425];
function moveBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > MOVE_WS[0] && zm < MOVE_WS[1], rg = zm > MOVE_RG[0] && zm < MOVE_RG[1];
  if (b === 10) { for (const [z, k] of MOVE_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws || rg ? 'black' : 'paint';
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
}
PRO['ムーヴ'] = { gen: 'ダイハツ LA150S（6代目・2014〜2023年、2017年改良後の標準）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.08, bowFz: 1.31, bowR: 0.045, bowRz: -1.42, step0: 0.11, bulge: 0.03, glassY0: 0.97, glassY1: 1.6,
  sec: [
    [-1.6975, 0.625, 0.30, 0.84, 0.93, 0.84, 2], [-1.695, 0.665, 0.262, 0.9, 1.0, 0.9, 1], [-1.688, 0.698, 0.232, 0.93, 1.05, 0.975, 2],
    [-1.672, 0.72, 0.205, 0.955, 1.1, 1.025, 2], [-1.645, 0.731, 0.188, 0.975, 1.16, 1.085, 2], [-1.60, 0.736, 0.178, 0.99, 1.23, 1.155, 2],
    [-1.52, 0.7375, 0.175, 1.0, 1.32, 1.245, 1], [-1.43, 0.7375, 0.175, 1.0, 1.395, 1.32, 2], [-1.335, 0.7375, 0.175, 1.0, 1.455, 1.38, 1],
    [-1.20, 0.7375, 0.175, 1.0, 1.51, 1.435, 2], [-0.9, 0.7375, 0.175, 0.995, 1.57, 1.495, 1], [-0.55, 0.7375, 0.175, 0.99, 1.612, 1.537, 2],
    [-0.2, 0.7375, 0.175, 0.985, 1.63, 1.555, 1], [0.05, 0.7375, 0.175, 0.98, 1.62, 1.545, 2], [0.19, 0.7375, 0.175, 0.975, 1.595, 1.52, 1],
    [0.34, 0.7375, 0.175, 0.968, 1.505, 1.43, 0], [0.56, 0.7375, 0.175, 0.966, 1.335, 1.26, 2], [0.78, 0.7375, 0.175, 0.964, 1.17, 1.095, 0],
    [1.0, 0.7375, 0.175, 0.962, 1.0, 0.962, 2], [1.07, 0.7375, 0.175, 0.94, 0.97, 0.94, 1], [1.2, 0.7375, 0.175, 0.92, 0.945, 0.92, 2],
    [1.36, 0.737, 0.177, 0.895, 0.92, 0.895, 0], [1.48, 0.734, 0.18, 0.875, 0.9, 0.875, 1], [1.565, 0.728, 0.186, 0.858, 0.89, 0.858, 2],
    [1.615, 0.718, 0.196, 0.832, 0.862, 0.832, 0], [1.65, 0.703, 0.21, 0.795, 0.82, 0.795, 2], [1.675, 0.682, 0.228, 0.74, 0.76, 0.74, 0],
    [1.69, 0.655, 0.25, 0.66, 0.68, 0.66, 2], [1.6975, 0.605, 0.282, 0.545, 0.565, 0.545, 2]],
  section: moveSection, band: moveBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.325, lip: { w: 0.022, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.168, n: 7, sw: 0.42, cover: 1, col: [0.72, 0.73, 0.75], cap: [0.45, 0.46, 0.48] },
  plateF: 0.34, plateR: 0.60,
  build: buildMoveParts };
function buildMoveParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：外側が吊り上がった細いライト（プロジェクター＋外側ウインカー）、間に細い上段グリル（メッキ桁）、下に大きな台形グリル＋丸いフォグ =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.68, 22, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.30, 0.765], [0.44, 0.745], [0.66, 0.775], [0.79, 0.835], [0.825, 0.905], [0.74, 0.945], [0.54, 0.92], [0.32, 0.845]],
      HR: [0.03, 0.05, 0.05, 0.035, 0.03, 0.05, 0.05, 0.03], bez: [0.08, 0.08, 0.09], bezIn: [0.14, 0.145, 0.155], lens, mat: 2, dome: [0.005, 0.007], seg: 0.024,
      discs: [{ u: 0.52, y: 0.835, ru: 0.066, ry: 0.058, lift: 0.001, cIn: [0.22, 0.23, 0.25], cOut: [0.3, 0.31, 0.33], mat: 0, n: 20 },
        { u: 0.52, y: 0.835, ru: 0.048, ry: 0.042, lift: 0.0025, cIn: [0.96, 0.97, 0.99], cOut: [0.6, 0.62, 0.66], mat: 2, n: 18 },
        { u: 0.40, y: 0.80, ru: 0.025, ry: 0.022, lift: 0.002, cIn: [0.85, 0.87, 0.9], cOut: [0.45, 0.47, 0.5], mat: 2, n: 14 }],
      zones: [{ poly: [[0.69, 0.84], [0.79, 0.87], [0.805, 0.905], [0.72, 0.92]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.30, 0.8], [0.45, 0.79], [0.62, 0.82], [0.74, 0.88]], w: 0.006, c: [0.9, 0.91, 0.93], mat: 2 }] }, lod);
    // 上段グリル：ライトの間の細い黒帯＋メッキの横桁
    FP(rr(-0.30, 0.775, 0.30, 0.85, 0.022, 3), 0.003, resin);
    FP(rr(-0.285, 0.785, 0.285, 0.84, 0.018, 3), 0.0045, dark);
    if (lod === 0) { FP(rr(-0.275, 0.806, 0.275, 0.82, 0.005, 2), 0.007, { c: [0.76, 0.77, 0.8] }); }
    // 下段：大きな台形グリル（外枠 → 奥の暗部 → 天井の陰影 → 横桟）。ナンバーはこの前
    FP([[-0.40, 0.255], [0.40, 0.255], [0.49, 0.33], [0.47, 0.50], [0.30, 0.535], [0, 0.545], [-0.30, 0.535], [-0.47, 0.50], [-0.49, 0.33]], 0.003, resin);
    FP([[-0.38, 0.27], [0.38, 0.27], [0.47, 0.335], [0.45, 0.49], [0.29, 0.518], [0, 0.527], [-0.29, 0.518], [-0.45, 0.49], [-0.47, 0.335]], 0.0045, dark);
    if (lod === 0) { FP([[-0.44, 0.475], [0.44, 0.475], [0.29, 0.50], [0, 0.51], [-0.29, 0.50]], 0.0055, { c: [0.1, 0.1, 0.11] });
      for (const y of [0.335, 0.395, 0.45]) FP([[-0.45, y], [0.45, y], [0.45, y + 0.012], [-0.45, y + 0.012]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
    // 両端の丸いフォグランプ（枠＋レンズ）
    both((s, m) => { FP(m(ellipse(0.575, 0.375, 0.062, 0.062, 16)), 0.003, resin); FP(m(ellipse(0.575, 0.375, 0.046, 0.046, 14)), 0.0045, { c: [0.16, 0.17, 0.19] });
      if (lod === 0) FP(m(ellipse(0.575, 0.375, 0.026, 0.026, 12)), 0.006, { c: [0.9, 0.91, 0.94], mat: 2 }); });
    if (lod === 0) { FL([[-0.66, 0.63], [-0.3, 0.645], [0.3, 0.645], [0.66, 0.63]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.616], [-0.3, 0.63], [0.3, 0.63], [0.64, 0.616]], 0.008, 0.003, shade(0.8));
      FL([[-0.6, 0.868], [-0.3, 0.876], [0.3, 0.876], [0.6, 0.868]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.64, 0.99], [0.64, 0.99], [0.64, 1.045], [-0.64, 1.045]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.985)) + 0.02; gb.beam([x0, y(x0), 1.015], [x0 + 0.04, y(x0) + 0.012, 0.995], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.995], [x1, y(x1) + 0.03, 0.95], 0.009, black); }
      for (const s of [1, -1]) TP([[s * 0.34, 1.02], [s * 0.35, 1.02], [s * 0.40, 1.60], [s * 0.39, 1.60]], 0.003, shade(1.1)); } // ボンネットの2本のプレス
  } else {
    both((s, m) => { FP(m(rr(0.31, 0.77, 0.68, 0.925, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.42, 0.79, 0.62, 0.88, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.30, 0.783], [0.30, 0.783], [0.30, 0.845], [-0.30, 0.845]], 0.008, dark);
    FP([[-0.40, 0.27], [0.40, 0.27], [0.47, 0.335], [0.45, 0.49], [-0.45, 0.49], [-0.47, 0.335]], 0.006, dark);
  }
  // ===== リア：大きく傾斜したリアガラス（バンド）、ハッチ上端のスポイラーとストップランプ、角を回り込む縦長のテール =====
  if (lod === 0) { RP(rr(-0.12, 1.285, 0.12, 1.305, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.108, 1.288, 0.108, 1.302, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 });
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.02), w(-0.38, 1.16), 0.008, black); gb.beam([0.02, 1.02, S.rearZ(0.02, 1.02) + 0.004], w(0.02, 1.02), 0.014, black); }
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.76, 46, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.59, 0.82], [0.72, 0.82], [0.785, 0.85], [0.80, 1.20], [0.765, 1.24], [0.615, 1.2], [0.585, 1.1]],
      HR: [0.03, 0.04, 0.04, 0.04, 0.035, 0.03, 0.03], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.61, 1.04], [0.77, 1.05], [0.78, 1.11], [0.62, 1.1]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.61, 0.85], [0.74, 0.85], [0.75, 0.91], [0.61, 0.91]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.64, 0.95], [0.70, 0.96], [0.77, 0.965]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.59, 0.82, 0.65, 1.2, 0.02)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.57, 0.22, 0.78, 0.025), 0.002, shade(0.86)); // ナンバーの凹み（ハッチ下部）
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.18, 0.80, 0.18, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] }); // ハンドルのガーニッシュ
    RL([[-0.56, 0.935], [0.56, 0.935]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.922], [0.56, 0.922]], 0.008, 0.003, shade(0.78));
    RL([[-0.66, 0.52], [0.66, 0.52]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.508], [0.66, 0.508]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] });
      RL(m([[0.56, 0.54], [0.56, 0.97], [0.535, 1.02]]), 0.006, 0.003, shade(0.5)); });
  }
  // ===== 側面 =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.22, 1.508], [-0.6, 1.545], [0.1, 1.55], [0.4, 1.425], [0.9, 1.0]], 0.022, 0.003, black); // 窓枠の上縁
    SL(s, [[0.95, 0.965], [0, 0.972], [-0.9, 0.984], [-1.25, 0.985]], 0.012, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.945, 0.965], [0.92, 0.62], [0.83, 0.46], [0.83, 0.25]], 0.006, 0.003, ln);
      SL(s, [[-0.112, 0.975], [-0.112, 0.25]], 0.006, 0.003, ln);
      SL(s, [[-0.95, 0.985], [-0.96, 0.7], [-0.97, 0.58], [-1.0, 0.5], [-1.06, 0.47]], 0.006, 0.003, ln); // 後ドア後端
      SL(s, [[0.83, 0.25], [-0.82, 0.25]], 0.006, 0.003, ln);
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of [[-0.066, 1.54], [-0.156, 1.54], [-0.947, 1.45]]) SL(s, [[z, 0.975], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[1.45, 0.8], [0.6, 0.865], [-0.4, 0.92], [-1.4, 0.975]], 0.012, 0.002, shade(1.14)); SL(s, [[1.45, 0.787], [0.6, 0.852], [-0.4, 0.907], [-1.4, 0.962]], 0.007, 0.002, shade(0.78)); // 後ろ上がりのキャラクターライン
      SL(s, [[0.84, 0.43], [-0.92, 0.44]], 0.01, 0.002, shade(1.1));
      for (const z of [0.15, -0.36]) { SP(s, ellipse(z, 0.89, 0.065, 0.026, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.89, z) + 0.011), 0.893, z], 0.01, 0.013, 0.06, paint, 10, 5, 0.5); }
      if (s > 0) SL(s, [[-1.22, 0.72], [-1.22, 0.83], [-1.37, 0.83], [-1.37, 0.72], [-1.22, 0.72]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.72, 1.36) + 0.004), 0.72, 1.36], 0.006, 0.014, 0.032, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6);
    }
  }
  // ドアミラー（全幅 約1.69m）
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(0.97, 0.9), Z = 0.85, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), 0.995, Z + 0.04], 0.026, 0.026, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.018), 1.0, Z + 0.03], [s * (bx + 0.05), 1.02, Z + 0.005], 0.02, black); }
    proBlob(gb, [s * (bx + 0.076), 1.045, Z], 0.07, 0.052, 0.043, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : paint); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -0.9) + 0.016, -0.9], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ
}

// ---- ダイハツ ムーヴキャンバス（LA850S 2代目・2022年〜、ストライプス系）専用モデル。L3.395 W1.475 H1.655、wb は DEFS と同じ 2.46 ----
//  ムーヴ（低めの後ろ下がりハッチ）と違い、背の高い丸みのあるスーパーハイト寄りのワゴン：ほぼ水平で長いルーフ、立ち気味のフロントガラス、ほぼ垂直のリアと丸いルーフ後端、
//  大きな側面ガラス、リアは両側スライドドア。顔は大きな丸いヘッドランプが両端、中央はボディ色のパネルと細いメッキ調の横桁、下に縦長のコーナー吸気口。
//  ツートン：屋根（ルーフ・ルーフレール・Aピラー上部）は塗装色に関係なく白の固定色（既存DEFSの two:1 と同じ表現）。
function canvasSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.8, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.945, x11 = x10 - (wtop - tb) * 0.15;
  const y12 = Math.max(wtop + 0.006, top - (0.05 + 0.014 * g)), x12 = hw * 0.915 + (x11 - 0.016 - hw * 0.915) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.012 - 0.012 * g), x13 = hw * (0.68 + 0.16 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.955, Y(0.235)], [hw * 0.98, Y(0.31)], [hw * 0.994, Y(0.40)], [hw, Y(0.50)], [hw * 0.999, Y(0.585)], [hw * 0.994, Y(0.665)],
    [hw * 0.984, tb - 0.075 * s], [hw * 0.966, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
const CANVAS_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-0.96, 'glass'], [-1.03, 'black'], [-1.36, 'glass']];
const CANVAS_WS = [0.19, 1.0], CANVAS_RG = [-1.693, -1.50];
function canvasBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > CANVAS_WS[0] && zm < CANVAS_WS[1], rg = zm > CANVAS_RG[0] && zm < CANVAS_RG[1];
  if (b === 10) { for (const [z, k] of CANVAS_WIN) if (zm > z) return k; return 'paint'; }
  const rf = zm < 1.0 ? 'roof' : 'paint'; // ボンネットは塗装色、屋根まわり（Aピラー上部まで）は白
  if (b === 11) return ws || rg ? 'black' : rf;
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : rf;
  return ws || rg ? 'glass' : rf;
}
PRO['ムーヴキャンバス'] = { gen: 'ダイハツ LA850S（2代目・2022年〜、ストライプス系）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.075, bowFz: 1.31, bowR: 0.04, bowRz: -1.42, step0: 0.11, bulge: 0.03, glassY0: 0.97, glassY1: 1.65,
  mats: { roof: { c: [0.93, 0.93, 0.91] } },
  sec: [
    [-1.6975, 0.625, 0.30, 0.84, 0.95, 0.84, 2], [-1.695, 0.665, 0.262, 0.9, 1.06, 0.9, 1], [-1.688, 0.698, 0.232, 0.935, 1.18, 1.0, 2],
    [-1.672, 0.72, 0.205, 0.96, 1.30, 1.12, 2], [-1.645, 0.731, 0.188, 0.975, 1.40, 1.235, 2], [-1.60, 0.736, 0.178, 0.985, 1.48, 1.32, 2],
    [-1.52, 0.7375, 0.175, 0.99, 1.55, 1.43, 1], [-1.43, 0.7375, 0.175, 0.99, 1.595, 1.52, 2], [-1.335, 0.7375, 0.175, 0.99, 1.625, 1.55, 1],
    [-1.20, 0.7375, 0.175, 0.99, 1.645, 1.57, 2], [-0.9, 0.7375, 0.175, 0.99, 1.655, 1.58, 1], [-0.55, 0.7375, 0.175, 0.99, 1.655, 1.58, 2],
    [-0.2, 0.7375, 0.175, 0.985, 1.655, 1.58, 1], [0.05, 0.7375, 0.175, 0.98, 1.65, 1.575, 2], [0.19, 0.7375, 0.175, 0.975, 1.63, 1.555, 1],
    [0.34, 0.7375, 0.175, 0.97, 1.54, 1.465, 0], [0.56, 0.7375, 0.175, 0.966, 1.36, 1.285, 2], [0.78, 0.7375, 0.175, 0.964, 1.18, 1.105, 0],
    [1.0, 0.7375, 0.175, 0.962, 1.0, 0.962, 2], [1.07, 0.7375, 0.175, 0.94, 0.97, 0.94, 1], [1.2, 0.7375, 0.175, 0.92, 0.945, 0.92, 2],
    [1.36, 0.737, 0.177, 0.895, 0.92, 0.895, 0], [1.48, 0.734, 0.18, 0.875, 0.9, 0.875, 1], [1.565, 0.728, 0.186, 0.858, 0.89, 0.858, 2],
    [1.615, 0.718, 0.196, 0.832, 0.862, 0.832, 0], [1.65, 0.703, 0.21, 0.795, 0.82, 0.795, 2], [1.675, 0.682, 0.228, 0.74, 0.76, 0.74, 0],
    [1.69, 0.655, 0.25, 0.66, 0.68, 0.66, 2], [1.6975, 0.605, 0.282, 0.545, 0.565, 0.545, 2]],
  section: canvasSection, band: canvasBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.325, lip: { w: 0.022, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.168, n: 5, sw: 0.6, cover: 1, col: [0.74, 0.75, 0.77], cap: [0.45, 0.46, 0.48] },
  plateF: 0.34, plateR: 0.60,
  build: buildCanvasParts };
function buildCanvasParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：両端の大きな丸いヘッドランプ（リング＋プロジェクター）、中央はボディ色＋細い横桁、下は台形グリルと縦長コーナー吸気口 =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.66, 24, 0.01, lod);
    const circ = (cu, cy, ru, ry, n = 14) => Array.from({ length: n }, (_, k) => [cu + Math.cos(k / n * Math.PI * 2) * ru, cy + Math.sin(k / n * Math.PI * 2) * ry]);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: circ(0.53, 0.80, 0.135, 0.108), HR: Array(14).fill(0.05), bez: [0.78, 0.79, 0.82], bezIn: [0.1, 0.1, 0.11], bezW: 0.012, lens, mat: 2, dome: [0.006, 0.008], seg: 0.03,
      discs: [{ u: 0.53, y: 0.80, ru: 0.10, ry: 0.082, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 },
        { u: 0.53, y: 0.80, ru: 0.066, ry: 0.054, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 18 },
        { u: 0.53, y: 0.80, ru: 0.028, ry: 0.023, lift: 0.0038, cIn: [0.5, 0.52, 0.56], cOut: [0.3, 0.31, 0.34], mat: 0, n: 12 }],
      zones: [{ poly: [[0.60, 0.724], [0.68, 0.745], [0.66, 0.77], [0.585, 0.748]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: Array.from({ length: 9 }, (_, k) => [0.53 + Math.cos(Math.PI * (0.2 + k * 0.1)) * 0.095, 0.80 + Math.sin(Math.PI * (0.2 + k * 0.1)) * 0.078]), w: 0.008, c: [0.95, 0.96, 1], mat: 2, lift: 0.004 }] }, lod);
    // 中央：細いメッキ調の横桁（ランプ間）とその下の黒い細スリット
    FP(rr(-0.33, 0.79, 0.33, 0.822, 0.012, 3), 0.003, { c: [0.7, 0.71, 0.74] });
    FP(rr(-0.30, 0.745, 0.30, 0.775, 0.012, 3), 0.0035, dark);
    // 下段：台形グリル（外枠 → 奥の暗部 → 横桟）。ナンバーはこの前
    FP([[-0.38, 0.265], [0.38, 0.265], [0.44, 0.33], [0.43, 0.49], [0.28, 0.515], [0, 0.522], [-0.28, 0.515], [-0.43, 0.49], [-0.44, 0.33]], 0.003, resin);
    FP([[-0.36, 0.28], [0.36, 0.28], [0.42, 0.335], [0.41, 0.48], [0.27, 0.50], [0, 0.507], [-0.27, 0.50], [-0.41, 0.48], [-0.42, 0.335]], 0.0045, dark);
    if (lod === 0) { for (const y of [0.34, 0.395, 0.45]) FP([[-0.41, y], [0.41, y], [0.41, y + 0.011], [-0.41, y + 0.011]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
    // 縦長のコーナー吸気口（左右）
    both((s, m) => { FP(m(rr(0.52, 0.29, 0.66, 0.50, 0.035)), 0.003, resin); FP(m(rr(0.535, 0.305, 0.645, 0.485, 0.028)), 0.0045, dark);
      if (lod === 0) for (const y of [0.35, 0.40, 0.45]) FP(m([[0.54, y], [0.64, y], [0.64, y + 0.008], [0.54, y + 0.008]]), 0.0062, { c: [0.13, 0.13, 0.14] }); });
    if (lod === 0) { FL([[-0.66, 0.63], [-0.3, 0.645], [0.3, 0.645], [0.66, 0.63]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.616], [-0.3, 0.63], [0.3, 0.63], [0.64, 0.616]], 0.008, 0.003, shade(0.8));
      FL([[-0.6, 0.868], [-0.3, 0.876], [0.3, 0.876], [0.6, 0.868]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.64, 0.99], [0.64, 0.99], [0.64, 1.045], [-0.64, 1.045]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.985)) + 0.02; gb.beam([x0, y(x0), 1.015], [x0 + 0.04, y(x0) + 0.012, 0.995], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.995], [x1, y(x1) + 0.03, 0.95], 0.009, black); }
      for (const s of [1, -1]) TP([[s * 0.34, 1.02], [s * 0.35, 1.02], [s * 0.40, 1.60], [s * 0.39, 1.60]], 0.003, shade(1.1)); }
  } else {
    both((s, m) => { FP(m(rr(0.39, 0.69, 0.67, 0.91, 0.07)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.43, 0.72, 0.63, 0.88, 0.06)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.30, 0.783], [0.30, 0.783], [0.30, 0.82], [-0.30, 0.82]], 0.008, { c: [0.7, 0.71, 0.74] });
    FP([[-0.38, 0.27], [0.38, 0.27], [0.44, 0.335], [0.42, 0.49], [-0.42, 0.49], [-0.44, 0.335]], 0.006, dark);
  }
  // ===== リア：ほぼ垂直の大きなリアガラス、上端に小さなスポイラーとストップランプ、コーナーに縦長の丸いテール =====
  if (lod === 0) { RP(rr(-0.12, 1.43, 0.12, 1.45, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.108, 1.433, 0.108, 1.447, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 });
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.05), w(-0.36, 1.30), 0.008, black); gb.beam([0.02, 1.05, S.rearZ(0.02, 1.05) + 0.004], w(0.02, 1.05), 0.014, black); }
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 48, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.58, 0.83], [0.69, 0.80], [0.77, 0.83], [0.805, 0.93], [0.805, 1.13], [0.765, 1.22], [0.66, 1.235], [0.585, 1.17], [0.565, 1.0]],
      HR: [0.04, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.045, 0.04], bez: [0.14, 0.14, 0.15], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.60, 1.03], [0.77, 1.04], [0.785, 1.11], [0.61, 1.1]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.60, 0.85], [0.74, 0.84], [0.76, 0.91], [0.60, 0.91]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.63, 0.95], [0.70, 0.965], [0.78, 0.97]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.58, 0.82, 0.65, 1.22, 0.025)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.57, 0.22, 0.78, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.18, 0.80, 0.18, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] }); // ハンドルのガーニッシュ
    RL([[-0.56, 0.935], [0.56, 0.935]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.922], [0.56, 0.922]], 0.008, 0.003, shade(0.78));
    RL([[-0.66, 0.52], [0.66, 0.52]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.508], [0.66, 0.508]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] });
      RL(m([[0.56, 0.54], [0.56, 0.97], [0.535, 1.02]]), 0.006, 0.003, shade(0.5)); });
  }
  // ===== 側面：前ヒンジドア＋後ろは両側スライドドア（上のレール・後端の合わせ・ハンドル）、フェンダー上の水平キャラクターライン =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.38, 1.56], [-0.9, 1.59], [-0.2, 1.59], [0.1, 1.585], [0.3, 1.49], [0.6, 1.27], [0.95, 0.975]], 0.024, 0.003, black); // 窓枠の上縁
    SL(s, [[0.95, 0.965], [0, 0.972], [-0.9, 0.984], [-1.4, 0.99]], 0.012, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.945, 0.965], [0.92, 0.62], [0.83, 0.46], [0.83, 0.25]], 0.006, 0.003, ln);
      SL(s, [[-0.112, 0.975], [-0.112, 0.25]], 0.006, 0.003, ln);
      SL(s, [[-0.995, 0.985], [-1.0, 0.6], [-1.02, 0.5], [-1.06, 0.45]], 0.006, 0.003, ln); // スライドドア後端
      SL(s, [[-0.112, 0.25], [-1.0, 0.25]], 0.006, 0.003, ln);
      SL(s, [[-1.0, 0.74], [-1.5, 0.74]], 0.012, 0.003, { c: [0.06, 0.06, 0.065] }); // スライドドアのレール（車体側）
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of [[-0.066, 1.57], [-0.156, 1.57], [-0.97, 1.57], [-1.03, 1.57]]) SL(s, [[z, 0.975], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[1.45, 0.82], [0.6, 0.88], [-0.4, 0.915], [-1.4, 0.93]], 0.012, 0.002, shade(1.14)); SL(s, [[1.45, 0.807], [0.6, 0.867], [-0.4, 0.902], [-1.4, 0.917]], 0.007, 0.002, shade(0.78)); // 水平に近いキャラクターライン
      SL(s, [[0.84, 0.43], [-0.92, 0.44]], 0.01, 0.002, shade(1.1));
      for (const z of [0.15, -0.36]) { SP(s, ellipse(z, 0.86, 0.065, 0.026, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.86, z) + 0.011), 0.863, z], 0.01, 0.013, 0.06, paint, 10, 5, 0.5); }
      if (s > 0) SL(s, [[-1.22, 0.72], [-1.22, 0.83], [-1.37, 0.83], [-1.37, 0.72], [-1.22, 0.72]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.72, 1.36) + 0.004), 0.72, 1.36], 0.006, 0.014, 0.032, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6);
    }
  }
  // ドアミラー（全幅 約1.69m）
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(0.97, 0.9), Z = 0.85, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), 0.995, Z + 0.04], 0.026, 0.026, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.018), 1.0, Z + 0.03], [s * (bx + 0.05), 1.02, Z + 0.005], 0.02, black); }
    proBlob(gb, [s * (bx + 0.076), 1.045, Z], 0.07, 0.052, 0.043, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : paint); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -1.0) + 0.016, -1.0], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ
}

// ---- 軽B共通：側面の窓枠・ドア見切り・ミラー・アンテナ（Hondaの軽2車種。窓区画やドア位置は車種ごとの引数）----
function keabSide(K, o) {
  const { gb, lod, S, shade, SL, SP, paint, M } = K, black = M.black;
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, o.sash, 0.024, 0.003, black); // 窓枠の上縁
    SL(s, o.beltM, 0.012, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.945, o.belt], [0.92, 0.62], [0.83, 0.46], [0.83, 0.25]], 0.006, 0.003, ln); // 前ドア前端
      SL(s, [[-0.112, o.belt], [-0.112, 0.25]], 0.006, 0.003, ln); // 前後ドアの合わせ
      SL(s, o.rdoor, 0.006, 0.003, ln); // 後ドア後端
      SL(s, [[-0.112, 0.25], [o.rdoor[o.rdoor.length - 1][0], 0.25]], 0.006, 0.003, ln);
      const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of o.sashes) SL(s, [[z, o.belt], [z, y1]], 0.008, 0.004, sash);
      SL(s, o.char[0], 0.012, 0.002, shade(1.14)); SL(s, o.char[1], 0.007, 0.002, shade(0.78)); // キャラクターライン
      SL(s, [[0.84, 0.43], [-0.92, 0.44]], 0.01, 0.002, shade(1.1)); // 下部のプレス
      for (const z of [0.15, -0.36]) { SP(s, ellipse(z, o.hy, 0.065, 0.026, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(o.hy, z) + 0.011), o.hy + 0.003, z], 0.01, 0.013, 0.06, paint, 10, 5, 0.5); }
      if (s > 0) SL(s, [[-1.22, 0.72], [-1.22, 0.83], [-1.37, 0.83], [-1.37, 0.72], [-1.22, 0.72]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.72, 1.36) + 0.004), 0.72, 1.36], 0.006, 0.014, 0.032, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); // 側面ウインカー
    }
  }
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(o.belt - 0.005, 0.9), Z = 0.85, q = lod ? [8, 5] : [14, 8], my = o.belt + 0.07;
    if (lod === 0) { proBlob(gb, [s * (bx + 0.012), my - 0.05, Z + 0.04], 0.026, 0.026, 0.055, black, 8, 5, 0.6); gb.beam([s * (bx + 0.018), my - 0.045, Z + 0.03], [s * (bx + 0.05), my - 0.025, Z + 0.005], 0.02, black); }
    proBlob(gb, [s * (bx + 0.076), my, Z], 0.07, 0.052, 0.043, o.mirror || paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.03 ? { c: [0.45, 0.52, 0.6] } : (o.mirror || paint)); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, o.ant) + 0.016, o.ant], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ
}

// ---- ホンダ N-WGN（JH3/JH4 2代目・2019年〜、標準系）専用モデル。L3.395 W1.475 H1.675、wb は実寸 2.52（描画位置のみ。DEFS は不変） ----
//  素直で四角い背高ワゴン：高く平らな屋根、立ち気味だがはっきり傾いたフロントガラス、リアはわずかに後ろへ寝た垂直に近いハッチ。ベルトは低めで窓が大きい。ドアはヒンジ式（スライドではない）。
//  顔：横長の角丸ライト（内部に2つの丸い灯体と下縁のDRL）、中央に細い黒の横バー、下に幅広の黒い吸気口。リアは両端に縦長のL字テール。
function wgnBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > 0.19 && zm < 1.0, rg = zm > -1.693 && zm < -1.50;
  if (b === 10) { for (const [z, k] of WGN_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws || rg ? 'black' : 'paint';
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
}
const WGN_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-1.30, 'glass']];
PRO['N-WGN'] = { gen: 'ホンダ JH3/JH4（2代目・2019年〜、標準系）', wb: 2.52, zf: 1.2075, zr: -1.3125, tireR: 0.279, tireW: 0.155, track: 1.307,
  bowF: 0.06, bowFz: 1.33, bowR: 0.035, bowRz: -1.44, step0: 0.11, bulge: 0.028, glassY0: 0.98, glassY1: 1.66,
  sec: [
    [-1.6975, 0.625, 0.30, 0.86, 0.93, 0.86, 2], [-1.695, 0.665, 0.262, 0.92, 1.04, 0.92, 1], [-1.688, 0.698, 0.232, 0.955, 1.14, 0.99, 2],
    [-1.672, 0.72, 0.205, 0.975, 1.24, 1.08, 2], [-1.645, 0.731, 0.188, 0.99, 1.34, 1.18, 2], [-1.60, 0.736, 0.178, 0.995, 1.43, 1.27, 2],
    [-1.52, 0.7375, 0.175, 0.995, 1.52, 1.38, 1], [-1.43, 0.7375, 0.175, 0.995, 1.58, 1.47, 2], [-1.335, 0.7375, 0.175, 0.995, 1.62, 1.52, 1],
    [-1.20, 0.7375, 0.175, 0.995, 1.648, 1.55, 2], [-0.9, 0.7375, 0.175, 0.99, 1.67, 1.58, 1], [-0.55, 0.7375, 0.175, 0.99, 1.675, 1.585, 2],
    [-0.2, 0.7375, 0.175, 0.985, 1.675, 1.585, 1], [0.05, 0.7375, 0.175, 0.98, 1.665, 1.58, 2], [0.19, 0.7375, 0.175, 0.975, 1.645, 1.57, 1],
    [0.34, 0.7375, 0.175, 0.97, 1.565, 1.49, 0], [0.56, 0.7375, 0.175, 0.966, 1.395, 1.32, 2], [0.78, 0.7375, 0.175, 0.964, 1.205, 1.13, 0],
    [1.0, 0.7375, 0.175, 0.962, 1.0, 0.962, 2], [1.07, 0.7375, 0.175, 0.945, 0.975, 0.945, 1], [1.2, 0.7375, 0.175, 0.93, 0.955, 0.93, 2],
    [1.36, 0.737, 0.177, 0.905, 0.93, 0.905, 0], [1.48, 0.734, 0.18, 0.885, 0.91, 0.885, 1], [1.565, 0.728, 0.186, 0.866, 0.9, 0.866, 2],
    [1.615, 0.718, 0.196, 0.84, 0.87, 0.84, 0], [1.65, 0.703, 0.21, 0.8, 0.825, 0.8, 2], [1.675, 0.682, 0.228, 0.745, 0.765, 0.745, 0],
    [1.69, 0.655, 0.25, 0.66, 0.68, 0.66, 2], [1.6975, 0.605, 0.282, 0.545, 0.565, 0.545, 2]],
  section: canvasSection, band: wgnBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.33, lip: { w: 0.024, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.172, n: 6, sw: 0.4, cover: 1, col: [0.75, 0.76, 0.78], cap: [0.48, 0.49, 0.51] },
  plateF: 0.34, plateR: 0.60,
  build: buildWgnParts };
function buildWgnParts(K) {
  const { gb, lod, S, M, shade, FP, RP, TP, FL, RL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：横長の角丸ヘッドライト（丸い2灯体＋下縁DRL）、中央の細い黒バー、幅広の黒い下段吸気口 =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.66, 24, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.20, 0.765], [0.46, 0.74], [0.70, 0.75], [0.80, 0.80], [0.815, 0.88], [0.72, 0.925], [0.46, 0.935], [0.20, 0.905]],
      HR: [0.03, 0.05, 0.05, 0.045, 0.04, 0.05, 0.05, 0.03], bez: [0.1, 0.1, 0.11], bezIn: [0.74, 0.75, 0.78], bezW: 0.007, lens, mat: 2, dome: [0.005, 0.007], seg: 0.025,
      discs: [{ u: 0.36, y: 0.835, ru: 0.082, ry: 0.073, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 },
        { u: 0.36, y: 0.835, ru: 0.056, ry: 0.05, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 18 },
        { u: 0.62, y: 0.835, ru: 0.082, ry: 0.073, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 },
        { u: 0.62, y: 0.835, ru: 0.056, ry: 0.05, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 18 }],
      zones: [{ poly: [[0.70, 0.765], [0.79, 0.805], [0.80, 0.84], [0.72, 0.82]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.24, 0.775], [0.46, 0.755], [0.66, 0.762]], w: 0.012, c: [0.96, 0.97, 1], mat: 2, lift: 0.004 }] }, lod);
    // 中央：ライトをつなぐ細い黒バー
    FP(rr(-0.24, 0.78, 0.24, 0.85, 0.02, 3), 0.003, resin);
    FP(rr(-0.225, 0.79, 0.225, 0.84, 0.016, 3), 0.0045, dark);
    if (lod === 0) FP(rr(-0.2, 0.808, 0.2, 0.82, 0.005, 2), 0.007, { c: [0.3, 0.31, 0.33] });
    // 下段：幅広の黒い吸気口（外枠 → 奥の暗部 → 細い横桟）。ナンバーはこの前
    FP([[-0.52, 0.27], [0.52, 0.27], [0.55, 0.34], [0.52, 0.49], [0.30, 0.515], [0, 0.522], [-0.30, 0.515], [-0.52, 0.49], [-0.55, 0.34]], 0.003, resin);
    FP([[-0.50, 0.285], [0.50, 0.285], [0.535, 0.345], [0.505, 0.475], [0.29, 0.5], [0, 0.507], [-0.29, 0.5], [-0.505, 0.475], [-0.535, 0.345]], 0.0045, dark);
    if (lod === 0) for (const y of [0.345, 0.40, 0.45]) FP([[-0.52, y], [0.52, y], [0.52, y + 0.01], [-0.52, y + 0.01]], 0.0065, { c: [0.12, 0.12, 0.13] });
    if (lod === 0) { FL([[-0.66, 0.63], [-0.3, 0.645], [0.3, 0.645], [0.66, 0.63]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.616], [-0.3, 0.63], [0.3, 0.63], [0.64, 0.616]], 0.008, 0.003, shade(0.8));
      FL([[-0.62, 0.885], [-0.3, 0.893], [0.3, 0.893], [0.62, 0.885]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.64, 0.995], [0.64, 0.995], [0.64, 1.05], [-0.64, 1.05]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.985)) + 0.02; gb.beam([x0, y(x0), 1.015], [x0 + 0.04, y(x0) + 0.012, 0.995], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.995], [x1, y(x1) + 0.03, 0.95], 0.009, black); }
      for (const s of [1, -1]) TP([[s * 0.30, 1.02], [s * 0.31, 1.02], [s * 0.36, 1.60], [s * 0.35, 1.60]], 0.003, shade(1.1)); }
  } else {
    both((s, m) => { FP(m(rr(0.2, 0.745, 0.68, 0.93, 0.05)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.27, 0.77, 0.63, 0.9, 0.04)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.22, 0.79], [0.22, 0.79], [0.22, 0.84], [-0.22, 0.84]], 0.008, dark);
    FP([[-0.52, 0.27], [0.52, 0.27], [0.55, 0.34], [0.5, 0.49], [-0.5, 0.49], [-0.55, 0.34]], 0.006, dark);
  }
  // ===== リア：ほぼ垂直の大きなリアガラス、上端のハイマウント、両端の縦長L字テール =====
  if (lod === 0) { RP(rr(-0.12, 1.40, 0.12, 1.42, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.108, 1.403, 0.108, 1.417, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 });
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.05), w(-0.38, 1.28), 0.008, black); gb.beam([0.02, 1.05, S.rearZ(0.02, 1.05) + 0.004], w(0.02, 1.05), 0.014, black); }
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 50, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.60, 0.82], [0.73, 0.82], [0.80, 0.85], [0.81, 1.24], [0.78, 1.28], [0.70, 1.28], [0.665, 1.0], [0.60, 0.99]],
      HR: [0.03, 0.04, 0.04, 0.035, 0.03, 0.03, 0.03, 0.03], bez: [0.14, 0.14, 0.15], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.61, 0.83], [0.74, 0.83], [0.76, 0.88], [0.61, 0.88]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.615, 0.90], [0.725, 0.90], [0.73, 0.96], [0.615, 0.96]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.72, 1.05], [0.75, 1.15], [0.78, 1.24]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.60, 0.82, 0.66, 1.2, 0.02)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.57, 0.22, 0.78, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.18, 0.80, 0.18, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] });
    RL([[-0.56, 0.935], [0.56, 0.935]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.922], [0.56, 0.922]], 0.008, 0.003, shade(0.78));
    RL([[-0.66, 0.52], [0.66, 0.52]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.508], [0.66, 0.508]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] }); });
  }
  keabSide(K, { sash: [[-1.30, 1.56], [-0.9, 1.595], [-0.2, 1.595], [0.1, 1.59], [0.3, 1.5], [0.6, 1.285], [0.95, 0.975]], belt: 0.975, beltM: [[0.95, 0.965], [0, 0.972], [-0.9, 0.984], [-1.35, 0.99]],
    rdoor: [[-1.02, 0.985], [-1.03, 0.62], [-1.05, 0.5], [-1.1, 0.45]], sashes: [[-0.066, 1.58], [-0.156, 1.58], [-1.02, 1.5]],
    char: [[[1.45, 0.86], [0.6, 0.905], [-0.4, 0.93], [-1.4, 0.945]], [[1.45, 0.847], [0.6, 0.892], [-0.4, 0.917], [-1.4, 0.932]]], hy: 0.89, ant: -1.0 });
}

// ---- ホンダ N-ONE（JG3/JG4 2代目・2020年〜）専用モデル。L3.395 W1.475 H1.545、wb は実寸 2.52（描画位置のみ。DEFS は不変） ----
//  N360を受け継ぐ四角く低い箱：他のNシリーズより一段低い屋根、平らな屋根と太く立った柱、窓は小さめで低い（ベルトが高い）、ほぼ垂直の前後面。
//  顔：両端の大きな丸いヘッドライト（リングDRL）、間はボディ色のパネルと細い横桟、下に小さな横長吸気口とフォグ。リアは縦長の丸みを帯びたテールを両端に。
//  ツートン：屋根（ルーフ・ルーフレール・Aピラー上部）は塗装色に関係なく黒の固定色（既存DEFSの two:1 と同じ表現）。
function noneBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > 0.19 && zm < 1.0, rg = zm > -1.693 && zm < -1.5;
  if (b === 10) { for (const [z, k] of NONE_WIN) if (zm > z) return k; return 'paint'; }
  const rf = zm < 1.0 ? 'roof' : 'paint';
  if (b === 11) return ws || rg ? 'black' : rf;
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : rf;
  return ws || rg ? 'glass' : rf;
}
const NONE_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-1.22, 'glass']];
PRO['N-ONE'] = { gen: 'ホンダ JG3/JG4（2代目・2020年〜、RS以外の標準顔）', wb: 2.52, zf: 1.2075, zr: -1.3125, tireR: 0.279, tireW: 0.155, track: 1.307,
  bowF: 0.06, bowFz: 1.33, bowR: 0.03, bowRz: -1.44, step0: 0.11, bulge: 0.03, glassY0: 0.98, glassY1: 1.55,
  mats: { roof: { c: [0.085, 0.085, 0.095] } },
  sec: [
    [-1.6975, 0.625, 0.30, 0.86, 0.93, 0.86, 2], [-1.695, 0.665, 0.262, 0.92, 1.0, 0.92, 1], [-1.688, 0.698, 0.232, 0.96, 1.08, 0.975, 2],
    [-1.672, 0.72, 0.205, 0.985, 1.17, 1.06, 2], [-1.645, 0.731, 0.188, 1.0, 1.26, 1.145, 2], [-1.60, 0.736, 0.178, 1.005, 1.34, 1.23, 2],
    [-1.52, 0.7375, 0.175, 1.005, 1.43, 1.32, 1], [-1.43, 0.7375, 0.175, 1.005, 1.485, 1.395, 2], [-1.335, 0.7375, 0.175, 1.005, 1.52, 1.43, 1],
    [-1.20, 0.7375, 0.175, 1.0, 1.538, 1.455, 2], [-0.9, 0.7375, 0.175, 0.995, 1.545, 1.46, 1], [-0.55, 0.7375, 0.175, 0.99, 1.545, 1.46, 2],
    [-0.2, 0.7375, 0.175, 0.985, 1.545, 1.46, 1], [0.05, 0.7375, 0.175, 0.98, 1.54, 1.455, 2], [0.19, 0.7375, 0.175, 0.975, 1.525, 1.445, 1],
    [0.34, 0.7375, 0.175, 0.97, 1.455, 1.38, 0], [0.56, 0.7375, 0.175, 0.966, 1.305, 1.23, 2], [0.78, 0.7375, 0.175, 0.964, 1.15, 1.075, 0],
    [1.0, 0.7375, 0.175, 0.962, 1.0, 0.962, 2], [1.07, 0.7375, 0.175, 0.945, 0.975, 0.945, 1], [1.2, 0.7375, 0.175, 0.93, 0.955, 0.93, 2],
    [1.36, 0.737, 0.177, 0.905, 0.93, 0.905, 0], [1.48, 0.734, 0.18, 0.885, 0.91, 0.885, 1], [1.565, 0.728, 0.186, 0.866, 0.9, 0.866, 2],
    [1.615, 0.718, 0.196, 0.84, 0.87, 0.84, 0], [1.65, 0.703, 0.21, 0.8, 0.825, 0.8, 2], [1.675, 0.682, 0.228, 0.745, 0.765, 0.745, 0],
    [1.69, 0.655, 0.25, 0.66, 0.68, 0.66, 2], [1.6975, 0.605, 0.282, 0.545, 0.565, 0.545, 2]],
  section: canvasSection, band: noneBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.33, lip: { w: 0.026, o: 0.006, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.172, n: 5, sw: 0.5, cover: 1, col: [0.74, 0.75, 0.77], cap: [0.46, 0.47, 0.49] },
  plateF: 0.34, plateR: 0.60,
  build: buildNoneParts };
function buildNoneParts(K) {
  const { gb, lod, S, M, shade, FP, RP, TP, FL, RL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black;
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const circ = (cu, cy, ru, ry, n = 16) => Array.from({ length: n }, (_, k) => [cu + Math.cos(k / n * Math.PI * 2) * ru, cy + Math.sin(k / n * Math.PI * 2) * ry]);
  // ===== フロント：両端の大きな丸いヘッドライト（銀のリング＋リングDRL＋プロジェクター）、ボディ色の中央パネル、小さな下段吸気口 =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.64, 26, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: circ(0.50, 0.785, 0.152, 0.128, 16), HR: Array(16).fill(0.05), bez: [0.75, 0.76, 0.79], bezIn: [0.09, 0.09, 0.1], bezW: 0.014, lens, mat: 2, dome: [0.007, 0.009], seg: 0.03,
      discs: [{ u: 0.50, y: 0.785, ru: 0.118, ry: 0.098, lift: 0.001, cIn: [0.16, 0.17, 0.19], cOut: [0.26, 0.27, 0.3], mat: 0, n: 22 },
        { u: 0.50, y: 0.785, ru: 0.078, ry: 0.065, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 20 },
        { u: 0.50, y: 0.785, ru: 0.032, ry: 0.027, lift: 0.004, cIn: [0.4, 0.42, 0.46], cOut: [0.22, 0.23, 0.26], mat: 0, n: 12 }],
      zones: [{ poly: [[0.60, 0.69], [0.66, 0.715], [0.64, 0.745], [0.58, 0.72]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: Array.from({ length: 12 }, (_, k) => [0.50 + Math.cos(Math.PI * (0.1 + k * 0.1)) * 0.108, 0.785 + Math.sin(Math.PI * (0.1 + k * 0.1)) * 0.09]), w: 0.009, c: [0.96, 0.97, 1], mat: 2, lift: 0.004 }] }, lod);
    // 中央：ボディ色のパネルに細い黒の横桟
    FP(rr(-0.30, 0.775, 0.30, 0.835, 0.02, 3), 0.003, resin);
    FP(rr(-0.285, 0.787, 0.285, 0.823, 0.014, 3), 0.0045, dark);
    // 下段：小さな横長吸気口と両端の丸いフォグ
    FP([[-0.36, 0.27], [0.36, 0.27], [0.42, 0.33], [0.40, 0.45], [0, 0.46], [-0.40, 0.45], [-0.42, 0.33]], 0.003, resin);
    FP([[-0.34, 0.285], [0.34, 0.285], [0.405, 0.335], [0.385, 0.44], [0, 0.448], [-0.385, 0.44], [-0.405, 0.335]], 0.0045, dark);
    if (lod === 0) for (const y of [0.33, 0.385]) FP([[-0.39, y], [0.39, y], [0.39, y + 0.011], [-0.39, y + 0.011]], 0.0065, { c: [0.12, 0.12, 0.13] });
    both((s, m) => { FP(m(ellipse(0.58, 0.37, 0.058, 0.058, 16)), 0.003, resin); FP(m(ellipse(0.58, 0.37, 0.042, 0.042, 14)), 0.0045, { c: [0.16, 0.17, 0.19] });
      if (lod === 0) FP(m(ellipse(0.58, 0.37, 0.024, 0.024, 12)), 0.006, { c: [0.9, 0.91, 0.94], mat: 2 }); });
    if (lod === 0) { FL([[-0.66, 0.60], [-0.3, 0.615], [0.3, 0.615], [0.66, 0.60]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.586], [-0.3, 0.6], [0.3, 0.6], [0.64, 0.586]], 0.008, 0.003, shade(0.8));
      FL([[-0.62, 0.9], [-0.3, 0.908], [0.3, 0.908], [0.62, 0.9]], 0.01, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.64, 0.995], [0.64, 0.995], [0.64, 1.05], [-0.64, 1.05]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.985)) + 0.02; gb.beam([x0, y(x0), 1.015], [x0 + 0.04, y(x0) + 0.012, 0.995], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.995], [x1, y(x1) + 0.03, 0.95], 0.009, black); }
      for (const s of [1, -1]) TP([[s * 0.34, 1.02], [s * 0.35, 1.02], [s * 0.42, 1.60], [s * 0.41, 1.60]], 0.003, shade(1.1)); }
  } else {
    both((s, m) => { FP(m(rr(0.35, 0.66, 0.66, 0.91, 0.1)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.4, 0.71, 0.61, 0.86, 0.08)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.28, 0.79], [0.28, 0.79], [0.28, 0.83], [-0.28, 0.83]], 0.008, dark);
    FP([[-0.36, 0.27], [0.36, 0.27], [0.42, 0.33], [0.4, 0.45], [-0.4, 0.45], [-0.42, 0.33]], 0.006, dark);
  }
  // ===== リア：ほぼ垂直なリアガラス（黒い屋根の縁取り）、縦長の丸いテール、ナンバーはバンパー寄りの凹み =====
  if (lod === 0) { RP(rr(-0.12, 1.355, 0.12, 1.375, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.108, 1.358, 0.108, 1.372, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 });
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.07), w(-0.36, 1.26), 0.008, black); gb.beam([0.02, 1.07, S.rearZ(0.02, 1.07) + 0.004], w(0.02, 1.07), 0.014, black); }
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 48, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.60, 0.84], [0.70, 0.82], [0.775, 0.85], [0.81, 0.95], [0.81, 1.16], [0.77, 1.24], [0.68, 1.26], [0.605, 1.2], [0.585, 1.02]],
      HR: [0.04, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.04], bez: [0.78, 0.79, 0.82], bezIn: [0.14, 0.14, 0.15], bezW: 0.008, lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.62, 0.86], [0.74, 0.86], [0.765, 0.915], [0.62, 0.915]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.625, 0.93], [0.75, 0.93], [0.76, 0.98], [0.625, 0.98]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.66, 1.05], [0.72, 1.1], [0.77, 1.16]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.59, 0.83, 0.65, 1.16, 0.025)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.57, 0.22, 0.78, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.18, 0.80, 0.18, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] });
    RL([[-0.56, 0.95], [0.56, 0.95]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.937], [0.56, 0.937]], 0.008, 0.003, shade(0.78));
    RL([[-0.66, 0.52], [0.66, 0.52]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.508], [0.66, 0.508]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] }); });
  }
  keabSide(K, { sash: [[-1.22, 1.47], [-0.9, 1.468], [-0.2, 1.468], [0.1, 1.462], [0.3, 1.4], [0.6, 1.24], [0.95, 0.975]], belt: 0.975, beltM: [[0.95, 0.965], [0, 0.972], [-0.9, 0.984], [-1.3, 0.992]],
    rdoor: [[-0.98, 0.99], [-0.99, 0.62], [-1.01, 0.5], [-1.06, 0.45]], sashes: [[-0.066, 1.48], [-0.156, 1.48], [-0.98, 1.43]],
    char: [[[1.45, 0.83], [0.6, 0.875], [-0.4, 0.9], [-1.4, 0.92]], [[1.45, 0.817], [0.6, 0.862], [-0.4, 0.887], [-1.4, 0.907]]], hy: 0.86, ant: -0.9, mirror: paint });
}


// ---- 軽C 共通：デイズ／eKワゴンは同じ車体（日産・三菱の合弁NMKV）。断面表の前半（z≥0.34）は共有し、後半（ルーフ後端・リア）と顔・テールは車種専用 ----
const KEAC_BAND = (WIN, WS, RG) => (b, zm, f) => {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > WS[0] && zm < WS[1], rg = zm > RG[0] && zm < RG[1];
  if (b === 10) { for (const [z, k] of WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws || rg ? 'black' : 'paint';
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
};
const KEAC_FRONT_ROWS = [
  [0.34, 0.7375, 0.175, 0.97, 1.54, 1.465, 0], [0.56, 0.7375, 0.175, 0.966, 1.37, 1.295, 2], [0.78, 0.7375, 0.175, 0.964, 1.19, 1.115, 0],
  [1.0, 0.7375, 0.175, 0.962, 1.0, 0.962, 2], [1.07, 0.7375, 0.175, 0.945, 0.975, 0.945, 1], [1.2, 0.7375, 0.175, 0.93, 0.955, 0.93, 2],
  [1.36, 0.737, 0.177, 0.905, 0.93, 0.905, 0], [1.48, 0.734, 0.18, 0.885, 0.91, 0.885, 1], [1.565, 0.728, 0.186, 0.866, 0.9, 0.866, 2],
  [1.615, 0.718, 0.196, 0.84, 0.87, 0.84, 0], [1.65, 0.703, 0.21, 0.8, 0.825, 0.8, 2], [1.675, 0.682, 0.228, 0.745, 0.765, 0.745, 0],
  [1.69, 0.655, 0.25, 0.66, 0.68, 0.66, 2], [1.6975, 0.605, 0.282, 0.545, 0.565, 0.545, 2]];
const KEAC_ARCH = { r: 0.33, lip: { w: 0.024, o: 0.005, m: 'paint', k: 0.9 } };
// リア共通：ハイマウント・リアワイパー・ナンバー凹み・バンパー下部・ガーニッシュ
function keacRearCommon(K, o) {
  const { gb, lod, S, shade, RP, RL, both, M } = K, rr = proRR, black = M.black, resin = M.resin;
  if (lod === 0) { RP(rr(-0.12, o.hm, 0.12, o.hm + 0.02, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.108, o.hm + 0.003, 0.108, o.hm + 0.017, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 });
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, o.wy), w(-0.38, o.wy + 0.2), 0.008, black); gb.beam([0.02, o.wy, S.rearZ(0.02, o.wy) + 0.004], w(0.02, o.wy), 0.014, black); }
  RP(rr(-0.22, 0.57, 0.22, 0.78, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.28], [0.6, 0.28], [0.63, 0.33], [-0.63, 0.33]], 0.003, resin);
  if (lod === 0) {
    RP(rr(-0.18, 0.80, 0.18, 0.83, 0.012), 0.004, { c: [0.6, 0.61, 0.64] });
    RL([[-0.56, 0.935], [0.56, 0.935]], 0.012, 0.003, shade(1.15)); RL([[-0.56, 0.922], [0.56, 0.922]], 0.008, 0.003, shade(0.78));
    RL([[-0.66, 0.52], [0.66, 0.52]], 0.01, 0.003, shade(1.12)); RL([[-0.66, 0.508], [0.66, 0.508]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.48, 0.36, 0.6, 0.395, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] }); });
  }
}
// フロント共通：ボンネット先端の稜・カウル・ワイパー・ボンネットのプレス・バンパー下の折れ
function keacHood(K, o) {
  const { gb, lod, S, shade, FL, TP, M, W } = K, black = M.black, resin = M.resin;
  if (lod > 0) return;
  FL([[-0.66, 0.63], [-0.3, 0.645], [0.3, 0.645], [0.66, 0.63]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.616], [-0.3, 0.63], [0.3, 0.63], [0.64, 0.616]], 0.008, 0.003, shade(0.8));
  FL([[-0.62, 0.885], [-0.3, 0.893], [0.3, 0.893], [0.62, 0.885]], 0.01, 0.002, shade(1.12));
  TP([[-0.64, 0.995], [0.64, 0.995], [0.64, 1.05], [-0.64, 1.05]], 0.004, resin);
  for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.985)) + 0.02; gb.beam([x0, y(x0), 1.015], [x0 + 0.04, y(x0) + 0.012, 0.995], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.995], [x1, y(x1) + 0.03, 0.95], 0.009, black); }
  if (o.pr != null) for (const s of [1, -1]) TP([[s * o.pr, 1.02], [s * (o.pr + 0.01), 1.02], [s * (o.pr + 0.06), 1.60], [s * (o.pr + 0.05), 1.60]], 0.003, shade(1.1));
}

// ---- 日産 デイズ（B43W 2代目・2019年〜／2023年改良）専用モデル。L3.395 W1.475 H1.64、wb は実寸 2.495（描画位置のみ。DEFS は不変） ----
//  素直な背高ワゴン（N-WGN・ワゴンRと同じ軽ハイトワゴンの箱だが、ルーフは後ろへ少し下がり、リアは僅かに寝た大きなハッチ）。ベルトはやや高めで窓は細め。
//  顔：Vモーション＝メッキのV字を内側に持つ大きな逆台形グリル、その両脇から外へ跳ね上がる細くシャープなヘッドライト、下段に幅広い黒の開口と縦長フォグスリット。
//  リア：角を回り込むブーメラン形の縦長テール（下の腕が内側へ伸びる）。
const DAYS_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-1.27, 'glass']];
PRO['デイズ'] = { gen: '日産 B43W（2代目・2019年〜／2023年改良）', wb: 2.495, zf: 1.195, zr: -1.3, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.065, bowFz: 1.32, bowR: 0.04, bowRz: -1.43, step0: 0.11, bulge: 0.028, glassY0: 0.98, glassY1: 1.64,
  sec: [
    [-1.6975, 0.625, 0.30, 0.86, 0.93, 0.86, 2], [-1.695, 0.665, 0.262, 0.92, 1.03, 0.92, 1], [-1.688, 0.698, 0.232, 0.955, 1.12, 0.985, 2],
    [-1.672, 0.72, 0.205, 0.975, 1.22, 1.075, 2], [-1.645, 0.731, 0.188, 0.99, 1.31, 1.165, 2], [-1.60, 0.736, 0.178, 0.995, 1.40, 1.26, 2],
    [-1.52, 0.7375, 0.175, 0.995, 1.48, 1.36, 1], [-1.43, 0.7375, 0.175, 0.995, 1.54, 1.44, 2], [-1.335, 0.7375, 0.175, 0.995, 1.585, 1.49, 1],
    [-1.20, 0.7375, 0.175, 0.995, 1.62, 1.53, 2], [-0.9, 0.7375, 0.175, 0.99, 1.64, 1.555, 1], [-0.55, 0.7375, 0.175, 0.99, 1.64, 1.555, 2],
    [-0.2, 0.7375, 0.175, 0.985, 1.64, 1.555, 1], [0.05, 0.7375, 0.175, 0.98, 1.63, 1.55, 2], [0.19, 0.7375, 0.175, 0.975, 1.615, 1.54, 1],
    ...KEAC_FRONT_ROWS],
  section: canvasSection, band: KEAC_BAND(DAYS_WIN, [0.19, 1.0], [-1.693, -1.50]), lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: KEAC_ARCH,
  wheel: { rim: 0.168, n: 6, sw: 0.42, cover: 1, col: [0.75, 0.76, 0.78], cap: [0.47, 0.48, 0.5] },
  plateF: 0.34, plateR: 0.60,
  build: buildDaysParts };
function buildDaysParts(K) {
  const { gb, lod, S, M, shade, FP, RP, FL, RL, both, paint } = K, rr = proRR;
  const dark = M.dark, resin = M.resin, chrome = { c: [0.78, 0.79, 0.82] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const gw = y => 0.09 + (y - 0.575) / 0.28 * 0.205; // Vグリルの半幅（y の関数）
  // ===== フロント：Vモーショングリル＋外へ跳ね上がる細いヘッドライト =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.68, 26, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.355, 0.835], [0.50, 0.80], [0.68, 0.80], [0.785, 0.84], [0.82, 0.90], [0.75, 0.93], [0.56, 0.915], [0.355, 0.90]],
      HR: [0.03, 0.05, 0.05, 0.035, 0.03, 0.05, 0.05, 0.03], bez: [0.08, 0.08, 0.09], bezIn: [0.14, 0.145, 0.155], lens, mat: 2, dome: [0.005, 0.007], seg: 0.024,
      discs: [{ u: 0.60, y: 0.86, ru: 0.058, ry: 0.044, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.33], mat: 0, n: 20 },
        { u: 0.60, y: 0.86, ru: 0.04, ry: 0.03, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 16 },
        { u: 0.45, y: 0.855, ru: 0.03, ry: 0.024, lift: 0.002, cIn: [0.85, 0.87, 0.9], cOut: [0.45, 0.47, 0.5], mat: 2, n: 14 }],
      zones: [{ poly: [[0.72, 0.84], [0.80, 0.865], [0.815, 0.90], [0.74, 0.915]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.37, 0.885], [0.55, 0.9], [0.72, 0.915]], w: 0.01, c: [0.96, 0.97, 1], mat: 2, lift: 0.004 }] }, lod);
    // Vモーション：逆台形の黒いグリルをメッキの外枠とV字で囲む（フード先端の曲面に掛からないよう y<=0.85）
    FP([[-0.315, 0.855], [0.315, 0.855], [0.29, 0.78], [0.2, 0.64], [0.1, 0.565], [-0.1, 0.565], [-0.2, 0.64], [-0.29, 0.78]], 0.003, resin);
    FP([[-0.295, 0.838], [0.295, 0.838], [0.272, 0.775], [0.186, 0.645], [0.09, 0.585], [-0.09, 0.585], [-0.186, 0.645], [-0.272, 0.775]], 0.0045, dark);
    if (lod === 0) { for (const y of [0.64, 0.685, 0.73, 0.775]) { const h = gw(y) - 0.03; FP([[-h, y], [h, y], [h, y + 0.011], [-h, y + 0.011]], 0.0058, { c: [0.13, 0.13, 0.14] }); }
      FL([[-0.30, 0.845], [0.30, 0.845]], 0.018, 0.0065, chrome); FL([[-0.30, 0.845], [-0.19, 0.645], [-0.09, 0.578], [0.09, 0.578], [0.19, 0.645], [0.30, 0.845]], 0.015, 0.0065, chrome); }
    FL([[-0.25, 0.82], [-0.04, 0.65], [0, 0.63], [0.04, 0.65], [0.25, 0.82]], lod === 0 ? 0.034 : 0.05, 0.0075, chrome); // V字
    // 下段：幅広の黒い開口＋両端の縦長フォグスリット
    FP([[-0.52, 0.27], [0.52, 0.27], [0.56, 0.34], [0.53, 0.49], [0.30, 0.515], [0, 0.522], [-0.30, 0.515], [-0.53, 0.49], [-0.56, 0.34]], 0.003, resin);
    FP([[-0.50, 0.285], [0.50, 0.285], [0.54, 0.345], [0.51, 0.475], [0.29, 0.5], [0, 0.507], [-0.29, 0.5], [-0.51, 0.475], [-0.54, 0.345]], 0.0045, dark);
    both((s, m) => { FP(m(rr(0.5, 0.31, 0.605, 0.46, 0.03)), 0.0055, { c: [0.1, 0.1, 0.11] }); if (lod === 0) { FP(m(rr(0.525, 0.335, 0.58, 0.435, 0.022)), 0.0065, { c: [0.17, 0.18, 0.2] }); FP(m(ellipse(0.5525, 0.385, 0.014, 0.03, 10)), 0.0075, { c: [0.93, 0.94, 0.97], mat: 2 }); } });
    keacHood(K, { pr: 0.30 });
  } else {
    both((s, m) => { FP(m(rr(0.36, 0.795, 0.68, 0.92, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.45, 0.82, 0.64, 0.89, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.33, 0.9], [0.33, 0.9], [0.2, 0.64], [0.09, 0.585], [-0.09, 0.585], [-0.2, 0.64]], 0.008, dark);
    FP([[-0.52, 0.27], [0.52, 0.27], [0.55, 0.34], [0.5, 0.49], [-0.5, 0.49], [-0.55, 0.34]], 0.006, dark);
  }
  // ===== リア：ブーメラン形の縦長テール（下の腕が内側へ） =====
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 58, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.52, 0.84], [0.74, 0.84], [0.80, 0.875], [0.815, 1.22], [0.785, 1.27], [0.715, 1.26], [0.69, 1.02], [0.52, 0.985]],
      HR: [0.03, 0.04, 0.04, 0.035, 0.03, 0.03, 0.03, 0.03], bez: [0.14, 0.14, 0.15], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.70, 1.05], [0.80, 1.05], [0.80, 1.12], [0.71, 1.12]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.54, 0.86], [0.66, 0.86], [0.66, 0.92], [0.54, 0.92]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.54, 0.91], [0.68, 0.935], [0.74, 0.99], [0.76, 1.15]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => { RP(m(rr(0.52, 0.84, 0.67, 0.98, 0.02)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }); RP(m(rr(0.60, 0.84, 0.67, 1.2, 0.02)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }); });
  keacRearCommon(K, { hm: 1.40, wy: 1.05 });
  keabSide(K, { sash: [[-1.27, 1.5], [-0.9, 1.56], [-0.2, 1.565], [0.1, 1.56], [0.3, 1.47], [0.6, 1.27], [0.95, 0.975]], belt: 0.975, beltM: [[0.95, 0.965], [0, 0.972], [-0.9, 0.984], [-1.3, 0.992]],
    rdoor: [[-1.0, 0.99], [-1.01, 0.62], [-1.03, 0.5], [-1.08, 0.45]], sashes: [[-0.066, 1.55], [-0.156, 1.55], [-1.0, 1.46]],
    char: [[[1.45, 0.865], [0.6, 0.905], [-0.4, 0.935], [-1.4, 0.955]], [[1.45, 0.852], [0.6, 0.892], [-0.4, 0.922], [-1.4, 0.942]]], hy: 0.895, ant: -1.0 });
}

// ---- 三菱 eKワゴン（B33W 4代目・2019年〜）専用モデル。L3.395 W1.475 H1.64、wb は実寸 2.495（描画位置のみ。DEFS は不変） ----
//  デイズと同じ車体（共同開発）だが、ルーフは長く平らで後端まで高く保ち、リアはより垂直なハッチ。ベルトは少し低め。
//  顔：ダイナミックシールド＝箱形の黒いグリルを、上から下へ伸びて裾で外へ広がるメッキの縦帯2本がはさむ。ライトは小ぶりな2灯式（下縁にDRL）、
//  下段は幅広の黒い開口の両端に丸いフォグ。リア：細い縦長テールの上端が内側へ折れるL字（デイズのブーメランと逆向き）。
const EKW_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.16, 'black'], [-1.30, 'glass']];
PRO['eKワゴン'] = { gen: '三菱 B33W（4代目・2019年〜）', wb: 2.495, zf: 1.195, zr: -1.3, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.06, bowFz: 1.33, bowR: 0.035, bowRz: -1.44, step0: 0.11, bulge: 0.028, glassY0: 0.98, glassY1: 1.64,
  sec: [
    [-1.6975, 0.625, 0.30, 0.86, 0.93, 0.86, 2], [-1.695, 0.665, 0.262, 0.92, 1.04, 0.92, 1], [-1.688, 0.698, 0.232, 0.955, 1.14, 0.985, 2],
    [-1.672, 0.72, 0.205, 0.975, 1.245, 1.09, 2], [-1.645, 0.731, 0.188, 0.985, 1.34, 1.19, 2], [-1.60, 0.736, 0.178, 0.99, 1.43, 1.29, 2],
    [-1.52, 0.7375, 0.175, 0.99, 1.52, 1.40, 1], [-1.43, 0.7375, 0.175, 0.99, 1.575, 1.47, 2], [-1.335, 0.7375, 0.175, 0.99, 1.612, 1.515, 1],
    [-1.20, 0.7375, 0.175, 0.99, 1.633, 1.545, 2], [-0.9, 0.7375, 0.175, 0.988, 1.642, 1.56, 1], [-0.55, 0.7375, 0.175, 0.985, 1.642, 1.56, 2],
    [-0.2, 0.7375, 0.175, 0.982, 1.64, 1.558, 1], [0.05, 0.7375, 0.175, 0.978, 1.63, 1.55, 2], [0.19, 0.7375, 0.175, 0.974, 1.615, 1.54, 1],
    ...KEAC_FRONT_ROWS],
  section: canvasSection, band: KEAC_BAND(EKW_WIN, [0.19, 1.0], [-1.693, -1.50]), lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: KEAC_ARCH,
  wheel: { rim: 0.17, n: 5, sw: 0.55, cover: 1, col: [0.76, 0.77, 0.79], cap: [0.47, 0.48, 0.5] },
  plateF: 0.34, plateR: 0.60,
  build: buildEkwParts };
function buildEkwParts(K) {
  const { gb, lod, S, M, shade, FP, RP, FL, RL, both, paint } = K, rr = proRR;
  const dark = M.dark, resin = M.resin, chrome = { c: [0.78, 0.79, 0.82] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：ダイナミックシールド（箱形の黒グリル＋メッキの縦帯）、小ぶりな2灯ライト =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.31, 1, 0.68, 26, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.425, 0.795], [0.56, 0.775], [0.72, 0.795], [0.80, 0.845], [0.815, 0.90], [0.74, 0.925], [0.56, 0.915], [0.425, 0.90]],
      HR: [0.03, 0.05, 0.05, 0.04, 0.035, 0.05, 0.05, 0.03], bez: [0.1, 0.1, 0.11], bezIn: [0.74, 0.75, 0.78], bezW: 0.006, lens, mat: 2, dome: [0.005, 0.007], seg: 0.025,
      discs: [{ u: 0.52, y: 0.855, ru: 0.052, ry: 0.048, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 },
        { u: 0.52, y: 0.855, ru: 0.036, ry: 0.033, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 16 },
        { u: 0.665, y: 0.862, ru: 0.052, ry: 0.048, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 },
        { u: 0.665, y: 0.862, ru: 0.036, ry: 0.033, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 16 }],
      zones: [{ poly: [[0.73, 0.80], [0.795, 0.83], [0.80, 0.86], [0.74, 0.85]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.44, 0.805], [0.56, 0.79], [0.70, 0.805]], w: 0.011, c: [0.96, 0.97, 1], mat: 2, lift: 0.004 }] }, lod);
    // ダイナミックシールド：箱形の黒いグリル（ボンネット先端の曲面に掛からないよう y<=0.85）
    FP([[-0.375, 0.85], [0.375, 0.85], [0.375, 0.61], [0.31, 0.525], [-0.31, 0.525], [-0.375, 0.61]], 0.003, resin);
    FP([[-0.355, 0.835], [0.355, 0.835], [0.355, 0.615], [0.295, 0.54], [-0.295, 0.54], [-0.355, 0.615]], 0.0045, dark);
    if (lod === 0) { for (const y of [0.63, 0.69, 0.75, 0.805]) FP([[-0.345, y], [0.345, y], [0.345, y + 0.014], [-0.345, y + 0.014]], 0.0058, { c: [0.13, 0.13, 0.14] });
      FP([[-0.35, 0.715], [0.35, 0.715], [0.35, 0.726], [-0.35, 0.726]], 0.0065, chrome); }
    both((s, m) => { FL(m([[0.40, 0.85], [0.40, 0.625], [0.46, 0.50], [0.52, 0.40]]), lod === 0 ? 0.05 : 0.07, 0.0075, chrome); });
    // 下段：幅広の黒い開口＋両端の丸いフォグ
    FP([[-0.50, 0.27], [0.50, 0.27], [0.54, 0.34], [0.50, 0.49], [0.30, 0.515], [0, 0.522], [-0.30, 0.515], [-0.50, 0.49], [-0.54, 0.34]], 0.003, resin);
    FP([[-0.48, 0.285], [0.48, 0.285], [0.52, 0.345], [0.485, 0.475], [0.29, 0.5], [0, 0.507], [-0.29, 0.5], [-0.485, 0.475], [-0.52, 0.345]], 0.0045, dark);
    both((s, m) => { FP(m(ellipse(0.585, 0.365, 0.06, 0.06, 16)), 0.003, resin); FP(m(ellipse(0.585, 0.365, 0.044, 0.044, 14)), 0.0045, { c: [0.16, 0.17, 0.19] });
      if (lod === 0) FP(m(ellipse(0.585, 0.365, 0.025, 0.025, 12)), 0.006, { c: [0.9, 0.91, 0.94], mat: 2 }); });
    keacHood(K, { pr: 0.32 });
  } else {
    both((s, m) => { FP(m(rr(0.43, 0.77, 0.68, 0.92, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.47, 0.80, 0.64, 0.89, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.37, 0.84], [0.37, 0.84], [0.37, 0.61], [0.3, 0.54], [-0.3, 0.54], [-0.37, 0.61]], 0.008, dark);
    FP([[-0.5, 0.27], [0.5, 0.27], [0.53, 0.34], [0.49, 0.49], [-0.49, 0.49], [-0.53, 0.34]], 0.006, dark);
  }
  // ===== リア：縦長で上端が内側へ折れるL字テール =====
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 58, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.665, 0.85], [0.77, 0.85], [0.805, 0.88], [0.815, 1.24], [0.785, 1.285], [0.585, 1.285], [0.58, 1.215], [0.69, 1.2], [0.665, 0.92]],
      HR: [0.03, 0.04, 0.04, 0.035, 0.03, 0.03, 0.03, 0.03, 0.03], bez: [0.14, 0.14, 0.15], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.68, 0.86], [0.78, 0.86], [0.78, 0.92], [0.685, 0.92]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }, { poly: [[0.69, 0.96], [0.79, 0.96], [0.795, 1.03], [0.695, 1.03]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }],
      lines: [{ pts: [[0.73, 1.07], [0.75, 1.16], [0.74, 1.24], [0.62, 1.25]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => { RP(m(rr(0.585, 0.85, 0.67, 1.2, 0.02)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }); });
  keacRearCommon(K, { hm: 1.41, wy: 1.07 });
  keabSide(K, { sash: [[-1.30, 1.53], [-0.9, 1.57], [-0.2, 1.575], [0.1, 1.565], [0.3, 1.47], [0.6, 1.27], [0.95, 0.975]], belt: 0.975, beltM: [[0.95, 0.965], [0, 0.972], [-0.9, 0.98], [-1.35, 0.988]],
    rdoor: [[-1.04, 0.985], [-1.05, 0.62], [-1.07, 0.5], [-1.12, 0.45]], sashes: [[-0.066, 1.56], [-0.156, 1.56], [-1.04, 1.5]],
    char: [[[1.45, 0.84], [0.6, 0.885], [-0.4, 0.92], [-1.4, 0.935]], [[1.45, 0.827], [0.6, 0.872], [-0.4, 0.907], [-1.4, 0.922]]], hy: 0.88, ant: -1.0 });
}

// ---- スズキ ラパン（HE33S 3代目・2015年〜／2022年改良）専用モデル。L3.395 W1.475 H1.525、wb は DEFS と同じ 2.46 ----
//  丸みのある愛らしい低めのハッチ：背の低い丸いルーフ（肩から屋根へ大きく丸める）、ベルトはやや高め、ほぼ直立した短いハッチ、太く丸いボディ色のDピラー。
//  顔：両端の大きな丸〜卵形のヘッドライト（暗いリング＋大きなレンズ）、間に丸みのあるメッキ枠の小さなグリル、下に小さな開口と丸いフォグ。
//  リア：両端の縦長の丸いテール（銀のリング）。アルト（同じスズキ・直線的でスポーティ）より明確に丸く、N-ONE（四角）より低く柔らかい。
function lapinSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.93, x11 = x10 - (wtop - tb) * 0.26;
  const y12 = Math.max(wtop + 0.006, top - (0.058 + 0.02 * g)), x12 = hw * 0.875 + (x11 - 0.016 - hw * 0.875) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.016 - 0.014 * g), x13 = hw * (0.6 + 0.18 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.952, Y(0.235)], [hw * 0.978, Y(0.31)], [hw * 0.993, Y(0.40)], [hw, Y(0.50)], [hw * 0.999, Y(0.58)], [hw * 0.993, Y(0.66)],
    [hw * 0.98, tb - 0.075 * s], [hw * 0.955, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
const LAPIN_WIN = [[0.975, 'paint'], [0.94, 'black'], [-0.07, 'glass'], [-0.165, 'black'], [-0.90, 'glass'], [-0.945, 'black'], [-1.09, 'glass']];
const LAPIN_WS = [0.17, 0.985], LAPIN_RG = [-1.685, -1.44];
function lapinBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > LAPIN_WS[0] && zm < LAPIN_WS[1], rg = zm > LAPIN_RG[0] && zm < LAPIN_RG[1];
  if (b === 10) { for (const [z, k] of LAPIN_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return rg ? 'black' : 'paint'; // Aピラー・ルーフ縁はボディ色
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws || rg ? 'glass' : 'paint';
}
PRO['ラパン'] = { gen: 'スズキ HE33S（3代目・2015年〜／2022年改良）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.277, tireW: 0.145, track: 1.295,
  bowF: 0.09, bowFz: 1.30, bowR: 0.05, bowRz: -1.40, step0: 0.11, bulge: 0.034, glassY0: 0.96, glassY1: 1.5,
  sec: [
    [-1.6975, 0.625, 0.30, 0.88, 0.94, 0.88, 2], [-1.695, 0.665, 0.262, 0.94, 1.0, 0.94, 1], [-1.688, 0.698, 0.232, 0.975, 1.08, 1.0, 2],
    [-1.672, 0.72, 0.205, 0.995, 1.17, 1.08, 2], [-1.645, 0.731, 0.188, 1.005, 1.25, 1.165, 2], [-1.60, 0.736, 0.178, 1.01, 1.32, 1.24, 2],
    [-1.52, 0.7375, 0.175, 1.015, 1.40, 1.33, 1], [-1.43, 0.7375, 0.175, 1.015, 1.455, 1.385, 2], [-1.335, 0.7375, 0.175, 1.015, 1.49, 1.42, 1],
    [-1.20, 0.7375, 0.175, 1.01, 1.512, 1.44, 2], [-0.90, 0.7375, 0.175, 1.005, 1.524, 1.45, 1], [-0.55, 0.7375, 0.175, 0.995, 1.525, 1.45, 2],
    [-0.20, 0.7375, 0.175, 0.985, 1.525, 1.45, 1], [0.05, 0.7375, 0.175, 0.975, 1.515, 1.44, 2], [0.17, 0.7375, 0.175, 0.97, 1.49, 1.415, 1],
    [0.36, 0.7375, 0.175, 0.962, 1.395, 1.32, 0], [0.56, 0.7375, 0.175, 0.953, 1.28, 1.205, 2], [0.76, 0.7375, 0.175, 0.945, 1.15, 1.075, 0],
    [0.985, 0.7375, 0.175, 0.935, 0.985, 0.935, 2], [1.06, 0.7375, 0.175, 0.92, 0.945, 0.92, 1], [1.20, 0.7375, 0.175, 0.9, 0.92, 0.9, 2],
    [1.36, 0.737, 0.177, 0.876, 0.895, 0.876, 0], [1.48, 0.734, 0.18, 0.858, 0.875, 0.858, 1], [1.565, 0.728, 0.186, 0.838, 0.855, 0.838, 2],
    [1.615, 0.718, 0.196, 0.812, 0.846, 0.812, 0], [1.65, 0.703, 0.21, 0.775, 0.81, 0.775, 2], [1.675, 0.682, 0.228, 0.72, 0.755, 0.72, 0],
    [1.69, 0.655, 0.25, 0.645, 0.68, 0.645, 2], [1.6975, 0.605, 0.282, 0.53, 0.565, 0.53, 2]],
  section: lapinSection, band: lapinBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.322, lip: { w: 0.022, o: 0.005, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.165, n: 5, sw: 0.55, cover: 1, col: [0.8, 0.8, 0.8], cap: [0.5, 0.5, 0.52] },
  plateF: 0.335, plateR: 0.585,
  build: buildLapinParts };
function buildLapinParts(K) {
  const { gb, lod, S, M, shade, FP, RP, TP, FL, RL, both, paint, W } = K, rr = proRR;
  const dark = M.dark, resin = M.resin, black = M.black, chrome = { c: [0.78, 0.79, 0.82] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const circ = (cu, cy, ru, ry, n = 16) => Array.from({ length: n }, (_, k) => [cu + Math.cos(k / n * Math.PI * 2) * ru, cy + Math.sin(k / n * Math.PI * 2) * ry]);
  // ===== フロント：大きな丸〜卵形ヘッドライト、丸みのあるメッキ枠の小グリル、小さな下段開口と丸いフォグ =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.3, 1, 0.64, 26, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: circ(0.50, 0.775, 0.165, 0.135, 18), HR: Array(18).fill(0.05), bez: [0.1, 0.1, 0.11], bezIn: [0.16, 0.165, 0.18], bezW: 0.016, lens, mat: 2, dome: [0.007, 0.009], seg: 0.03,
      discs: [{ u: 0.49, y: 0.775, ru: 0.128, ry: 0.104, lift: 0.001, cIn: [0.2, 0.21, 0.23], cOut: [0.3, 0.31, 0.34], mat: 0, n: 24 },
        { u: 0.49, y: 0.775, ru: 0.085, ry: 0.07, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 20 },
        { u: 0.49, y: 0.775, ru: 0.036, ry: 0.03, lift: 0.004, cIn: [0.4, 0.42, 0.46], cOut: [0.22, 0.23, 0.26], mat: 0, n: 12 }],
      zones: [{ poly: [[0.60, 0.69], [0.67, 0.72], [0.655, 0.755], [0.585, 0.725]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: Array.from({ length: 12 }, (_, k) => [0.50 + Math.cos(Math.PI * (0.1 + k * 0.1)) * 0.118, 0.775 + Math.sin(Math.PI * (0.1 + k * 0.1)) * 0.098]), w: 0.01, c: [0.9, 0.91, 0.94], mat: 2, lift: 0.004 }] }, lod);
    // 中央：丸みのあるメッキ枠の小さなグリル（開口＋横桟）
    FP(rr(-0.285, 0.70, 0.285, 0.815, 0.05, 4), 0.003, resin);
    FP(rr(-0.265, 0.715, 0.265, 0.80, 0.04, 4), 0.0045, dark);
    if (lod === 0) { FL([[-0.27, 0.757], [-0.27, 0.80], [-0.2, 0.815], [0.2, 0.815], [0.27, 0.80], [0.27, 0.715], [0.2, 0.70], [-0.2, 0.70], [-0.27, 0.715], [-0.27, 0.757]], 0.014, 0.0055, chrome);
      for (const y of [0.735, 0.765]) FP([[-0.24, y], [0.24, y], [0.24, y + 0.011], [-0.24, y + 0.011]], 0.0058, { c: [0.72, 0.73, 0.76] }); }
    // 下段：小さな横長の開口と両端の丸いフォグ（ナンバーはこの前）
    FP([[-0.34, 0.27], [0.34, 0.27], [0.40, 0.33], [0.385, 0.45], [0, 0.46], [-0.385, 0.45], [-0.40, 0.33]], 0.003, resin);
    FP([[-0.32, 0.285], [0.32, 0.285], [0.385, 0.335], [0.37, 0.44], [0, 0.448], [-0.37, 0.44], [-0.385, 0.335]], 0.0045, dark);
    if (lod === 0) for (const y of [0.33, 0.385]) FP([[-0.37, y], [0.37, y], [0.37, y + 0.011], [-0.37, y + 0.011]], 0.0065, { c: [0.12, 0.12, 0.13] });
    both((s, m) => { FP(m(ellipse(0.575, 0.37, 0.056, 0.056, 16)), 0.003, resin); FP(m(ellipse(0.575, 0.37, 0.04, 0.04, 14)), 0.0045, { c: [0.16, 0.17, 0.19] });
      if (lod === 0) FP(m(ellipse(0.575, 0.37, 0.023, 0.023, 12)), 0.006, { c: [0.9, 0.91, 0.94], mat: 2 }); });
    if (lod === 0) { FL([[-0.66, 0.60], [-0.3, 0.615], [0.3, 0.615], [0.66, 0.60]], 0.012, 0.003, shade(1.14)); FL([[-0.64, 0.586], [-0.3, 0.6], [0.3, 0.6], [0.64, 0.586]], 0.008, 0.003, shade(0.8));
      FL([[-0.58, 0.855], [-0.3, 0.862], [0.3, 0.862], [0.58, 0.855]], 0.01, 0.002, shade(1.12));
      TP([[-0.64, 0.975], [0.64, 0.975], [0.64, 1.03], [-0.64, 1.03]], 0.004, resin);
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.97)) + 0.02; gb.beam([x0, y(x0), 1.0], [x0 + 0.04, y(x0) + 0.012, 0.98], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.014, 0.98], [x1, y(x1) + 0.03, 0.93], 0.009, black); }
      for (const s of [1, -1]) TP([[s * 0.36, 1.0], [s * 0.37, 1.0], [s * 0.42, 1.58], [s * 0.41, 1.58]], 0.003, shade(1.1)); }
  } else {
    both((s, m) => { FP(m(rr(0.35, 0.64, 0.66, 0.91, 0.1)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.39, 0.68, 0.61, 0.87, 0.08)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.27, 0.715], [0.27, 0.715], [0.27, 0.8], [-0.27, 0.8]], 0.008, dark);
    FP([[-0.34, 0.27], [0.34, 0.27], [0.4, 0.33], [0.38, 0.45], [-0.38, 0.45], [-0.4, 0.33]], 0.006, dark);
  }
  // ===== リア：両端の縦長の丸いテール（銀のリング）、ほぼ直立の小さなハッチ =====
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 44, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: circ(0.675, 0.985, 0.125, 0.14, 18), HR: Array(18).fill(0.05), bez: [0.78, 0.79, 0.82], bezIn: [0.14, 0.14, 0.15], bezW: 0.009, lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.006], seg: 0.03,
      zones: [{ poly: [[0.60, 0.89], [0.70, 0.89], [0.70, 0.95], [0.60, 0.95]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }, { poly: [[0.68, 1.02], [0.76, 1.02], [0.77, 1.08], [0.69, 1.08]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }],
      lines: [{ pts: [[0.60, 0.99], [0.66, 1.0], [0.73, 0.99]], w: 0.014, c: [0.92, 0.12, 0.14], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.56, 0.86, 0.68, 1.1, 0.05)), 0.022, { c: [0.6, 0.04, 0.05], mat: 4 }));
  keacRearCommon(K, { hm: 1.31, wy: 1.05 });
  keabSide(K, { sash: [[-1.22, 1.42], [-0.9, 1.445], [-0.2, 1.45], [0.1, 1.44], [0.3, 1.36], [0.6, 1.20], [0.95, 0.975]], belt: 0.97, beltM: [[0.95, 0.94], [0, 0.97], [-0.88, 0.99], [-1.25, 1.0]],
    rdoor: [[-0.95, 0.99], [-0.96, 0.62], [-0.98, 0.5], [-1.03, 0.45]], sashes: [[-0.066, 1.44], [-0.166, 1.44], [-0.905, 1.4], [-0.945, 1.4]],
    char: [[[1.45, 0.86], [0.6, 0.905], [-0.4, 0.935], [-1.4, 0.96]], [[1.45, 0.848], [0.6, 0.892], [-0.4, 0.922], [-1.4, 0.947]]], hy: 0.875, ant: -0.9 });
}

// ---- スズキ ハスラー（MR52S 2代目・2020年〜、標準系）専用モデル。L3.395 W1.475 H1.68、wb は DEFS と同じ 2.46 ----
//  軽SUVワゴン：箱形だが角は丸い。ワゴンRより最低地上高が高く（sill 0.21）、タイヤは大きめ（15インチ級）、黒樹脂の太いフェンダーアーチ、
//  ほぼ水平の長いルーフ（ホワイトのツートン屋根＋ルーフレール）、立ち気味のフロントガラス、緩く傾いたバックドア。
//  顔：丸い（プロジェクター＋リングDRL）ヘッドライトを四角いハウジングに収め、間は黒いグリル＋メッキ横桁、下は黒樹脂バンパー＋シルバーのスキッド、
//  両端にウインカー付きの縦長コーナー。リア：角丸四角のテール（中に丸）、シルバーのスキッドと黒樹脂バンパー。
function hustlerSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.955, x11 = x10 - (wtop - tb) * 0.2;
  const y12 = Math.max(wtop + 0.006, top - (0.05 + 0.016 * g)), x12 = hw * 0.915 + (x11 - 0.016 - hw * 0.915) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.012 - 0.01 * g), x13 = hw * (0.66 + 0.16 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.958, Y(0.235)], [hw * 0.982, Y(0.31)], [hw * 0.995, Y(0.40)], [hw, Y(0.50)], [hw, Y(0.58)], [hw * 0.997, Y(0.66)],
    [hw * 0.988, tb - 0.075 * s], [hw * 0.972, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
const HUS_WIN = [[0.985, 'paint'], [0.945, 'black'], [-0.06, 'glass'], [-0.165, 'black'], [-1.00, 'glass'], [-1.08, 'black'], [-1.22, 'glass']];
const HUS_WS = [0.36, 1.0], HUS_RG = [-1.64, -1.40];
function hustlerBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > HUS_WS[0] && zm < HUS_WS[1], rg = zm > HUS_RG[0] && zm < HUS_RG[1];
  if (b === 10) { for (const [z, k] of HUS_WIN) if (zm > z) return k; return 'paint'; }
  const rf = zm < 1.0 ? 'roof' : 'paint'; // ホワイトのツートン屋根（Aピラー上部まで。ボンネットは塗装色）
  if (b === 11) return ws || rg ? 'black' : rf;
  if (b === 12) return ws || rg ? (f >= 0.5 ? 'glass' : 'black') : rf;
  return ws || rg ? 'glass' : rf;
}
PRO['ハスラー'] = { gen: 'スズキ MR52S（2代目・2020年〜、標準系）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.29, tireW: 0.165, track: 1.30,
  bowF: 0.05, bowFz: 1.33, bowR: 0.03, bowRz: -1.44, step0: 0.11, bulge: 0.026, glassY0: 0.98, glassY1: 1.66,
  mats: { roof: { c: [0.93, 0.93, 0.9] } },
  sec: [
    [-1.6975, 0.63, 0.32, 0.86, 1.30, 0.86, 2], [-1.695, 0.668, 0.28, 0.92, 1.42, 0.92, 1], [-1.688, 0.70, 0.25, 0.96, 1.50, 1.0, 2],
    [-1.672, 0.722, 0.225, 0.99, 1.56, 1.45, 2], [-1.645, 0.732, 0.21, 1.005, 1.60, 1.52, 2], [-1.60, 0.737, 0.205, 1.015, 1.635, 1.555, 2],
    [-1.45, 0.7375, 0.205, 1.02, 1.662, 1.58, 0], [-1.2, 0.7375, 0.205, 1.02, 1.678, 1.595, 2], [-0.9, 0.7375, 0.205, 1.02, 1.68, 1.60, 1],
    [-0.55, 0.7375, 0.205, 1.02, 1.68, 1.60, 2], [-0.2, 0.7375, 0.205, 1.015, 1.68, 1.60, 1], [0.05, 0.7375, 0.205, 1.005, 1.675, 1.595, 2],
    [0.22, 0.7375, 0.205, 0.995, 1.655, 1.575, 1], [0.38, 0.7375, 0.205, 0.99, 1.585, 1.505, 2], [0.54, 0.7375, 0.205, 0.988, 1.46, 1.38, 0],
    [0.70, 0.7375, 0.205, 0.986, 1.32, 1.24, 0], [0.86, 0.7375, 0.205, 0.985, 1.17, 1.09, 1], [1.0, 0.7375, 0.205, 0.985, 1.055, 0.985, 2],
    [1.10, 0.7375, 0.205, 0.975, 1.04, 0.975, 1], [1.22, 0.7375, 0.205, 0.965, 1.015, 0.965, 2], [1.38, 0.737, 0.207, 0.955, 0.99, 0.955, 0],
    [1.50, 0.734, 0.21, 0.945, 0.97, 0.945, 1], [1.575, 0.728, 0.215, 0.93, 0.955, 0.93, 2], [1.625, 0.72, 0.225, 0.905, 0.935, 0.905, 0],
    [1.655, 0.706, 0.24, 0.87, 0.90, 0.87, 2], [1.678, 0.685, 0.26, 0.82, 0.85, 0.82, 0], [1.692, 0.658, 0.28, 0.74, 0.77, 0.74, 2],
    [1.6975, 0.61, 0.305, 0.60, 0.63, 0.60, 2]],
  section: hustlerSection, band: hustlerBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.355, lip: { w: 0.05, o: 0.012, m: 'resin' } },
  wheel: { rim: 0.19, n: 5, sw: 0.5, cover: 0, col: [0.78, 0.79, 0.81], cap: [0.5, 0.51, 0.53] },
  plateF: 0.36, plateR: 0.60,
  build: buildHustlerParts };
function buildHustlerParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black, silver = { c: [0.66, 0.67, 0.7] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const circ = (cu, cy, ru, ry, n = 18) => Array.from({ length: n }, (_, k) => [cu + Math.cos(k / n * Math.PI * 2) * ru, cy + Math.sin(k / n * Math.PI * 2) * ry]);
  // ===== フロント：丸目（プロジェクター＋リングDRL）を角丸四角のハウジングに、間は黒いグリル＋メッキ桁、下は黒樹脂とシルバーのスキッド =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.32, 1, 0.64, 34, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.285, 0.70], [0.34, 0.68], [0.60, 0.68], [0.70, 0.70], [0.755, 0.76], [0.745, 0.88], [0.66, 0.935], [0.36, 0.935], [0.29, 0.90], [0.275, 0.80]],
      HR: [0.03, 0.03, 0.035, 0.045, 0.045, 0.04, 0.06, 0.05, 0.03, 0.03], bez: [0.1, 0.1, 0.11], bezIn: [0.17, 0.175, 0.19], bezW: 0.012, lens, mat: 2, dome: [0.006, 0.007], seg: 0.024,
      discs: [{ u: 0.505, y: 0.81, ru: 0.105, ry: 0.105, lift: 0.001, cIn: [0.18, 0.19, 0.21], cOut: [0.28, 0.29, 0.32], mat: 0, n: 24 },
        { u: 0.505, y: 0.81, ru: 0.074, ry: 0.074, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.6, 0.62, 0.68], mat: 2, n: 20 },
        { u: 0.505, y: 0.81, ru: 0.03, ry: 0.03, lift: 0.004, cIn: [0.35, 0.37, 0.42], cOut: [0.2, 0.21, 0.24], mat: 0, n: 12 }],
      zones: [{ poly: [[0.66, 0.70], [0.74, 0.725], [0.74, 0.76], [0.655, 0.745]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: Array.from({ length: 16 }, (_, k) => [0.505 + Math.cos(Math.PI * (0.25 + k * 0.1)) * 0.122, 0.81 + Math.sin(Math.PI * (0.25 + k * 0.1)) * 0.122]), w: 0.011, c: [0.92, 0.93, 0.96], mat: 2, lift: 0.004 }] }, lod);
    // 中央グリル：黒い角丸パネル＋メッキの横桁＋横スリット
    FP(rr(-0.285, 0.69, 0.285, 0.93, 0.04, 4), 0.003, resin);
    FP(rr(-0.268, 0.705, 0.268, 0.915, 0.032, 4), 0.0045, dark);
    if (lod === 0) { FP(rr(-0.268, 0.835, 0.268, 0.855, 0.006, 2), 0.0065, { c: [0.76, 0.77, 0.8] });
      for (const y of [0.735, 0.775, 0.875]) FP([[-0.25, y], [0.25, y], [0.25, y + 0.014], [-0.25, y + 0.014]], 0.0058, { c: [0.14, 0.14, 0.15] });
      FP(rr(-0.268, 0.718, 0.268, 0.728, 0.004, 2), 0.0058, { c: [0.7, 0.71, 0.74] }); }
    // 下部：黒樹脂バンパー（ほぼ全幅）＋シルバーのスキッド＋両端の縦長コーナー（フォグ）
    FP([[-0.62, 0.30], [0.62, 0.30], [0.66, 0.38], [0.64, 0.58], [0.3, 0.60], [0, 0.605], [-0.3, 0.60], [-0.64, 0.58], [-0.66, 0.38]], 0.003, resin);
    FP([[-0.45, 0.325], [0.45, 0.325], [0.5, 0.40], [0.46, 0.54], [0, 0.55], [-0.46, 0.54], [-0.5, 0.40]], 0.0045, dark);
    FP([[-0.38, 0.31], [0.38, 0.31], [0.42, 0.355], [0.40, 0.395], [-0.40, 0.395], [-0.42, 0.355]], 0.0058, silver);
    if (lod === 0) { for (const y of [0.43, 0.47, 0.51]) FP([[-0.42, y], [0.42, y], [0.42, y + 0.014], [-0.42, y + 0.014]], 0.0062, { c: [0.1, 0.1, 0.11] });
      both((s, m) => { FP(m(ellipse(0.575, 0.435, 0.052, 0.052, 16)), 0.0045, { c: [0.05, 0.05, 0.055] }); FP(m(ellipse(0.575, 0.435, 0.036, 0.036, 14)), 0.0058, { c: [0.74, 0.75, 0.78], mat: 2 }); });
      }
    keacHood(K, {});
  } else {
    both((s, m) => { FP(m(rr(0.30, 0.68, 0.62, 0.89, 0.07)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.37, 0.72, 0.55, 0.86, 0.07)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.285, 0.7], [0.285, 0.7], [0.285, 0.87], [-0.285, 0.87]], 0.008, dark);
    FP([[-0.62, 0.30], [0.62, 0.30], [0.66, 0.38], [0.64, 0.58], [-0.64, 0.58], [-0.66, 0.38]], 0.006, dark);
  }
  // ===== リア：ほぼ立ったバックドアに大きなリアガラス、角丸四角のテール（中に丸）、シルバーのスキッド =====
  RP(lod ? rr(-0.55, 0.98, 0.55, 1.50, 0.07) : rr(-0.60, 0.965, 0.60, 1.57, 0.07), lod ? 0.012 : 0.003, M.frame, 0.16);
  RP(lod ? rr(-0.53, 1.0, 0.53, 1.48, 0.05) : rr(-0.535, 0.985, 0.535, 1.54, 0.05), lod ? 0.016 : 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) RP(rr(-0.52, 1.44, 0.52, 1.53, 0.04), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16);
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.74, 50, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.59, 0.80], [0.69, 0.795], [0.775, 0.82], [0.80, 0.86], [0.80, 1.14], [0.775, 1.19], [0.70, 1.215], [0.60, 1.215], [0.575, 1.17], [0.575, 0.84]],
      HR: [0.02, 0.03, 0.035, 0.035, 0.035, 0.04, 0.04, 0.03, 0.03, 0.02], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      discs: [{ u: 0.69, y: 1.0, ru: 0.065, ry: 0.065, lift: 0.002, cIn: [0.95, 0.12, 0.14], cOut: [0.55, 0.03, 0.05], mat: 4, n: 18 }],
      zones: [{ poly: [[0.60, 1.10], [0.78, 1.10], [0.78, 1.16], [0.605, 1.16]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.60, 0.835], [0.775, 0.835], [0.775, 0.895], [0.60, 0.895]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.60, 1.07], [0.78, 1.07]], w: 0.01, c: [0.35, 0.02, 0.03], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.54, 0.8, 0.62, 1.2, 0.03)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  if (lod < 2) { // 黒樹脂のリアバンパー＋シルバースキッド
    RP([[-0.66, 0.30], [0.66, 0.30], [0.68, 0.42], [0.66, 0.55], [-0.66, 0.55], [-0.68, 0.42]], 0.003, resin);
    RP([[-0.40, 0.31], [0.40, 0.31], [0.44, 0.36], [0.42, 0.40], [-0.42, 0.40], [-0.44, 0.36]], 0.0045, silver);
  }
  keacRearCommon(K, { hm: 1.58, wy: 1.0 });
  // ===== 側面 =====
  keabSide(K, { sash: [[-1.4, 1.54], [-1.0, 1.585], [-0.2, 1.60], [0.15, 1.59], [0.38, 1.505], [0.62, 1.32], [0.98, 1.0]], belt: 1.0, beltM: [[0.98, 0.99], [0, 1.0], [-0.9, 1.015], [-1.42, 1.03]],
    rdoor: [[-1.0, 1.015], [-1.01, 0.62], [-1.04, 0.5], [-1.08, 0.45]], sashes: [[-0.06, 1.58], [-0.165, 1.58], [-1.0, 1.55], [-1.08, 1.55]],
    char: [[[1.42, 0.86], [0.6, 0.915], [-0.4, 0.935], [-1.5, 0.95]], [[1.42, 0.848], [0.6, 0.902], [-0.4, 0.922], [-1.5, 0.937]]], hy: 0.915, ant: -1.0, mirror: null });
  if (lod < 2) for (const s of [1, -1]) {
    if (lod === 0) { // 黒樹脂のサイドシルガード（前後アーチの間）とドア下の保護
      SP(s, [[zrLim(0), 0.235], [zfLim(0), 0.235], [zfLim(0), 0.31], [zrLim(0), 0.31]], 0.006, resin);
      SL(s, [[zfLim(0), 0.315], [zrLim(0), 0.315]], 0.012, 0.008, shade(0.5)); }
  }
  // ルーフレール（左右のレール＋脚）
  if (lod === 0) for (const s of [1, -1]) { const x = 0.57, yy = z => S.topY(x, W.inv(x, z)) + 0.035;
    gb.beam([s * x, yy(0.2), 0.2], [s * x, yy(-1.42), -1.42], 0.032, black);
    for (const z of [0.2, -0.45, -1.0, -1.42]) gb.beam([s * x, yy(z) - 0.035, z], [s * x, yy(z), z], 0.036, black); }
  else if (lod === 1) for (const s of [1, -1]) { const x = 0.57, yy = z => S.topY(x, W.inv(x, z)) + 0.035; gb.beam([s * x, yy(0.2), 0.2], [s * x, yy(-1.42), -1.42], 0.034, black); }
}
const zfLim = () => 0.82, zrLim = () => -0.86;

// ---- ダイハツ タフト（LA900S・2020年〜）専用モデル。L3.395 W1.475 H1.63、wb は DEFS と同じ 2.46 ----
//  ハスラーより低くて平らな「真四角」の軽クロスオーバー：低く真っ平らなルーフ（前半はガラスのスカイフィールドトップ）、立ったフロントガラス、
//  ほぼ垂直で角の立ったバックドア、大きな側面ガラス、太くて四角い黒樹脂のフェンダーアーチ。
//  顔：四角いヘッドライト（2連のLEDポッド＋上縁のDRL）が両端、間は幅広の黒いグリル（ボディ色の太い横桟）、下は幅広の開口＋四角いフォグ枠＋シルバーのスキッド。
//  リア：横長の四角いテール（角を回り込む、中に丸ポッド）、黒樹脂＋シルバーのスキッドのバンパー。ハスラー（丸目・縦長テール・白屋根・レール）と見分けがつくよう、顔の形と屋根で区別。
function taftSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.972, x11 = x10 - (wtop - tb) * 0.1;
  const y12 = Math.max(wtop + 0.006, top - (0.034 + 0.012 * g)), x12 = hw * 0.945 + (x11 - 0.012 - hw * 0.945) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.008 - 0.008 * g), x13 = hw * (0.74 + 0.1 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.958, Y(0.235)], [hw * 0.984, Y(0.31)], [hw * 0.996, Y(0.40)], [hw, Y(0.50)], [hw, Y(0.58)], [hw * 0.998, Y(0.66)],
    [hw * 0.992, tb - 0.075 * s], [hw * 0.98, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
const TAFT_WIN = [[1.0, 'paint'], [0.96, 'black'], [-0.07, 'glass'], [-0.17, 'black'], [-1.00, 'glass'], [-1.09, 'black'], [-1.30, 'glass']];
const TAFT_WS = [0.46, 1.0], TAFT_RG = [-1.66, -1.45];
const taftBand = KEAC_BAND(TAFT_WIN, TAFT_WS, TAFT_RG);
PRO['タフト'] = { gen: 'ダイハツ LA900S（2020年〜）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.30, tireW: 0.165, track: 1.30,
  bowF: 0.04, bowFz: 1.33, bowR: 0.02, bowRz: -1.44, step0: 0.11, bulge: 0.022, glassY0: 0.98, glassY1: 1.62,
  sec: [
    [-1.6975, 0.64, 0.32, 0.88, 1.36, 0.88, 2], [-1.695, 0.675, 0.28, 0.94, 1.50, 1.0, 1], [-1.688, 0.708, 0.25, 0.975, 1.56, 1.45, 2],
    [-1.67, 0.728, 0.225, 1.0, 1.60, 1.52, 2], [-1.64, 0.734, 0.21, 1.008, 1.618, 1.54, 2], [-1.58, 0.737, 0.205, 1.012, 1.628, 1.55, 2],
    [-1.40, 0.7375, 0.205, 1.015, 1.63, 1.552, 0], [-1.0, 0.7375, 0.205, 1.015, 1.63, 1.552, 2], [-0.6, 0.7375, 0.205, 1.015, 1.63, 1.552, 1],
    [-0.2, 0.7375, 0.205, 1.01, 1.63, 1.552, 2], [0.15, 0.7375, 0.205, 1.005, 1.63, 1.552, 1], [0.36, 0.7375, 0.205, 1.0, 1.625, 1.548, 0],
    [0.50, 0.7375, 0.205, 0.996, 1.585, 1.51, 2], [0.64, 0.7375, 0.205, 0.99, 1.45, 1.375, 0], [0.78, 0.7375, 0.205, 0.986, 1.31, 1.235, 1],
    [0.90, 0.7375, 0.205, 0.985, 1.18, 1.105, 0], [1.0, 0.7375, 0.205, 0.985, 1.05, 0.985, 2], [1.10, 0.7375, 0.205, 0.975, 1.035, 0.975, 1],
    [1.22, 0.7375, 0.205, 0.965, 1.015, 0.965, 2], [1.38, 0.737, 0.207, 0.955, 0.995, 0.955, 0], [1.50, 0.735, 0.21, 0.945, 0.975, 0.945, 1],
    [1.575, 0.73, 0.215, 0.935, 0.96, 0.935, 2], [1.625, 0.722, 0.225, 0.915, 0.94, 0.915, 0], [1.655, 0.708, 0.24, 0.88, 0.91, 0.88, 2],
    [1.678, 0.688, 0.26, 0.83, 0.86, 0.83, 0], [1.692, 0.66, 0.28, 0.75, 0.78, 0.75, 2], [1.6975, 0.612, 0.305, 0.61, 0.64, 0.61, 2]],
  section: taftSection, band: taftBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.36, lip: { w: 0.056, o: 0.012, m: 'resin' } },
  wheel: { rim: 0.19, n: 6, sw: 0.45, cover: 0, col: [0.7, 0.71, 0.73], cap: [0.4, 0.41, 0.43] },
  plateF: 0.36, plateR: 0.60,
  build: buildTaftParts };
function buildTaftParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black, silver = { c: [0.66, 0.67, 0.7] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  // ===== フロント：四角い大きなヘッドライト（2連のLEDポッド＋上縁DRL）、幅広の黒いグリル、幅広の開口＋四角いフォグ枠 =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.32, 1, 0.64, 34, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: [[0.295, 0.72], [0.72, 0.715], [0.785, 0.735], [0.80, 0.78], [0.80, 0.87], [0.77, 0.915], [0.70, 0.925], [0.31, 0.925], [0.285, 0.90], [0.285, 0.75]],
      HR: [0.02, 0.025, 0.03, 0.03, 0.03, 0.03, 0.025, 0.025, 0.02, 0.02], bez: [0.1, 0.1, 0.11], bezIn: [0.17, 0.175, 0.19], bezW: 0.012, lens, mat: 2, dome: [0.006, 0.006], seg: 0.024,
      discs: [{ u: 0.435, y: 0.80, ru: 0.065, ry: 0.065, lift: 0.001, cIn: [0.18, 0.19, 0.21], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 }, { u: 0.435, y: 0.80, ru: 0.048, ry: 0.048, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.6, 0.62, 0.68], mat: 2, n: 18 },
        { u: 0.63, y: 0.80, ru: 0.065, ry: 0.065, lift: 0.001, cIn: [0.18, 0.19, 0.21], cOut: [0.3, 0.31, 0.34], mat: 0, n: 20 }, { u: 0.63, y: 0.80, ru: 0.048, ry: 0.048, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.6, 0.62, 0.68], mat: 2, n: 18 }],
      zones: [{ poly: [[0.69, 0.725], [0.78, 0.745], [0.78, 0.77], [0.69, 0.76]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
      lines: [{ pts: [[0.32, 0.895], [0.55, 0.9], [0.76, 0.895]], w: 0.014, c: [0.92, 0.93, 0.96], mat: 2, lift: 0.004 }] }, lod);
    // 幅広の黒いグリル＋ボディ色の太い横桟
    FP(rr(-0.285, 0.70, 0.285, 0.93, 0.02, 3), 0.003, resin);
    FP(rr(-0.268, 0.715, 0.268, 0.915, 0.014, 3), 0.0045, dark);
    if (lod === 0) { FP(rr(-0.268, 0.795, 0.268, 0.84, 0.01, 2), 0.0065, shade(0.95)); FP(rr(-0.25, 0.842, 0.25, 0.852, 0.004, 2), 0.0068, { c: [0.1, 0.1, 0.11] });
      for (const y of [0.73, 0.76, 0.875, 0.895]) FP([[-0.25, y], [0.25, y], [0.25, y + 0.014], [-0.25, y + 0.014]], 0.0058, { c: [0.14, 0.14, 0.15] }); }
    // 下部：幅広の黒樹脂バンパー＋開口＋シルバースキッド＋四角いフォグ枠
    FP([[-0.64, 0.30], [0.64, 0.30], [0.67, 0.38], [0.65, 0.58], [0.3, 0.60], [0, 0.605], [-0.3, 0.60], [-0.65, 0.58], [-0.67, 0.38]], 0.003, resin);
    FP([[-0.50, 0.33], [0.50, 0.33], [0.52, 0.42], [0.47, 0.545], [0, 0.555], [-0.47, 0.545], [-0.52, 0.42]], 0.0045, dark);
    FP([[-0.40, 0.31], [0.40, 0.31], [0.43, 0.355], [0.41, 0.395], [-0.41, 0.395], [-0.43, 0.355]], 0.0058, silver);
    if (lod === 0) { for (const y of [0.44, 0.49]) FP([[-0.47, y], [0.47, y], [0.47, y + 0.014], [-0.47, y + 0.014]], 0.0062, { c: [0.1, 0.1, 0.11] });
      both((s, m) => { FP(m(rr(0.53, 0.38, 0.64, 0.46, 0.012)), 0.0045, { c: [0.05, 0.05, 0.055] }); FP(m(rr(0.545, 0.393, 0.625, 0.447, 0.01)), 0.0058, { c: [0.74, 0.75, 0.78], mat: 2 }); }); }
    keacHood(K, {});
    if (lod === 0) { // スカイフィールドトップ（前半のガラスルーフ）と枠
      TP([[-0.50, 0.34], [0.50, 0.34], [0.50, -0.50], [-0.50, -0.50]], 0.004, { c: [0.045, 0.06, 0.085] });
      for (const s of [1, -1]) TP([[s * 0.5, 0.34], [s * 0.53, 0.34], [s * 0.53, -0.5], [s * 0.5, -0.5]], 0.0045, resin); }
  } else {
    both((s, m) => { FP(m(rr(0.30, 0.71, 0.63, 0.90, 0.03)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.36, 0.75, 0.59, 0.87, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.285, 0.72], [0.285, 0.72], [0.285, 0.89], [-0.285, 0.89]], 0.008, dark);
    FP([[-0.64, 0.30], [0.64, 0.30], [0.67, 0.38], [0.65, 0.58], [-0.65, 0.58], [-0.67, 0.38]], 0.006, dark);
  }
  // ===== リア：垂直で角の立ったバックドアと大きなリアガラス、横長で角を回り込む四角いテール、シルバースキッド =====
  RP(lod ? rr(-0.57, 0.98, 0.57, 1.50, 0.04) : rr(-0.61, 0.965, 0.61, 1.56, 0.04), lod ? 0.012 : 0.003, M.frame, 0.16);
  RP(lod ? rr(-0.55, 1.0, 0.55, 1.48, 0.03) : rr(-0.56, 0.985, 0.56, 1.535, 0.03), lod ? 0.016 : 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) RP(rr(-0.54, 1.44, 0.54, 1.52, 0.03), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16);
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.80, 44, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.50, 0.97], [0.76, 0.965], [0.80, 0.985], [0.815, 1.02], [0.815, 1.16], [0.79, 1.19], [0.52, 1.195], [0.49, 1.17], [0.485, 0.99]],
      HR: [0.015, 0.02, 0.025, 0.025, 0.025, 0.025, 0.02, 0.02, 0.015], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      discs: [{ u: 0.62, y: 1.08, ru: 0.055, ry: 0.055, lift: 0.002, cIn: [0.95, 0.12, 0.14], cOut: [0.55, 0.03, 0.05], mat: 4, n: 16 }],
      zones: [{ poly: [[0.69, 1.0], [0.79, 1.0], [0.8, 1.05], [0.695, 1.05]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.51, 0.985], [0.585, 0.985], [0.585, 1.04], [0.51, 1.04]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.52, 1.15], [0.77, 1.15]], w: 0.01, c: [0.35, 0.02, 0.03], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.5, 0.97, 0.64, 1.19, 0.03)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  if (lod < 2) {
    RP([[-0.66, 0.30], [0.66, 0.30], [0.68, 0.42], [0.66, 0.56], [-0.66, 0.56], [-0.68, 0.42]], 0.003, resin);
    RP([[-0.42, 0.31], [0.42, 0.31], [0.46, 0.36], [0.44, 0.40], [-0.44, 0.40], [-0.46, 0.36]], 0.0045, silver);
  }
  keacRearCommon(K, { hm: 1.54, wy: 1.0 });
  // ===== 側面 =====
  keabSide(K, { sash: [[-1.45, 1.54], [-1.0, 1.55], [-0.2, 1.555], [0.15, 1.555], [0.46, 1.52], [0.7, 1.30], [1.0, 1.0]], belt: 1.0, beltM: [[1.0, 0.99], [0, 1.0], [-0.9, 1.015], [-1.45, 1.03]],
    rdoor: [[-1.0, 1.015], [-1.01, 0.62], [-1.04, 0.5], [-1.08, 0.45]], sashes: [[-0.07, 1.55], [-0.17, 1.55], [-1.0, 1.52], [-1.09, 1.52]],
    char: [[[1.42, 0.86], [0.6, 0.915], [-0.4, 0.935], [-1.5, 0.95]], [[1.42, 0.848], [0.6, 0.902], [-0.4, 0.922], [-1.5, 0.937]]], hy: 0.915, ant: -1.1, mirror: null });
  if (lod === 0) for (const s of [1, -1]) {
    SP(s, [[-0.86, 0.235], [0.82, 0.235], [0.82, 0.31], [-0.86, 0.31]], 0.006, resin);
    SL(s, [[0.82, 0.315], [-0.86, 0.315]], 0.012, 0.008, shade(0.5)); }
}

// ---- スズキ ジムニー（JB64 4代目・2018年〜、軽SUV）専用モデル。L3.395 W1.475 H1.725、wb は DEFS と同じ 2.25（前後輪位置 zf=1.08／zr=-1.17） ----
//  ラダーフレームの本格クロカン：ほぼ垂直の短い鼻と直立に近いフロントガラス（Aピラーは太く、ほぼ立つ）、真っ平らで広い側面と平らなルーフ、
//  直立のバックドア（背面にスペアタイヤ）、大きく四角い黒樹脂のオーバーフェンダー、高い最低地上高（sill 0.27）と大径16インチ。ボディは3ドア（前ドアのみ、後席は固定のクォーター窓）。
//  顔：丸いヘッドライト（黒い太いベゼル＋丸いプロジェクター）が両端、間は5本の縦スリットの黒いグリル、黒樹脂バンパー（ウインカー・牽引フック・スキッド）。
//  リア：両端の縦長テール（赤・橙・白の3分割）、背面にスペアタイヤ、その下のバンパー中央にナンバー。
function jimnySection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.03), s = proClamp((tb - 0.055 - yb) / 0.77, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.985, x11 = x10 - (wtop - tb) * 0.06;
  const y12 = Math.max(wtop + 0.006, top - (0.03 + 0.01 * g)), x12 = hw * 0.968 + (x11 - 0.01 - hw * 0.968) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.006 - 0.006 * g), x13 = hw * (0.85 + 0.06 * g);
  return [[0, yb], [hw * 0.93, yb], [hw * 0.985, Y(0.235)], [hw * 0.997, Y(0.31)], [hw, Y(0.40)], [hw, Y(0.50)], [hw, Y(0.58)], [hw, Y(0.66)],
    [hw, tb - 0.075 * s], [hw * 0.995, tb - 0.025 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
const JIM_WIN = [[0.84, 'paint'], [0.78, 'black'], [-0.26, 'glass'], [-0.43, 'black'], [-1.43, 'glass'], [-1.53, 'black']];
const jimnyBand = KEAC_BAND(JIM_WIN, [0.50, 0.90], [9, 9]);
PRO['ジムニー（軽SUV）'] = { gen: 'スズキ JB64（4代目・2018年〜）', wb: 2.25, zf: 1.08, zr: -1.17, tireR: 0.343, tireW: 0.175, track: 1.30,
  bowF: 0.03, bowFz: 1.40, bowR: 0.02, bowRz: -1.50, step0: 0.11, bulge: 0.016, glassY0: 1.04, glassY1: 1.7,
  sec: [
    [-1.6975, 0.655, 0.345, 0.92, 1.56, 0.92, 2], [-1.695, 0.70, 0.315, 1.0, 1.665, 1.0, 1], [-1.686, 0.726, 0.29, 1.03, 1.70, 1.5, 2],
    [-1.665, 0.734, 0.275, 1.04, 1.716, 1.63, 2], [-1.62, 0.737, 0.27, 1.04, 1.722, 1.64, 2], [-1.40, 0.7375, 0.27, 1.04, 1.725, 1.645, 0],
    [-0.90, 0.7375, 0.27, 1.04, 1.725, 1.645, 1], [-0.40, 0.7375, 0.27, 1.04, 1.725, 1.645, 2], [0.10, 0.7375, 0.27, 1.04, 1.725, 1.645, 1],
    [0.42, 0.7375, 0.27, 1.04, 1.725, 1.645, 0], [0.52, 0.7375, 0.27, 1.04, 1.716, 1.64, 2], [0.60, 0.7375, 0.27, 1.04, 1.58, 1.50, 0],
    [0.68, 0.7375, 0.27, 1.04, 1.43, 1.35, 1], [0.76, 0.7375, 0.27, 1.04, 1.28, 1.20, 0], [0.84, 0.7375, 0.27, 1.04, 1.14, 1.06, 2],
    [0.90, 0.7375, 0.27, 1.01, 1.045, 1.01, 1], [1.0, 0.7375, 0.27, 1.005, 1.04, 1.005, 2], [1.2, 0.7375, 0.27, 0.995, 1.03, 0.995, 0],
    [1.4, 0.7375, 0.27, 0.985, 1.02, 0.985, 1], [1.55, 0.7375, 0.272, 0.975, 1.008, 0.975, 2], [1.62, 0.7345, 0.278, 0.965, 0.997, 0.965, 0],
    [1.66, 0.725, 0.288, 0.955, 0.985, 0.955, 2], [1.685, 0.705, 0.30, 0.935, 0.965, 0.935, 0], [1.695, 0.675, 0.32, 0.91, 0.94, 0.91, 2],
    [1.6975, 0.62, 0.345, 0.87, 0.90, 0.87, 2]],
  section: jimnySection, band: jimnyBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.405, lip: { w: 0.064, o: 0.016, m: 'resin' } },
  wheel: { rim: 0.2, n: 5, sw: 0.55, cover: 0, col: [0.58, 0.59, 0.61], cap: [0.3, 0.31, 0.33] },
  plateF: 0.36, plateR: 0.34,
  build: buildJimnyParts };
// 背面スペアタイヤ（軸は車体前後方向。外側＝後ろ向き）
function jimnySpare(gb, c, r, w, lod, rimCol, cap) {
  const seg = lod === 0 ? 28 : lod === 1 ? 12 : 8, tire = { c: [0.055, 0.055, 0.06] }, side = { c: [0.075, 0.075, 0.08] }, rim = r * 0.6;
  const prof = lod ? [[rim, w / 2], [r, w / 2], [r, -w / 2], [rim, -w / 2]] : [[rim, w / 2 - 0.006], [r - 0.035, w / 2], [r - 0.012, w / 2 - 0.01], [r, w / 2 - 0.03], [r, -w / 2 + 0.03], [r - 0.012, -w / 2 + 0.01], [r - 0.035, -w / 2], [rim, -w / 2 + 0.006]];
  const pt = (a, [rr, zz]) => [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, c[2] + zz], h = [c[0], c[1], c[2]];
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    for (let j = 0; j < prof.length - 1; j++) { const o = j === 0 || j === prof.length - 2 ? side : tire, hh = [c[0], c[1], c[2] + (prof[j][1] + prof[j + 1][1]) / 2 * 0.5]; const A = pt(a0, prof[j]), B = pt(a1, prof[j]), C = pt(a1, prof[j + 1]), D = pt(a0, prof[j + 1]); proTri(gb, A, B, C, o, o, o, hh); proTri(gb, A, C, D, o, o, o, hh); } }
  const zr = c[2] - w / 2 + 0.006, met = { c: rimCol }, dk = { c: [0.07, 0.07, 0.08] };
  const disc = (rr, dz, o, n = seg) => { for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; proTri(gb, [c[0], c[1], zr + dz], [c[0] + Math.cos(a0) * rr, c[1] + Math.sin(a0) * rr, zr + dz], [c[0] + Math.cos(a1) * rr, c[1] + Math.sin(a1) * rr, zr + dz], o, o, o, [c[0], c[1], zr + 1]); } };
  disc(rim, 0.01, met); if (lod === 0) { disc(rim * 0.74, 0.024, dk); disc(rim * 0.28, 0.018, { c: cap }, 12);
    for (let k = 0; k < 5; k++) { const a = (k + 0.5) / 5 * Math.PI * 2, e = [c[0] + Math.cos(a) * rim * 0.5, c[1] + Math.sin(a) * rim * 0.5, zr + 0.02]; gb.beam([c[0], c[1], zr + 0.02], e, 0.034, met); } }
}
function buildJimnyParts(K) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K, rr = proRR;
  const resin = M.resin, dark = M.dark, black = M.black, silver = { c: [0.66, 0.67, 0.7] }, slat = { c: [0.17, 0.17, 0.18] };
  const lens = t => [0.17 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t), 0.2 + 0.05 * (1 - t)];
  const circ = (cu, cy, ru, ry, n = 18) => Array.from({ length: n }, (_, k) => [cu + Math.cos(k / n * Math.PI * 2) * ru, cy + Math.sin(k / n * Math.PI * 2) * ry]);
  // ===== フロント：垂直な顔に丸いヘッドライト（太い黒ベゼル）、5本縦スリットのグリル、黒樹脂バンパー（ウインカー・牽引フック・スキッド） =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.26, 1.4, 1, 0.58, 34, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, HW, sg, {
      HP: circ(0.505, 0.755, 0.125, 0.125, 20), HR: Array(20).fill(0.05), bez: [0.07, 0.07, 0.08], bezIn: [0.12, 0.12, 0.13], bezW: 0.024, lens, mat: 2, dome: [0.008, 0.01], seg: 0.03,
      discs: [{ u: 0.505, y: 0.755, ru: 0.082, ry: 0.082, lift: 0.001, cIn: [0.18, 0.19, 0.21], cOut: [0.3, 0.31, 0.34], mat: 0, n: 24 },
        { u: 0.505, y: 0.755, ru: 0.06, ry: 0.06, lift: 0.0025, cIn: [0.97, 0.98, 1], cOut: [0.62, 0.64, 0.7], mat: 2, n: 20 },
        { u: 0.505, y: 0.755, ru: 0.024, ry: 0.024, lift: 0.004, cIn: [0.35, 0.37, 0.42], cOut: [0.2, 0.21, 0.24], mat: 0, n: 12 }],
      lines: [{ pts: Array.from({ length: 14 }, (_, k) => [0.505 + Math.cos(Math.PI * (0.2 + k * 0.1)) * 0.092, 0.755 + Math.sin(Math.PI * (0.2 + k * 0.1)) * 0.092]), w: 0.008, c: [0.9, 0.91, 0.94], mat: 2, lift: 0.004 }] }, lod);
    // 中央：5本縦スリットのグリル（黒い枠＋ボディ色の縦桟）
    FP(rr(-0.325, 0.60, 0.325, 0.90, 0.02, 3), 0.003, resin);
    FP(rr(-0.305, 0.615, 0.305, 0.885, 0.014, 3), 0.0045, dark);
    if (lod === 0) for (let k = 0; k < 6; k++) { const x = -0.255 + k * 0.102; FP([[x - 0.011, 0.628], [x + 0.011, 0.628], [x + 0.011, 0.87], [x - 0.011, 0.87]], 0.0062, slat); }
    // 下部：黒樹脂バンパー（全幅）＋ウインカー・牽引フック・スキッド・ナンバー前の凹み
    FP([[-0.64, 0.33], [0.64, 0.33], [0.68, 0.40], [0.67, 0.585], [0.3, 0.592], [0, 0.595], [-0.3, 0.592], [-0.67, 0.585], [-0.68, 0.40]], 0.003, resin);
    FP([[-0.40, 0.335], [0.40, 0.335], [0.44, 0.375], [0.42, 0.40], [-0.42, 0.40], [-0.44, 0.375]], 0.0045, silver);
    both((s, m) => { FP(m(rr(0.50, 0.435, 0.64, 0.52, 0.015)), 0.0045, { c: [0.05, 0.05, 0.055] }); FP(m(rr(0.512, 0.447, 0.628, 0.508, 0.012)), 0.0058, { c: [1, 0.6, 0.14], mat: s > 0 ? 10 : 11 }); });
    if (lod === 0) { for (const y of [0.50, 0.54]) FP([[-0.45, y], [0.45, y], [0.45, y + 0.012], [-0.45, y + 0.012]], 0.0058, { c: [0.1, 0.1, 0.11] });
      both((s, m) => { FP(m(rr(0.27, 0.41, 0.33, 0.47, 0.012)), 0.0058, { c: [0.75, 0.1, 0.1] }); }); // 牽引フック（赤）
      FL([[-0.62, 0.60], [-0.3, 0.60], [0.3, 0.60], [0.62, 0.60]], 0.012, 0.003, shade(1.12));
      FL([[-0.6, 0.915], [-0.3, 0.92], [0.3, 0.92], [0.6, 0.915]], 0.01, 0.002, shade(1.12));
      // ボンネット：両脇のシーム、カウル（黒）、ワイパー
      for (const s of [1, -1]) TP([[s * 0.60, 0.94], [s * 0.606, 0.94], [s * 0.606, 1.58], [s * 0.60, 1.58]], 0.003, shade(0.5));
      TP([[-0.66, 0.915], [0.66, 0.915], [0.66, 0.965], [-0.66, 0.965]], 0.004, resin);
      for (const [x0, x1] of [[-0.04, -0.58], [0.46, -0.04]]) { const y = x => S.topY(x, W.inv(x, 0.94)) + 0.012; gb.beam([x0, y(x0), 0.945], [x0 + 0.03, y(x0) + 0.006, 0.935], 0.014, black); gb.beam([x0 + 0.03, y(x0) + 0.006, 0.935], [x1, y(x1) + 0.012, 0.93], 0.009, black); } }
  } else {
    both((s, m) => { FP(m(rr(0.38, 0.63, 0.63, 0.88, 0.1)), 0.016, { c: [0.08, 0.08, 0.09] }); FP(m(rr(0.43, 0.68, 0.58, 0.83, 0.07)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    FP([[-0.32, 0.61], [0.32, 0.61], [0.32, 0.89], [-0.32, 0.89]], 0.008, dark);
    FP([[-0.64, 0.33], [0.64, 0.33], [0.68, 0.40], [0.67, 0.585], [-0.67, 0.585], [-0.68, 0.40]], 0.006, dark);
  }
  // ===== リア：垂直のバックドア（右ヒンジ）、上部に小さなリアガラス、中央にスペアタイヤ、両端に縦長の3分割テール、黒樹脂バンパーとナンバー =====
  RP(lod ? rr(-0.50, 1.19, 0.50, 1.56, 0.035) : rr(-0.54, 1.16, 0.54, 1.575, 0.035), lod ? 0.012 : 0.003, M.frame, 0.16);
  RP(lod ? rr(-0.48, 1.21, 0.48, 1.54, 0.03) : rr(-0.50, 1.185, 0.50, 1.55, 0.03), lod ? 0.016 : 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) RP(rr(-0.48, 1.46, 0.48, 1.53, 0.025), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16);
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.5, -1, 0.74, 66, 0.01, lod);
    for (const sg of [1, -1]) proLamp(gb, TW, sg, {
      HP: [[0.575, 0.86], [0.785, 0.86], [0.815, 0.895], [0.82, 1.27], [0.79, 1.31], [0.60, 1.31], [0.57, 1.275], [0.565, 0.89]],
      HR: [0.015, 0.025, 0.03, 0.03, 0.025, 0.02, 0.02, 0.015], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.03, 0.045], mat: 4, dome: [0.004, 0.005], seg: 0.04,
      zones: [{ poly: [[0.59, 1.02], [0.80, 1.02], [0.80, 1.10], [0.595, 1.10]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.59, 0.88], [0.79, 0.88], [0.79, 0.96], [0.595, 0.96]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
      lines: [{ pts: [[0.62, 1.16], [0.78, 1.16]], w: 0.01, c: [0.35, 0.02, 0.03], mat: 4 }, { pts: [[0.62, 1.22], [0.78, 1.22]], w: 0.01, c: [0.35, 0.02, 0.03], mat: 4 }] }, lod);
  } else both((s, m) => RP(m(rr(0.55, 0.86, 0.645, 1.3, 0.03)), 0.03, { c: [0.6, 0.04, 0.05], mat: 4 }));
  // 背面スペアタイヤ（バックドア中央）。直径0.69m・幅0.175m
  { const zS = S.rearZ(0, 0.85) - 0.02; // 背面の面より少し外へ（台座の厚み分）
    if (lod < 2) { jimnySpare(gb, [0, 0.84, zS - 0.1], 0.335, 0.175, lod, [0.58, 0.59, 0.61], [0.3, 0.31, 0.33]);
      gb.box(-0.06, 0.78, zS - 0.01, 0.06, 0.9, zS + 0.002, black); } // 取り付け台座
    else RP(ellipse(0, 0.84, 0.335, 0.335, 12), 0.04, { c: [0.06, 0.06, 0.065] }); }
  if (lod < 2) { // 黒樹脂のリアバンパー（ナンバーを含む）
    RP([[-0.66, 0.33], [0.66, 0.33], [0.7, 0.42], [0.68, 0.56], [-0.68, 0.56], [-0.7, 0.42]], 0.003, resin);
    RP(rr(-0.22, 0.322, 0.22, 0.54, 0.02), 0.0045, shade(0.4)); }
  if (lod === 0) {
    both((s, m) => { RP(m(rr(0.5, 0.36, 0.64, 0.42, 0.012)), 0.005, { c: [0.88, 0.88, 0.9], mat: 20 }); }); // バンパーの白い後退灯
    RL([[0.58, 0.58], [0.58, 1.6]], 0.006, 0.003, shade(0.5)); RL([[-0.58, 0.58], [-0.58, 1.6]], 0.006, 0.003, shade(0.5)); // バックドアの縦シーム
    RL([[-0.58, 1.60], [0.58, 1.60]], 0.006, 0.003, shade(0.5));
    RP(rr(0.46, 0.95, 0.56, 1.05, 0.01), 0.004, { c: [0.1, 0.1, 0.11] }); // ドアハンドル
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.014]; gb.beam(w(0.02, 1.2), w(-0.38, 1.42), 0.008, black); gb.beam([0.02, 1.2, S.rearZ(0.02, 1.2) + 0.004], w(0.02, 1.2), 0.014, black); // リアワイパー
    RP(rr(-0.12, 1.595, 0.12, 1.615, 0.008), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.105, 1.598, 0.105, 1.612, 0.006), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウント
  }
  // ===== 側面：前ドアのみ。四角いフェンダー、サイドステップ、黒いミラー =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.5, 1.665], [-0.9, 1.67], [0.4, 1.67], [0.52, 1.635], [0.60, 1.495], [0.68, 1.345], [0.76, 1.195], [0.84, 1.055]], 0.026, 0.003, black); // 窓枠の上縁（太く直線的）
    SL(s, [[0.84, 1.04], [-0.5, 1.04], [-1.5, 1.04]], 0.02, 0.004, black); // ベルトモール
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.84, 1.04], [0.70, 0.85], [0.66, 0.5], [0.66, 0.36]], 0.006, 0.003, ln); // 前ドア前端（アーチ手前）
      SL(s, [[-0.34, 1.04], [-0.34, 0.36]], 0.006, 0.003, ln); // 前ドア後端
      SL(s, [[0.66, 0.36], [-0.34, 0.36]], 0.006, 0.003, ln);
      { const sash = { c: [0.15, 0.155, 0.165] }; for (const [z, y1] of [[0.775, 1.17], [-0.265, 1.66], [-0.43, 1.66], [-1.53, 1.66]]) SL(s, [[z, 1.04], [z, y1]], 0.01, 0.004, sash); }
      SL(s, [[1.5, 0.935], [0.7, 0.955], [-0.4, 0.97], [-1.5, 0.975]], 0.011, 0.002, shade(1.12)); SL(s, [[1.5, 0.922], [0.7, 0.942], [-0.4, 0.957], [-1.5, 0.962]], 0.007, 0.002, shade(0.8)); // ショルダー
      SP(s, ellipse(-0.18, 0.99, 0.065, 0.024, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.99, -0.18) + 0.011), 0.993, -0.18], 0.01, 0.014, 0.06, { c: [0.06, 0.06, 0.065] }, 10, 5, 0.5); // ドアハンドル（黒）
      if (s < 0) SL(s, [[-1.2, 0.80], [-1.2, 0.92], [-1.35, 0.92], [-1.35, 0.80], [-1.2, 0.80]], 0.005, 0.003, ln); // 給油口
      proBlob(gb, [s * (S.sideX(0.80, 1.40) + 0.004), 0.80, 1.40], 0.007, 0.015, 0.034, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); // フェンダー上のサイドウインカー
      SP(s, [[-0.77, 0.30], [0.62, 0.30], [0.62, 0.40], [-0.77, 0.40]], 0.006, resin); // サイドステップ
      SL(s, [[0.62, 0.405], [-0.77, 0.405]], 0.012, 0.008, shade(0.5)); }
    // ミラー：黒く太い腕と大きな黒いハウジング（Aピラー付け根）
    const bx = S.sideX(1.04, 0.75), Z = 0.74, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) gb.beam([s * (bx + 0.012), 1.07, Z + 0.02], [s * (bx + 0.09), 1.16, Z - 0.005], 0.026, black);
    proBlob(gb, [s * (bx + 0.105), 1.19, Z], 0.05, 0.09, 0.07, black, q[0], q[1], 0.5, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.04 ? { c: [0.45, 0.52, 0.6] } : black);
  }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -0.6) + 0.016, -0.6], 0.02, 0.02, 0.05, black, 8, 5, 0.7); // ルーフアンテナ
}

// ---- ダイハツ タント（LA650S 4代目・2019年〜／2022年改良）専用モデル。L3.395 W1.475 H1.755、wb 2.46（描画位置のみ。DEFS は不変） ----
//  N-BOX より低め（H1.755）で、フロントガラスが約35°まで寝てボンネットが短く下がる。ルーフは中央が最高で後ろへ2cm下がり、後端は丸く巻く。
//  左右スライドドア（ミラクルオープンドア＝Bピラーはドア内蔵で細い仕切りだけ）、後ろ上がりのベルト、後部の小窓、太いCピラー。
//  標準：縦長の角丸ヘッドライト＋ライト間の黒い小グリル、台形の下部開口と丸フォグ。カスタム：斜めのLED3連ライト＋メッキ縁の巨大グリル、下部の細い開口とLEDフォグ、ルーフスポイラー。
function tantoSection([z, hw, yb, belt, top, wt]) {
  const tb = Math.min(belt, top - 0.045), s = proClamp((tb - 0.055 - yb) / 0.76, 0.12, 1), Y = a => yb + (a - 0.19) * s;
  const g = proClamp((wt - tb) / 0.06, 0, 1), wtop = Math.max(wt, tb + 0.003), x10 = hw * 0.966, x11 = x10 - (wtop - tb) * 0.085;
  const y12 = Math.max(wtop + 0.006, top - (0.04 + 0.014 * g)), x12 = hw * 0.935 + (x11 - 0.012 - hw * 0.935) * g;
  const y13 = Math.max(y12 + 0.003, top - 0.008 - 0.006 * g), x13 = hw * (0.66 + 0.15 * g);
  return [[0, yb], [hw * 0.9, yb], [hw * 0.958, Y(0.235)], [hw * 0.982, Y(0.32)], [hw * 0.992, Y(0.39)], [hw, Y(0.46)], [hw, Y(0.54)], [hw * 1.0, Y(0.61)], [hw * 0.998, Y(0.69)],
    [hw * 0.99, tb - 0.052 * s], [x10, tb], [x11, wtop], [x12, y12], [x13, y13], [0, top]];
}
// 側面ガラス：前三角窓｜仕切り｜前ドア｜細いBピラー（スライドドア前端）｜スライドドア窓｜ボディ色の太いCピラー｜後部の小窓｜Dピラー
const TANTO_WIN = [[1.14, 'paint'], [1.0, 'glass'], [0.975, 'black'], [-0.02, 'glass'], [-0.09, 'black'], [-0.88, 'glass'], [-1.0, 'paint'], [-1.46, 'glass']];
function tantoBand(b, zm, f) {
  if (b <= 1) return 'under';
  if (b <= 9) return 'paint';
  const ws = zm > 0.26 && zm < 1.15;
  if (b === 10) { for (const [z, k] of TANTO_WIN) if (zm > z) return k; return 'paint'; }
  if (b === 11) return ws ? 'black' : 'paint';
  if (b === 12) return ws ? (f >= 0.5 ? 'glass' : 'black') : 'paint';
  return ws ? 'glass' : 'paint';
}
PRO['タント'] = { gen: 'ダイハツ LA650S（4代目・2019年〜／2022年改良後の標準）', wb: 2.46, zf: 1.1775, zr: -1.2825, tireR: 0.279, tireW: 0.155, track: 1.30,
  bowF: 0.055, bowFz: 1.35, bowR: 0.03, bowRz: -1.45, step0: 0.11, bulge: 0.028, glassY0: 1.0, glassY1: 1.70,
  sec: [
    [-1.6975, 0.640, 0.300, 0.93, 1.52, 1.455, 2], [-1.6955, 0.680, 0.258, 0.98, 1.640, 1.575, 1], [-1.690, 0.708, 0.230, 1.03, 1.690, 1.625, 2],
    [-1.676, 0.726, 0.208, 1.045, 1.715, 1.64, 0], [-1.650, 0.734, 0.196, 1.05, 1.730, 1.65, 1], [-1.600, 0.737, 0.190, 1.052, 1.738, 1.655, 2],
    [-1.45, 0.7375, 0.19, 1.05, 1.745, 1.66, 0], [-1.20, 0.7375, 0.19, 1.046, 1.750, 1.665, 2], [-0.85, 0.7375, 0.19, 1.042, 1.754, 1.67, 2],
    [-0.45, 0.7375, 0.19, 1.036, 1.756, 1.672, 2], [-0.05, 0.7375, 0.19, 1.030, 1.755, 1.672, 1], [0.18, 0.7375, 0.19, 1.025, 1.743, 1.66, 2],
    [0.30, 0.7375, 0.19, 1.02, 1.712, 1.63, 1], [0.45, 0.7375, 0.19, 1.016, 1.609, 1.53, 0], [0.65, 0.7375, 0.19, 1.012, 1.468, 1.39, 2],
    [0.85, 0.7375, 0.19, 1.008, 1.327, 1.25, 0], [1.0, 0.7375, 0.19, 1.004, 1.221, 1.145, 1], [1.13, 0.7375, 0.19, 1.0, 1.14, 1.06, 2],
    [1.19, 0.7375, 0.19, 1.0, 1.105, 1.0, 1], [1.30, 0.7375, 0.19, 1.0, 1.083, 1.0, 2], [1.40, 0.737, 0.192, 0.995, 1.052, 0.995, 1],
    [1.54, 0.734, 0.196, 0.985, 1.02, 0.985, 2], [1.615, 0.726, 0.202, 0.965, 0.99, 0.965, 0], [1.655, 0.712, 0.212, 0.93, 0.955, 0.93, 1],
    [1.68, 0.692, 0.226, 0.87, 0.895, 0.87, 0], [1.692, 0.668, 0.243, 0.78, 0.81, 0.78, 2], [1.6975, 0.628, 0.27, 0.62, 0.655, 0.62, 2]],
  section: tantoSection, band: tantoBand, lod2: [0, 2, 5, 8, 10, 11, 12, 14],
  arch: { r: 0.33, lip: { w: 0.026, o: 0.006, m: 'paint', k: 0.9 } },
  wheel: { rim: 0.172, n: 8, sw: 0.36, cover: 1, col: [0.76, 0.77, 0.79], cap: [0.48, 0.49, 0.51] },
  plateF: 0.445, plateR: 0.60,
  build: K => buildTantoParts(K, false) };
function buildTantoParts(K, cu) {
  const { gb, lod, S, M, shade, FP, RP, SP, TP, FL, RL, SL, both, paint, W } = K;
  const rr = (x0, y0, x1, y1, r, n = 4) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a + k / n * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
  const resin = M.resin, dark = M.dark, black = M.black, gloss = { c: [0.03, 0.03, 0.036] };
  // ===== フロント =====
  if (lod < 2) {
    const HW = proWrap(S.inside, 0.28, 1.35, 1, 0.76, 23, 0.01, lod);
    if (!cu) {
      for (const sg of [1, -1]) proLamp(gb, HW, sg, { // 縦長気味の角丸ヘッドライト（大きな丸いプロジェクターとリングDRL）
        HP: [[0.35, 0.82], [0.42, 0.785], [0.66, 0.79], [0.775, 0.83], [0.80, 0.915], [0.73, 0.968], [0.46, 0.972], [0.36, 0.95], [0.345, 0.88]],
        HR: [0.03, 0.05, 0.05, 0.05, 0.05, 0.05, 0.04, 0.04, 0.03], bez: [0.07, 0.07, 0.08], bezIn: [0.12, 0.125, 0.135], lens: t => [0.15 + 0.05 * (1 - t), 0.16 + 0.05 * (1 - t), 0.18 + 0.05 * (1 - t)], mat: 2, dome: [0.005, 0.007], seg: 0.024,
        discs: [{ u: 0.5, y: 0.874, ru: 0.074, ry: 0.07, lift: 0.001, cIn: [0.18, 0.19, 0.21], cOut: [0.24, 0.25, 0.27], mat: 0, n: 22 },
          { u: 0.5, y: 0.874, ru: 0.054, ry: 0.052, lift: 0.0025, cIn: [0.96, 0.97, 0.99], cOut: [0.6, 0.62, 0.66], mat: 2, n: 22 },
          { u: 0.65, y: 0.9, ru: 0.03, ry: 0.03, lift: 0.002, cIn: [0.85, 0.87, 0.9], cOut: [0.42, 0.44, 0.48], mat: 2, n: 14 }],
        zones: [{ poly: [[0.69, 0.805], [0.772, 0.84], [0.787, 0.885], [0.70, 0.86]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
        lines: [{ pts: [[0.40, 0.8], [0.52, 0.797], [0.64, 0.803]], w: 0.008, c: [0.92, 0.93, 0.96], mat: 2 }] }, lod);
      // ライト間：黒い小グリル（上に細いボディ色のバー・中央に台座）
      FP(rr(-0.325, 0.80, 0.325, 0.935, 0.03), 0.0032, gloss);
      if (lod === 0) { for (const y of [0.826, 0.856, 0.886]) FP([[-0.3, y], [0.3, y], [0.3, y + 0.01], [-0.3, y + 0.01]], 0.0052, { c: [0.1, 0.1, 0.11] });
        FP(rr(-0.06, 0.838, 0.06, 0.9, 0.018), 0.0062, CHR); FP(rr(-0.042, 0.85, 0.042, 0.888, 0.012), 0.0072, { c: [0.12, 0.12, 0.14] }); }
      // 下部：台形の大きな開口（奥の暗部・天井の陰影・横桟）と、両脇の丸いフォグ
      FP([[-0.47, 0.25], [0.47, 0.25], [0.43, 0.43], [-0.43, 0.43]], 0.003, resin);
      FP([[-0.45, 0.265], [0.45, 0.265], [0.415, 0.412], [-0.415, 0.412]], 0.0045, dark);
      if (lod === 0) { FP([[-0.41, 0.39], [0.41, 0.39], [0.405, 0.41], [-0.405, 0.41]], 0.0055, { c: [0.09, 0.09, 0.1] }); for (const y of [0.3, 0.34]) FP([[-0.42, y], [0.42, y], [0.41, y + 0.011], [-0.41, y + 0.011]], 0.0065, { c: [0.12, 0.12, 0.13] }); }
      both((s, m) => { FP(m(rr(0.5, 0.3, 0.62, 0.42, 0.04)), 0.003, resin); FP(m(rr(0.512, 0.312, 0.608, 0.408, 0.034)), 0.0045, dark);
        if (lod === 0) { FP(m(ellipse(0.56, 0.36, 0.034, 0.034, 14)), 0.0056, { c: [0.5, 0.52, 0.56] }); FP(m(ellipse(0.56, 0.36, 0.026, 0.026, 12)), 0.0066, { c: [0.95, 0.96, 0.98], mat: 2 }); } });
    } else {
      for (const sg of [1, -1]) proLamp(gb, HW, sg, { // 斜めに跳ね上がる細いLEDライト（内側が低く外側が高い）
        HP: [[0.37, 0.87], [0.44, 0.848], [0.64, 0.885], [0.775, 0.925], [0.797, 0.955], [0.64, 0.972], [0.43, 0.935], [0.36, 0.9]],
        HR: [0.02, 0.02, 0.03, 0.025, 0.02, 0.03, 0.02, 0.02], bez: [0.05, 0.05, 0.055], bezIn: [0.09, 0.09, 0.1], lens: t => [0.045 + 0.05 * (1 - t), 0.055 + 0.05 * (1 - t), 0.085 + 0.07 * (1 - t)], mat: 2, dome: [0.005, 0.006], seg: 0.02,
        discs: [[0.47, 0.893], [0.55, 0.914], [0.63, 0.935]].map(([u, y], i) => ({ u, y, ru: 0.026, ry: 0.026, lift: 0.002 + 0.0005 * i, cIn: [0.96, 0.97, 0.99], cOut: [0.46, 0.5, 0.58], mat: 2, n: 16 })),
        zones: [{ poly: [[0.70, 0.915], [0.77, 0.935], [0.78, 0.955], [0.71, 0.955]], c: [1, 0.6, 0.14], c2: [1, 0.68, 0.2], mat: s => s > 0 ? 10 : 11, lift: 0.005 }],
        lines: [{ pts: [[0.39, 0.872], [0.52, 0.875], [0.66, 0.91]], w: 0.007, c: [0.96, 0.97, 0.99], mat: 2 }] }, lod);
      // 巨大なメッキ縁グリル（黒の艶面・太いメッキ横桟・中央の台座）
      FP(lod ? rr(-0.38, 0.645, 0.38, 0.955, 0.03, 2) : [[-0.395, 0.645], [0.395, 0.645], [0.365, 0.955], [-0.365, 0.955]], lod ? 0.008 : 0.0028, CHR, lod ? 0.07 : undefined);
      FP(lod ? rr(-0.362, 0.662, 0.362, 0.938, 0.025, 2) : [[-0.375, 0.662], [0.375, 0.662], [0.35, 0.938], [-0.35, 0.938]], lod ? 0.011 : 0.0045, gloss, lod ? 0.07 : undefined);
      if (lod === 0) { for (const y of [0.695, 0.75, 0.805, 0.86, 0.91]) { const k = (y - 0.645) / 0.31 * 0.025; FP([[-0.37 + k, y], [0.37 - k, y], [0.37 - k, y + 0.016], [-0.37 + k, y + 0.016]], 0.0062, CHR); }
        FP(rr(-0.06, 0.765, 0.06, 0.845, 0.02), 0.0078, CHR); FP(rr(-0.044, 0.777, 0.044, 0.833, 0.014), 0.0088, { c: [0.1, 0.1, 0.12] }); }
      // 下部：メッキ縁の細い横長開口＋LEDフォグ
      FP(rr(-0.47, 0.245, 0.47, 0.42, 0.05, 3), 0.003, CHR); FP(rr(-0.45, 0.262, 0.45, 0.402, 0.04, 3), 0.0045, dark);
      if (lod === 0) for (let x = -0.42; x <= 0.421; x += 0.05) FP([[x, 0.275], [x + 0.014, 0.275], [x + 0.014, 0.39], [x, 0.39]], 0.0062, { c: [0.13, 0.13, 0.145] });
      both((s, m) => { FP(m(rr(0.5, 0.3, 0.64, 0.4, 0.03)), 0.003, resin); FP(m(rr(0.512, 0.312, 0.628, 0.388, 0.024)), 0.0045, dark);
        if (lod === 0) { FP(m(rr(0.525, 0.335, 0.615, 0.36, 0.012)), 0.0058, CHR); FP(m(rr(0.532, 0.341, 0.608, 0.354, 0.006)), 0.0068, { c: [0.95, 0.96, 0.98], mat: 2 }); } });
    }
    FP(rr(-0.2, 0.43, 0.2, 0.628, 0.02), 0.002, shade(0.86)); // ナンバーの凹み
    if (lod === 0) { FL([[-0.62, 0.64], [-0.3, 0.655], [0.3, 0.655], [0.62, 0.64]], 0.01, 0.003, shade(1.14)); FL([[-0.6, 0.627], [-0.3, 0.64], [0.3, 0.64], [0.6, 0.627]], 0.008, 0.003, shade(0.8)); }
    FP([[-0.6, 0.262], [0.6, 0.262], [0.62, 0.3], [-0.62, 0.3]], 0.003, cu ? CHRD : resin); // 下端のリップ
    if (lod === 0) { FL([[-0.62, 0.978], [-0.3, 0.99], [0.3, 0.99], [0.62, 0.978]], 0.012, 0.002, shade(1.12)); // ボンネット先端の稜
      TP([[-0.66, 1.118], [0.66, 1.118], [0.66, 1.17], [-0.66, 1.17]], 0.004, resin); // カウル
      for (const [x0, x1] of [[-0.05, -0.62], [0.45, -0.05]]) { const y = x => S.topY(x, W.inv(x, 1.12)) + 0.02; gb.beam([x0, y(x0), 1.145], [x0 + 0.04, y(x0) + 0.01, 1.125], 0.014, black); gb.beam([x0 + 0.04, y(x0) + 0.012, 1.125], [x1, y(x1) + 0.012, 1.1], 0.009, black); } }
  } else {
    if (!cu) both((s, m) => { FP(m(rr(0.35, 0.8, 0.69, 0.965, 0.04)), 0.016, { c: [0.1, 0.1, 0.11] }); FP(m(rr(0.42, 0.83, 0.64, 0.92, 0.03)), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
    else { both((s, m) => { FP(m([[0.4, 0.87], [0.62, 0.895], [0.69, 0.935], [0.66, 0.968], [0.42, 0.935]]), 0.016, { c: [0.12, 0.13, 0.15] }); FP(m([[0.44, 0.885], [0.62, 0.91], [0.655, 0.935], [0.52, 0.92]]), 0.022, { c: [0.8, 0.81, 0.83], mat: 2 }); });
      FP(rr(-0.38, 0.645, 0.38, 0.955, 0.03, 2), 0.012, { c: [0.6, 0.62, 0.66] }, 0.08); FP(rr(-0.362, 0.662, 0.362, 0.938, 0.025, 2), 0.016, gloss, 0.08); }
    FP(cu ? rr(-0.45, 0.262, 0.45, 0.402, 0.04, 2) : [[-0.45, 0.265], [0.45, 0.265], [0.415, 0.412], [-0.415, 0.412]], 0.004, dark);
    if (!cu) FP(rr(-0.325, 0.8, 0.325, 0.935, 0.03), 0.008, { c: [0.04, 0.04, 0.045] });
  }
  // ===== リア =====
  RP(rr(-0.572, 1.10, 0.572, 1.645, 0.085), 0.003, M.frame, 0.16);
  RP(rr(-0.545, 1.125, 0.545, 1.62, 0.07), 0.0045, { c: [0.1, 0.12, 0.15] }, 0.16);
  if (lod === 0) { RP(rr(-0.53, 1.48, 0.53, 1.605, 0.05), 0.0055, { c: [0.17, 0.2, 0.25] }, 0.16);
    RP(rr(-0.14, 1.652, 0.14, 1.676, 0.01), 0.004, { c: [0.08, 0.03, 0.035] }); RP(rr(-0.125, 1.656, 0.125, 1.672, 0.008), 0.0055, { c: [0.75, 0.05, 0.06], mat: 4 }); // ハイマウントストップ
    const w = (x, y) => [x, y, S.rearZ(x, y) - 0.012]; gb.beam(w(0.02, 1.14), w(-0.34, 1.2), 0.008, black); gb.beam([0.02, 1.14, S.rearZ(0.02, 1.14) + 0.004], w(0.02, 1.14), 0.014, black); }
  if (lod < 2) {
    const TW = proWrap(S.inside, 0.3, -1.4, -1, 0.76, 59, 0.01, lod);
    for (const sg of [1, -1]) {
      if (!cu) proLamp(gb, TW, sg, { // 縦長の大きな角丸テール（上が赤・中が橙・下が白）
        HP: [[0.57, 0.84], [0.735, 0.84], [0.79, 0.875], [0.80, 1.36], [0.77, 1.395], [0.60, 1.395], [0.565, 1.36]],
        HR: [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03], bez: [0.12, 0.03, 0.035], lens: t => [0.5 + 0.12 * (1 - t), 0.035, 0.05], mat: 4, dome: [0.004, 0.005], seg: 0.04,
        zones: [{ poly: [[0.6, 1.0], [0.765, 1.0], [0.77, 1.075], [0.602, 1.075]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.6, 0.87], [0.76, 0.87], [0.765, 0.94], [0.602, 0.94]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
        lines: [{ pts: [[0.685, 1.12], [0.69, 1.34]], w: 0.016, c: [0.95, 0.1, 0.12], mat: 4 }] }, lod);
      else proLamp(gb, TW, sg, { // LEDテール：スモークの細い縦＋内側へ伸びる横の腕
        HP: [[0.62, 0.84], [0.74, 0.84], [0.79, 0.875], [0.80, 1.40], [0.77, 1.43], [0.5, 1.43], [0.5, 1.345], [0.615, 1.345]],
        HR: [0.02, 0.03, 0.03, 0.03, 0.03, 0.012, 0.012, 0.02], bez: [0.1, 0.03, 0.035], lens: t => [0.3 + 0.14 * (1 - t), 0.02, 0.035], mat: 4, dome: [0.004, 0.005], seg: 0.04,
        zones: [{ poly: [[0.64, 1.0], [0.765, 1.0], [0.77, 1.07], [0.642, 1.07]], c: [1, 0.55, 0.12], mat: s => s > 0 ? 10 : 11, lift: 0.006 }, { poly: [[0.64, 0.87], [0.76, 0.87], [0.765, 0.94], [0.642, 0.94]], c: [0.88, 0.88, 0.9], mat: 20, lift: 0.006 }],
        lines: [{ pts: [[0.7, 1.11], [0.705, 1.33]], w: 0.012, c: [1, 0.12, 0.14], mat: 4 }, { pts: [[0.54, 1.39], [0.65, 1.39], [0.74, 1.39]], w: 0.014, c: [1, 0.12, 0.14], mat: 4 }] }, lod);
    }
  } else both((s, m) => RP(m(rr(0.58, 0.84, 0.70, 1.4, 0.02)), 0.025, { c: [0.6, 0.04, 0.05], mat: 4 }));
  RP(rr(-0.22, 0.58, 0.22, 0.79, 0.025), 0.002, shade(0.86)); // ナンバーの凹み
  RP([[-0.6, 0.3], [0.6, 0.3], [0.62, 0.345], [-0.62, 0.345]], 0.003, resin); // バンパー下部
  if (lod === 0) {
    if (cu) { RP(rr(-0.5, 1.07, 0.5, 1.1, 0.01), 0.004, { c: [0.04, 0.04, 0.045] }); RP([[-0.48, 1.078], [0.48, 1.078], [0.48, 1.092], [-0.48, 1.092]], 0.006, CHR); } // カスタム：メッキ入りの黒いガーニッシュ
    else RP(rr(-0.1, 0.8, 0.1, 0.826, 0.01), 0.004, resin); // ハンドル（ガーニッシュ）
    RL([[-0.58, 1.0], [0.58, 1.0]], 0.012, 0.003, shade(1.15)); RL([[-0.58, 0.987], [0.58, 0.987]], 0.008, 0.003, shade(0.78)); // 横長のプレス
    RL([[-0.64, 0.56], [0.64, 0.56]], 0.01, 0.003, shade(1.12)); RL([[-0.64, 0.548], [0.64, 0.548]], 0.007, 0.003, shade(0.78));
    both((s, m) => { RP(m(rr(0.5, 0.39, 0.63, 0.425, 0.012)), 0.004, { c: [0.5, 0.03, 0.04] });
      RL(m([[0.585, 0.58], [0.585, 1.62], [0.5, 1.68], [0, 1.69]]), 0.006, 0.003, shade(0.5)); }); // バックドアの見切り
  }
  // ===== 側面 =====
  if (lod < 2) for (const s of [1, -1]) {
    SL(s, [[-1.52, 1.668], [-0.5, 1.682], [0.16, 1.672], [0.30, 1.65], [0.65, 1.40], [1.0, 1.15], [1.12, 1.07]], 0.026, 0.003, black); // 窓枠の上縁
    SL(s, [[1.12, 1.006], [0, 1.034], [-0.88, 1.046], [-1.5, 1.056]], 0.014, 0.004, cu ? CHR : black); // ベルトモール（カスタムはメッキ）
    SP(s, [[-1.0, 1.05], [-1.475, 1.06], [-1.475, 1.255], [-1.0, 1.158]], 0.0035, paint, 0.06); // 後部の小窓：下辺が後ろ上がり（ボディ色で窓の下を埋める）
    if (lod === 0) {
      const ln = { c: paint.c.map(v => v * 0.42), mat: paint.mat };
      SL(s, [[0.985, 1.0], [0.985, 0.60], [0.88, 0.44], [0.88, 0.3]], 0.006, 0.003, ln); // 前ドア前端
      SL(s, [[-0.055, 1.0], [-0.055, 0.3]], 0.006, 0.003, ln); // 前ドア後端＝スライドドア前端
      SL(s, [[-0.95, 1.0], [-0.95, 0.3]], 0.006, 0.003, ln); // スライドドア後端
      SL(s, [[0.88, 0.3], [-0.95, 0.3]], 0.006, 0.003, ln); // ドア下端
      { const sash = { c: [0.15, 0.155, 0.165] };
        for (const [z, y1] of [[-0.018, 1.67], [-0.093, 1.67], [-0.885, 1.67], [0.972, 1.17]]) SL(s, [[z, 1.04], [z, y1]], 0.008, 0.004, sash); }
      SL(s, [[-0.98, 1.0], [-1.5, 1.012]], 0.016, 0.003, { c: [0.05, 0.05, 0.055] }); SL(s, [[-0.98, 0.985], [-1.5, 0.997]], 0.005, 0.003, shade(1.12)); // スライドレール
      SL(s, [[0.84, 0.475], [-0.94, 0.473]], 0.01, 0.002, shade(1.1)); // ドア下部のプレスの光
      for (const z of [0.07, -0.22]) { SP(s, ellipse(z, 0.94, 0.07, 0.03, 14), 0.002, shade(0.7)); proBlob(gb, [s * (S.sideX(0.94, z) + 0.012), 0.943, z], 0.011, 0.014, 0.065, cu ? { c: [0.84, 0.86, 0.9] } : paint, 10, 5, 0.5); } // ドアハンドル
      if (s > 0) SL(s, [[-1.22, 0.76], [-1.22, 0.87], [-1.38, 0.87], [-1.38, 0.76], [-1.22, 0.76]], 0.005, 0.003, ln); // 給油口
    }
  }
  // ドアミラー（台座＋ハウジング＋鏡＋ウインカー）
  if (lod < 2) for (const s of [1, -1]) { const bx = S.sideX(1.04, 0.95), Z = 0.92, q = lod ? [8, 5] : [14, 8];
    if (lod === 0) { proBlob(gb, [s * (bx + 0.015), 1.055, Z + 0.04], 0.03, 0.028, 0.06, black, 8, 5, 0.6); gb.beam([s * (bx + 0.02), 1.06, Z + 0.03], [s * (bx + 0.055), 1.085, Z + 0.005], 0.022, black); }
    proBlob(gb, [s * (bx + 0.08), 1.11, Z], 0.075, 0.056, 0.046, paint, q[0], q[1], 0.55, (A, B, C, D) => (A[2] + B[2] + C[2] + D[2]) / 4 < Z - 0.032 ? { c: [0.45, 0.52, 0.6] } : paint);
    if (lod === 0) proBlob(gb, [s * (bx + 0.095), 1.093, Z + 0.036], 0.045, 0.008, 0.008, { c: [1, 0.6, 0.15], mat: s > 0 ? 10 : 11 }, 8, 4, 0.6); }
  if (lod === 0) proBlob(gb, [0, S.topY(0, -1.0) + 0.02, -1.0], 0.022, 0.025, 0.06, black, 8, 5, 0.7); // シャークフィン風アンテナ
  if (lod < 2) { const zt = -1.605, yt = S.topY(0, zt) + 0.008, big = cu; // ルーフエンドスポイラー（標準は小さな段、カスタムは大型）
    proBlob(gb, [0, yt + 0.004, zt - 0.02], big ? 0.57 : 0.5, big ? 0.026 : 0.014, big ? 0.085 : 0.06, paint, lod ? 12 : 22, lod ? 4 : 6, 0.42); }
}
PRO['タントカスタム'] = { ...PRO['タント'], gen: 'ダイハツ LA650S（4代目・2019年〜／2022年改良後のカスタム。標準とは顔・後ろ・足まわりを別に作る）', tireR: 0.283, tireW: 0.165,
  wheel: { rim: 0.2, n: 10, sw: 0.3, cover: 0, col: [0.8, 0.81, 0.84], cap: [0.18, 0.18, 0.2] },
  build: K => buildTantoParts(K, true) };
