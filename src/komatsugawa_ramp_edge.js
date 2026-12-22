// N10k-b S2: 小松川JCT のランプ2本（routes[22]=ランプA 背骨→C2葛西 右折、routes[23]=ランプB C2葛西→背骨 左折）。
// 中心線は komatsugawa_ramp_center.js（gen_komatsugawa_ramp.py 生成。設計コネクタ＝3次ベジェを弧長再サンプリング）。両端とも他エッジへ接続するため drawEdgeEnd は付けない。
import { Route } from './route.js?v=0.9.17';
import { drawEdgeDeck, drawRouteSign } from './ueno_edge.js?v=0.9.17';
import { groundAt } from './shuto_ground.js?v=0.9.17';
import { RAMPA_X, RAMPA_Z, RAMPA_STEP, RAMPA_N, RAMPA_Y0, RAMPA_Y1, RAMPB_X, RAMPB_Z, RAMPB_STEP, RAMPB_N, RAMPB_Y0, RAMPB_Y1 } from './komatsugawa_ramp_center.js?v=0.9.17';

export { RAMPA_STEP, RAMPA_N, RAMPB_STEP, RAMPB_N };
export const RAMPA_ROUTE_INDEX = 22, RAMPB_ROUTE_INDEX = 23;
export const RAMPA_LEN = (RAMPA_N - 1) * RAMPA_STEP, RAMPB_LEN = (RAMPB_N - 1) * RAMPB_STEP;
export const RAMP_SPEED = 40; // 暫定（要確認）
export const RAMP_NAME = '小松川JCTランプ';
export const rampGround = () => groundAt(2439); // 暫定：小松川JCT付近（背骨 s≈2439）の地面高の一定値

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

function buildRamp(X_, Z_, STEP, N, Y0, Y1) {
  const S = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), Hd = new Float32Array(N), LEN = (N - 1) * STEP;
  let prev = null;
  for (let i = 0; i < N; i++) {
    S[i] = i * STEP; X[i] = X_[i]; Z[i] = Z_[i];
    Y[i] = Y0 + (Y1 - Y0) * smooth(S[i] / LEN); // 縦断は暫定（両端のホスト高を全長 smoothstep でつなぐ）
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(X_[b] - X_[a], Z_[b] - Z_[a]);
    if (prev !== null) { while (h - prev > Math.PI) h -= 2 * Math.PI; while (h - prev < -Math.PI) h += 2 * Math.PI; }
    Hd[i] = prev = h;
  }
  return new Route({ S, X, Z, Y, Hd, N, sStart: 0, step: STEP });
}
export const buildRampARoute = () => buildRamp(RAMPA_X, RAMPA_Z, RAMPA_STEP, RAMPA_N, RAMPA_Y0, RAMPA_Y1);
export const buildRampBRoute = () => buildRamp(RAMPB_X, RAMPB_Z, RAMPB_STEP, RAMPB_N, RAMPB_Y0, RAMPB_Y1);

// 路面。両端は始点側・終点側ホストの路盤に重なるため、nearRi/nearRi2 に両ホストを指定して路盤内のランプ床版を省く（A: 背骨・c2kasai、B: c2kasai・背骨）
// forceFull: 両ランプとも平面では大半がホスト中心線から 21m 以内に収まり、通常判定では接続部扱い（部分帯のみ・標線/分離帯/ガードレールなし）になってしまう。
// ゴアの重なり区間（A: s<230 と s>810、B: s<65 と s>195。中心線がホスト路盤内にある範囲）を除き、ホストから離れた独立構造の範囲は通常区間として描く。
// A の s≈488 は背骨との立体交差点（ランプが約5m上）で、フル幅の床版＋擁壁が正しい。橋脚は従来判定（ホストから 42m 以内は立てない）のままなので背骨を貫かない。
export function drawRampA(w) { return { nearSpine: drawEdgeDeck(w, RAMPA_ROUTE_INDEX, RAMPA_STEP, rampGround(), { nearRi: 0, nearRi2: 20, forceFull: [230, 810] }) }; }
export function drawRampB(w) { return { nearSpine: drawEdgeDeck(w, RAMPB_ROUTE_INDEX, RAMPB_STEP, rampGround(), { nearRi: 20, nearRi2: 0, forceFull: [65, 195] }) }; }

// 小松川JCT 予告標識（背骨 dir+1 向け2枚、c2kasai dir+1 向け2枚）
export function drawKomatsugawaSigns(w) {
  drawRouteSign(w, w.routes[0], 1230, ['小松川JCT', '中央環状線 内回り', '1km']);
  drawRouteSign(w, w.routes[0], 1880, ['小松川JCT', '中央環状線 内回り', '350m']);
  drawRouteSign(w, w.routes[20], 7529, ['小松川JCT', '7号 京葉道路方面', '1km']);
  drawRouteSign(w, w.routes[20], 8179, ['小松川JCT', '7号 京葉道路方面', '350m']);
}
