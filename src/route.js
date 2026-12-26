// 路線（中心線）の抽象。S/X/Z/Y/Hd は等間隔 step の Float32Array、空間ハッシュ（40m格子）つき。
// N0-a: LongWorld.buildRoute() から切り出した。計算は従来と同一（座標ダンプ完全一致が条件）。
import { clamp, lerp } from './math.js?v=0.9.24';

export class Route {
  constructor({ S, X, Z, Y, Hd, N, sStart, step }) {
    Object.assign(this, { S, X, Z, Y, Hd, N, sStart, step });
    // 投影用の空間ハッシュ（40m格子）
    const H = this.hash = new Map();
    for (let i = 0; i < N; i += 2) { const k = Math.floor(X[i] / 40) * 100003 + Math.floor(Z[i] / 40); let a = H.get(k); if (!a) H.set(k, a = []); a.push(i); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
    this.bb = { x0: x0 - 700, x1: x1 + 700, z0: z0 - 700, z1: z1 + 700 };
    this.lastI = 0;
  }
  idx(s) { return clamp((s - this.sStart) / this.step, 0, this.N - 1.001); }
  at(s) { const f = this.idx(s), i = Math.floor(f), t = f - i, j = Math.min(i + 1, this.N - 1); return { x: lerp(this.X[i], this.X[j], t), z: lerp(this.Z[i], this.Z[j], t), y: lerp(this.Y[i], this.Y[j], t), h: lerp(this.Hd[i], this.Hd[j], t) }; }
  roadY(s) { return this.at(s).y; }
  pos(s, u, dy = 0) { const p = this.at(s), c = Math.cos(p.h), sn = Math.sin(p.h); return [p.x + c * u, p.y + dy, p.z - sn * u]; }
  // 中心線（折れ線）までの平面距離。全点を総当たりで見る重い関数なので、構築時の棚卸し専用（実行時には呼ばない）
  distTo(x, z) { let b = 1e18; const X = this.X, Z = this.Z; for (let i = 0; i < this.N - 1; i++) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], t = clamp(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - X[i] - dx * t, z - Z[i] - dz * t); if (d < b) b = d; } return b; }
  // 世界座標 → (s, u)。前回の結果の近くから探す（自車の連続した問い合わせを速くする）
  project(x, z, y = null) {
    const X = this.X, Z = this.Z, Y = this.Y, N = this.N; let bi = -1, bd = 1e18, bc = 1e18;
    const take = i => { const dx = X[i] - x, dz = Z[i] - z, d = dx * dx + dz * dz; let c = d; if (y != null) { const v = Math.max(0, Math.abs(Y[i] - y) - 3); c += v * v * 16; } if (c < bc) { bc = c; bd = d; bi = i; } };
    const scan = (a, b) => { for (let i = Math.max(0, a); i <= Math.min(N - 1, b); i++) take(i); };
    const near = (this.lastI || 0);
    scan(near - 30, near + 30);
    if (bd > 30 * 30 || bi === near - 30 || bi === near + 30 || (y != null && Math.abs(Y[bi] - y) > 6)) { bd = bc = 1e18; bi = -1;
      for (let r = 1; r <= 12 && bi < 0; r++) { const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
        for (let ix = gx - r; ix <= gx + r; ix++) for (let iz = gz - r; iz <= gz + r; iz++) { const a = this.hash.get(ix * 100003 + iz); if (a) for (const i of a) take(i); }
        if (bi >= 0) scan(bi - 3, bi + 3); }
      if (bi < 0) return { s: 0, u: 9999 }; }
    this.lastI = bi;
    // 隣の区間へ射影して s を細かく
    const i = clamp(bi, 0, N - 2), h = this.Hd[i], fx = Math.sin(h), fz = Math.cos(h), dx = x - X[i], dz = z - Z[i];
    const along = dx * fx + dz * fz, u = dx * Math.cos(h) - dz * Math.sin(h);
    return { s: this.S[i] + along, u };
  }
}

