// N9-b s2: 湾岸線エッジ（routes[11]）の構築・路面・トンネル区間（東京港・空港北・湾岸環八付近・多摩川）の側壁＋天井。
// 中心線データは wangan_center.js（縦断Y配列あり）。始端は辰巳JCT、有明JCTで台場線コネクタ（daiba_center.js の DAIBA_CONN_S）が接線合流する。
// 大井（WANGAN_OI_S＝旧終端）・川崎浮島（s=WANGAN_UKISHIMA_S 付近）は通過点（羽田線・C2品川線・K6・アクアラインが接続）。終端は大黒側の暫定終端（s=WANGAN_LEN≒46417）。
// N10u2-b：川崎浮島→大黒の延伸（wangan_center.js に追記済み）を組み込み。川崎航路トンネル・鶴見つばさ橋（簡略主塔）・大黒JCT予告標識を追加。
// 延伸部（大井以西）の制限速度は WANGAN_WEST_SPEED（80km/h、実測）。トンネル坑口フェイスは未作成（暫定）。
import { Route } from './route.js?v=0.9.18';
import { L } from './textures.js?v=0.9.18';
import { groundAt } from './shuto_ground.js?v=0.9.18';
import { drawEdgeDeck, drawEdgeEnd, drawRouteSign } from './ueno_edge.js?v=0.9.18';
import { drawRouteSignRev } from './misato_edge.js?v=0.9.18';
import { FUKAGAWA_JOIN_S } from './fukagawa_edge.js?v=0.9.18';
import { WANGAN_X, WANGAN_Z, WANGAN_Y, WANGAN_STEP, WANGAN_N } from './wangan_center.js?v=0.9.18';

export { WANGAN_STEP, WANGAN_N };
export const WANGAN_EDGE_ID = 'wangan', WANGAN_ROUTE_INDEX = 11;
export const WANGAN_LEN = (WANGAN_N - 1) * WANGAN_STEP; // 全長（ゲームm。N10u2-b 延伸後≒46417.0。大黒側暫定終端）
export const WANGAN_OI_S = 10670.8; // 大井接続点の s（旧全長）
export const WANGAN_SPEED = 60; // 大井まで：暫定・要確認（実道路の規制速度は未調査）
export const WANGAN_WEST_SPEED = 80; // 延伸区間（大井以西）の制限速度（実測）
export const WANGAN_NAME = '湾岸線', WANGAN_EXIT = '大井', WANGAN_HUD = '大黒方面', WANGAN_UKISHIMA_EXIT = '川崎浮島';
export const WANGAN_END_AT = 'daikoku'; // longdrive の EDGES[11].endAt 用（旧 'ukishima' は旧セーブ互換で longdrive 側に分岐のみ残す）
export const WANGAN_DAIKOKU_GORE_S = 42963, WANGAN_DAIKOKU_EXIT = '大黒'; // 大黒JCT の K5 分岐ゴア（総 s）／到着地名
export const WANGAN_TUNS = [[7220, 9145], [17148, 19351], [22446, 22716], [23797, 26978], [28206, 30611]]; // 川崎航路トンネル（N10u2-b 追加）／ 東京港／空港北／湾岸環八付近（名称未確認・暫定）／多摩川
export const WANGAN_TUN = WANGAN_TUNS[0]; // 東京港トンネルの game s 範囲（実 4970〜6295m ×1.4528）
export const WANGAN_GORE_S = 5869.3; // 有明合流ゴア＝台場線コネクタ接続点の湾岸線 s
export const wanganGround = () => groundAt(FUKAGAWA_JOIN_S); // 暫定：辰巳接続点の地面を流用

export function buildWanganRoute() {
  const N = WANGAN_N, S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N);
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * WANGAN_STEP; X[i] = WANGAN_X[i]; Z[i] = WANGAN_Z[i]; Y[i] = WANGAN_Y[i];
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(WANGAN_X[b] - WANGAN_X[a], WANGAN_Z[b] - WANGAN_Z[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: WANGAN_STEP });
}

// 全トンネル区間（WANGAN_TUNS）の側壁（高さ6.2）＋天井。c2nw_edge.js drawC2NWTunnel と同じ実装・色・テクスチャ。坑口フェイスは作らない（暫定）。
function drawWanganTunnel(w, R) {
  for (const tun of WANGAN_TUNS) drawWanganTunnelOne(w, R, tun);
}
function drawWanganTunnelOne(w, R, tun) {
  const st = WANGAN_STEP, PER = 7, i0t = Math.ceil(tun[0] / st), i1t = Math.min(WANGAN_N - 1, Math.floor(tun[1] / st));
  const wallC = { c: [0.85, 0.84, 0.8], lay: L.TUNNELWALL };
  for (let i0 = i0t; i0 < i1t; i0 += PER) {
    const i1 = Math.min(i1t, i0 + PER), mid = R.at((i0 + i1) / 2 * st);
    w.branchChunkAt(mid.x, mid.z).cmds.push(g => {
      for (let i = i0; i < i1; i++) {
        const s = i * st, e = s + st;
        for (const side of [1, -1]) {
          const p = R.pos(s, side * 10.4), q = R.pos(e, side * 10.4), h = R.at(s + st / 2).h, n = [Math.cos(h) * -side, 0, -Math.sin(h) * -side];
          g.s.quadN([p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + 6.2, q[2]], [p[0], p[1] + 6.2, p[2]], n, wallC);
          const l0 = R.pos(s + 1.5, side * 10.3, 5), l1 = R.pos(s + 4.5, side * 10.3, 5); g.det.beam(l0, l1, 0.12, { c: [1, 0.85, 0.6], mat: 8 });
        }
        const c0 = R.pos(s, -10.4, 6.2), c1 = R.pos(s, 10.4, 6.2), d0 = R.pos(e, -10.4, 6.2), d1 = R.pos(e, 10.4, 6.2);
        g.s.quadN(c1, c0, d0, d1, [0, -1, 0], { c: [0.5, 0.5, 0.5] });
      }
    });
  }
}

