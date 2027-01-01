// N4-b: 11号台場線エッジ（routes[4]）の構築・路面。
// 中心線データは daiba_center.js（gen_daiba_center.py が n4a_daiba_blended.npy＋縦断設計から生成）。
// 縦断は点ごとの高さ DAIBA_Y（コネクタ y=11.28 → 橋区間 y=43 平坦 → 有明 y=11.28）。地面は暫定の一定高さ（daibaGround）。
// 有明JCTで湾岸線（routes[11]）へ合流（設計コネクタ DAIBA_CONN_S 以降）。
// 描画は当面 drawEdgeDeck＋案内標識のみ（レインボーブリッジの主塔・ケーブル・水面は次セッション）。
import { Route } from './route.js?v=0.9.42';
import { L } from './textures.js?v=0.9.42';
import { groundAt } from './shuto_ground.js?v=0.9.42';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.42';
import { DAIBA_X, DAIBA_Z, DAIBA_Y, DAIBA_STEP, DAIBA_N, DAIBA_BRIDGE_S0, DAIBA_BRIDGE_S1, DAIBA_BRIDGE_Y, DAIBA_CONN_S } from './daiba_center.js?v=0.9.42';

export { DAIBA_STEP, DAIBA_N, DAIBA_BRIDGE_S0, DAIBA_BRIDGE_S1, DAIBA_BRIDGE_Y };
export const DAIBA_EDGE_ID = 'daiba', DAIBA_ROUTE_INDEX = 4;
export const DAIBA_JOIN_S = 21489; // 接続点（背骨 s）
export const daibaGround = () => groundAt(DAIBA_JOIN_S);
export const DAIBA_LEN = (DAIBA_N - 1) * DAIBA_STEP; // 全長（ゲームm。5905.6）
export const DAIBA_SPEED = 60; // 暫定・要確認（実道路の規制速度は未調査）
export const DAIBA_NAME = '11号台場線', DAIBA_EXIT = '有明';

export function buildDaibaRoute() {
  const N = DAIBA_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * DAIBA_STEP; X[i] = DAIBA_X[i]; Z[i] = DAIBA_Z[i]; Y[i] = DAIBA_Y[i];
    // 方位：両隣の点を結ぶ弦（他の枝と同じ。2π を巻き戻して連続に）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(DAIBA_X[b] - DAIBA_X[a], DAIBA_Z[b] - DAIBA_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: DAIBA_STEP });
}

