// N10j-b: C2中央環状線・堀切〜葛西エッジ（routes[20]）。始点＝c2e 終端 D（堀切）、終点＝湾岸線東の葛西ノード点（枝 s=5294.7）へ接線合流。
// 中心線は c2kasai_center.js（生成物）。終点は他エッジへ接続するため終端処理（drawEdgeEnd）は付けない。
import { Route } from './route.js?v=0.9.33';
import { C2K_X, C2K_Z, C2K_STEP, C2K_N, C2K_CONN_S, C2K_KASAI_S } from './c2kasai_center.js?v=0.9.33';
import { c2eGround, C2E_LEN } from './c2e_edge.js?v=0.9.33';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.33';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.33';
import { WANGAN_EAST_KASAI_S } from './wangan_east_edge.js?v=0.9.33';

export { C2K_STEP, C2K_N };
export const C2K_EDGE_ID = 'c2kasai', C2K_ROUTE_INDEX = 20;
export const C2K_LEN = C2K_KASAI_S;
export const C2K_SPEED = 60; // OSM本線maxspeedは60主体だが区間境界は未確認のため暫定60（要確認）
export const C2K_NAME = '中央環状線', C2K_EXIT = '葛西';
export const C2K_HUD_PLUS = '葛西方面', C2K_HUD_MINUS = '堀切方面';
export const C2K_JOIN_W = WANGAN_EAST_KASAI_S;
export const c2kGround = () => c2eGround(); // 暫定（三郷線・川口線の前例）

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildC2KasaiRoute() {
  const N = C2K_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * C2K_STEP; X[i] = C2K_X[i]; Z[i] = C2K_Z[i];
    // 縦断は暫定: 本線は c2e と同高 12.00、葛西コネクタで湾岸線東と同高 11.93 へ滑らかに降下
    Y[i] = S[i] <= C2K_CONN_S ? 12.00 : 12.00 - 0.07 * smooth((S[i] - C2K_CONN_S) / (C2K_LEN - C2K_CONN_S));
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(C2K_X[b] - C2K_X[a], C2K_Z[b] - C2K_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: C2K_STEP });
}

// 路面＋枝内標識（終端処理なし）
export function drawC2Kasai(w) {
  const near = drawEdgeDeck(w, C2K_ROUTE_INDEX, C2K_STEP, c2kGround(), { pierSkip: [HARP_S0, HARP_S1] }); // ハープ橋区間は主塔基部が橋脚を兼ねる
  const R = w.routes[C2K_ROUTE_INDEX];
  drawHarpBridge(w, R);
  drawRouteSign(w, R, C2K_LEN - 8000, ['葛西JCT', '湾岸線方面', '8km']);
  drawRouteSign(w, R, C2K_LEN - 1000, ['葛西JCT', '湾岸線', '1km']);
  drawRouteSign(w, R, C2K_LEN - 350, ['葛西JCT', '湾岸線', '350m']);
  return { nearSpine: near };
}

// ───────── 葛飾ハープ橋（STRICT_AUDIT_20261227 の A1 対応） ─────────
// 実物の確定事実（DOBOHAKU／首都高系資料で裏取り）：綾瀬川を渡る橋長455m・4径間の斜張橋（1987年）。
// 高さの違う親子2本の主塔（親塔65m・子塔29m）から、合計48本のケーブルがハープ型（平行に近い配置）に張られる。S字曲線の桁が特徴。
// ゲーム換算（このエッジの局所縮尺1.4096）：橋長≒641、主径間220m≒310、親塔≒92、子塔≒41（いずれも橋面からの高さ）。
// 配置：四つ木出入口（枝s=1656）と平井大橋出入口（枝s=4306）の中間。中心線のS字は中心線データ（OSM由来）がそのまま担う。
const HARP_S0 = 2640, HARP_S1 = 3280; // 橋梁区間（橋長640）
const HARP_T1 = 2920, HARP_H1 = 92;   // 親塔（65m）とその位置
const HARP_T2 = 3230, HARP_H2 = 41;   // 子塔（29m）。主径間＝T2-T1＝310
const HARP_STEEL = { c: [0.88, 0.89, 0.9] }, HARP_CABLE = { c: [0.75, 0.77, 0.79] };
function drawHarpBridge(w, R) {
  const reg = (s, fn) => { const a = R.at(s); w.branchChunkAt(a.x, a.z).cmds.push(fn); };
  const pt = (s, u, y) => { const p = R.pos(s, u, 0); return [p[0], y, p[2]]; };
  const deckY = s => R.pos(s, 0, 0)[1];
  for (const [sT, H] of [[HARP_T1, HARP_H1], [HARP_T2, HARP_H2]]) {
    const yd = deckY(sT);
    reg(sT, g => { // 主塔：中央分離帯の単柱。基部は路面下まで伸ばし、橋脚を兼ねる
      g.s.beam(pt(sT, 0, yd - 16), pt(sT, 0, yd + H), 2.6, HARP_STEEL);
      g.s.beam(pt(sT, -3.2, yd + H - 1), pt(sT, 3.2, yd + H - 1), 1.2, HARP_STEEL); // 頂部の小さな横梁
      g.s.box(...(() => { const p = pt(sT, 0, yd - 16); return [p[0] - 5, p[1], p[2] - 5, p[0] + 5, p[1] + 3, p[2] + 5]; })(), { c: [0.62, 0.62, 0.6] }); // 基部の台
    });
    // ハープ型ケーブル：塔側の定着高を桁側の定着距離に比例させ、全ケーブルを平行にする（ハープの弦）。両方向×両側面。
    const reach = H === HARP_H1 ? 150 : 105; // 桁側の最大到達距離（主径間側は両塔のケーブルが重なる）
    const N = 6; // 片方向・片側面あたり6本（2塔×2方向×2側面×6＝48本）
    for (const d of [-1, 1]) for (const sd of [1, -1]) for (let k = 1; k <= N; k++) {
      const sA = sT + d * reach * k / N, yT = yd + H * 0.92 * k / N, yD = deckY(sA) + 0.9; // 高さ∝距離で全ケーブルが同じ角度になる
      reg((sT + sA) / 2, g => g.s.beam(pt(sT, sd * 1.2, yT), pt(sA, sd * 10.6, yD), 0.32, HARP_CABLE));
    }
  }
}

// 接続側の予告標識（堀切手前＝c2e 上 dir+1 向け、葛西手前＝湾岸線東 上 dir-1 向け）
export function drawC2KasaiSigns(w) {
  const E = w.routes[10], W = w.routes[19];
  drawRouteSign(w, E, C2E_LEN - 1500, ['堀切JCT', '中央環状線 葛西方面', '1.5km']);
  drawRouteSign(w, E, C2E_LEN - 600, ['堀切JCT', '中央環状線 葛西方面', '600m']);
  drawRouteSignRev(w, W, WANGAN_EAST_KASAI_S + 1000, ['葛西JCT', '中央環状線 堀切方面', '1km']);
  drawRouteSignRev(w, W, WANGAN_EAST_KASAI_S + 350, ['葛西JCT', '中央環状線 堀切方面', '350m']);
}