// 鶴見つばさ橋（総 s 40148〜42040）の簡略表現：中点に逆Y形の主塔1本（デッキ両端から斜めに立ち上がり上部で合流）＋前後のデッキへ扇状のステイケーブル。
const TSURUMI_S0 = 40148, TSURUMI_S1 = 42040, TSURUMI_TOWER_H = 170;
function drawTsurumiBridge(w, R) {
  const sm = (TSURUMI_S0 + TSURUMI_S1) / 2, yJ = 95, STEEL = { c: [0.86, 0.87, 0.89] }, CABLE = { c: [0.78, 0.8, 0.82] };
  const reg = (s, fn) => { const a = R.at(s); w.branchChunkAt(a.x, a.z).cmds.push(fn); };
  reg(sm, g => {
    for (const sd of [1, -1]) g.s.beam(R.pos(sm, sd * 11, -1), R.pos(sm, 0, yJ), 3.2, STEEL); // 脚：デッキ両端→合流点
    g.s.beam(R.pos(sm, 0, yJ), R.pos(sm, 0, TSURUMI_TOWER_H), 4.4, STEEL); // 上部の1本柱
    g.s.beam(R.pos(sm, -11, 3), R.pos(sm, 11, 3), 2.0, STEEL); // デッキ下の横梁
  });
  const K = 9;
  for (const dir of [1, -1]) for (const sd of [1, -1]) for (let k = 1; k <= K; k++) {
    const sd0 = sm + dir * (55 + k * 85), ya = TSURUMI_TOWER_H - 4 - (K - k) * 5.5; // 近い吊り点ほど低い取付け（扇状）
    const a = R.pos(sm, 0, ya), b = R.pos(sd0, sd * 9, 1);
    reg(sd0, g => g.det.beam(a, b, 0.3, CABLE));
  }
}

// 描画：共通の drawEdgeDeck（トンネル区間は橋脚なし）＋全トンネル＋有明・大井JCT予告標識＋川崎浮島の暫定終端。
export function drawWangan(w) {
  const R = w.routes[WANGAN_ROUTE_INDEX];
  const near = drawEdgeDeck(w, WANGAN_ROUTE_INDEX, WANGAN_STEP, wanganGround(), { pierSkip: WANGAN_TUNS });
  drawWanganTunnel(w, R);
  drawRouteSign(w, R, WANGAN_GORE_S - 1000, ['有明JCT', '11号台場線 芝浦方面', '1km']);
  drawRouteSign(w, R, WANGAN_GORE_S - 350, ['有明JCT', '11号台場線 芝浦方面', '350m']);
  drawRouteSign(w, R, WANGAN_OI_S - 1500, ['大井JCT', '1号羽田線・中央環状方面', '1.5km']);
  drawRouteSign(w, R, WANGAN_OI_S - 350, ['大井JCT', '1号羽田線・中央環状方面', '350m']);
  // N10i-b 追加: dir-1（大井側から辰巳へ向かう走行者）向けの辰巳JCT予告標識
  drawRouteSignRev(w, R, 1000, ['辰巳JCT', '湾岸線 葛西・高谷方面', '1km']);
  drawRouteSignRev(w, R, 350, ['辰巳JCT', '湾岸線 葛西・高谷方面', '350m']);
  // N10u2-b：大黒JCT予告（K5大黒線）＋鶴見つばさ橋の簡略主塔＋大黒側の暫定終端
  drawRouteSign(w, R, WANGAN_DAIKOKU_GORE_S - 1500, ['大黒JCT', '神奈川5号大黒線 生麦方面', '1.5km']);
  drawRouteSign(w, R, WANGAN_DAIKOKU_GORE_S - 350, ['大黒JCT', '神奈川5号大黒線 生麦方面', '350m']);
  drawTsurumiBridge(w, R);
  drawEdgeEnd(w, R, WANGAN_LEN, [['大黒JCT', '湾岸線 本牧・幸浦方面', '400m'], ['大黒JCT', '終点', '150m']]);
  return { nearSpine: near };
}