// 描画：路面・区画線・分離帯・ガードレール・壁は共通（ueno_edge.js drawEdgeDeck）。橋区間はレインボーブリッジ（主塔・主ケーブル・水面）を足す。有明JCTで湾岸線へ合流（設計コネクタ DAIBA_CONN_S 以降）。
const SEA_Y = -10.6, WET_S0 = 1900, WET_S1 = 4800, WET_HW = 380; // 水面の高さ（shuto_ground.js の水面＝groundAt-1.6 相当）と、水面を張る s 範囲・片側幅
const MAIN_SPAN = 828, TOWER_H = 75; // 主径間（中央径間570m実寸≒828ゲームm）、橋面上の主塔高さ（実74m/橋面52m を橋面高 53.6 に比例）
const STEEL = { c: [0.86, 0.87, 0.89] }, CABLE = { c: [0.72, 0.74, 0.76] }, WAVE = { c: [0.7, 0.85, 0.95], lay: L.WATER, mat: 21 };
export function drawDaiba(w) {
  const R = w.routes[DAIBA_ROUTE_INDEX];
  const near = drawEdgeDeck(w, DAIBA_ROUTE_INDEX, DAIBA_STEP, daibaGround(), {
    pierSkip: [DAIBA_BRIDGE_S0, DAIBA_BRIDGE_S1], // 橋区間は主塔の基部が橋脚を兼ねる（両端の橋台側の橋脚は残す）
    pierG0: (sp, G0) => (sp > WET_S0 && sp < WET_S1 ? SEA_Y - 0.4 : G0), // 海上の橋脚は水面下まで
    nearRi2: 11, // 有明コネクタは湾岸線（routes[11]）へ接線合流するので、重なる部分の二重描画を抑える（c2e_edge.js と同じ流儀）
  });
  drawBridge(w, R); drawSea(w, R);
  drawRouteSign(w, R, DAIBA_CONN_S - 1000, ['有明JCT', '湾岸線 大井方面', '1km']);
  drawRouteSign(w, R, DAIBA_CONN_S - 350, ['有明JCT', '湾岸線 大井方面', '350m']);
  return { nearSpine: near };
}
// 主塔2基（主径間の両端）＋主ケーブル（主径間は放物線、側径間は直線）＋吊り材
function drawBridge(w, R) {
  const sm = (DAIBA_BRIDGE_S0 + DAIBA_BRIDGE_S1) / 2, T = [sm - MAIN_SPAN / 2, sm + MAIN_SPAN / 2], yd = DAIBA_BRIDGE_Y, yTop = yd + TOWER_H;
  const reg = (s, fn) => { const a = R.at(s); w.branchChunkAt(a.x, a.z).cmds.push(fn); };
  const pt = (s, u, y) => { const p = R.pos(s, u, 0); return [p[0], y, p[2]]; };
  for (const sT of T) reg(sT, g => {
    for (const sd of [1, -1]) { // 柱：基部（水面下）から頂部へ、わずかに内側へ絞る
      g.s.beam(pt(sT, sd * 11.6, SEA_Y - 0.5), pt(sT, sd * 11.0, yd), 2.4, STEEL);
      g.s.beam(pt(sT, sd * 11.0, yd), pt(sT, sd * 10.6, yTop), 2.0, STEEL);
    }
    for (const [dy, th] of [[-3, 2.2], [28, 1.6], [58, 1.6], [TOWER_H - 1, 1.8]]) g.s.beam(pt(sT, -11.0, yd + dy), pt(sT, 11.0, yd + dy), th, STEEL); // 下梁（橋面の下）＋横梁3本
    for (const dy of [2, 30]) for (const sd of [1, -1]) g.det.beam(pt(sT, sd * 10.9, yd + dy), pt(sT, 0, yd + dy + 26), 0.35, STEEL); // 筋交い（橋面上〜第1横梁の間は最小限）
  });
  const cab = (a, b, th = 0.45) => reg((a[3] + b[3]) / 2, g => g.s.beam([a[0], a[1], a[2]], [b[0], b[1], b[2]], th, CABLE));
  const P4 = (s, sd, y) => { const p = pt(s, sd * 11.0, y); p.push(s); return p; };
  for (const sd of [1, -1]) {
    const top = s => P4(s, sd, yTop - 2), K = 18, midY = yd + 6;
    let prev = top(T[0]);
    for (let k = 1; k <= K; k++) { const t = k / K, s = T[0] + t * MAIN_SPAN, y = midY + (yTop - 2 - midY) * (2 * t - 1) ** 2, p = P4(s, sd, y); cab(prev, p);
      if (k < K && k > 0) reg(s, g => g.det.beam(pt(s, sd * 11.0, y), pt(s, sd * 11.0, yd + 0.9), 0.07, CABLE)); // 吊り材（主径間のみ）
      prev = p; }
    cab(top(T[0]), P4(DAIBA_BRIDGE_S0, sd, yd + 2), 0.4); cab(top(T[1]), P4(DAIBA_BRIDGE_S1, sd, yd + 2), 0.4); // 側径間は直線
  }
  // 補剛トラス＋下層デッキ（STRICT_AUDIT_20261227 の B1 対応）：実物は2層デッキの吊橋で、上層（首都高）を
  // 両側面の補剛トラスが支え、トラスの下弦位置に下層デッキ（ゆりかもめ・一般道）がある。トラス高は実物の約9m。
  const TRUSS_D = 9; // トラス高（橋面から下弦＝下層デッキ面まで）
  for (let s = DAIBA_BRIDGE_S0, j = 0; s < DAIBA_BRIDGE_S1; s += 46, j++) {
    const e = Math.min(DAIBA_BRIDGE_S1, s + 46);
    reg((s + e) / 2, g => {
      for (const sd of [1, -1]) {
        g.s.beam(pt(s, sd * 11, yd + 0.9), pt(e, sd * 11, yd + 0.9), 0.55, STEEL); // 上弦（橋面の縁）
        g.s.beam(pt(s, sd * 11, yd - TRUSS_D), pt(e, sd * 11, yd - TRUSS_D), 0.55, STEEL); // 下弦
        g.s.beam(pt(s, sd * 11, yd - TRUSS_D), pt(s, sd * 11, yd + 0.9), 0.4, STEEL); // 鉛直材
        if (j % 2 === 0) g.s.beam(pt(s, sd * 11, yd - TRUSS_D), pt(e, sd * 11, yd + 0.9), 0.35, STEEL); // 斜材（ワーレン型に交互）
        else g.s.beam(pt(s, sd * 11, yd + 0.9), pt(e, sd * 11, yd - TRUSS_D), 0.35, STEEL);
      }
      // 下層デッキの床版と、その下の横桁
      g.s.quadN(pt(s, -9, yd - TRUSS_D), pt(s, 9, yd - TRUSS_D), pt(e, 9, yd - TRUSS_D), pt(e, -9, yd - TRUSS_D), [0, 1, 0], { c: [0.42, 0.43, 0.45] });
      g.s.beam(pt(s, -11, yd - TRUSS_D - 0.8), pt(s, 11, yd - TRUSS_D - 0.8), 0.7, STEEL);
    });
  }
}
// 橋周辺の海面（背骨の地面が届かない範囲）。edge に沿う帯を 100m ごとのパネルで張り、各パネルの位置のチャンクへ登録する
function drawSea(w, R) {
  for (let s = WET_S0; s < WET_S1; s += 100) {
    const e = Math.min(WET_S1, s + 100), m = R.at((s + e) / 2);
    const q = (ss, u) => { const p = R.pos(ss, u, 0); return [p[0], SEA_Y, p[2]]; };
    w.branchChunkAt(m.x, m.z).cmds.push(g => { for (const [u0, u1] of [[-WET_HW, -190], [-190, 0], [0, 190], [190, WET_HW]]) g.s.quadN(q(s, u0), q(s, u1), q(e, u1), q(e, u0), [0, 1, 0], WAVE); });
  }
}