// ---- N0-b: 多エッジ project の決定規則（骨組み）。LongWorld.project とテストの両方から使う ----
// 路幅目安（ld_world.js の ROAD_HW と同値。循環importを避けて複製）。路盤内か否かの判定に使う。
export const PROJ_ROAD_HW = 10.5;
// 現エッジ候補が「十分良い」の条件：路盤内かつ高さ差がこの値以下（Route.project の再探索しきい値 6 と同じ）。
export const PROJ_GOOD_DY = 6;
// y 近さの比較は 1m 刻みで同点扱い（ノイズで u 比較に進めなくならないように）。
export const PROJ_DY_EPS = 1;
// 切替ヒステリシス：他エッジが現エッジ候補よりコストで MARGIN 以上良く（現エッジが路盤内でも高さ違いなら切替可）、
// かつ前回切替から COOLDOWN 回以上 project が呼ばれていること。60fps で約0.5秒＝100km/hで約14m。
export const PROJ_SWITCH_MARGIN = 25;   // m² 相当。平面距離5m分以上の差
export const PROJ_SWITCH_COOLDOWN = 30; // 呼び出し回数

// 1エッジの候補。Route.project は無改変で呼び、コストは lastI から既存と同じ式で再計算する。
function candidate(R, id, x, z, y) {
  const r = R.project(x, z, y);
  const i = clamp(R.lastI, 0, R.N - 1), dx = R.X[i] - x, dz = R.Z[i] - z; let cost = dx * dx + dz * dz, dy = 0;
  if (y != null) { const v = Math.max(0, Math.abs(R.Y[i] - y) - 3); cost += v * v * 16; dy = Math.abs(R.roadY(r.s) - y); } // dy は射影した s での路面高（坂で最近点が高さ側にずれても判定が安定する）
  if (r.u === 9999) return null; // 探索範囲に点が無い
  return { route: id, s: r.s, u: r.u, cost, dy, inRoad: Math.abs(r.u) <= PROJ_ROAD_HW };
}
// a が b より良いか： (a)路盤内 (b)y の近さ (c)|u| の小ささ
function better(a, b) {
  if (a.inRoad !== b.inRoad) return a.inRoad;
  const ya = Math.floor(Math.max(0, a.dy - 3) / PROJ_DY_EPS), yb = Math.floor(Math.max(0, b.dy - 3) / PROJ_DY_EPS);
  if (ya !== yb) return ya < yb;
  return Math.abs(a.u) < Math.abs(b.u);
}
export const makeRouteState = () => ({ cur: 0, cool: PROJ_SWITCH_COOLDOWN }); // 初回から切替可
// LD開始修正1：路線の bb（中心線の外接矩形±700m）から 80m 以上外れた点では、Route.project の探索
// （空間ハッシュのリング12段＝到達上限は対角でも約735m）が届かず candidate は必ず null になる
// （work-shots/city-audit/ldfix_predicate.mjs で約18万件実測し違反0件）。その路線は呼ばずに棄却する。
// 棄却した路線では project の副作用（lastI の更新）も起きないため、結果・状態遷移は従来と同一になる。
const PROJ_BB_INFL = 80;
const outsideBB = (R, x, z) => { const b = R.bb; return x < b.x0 - PROJ_BB_INFL || x > b.x1 + PROJ_BB_INFL || z < b.z0 - PROJ_BB_INFL || z > b.z1 + PROJ_BB_INFL; };
// state = { cur, cool }（cur=現在エッジ index、cool=最後の切替からの呼び出し回数）。戻り {route,s,u}
export function projectMulti(routes, state, x, z, y = null) {
  state.cool++;
  const c0 = candidate(routes[state.cur], state.cur, x, z, y);
  if (c0 && c0.inRoad && (y == null || c0.dy <= PROJ_GOOD_DY)) return { route: c0.route, s: c0.s, u: c0.u };
  let best = c0;
  for (let k = 0; k < routes.length; k++) { if (k === state.cur || outsideBB(routes[k], x, z)) continue; const c = candidate(routes[k], k, x, z, y); if (c && (!best || better(c, best))) best = c; }
  if (!best) return { route: state.cur, s: 0, u: 9999 };
  if (best.route !== state.cur) {
    // 切替の許可：クールダウン経過、かつ現エッジ候補が無い／コストが MARGIN 以上劣る
    if (c0 && (state.cool < PROJ_SWITCH_COOLDOWN || best.cost + PROJ_SWITCH_MARGIN > c0.cost)) best = c0;
    else { state.cur = best.route; state.cool = 0; }
  }
  return { route: best.route, s: best.s, u: best.u };
}
