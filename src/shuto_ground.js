// 首都高の地面（市街地・水面・掘割）。高さは本線の路面と無関係な独立の面。
//   地面：groundAt(s)（東部の低地は平ら。山の手だけ緩く上がり、渋谷は谷）
//   水面：世界座標の川筋（地面をその形に切り抜き、護岸を立てる。水面は地面の1.6下）
//   掘割：路面が地面より低い区間だけ、地面を車道幅で切り抜いて擁壁を立てる
import { L } from './textures.js?v=0.9.21';
import { shibuyaDip } from './shuto_shibuya.js?v=0.9.21';

const K = km => km * 60000 / 41.3;
// [s, 地面の絶対高さ]
const PROFILE = [[-150, -9], [25000, -9], [28800, .4], [30900, .4], [31900, 3], [33300, 0], [34142, -2], [40000, -2], [40700, 0], [44821, -3], [48671, -4.5], [54482, -4.8], [60003, -9.5], [60200, -9.5]];
export function groundAt(s) {
  let i = 0; while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < s) i++;
  const [a, ya] = PROFILE[i], [b, yb] = PROFILE[i + 1];
  return ya + (yb - ya) * Math.max(0, Math.min(1, (s - a) / (b - a))) - shibuyaDip(s);
}
export const WATER_DROP = 1.6;
export const HOLE_U = 11.2; // 掘割の擁壁の位置
// 掘割（地面を切り抜く所）：路面が地面より下。深いトンネルは地面の下をくぐるので切らない
export function trenchAt(w, s) {
  const d = groundAt(s) - w.roadY(s);
  return d > -.2 && !(w.inTunnelS(s) && d > 6.6);
}

// ───────── 川と池 ─────────
// 区切り {a:[x,z], b:[x,z], h:半幅, s:高さの基準, capA, capB}
export function rivers(w) {
  if (w._rivers) return w._rivers;
  const out = [];
  const P = (s, u) => { const p = w.pos(s, u); return [p[0], p[2]]; };
  const line = (pts, h, s, caps) => { for (let i = 0; i < pts.length - 1; i++) out.push({ a: pts[i], b: pts[i + 1], h, s, capA: caps && i === 0, capB: caps && i === pts.length - 2 }); };
  const alongRoute = (km0, km1, u, h, caps, step = 60) => { const pts = [], s0 = K(km0), s1 = K(km1), n = Math.ceil((s1 - s0) / step); for (let i = 0; i <= n; i++) pts.push(P(s0 + (s1 - s0) * i / n, u)); line(pts, h, s0, caps); };
  const across = (km, u0, u1, h) => line([P(K(km), u0), P(K(km), u1)], h, K(km));
  // 中川と荒川（OSM：経路との交点は 1.916km と 2.231km。南北にまっすぐ続く。R6-6で実測の幅に補正）
  across(1.916, -900, 900, 80);
  across(2.23, -900, 900, 240);
  // 旧中川：交点 3.2km・交差角76°（本線の法線から14°傾く）。実測では u が増える（左）ほど km が増える向き（R6-3の面データで確認）
  { const a = w.at(K(3.2)), th = 14 * Math.PI / 180, c = Math.cos(a.h), sn = Math.sin(a.h);
    // 川筋の向き＝本線の法線(c,-sn)に接線(sn,c)を14°分混ぜた方向。本線が曲がっているので s をずらさず交点から直接2点を取る
    const dx = c * Math.cos(th) + sn * Math.sin(th), dz = -sn * Math.cos(th) + c * Math.sin(th), C = P(K(3.2), 0);
    line([[C[0] - dx * 700, C[1] - dz * 700], [C[0] + dx * 700, C[1] + dz * 700]], 22, K(3.2)); }
  // 竪川（R6-7）：実測 km 3.206（旧中川との合流、u実+11）〜 8.417（隅田川側、u実−106）。k≒1.436。
  // 3.2〜3.5 は斜めに本線へ寄り、3.5〜8.0 は本線の右わずか（水面中心で実−2〜−3m＝ゲーム約−3〜−5）。8.0以降は隅田川へ向け右へ振れる。
  // 半幅21は 6.7〜8.3 の実測（26〜35実m）。3.2〜6.7 は幅の実測が無く暫定で同じ値
  line([P(K(3.21), 16), P(K(3.5), -3), P(K(8.0), -5), P(K(8.42), -152)], 21, K(3.21));
  // 隅田川（R6-8補正）：交点 km 8.46・交差角70°（本線の法線から20°傾く。u が増えるほど km も増える向き＝旧中川と同じ）。
  // 交点からは短く斜めに離れ、8.75:u143／9.0:u99／9.25:u216／9.5:u324 と本線から離れていく（実測。u 中心はOSM中心線＝R6-3の値）。
  // 半幅：交点付近85（実測80〜98）／8.75:59／9.25〜9.5:103〜104。9.0 は前後の補間で暫定（未測定）。
  // 9.5 以降は本線の向きでなく、最後の区間（9.25→9.5）の川自身の向きへ850延長
  { const a = w.at(K(8.46)), th = 20 * Math.PI / 180, c = Math.cos(a.h), sn = Math.sin(a.h);
    const dx = c * Math.cos(th) + sn * Math.sin(th), dz = -sn * Math.cos(th) + c * Math.sin(th), C = P(K(8.46), 0);
    line([[C[0] - dx * 900, C[1] - dz * 900], C], 85, K(8.46));
    const N = [[8.46, 0, 85], [8.5, 54, 80], [8.75, 143, 59], [9.0, 99, 81], [9.25, 216, 103], [9.5, 324, 104]]; // [km, u, 半幅]
    const at = km => { let i = 0; while (i < N.length - 2 && N[i + 1][0] < km) i++; const [k0, u0, h0] = N[i], [k1, u1, h1] = N[i + 1], t = (km - k0) / (k1 - k0); return [u0 + (u1 - u0) * t, h0 + (h1 - h0) * t]; };
    const pts = [C], hs = [];
    for (let km = 8.46; km < 9.499; km += .05) { const [u0, h0] = at(km), [u1, h1] = at(Math.min(9.5, km + .05)); pts.push(P(K(Math.min(9.5, km + .05)), u1)); hs.push((h0 + h1) / 2); }
    for (let i = 0; i < hs.length; i++) line([pts[i], pts[i + 1]], hs[i], K(8.46), false);
    const e = pts[pts.length - 1], q = pts[pts.length - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]);
    out.push({ a: e, b: [e[0] + (e[0] - q[0]) / l * 850, e[1] + (e[1] - q[1]) / l * 850], h: 104, s: K(8.46), capA: false, capB: true }); }
  // 日本橋川（R6-9補正）：本線と3回交わる（実測 km 10.082／10.369／10.457）。10.1〜10.45 は本線の真下付近（u −15〜+10）を蛇行し、
  // 10.5 以降は左へ離れる（10.6:+209／10.8:+456／10.9:+563）。上流は 10.0 以前、本線の左側（u +79@10.0 → +345@9.8、左＋）から来る。
  // 節点 [km, u, 半幅]：u は OSM 中心線＝R6-3 の方式（背骨点→最寄りの中心線点のオフセット×k）、半幅は川面の実測幅/2×k（22〜37。10.5〜10.8 の実測は 60 前後だが
  // k が 1.107→1.816 に切り替わる影響で大きく出るため上限 37 に収める）。10.05 は合流の水面（幅162）が混ざるので前後の値で補間。
  // 10.5 付近は背骨の曲がりで最寄り点が入れ替わる（u −40 → +137@10.55）ので、節点を 10.5 と 10.55 の間は直線で結ぶ。
  // 両端は実データの向きのまま自然に終える（上流 9.85・下流 11.0）。長い across は付けない。
  { const N = [[9.85, 279, 25], [9.9, 212, 25], [9.95, 145, 25], [10.0, 79, 25], [10.025, 49, 27], [10.05, 25, 29], [10.075, 5, 31], [10.1, -8, 31], [10.15, -13, 29],
      [10.2, -11, 27], [10.25, -13, 23], [10.3, -15, 28], [10.35, -5, 29], [10.4, 7, 35], [10.45, 5, 35], [10.475, -13, 35], [10.5, -40, 37],
      [10.55, 137, 37], [10.6, 209, 37], [10.65, 280, 37], [10.7, 347, 37], [10.75, 402, 37], [10.8, 456, 36], [10.9, 563, 36], [11.0, 670, 34]];
    const pts = N.map(([km, u]) => P(K(km), u));
    for (let i = 0; i < N.length - 1; i++) out.push({ a: pts[i], b: pts[i + 1], h: (N[i][2] + N[i + 1][2]) / 2, s: K(10.08), capA: i === 0, capB: i === N.length - 2 }); }
  // 浜離宮の潮入の池（R6-10補正・暫定）：OSM relation 2406263（塩入の池）に合わせる。実測 km 13.894〜14.292、u実+148〜+308＝ゲーム約+224〜+508。
  // 節点 [km, u, 半幅]＝面を 0.02km 刻みの法線で測った中心と幅（×k1.494）。14.15〜14.19 は池の中の島で水面が細いので半幅 12。
  // 新銭座鴨場と背骨左脇の大きな水面（湾側）は置かない（別判断）。
  { const N = [[13.94, 376, 90], [14.0, 380, 97], [14.1, 400, 95], [14.13, 372, 55], [14.17, 380, 12], [14.21, 358, 30], [14.25, 321, 88], [14.29, 314, 24]];
    const pts = N.map(([km, u]) => P(K(km), u));
    for (let i = 0; i < N.length - 1; i++) out.push({ a: pts[i], b: pts[i + 1], h: (N[i][2] + N[i + 1][2]) / 2, s: K(13.94), capA: i === 0, capB: i === N.length - 2 }); }
  // 古川（R6-10補正・暫定）：旧「増上寺前の堀」と旧「古川」を実測の古川1本に統合（OSM に堀の水面は無い）。
  // 節点 [km, u]＝実オフセット（左＋）×k（14.8〜15.95:1.547／15.95〜17.1:1.453／17.1〜:1.66）。16.261 で本線と交わり左へ移る。16.9 以降は右へ離れる。
  // 半幅 7 は全区間で暫定（実測は 16.93〜17.01 の幅のみ）。
  { const N = [[14.9, -5], [15.15, -5], [15.4, -5], [15.65, -5], [15.9, -6], [16.15, -9], [16.4, 12], [16.65, 12], [16.9, 6], [17.15, -244], [17.4, -588]];
    // 16.1〜16.4 は本線が急に曲がる（向き 0.5→0.13rad）ので、節点の間を 0.025km ごとに補間して背骨の曲がりに沿わせる（粗いと弦が外へ膨らむ）
    const pts = []; for (let i = 0; i < N.length - 1; i++) { const [k0, u0] = N[i], [k1, u1] = N[i + 1], m = Math.max(1, Math.round((k1 - k0) / .025)); for (let j = 0; j < m; j++) pts.push(P(K(k0 + (k1 - k0) * j / m), u0 + (u1 - u0) * j / m)); }
    pts.push(P(K(N[N.length - 1][0]), N[N.length - 1][1]));
    line(pts, 7, K(14.9), true); }
  return (w._rivers = out);
}
// 区切りを長方形（反時計回り）にする。継ぎ目の隙間が出ないよう少し延ばす
function rect(r, pad = 0) {
  const dx = r.b[0] - r.a[0], dz = r.b[1] - r.a[1], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, nx = -tz, nz = tx, h = r.h + pad;
  const ea = (r.capA ? 0 : 3) + pad, eb = (r.capB ? 0 : 3) + pad;
  const a = [r.a[0] - tx * ea, r.a[1] - tz * ea], b = [r.b[0] + tx * eb, r.b[1] + tz * eb];
  return [[a[0] - nx * h, a[1] - nz * h], [b[0] - nx * h, b[1] - nz * h], [b[0] + nx * h, b[1] + nz * h], [a[0] + nx * h, a[1] + nz * h]];
}
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const inside = (poly, p) => poly.every((a, i) => side(a, poly[(i + 1) % poly.length], p) >= 0);
export const wetAt = (w, x, z, pad = 0) => rivers(w).some(r => inside(rect(r, pad), [x, z]));
// 凸多角形 poly を直線 a→b で切り、keep=+1 なら左側、-1 なら右側を残す
function cut(poly, a, b, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = side(a, b, p) * keep, dq = side(a, b, q) * keep;
    if (dp >= 0) out.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out.length >= 3 ? out : null;
}
// 凸多角形から凸の穴を引く（残りは凸多角形の列）
function subtract(poly, hole) {
  const out = []; let rest = poly;
  for (let i = 0; i < hole.length && rest; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length], o = cut(rest, a, b, -1);
    if (o) out.push(o);
    rest = cut(rest, a, b, 1);
  }
  return out;
}
const ccw = p => (side(p[0], p[1], p[2]) < 0 ? p.slice().reverse() : p);

function holes(w) {
  if (w._holes) return w._holes;
  const out = rivers(w).map(r => ccw(rect(r)));
  const P = (s, u) => { const p = w.pos(s, u); return [p[0], p[2]]; };
  for (let s = -150; s < w.ROUTE_LEN + 90; s += 8) if (trenchAt(w, s + 4)) out.push(ccw([P(s - .4, -HOLE_U), P(s + 8.4, -HOLE_U), P(s + 8.4, HOLE_U), P(s - .4, HOLE_U)]));
  if (w.loop) out.push(ccw(loopOutline(w, 24)));
  return (w._holes = out);
}
// 大橋JCTの覆いの外形（角の丸い方形）
export function loopOutline(w, n, grow = 0) {
  const L0 = w.loop, R0 = L0.r + 17 + grow, rot = w.at(K(23.45)).h;
  return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = R0 / Math.pow(Math.cos(t + rot) ** 4 + Math.sin(t + rot) ** 4, .25); return [L0.x + Math.cos(t) * k, L0.z + Math.sin(t) * k]; });
}

// 地面の格子。add(x, z, fn(gb)) へ、川・掘割・大橋の覆いを切り抜いた板を渡す
// PERF-b2：格子表（最近傍の帰属 s）と穴の bins は w 上に1度だけ全域で作る。win = { s0, s1 } があれば、帰属 s が [s0, s1) の格子だけを排出する
function meshTables(w, CELL, FAR) {
  const tk = '_mesh' + CELL + '_' + FAR; if (w[tk]) return w[tk];
  const near = new Map(), key = (i, j) => i * 100003 + j, n = Math.ceil(FAR / CELL) + 1;
  for (let s = -150; s <= w.ROUTE_LEN + 100; s += 25) {
    const a = w.at(s), ci = Math.round(a.x / CELL), cj = Math.round(a.z / CELL);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const d = Math.hypot(i * CELL - a.x, j * CELL - a.z); if (d > FAR + CELL * 1.5) continue;
      const k = key(i, j), c = near.get(k); if (!c || d < c.d) near.set(k, { i, j, d, s });
    }
  }
  const bins = new Map();
  for (const h of holes(w)) {
    const xs = h.map(p => p[0]), zs = h.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++)
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = key(i, j); let a = bins.get(k); if (!a) bins.set(k, a = []); a.push(h); }
  }
  return (w[tk] = { near, bins });
}
function mesh(w, CELL, FAR, dy, add, win) {
  const key = (i, j) => i * 100003 + j, { near, bins } = meshTables(w, CELL, FAR);
  for (const c of near.values()) {
    if (c.d > FAR) continue;
    if (win && !(c.s >= win.s0 && c.s < win.s1)) continue;
    const { i, j } = c, q = [near.get(key(i + 1, j)), near.get(key(i, j + 1)), near.get(key(i + 1, j + 1))]; if (q.some(v => !v)) continue;
    const y00 = groundAt(c.s), y10 = groundAt(q[0].s), y01 = groundAt(q[1].s), y11 = groundAt(q[2].s), x0 = i * CELL, z0 = j * CELL;
    const Y = (x, z) => { const u = (x - x0) / CELL, v = (z - z0) / CELL; return (y00 * (1 - u) + y10 * u) * (1 - v) + (y01 * (1 - u) + y11 * u) * v + dy; };
    let polys = [[[x0, z0], [x0 + CELL, z0], [x0 + CELL, z0 + CELL], [x0, z0 + CELL]]];
    for (const h of bins.get(key(i, j)) || []) polys = polys.flatMap(p => subtract(p, h));
    if (!polys.length) continue;
    // 区画ごとに舗装・砂利・土・植え込みの質感を混ぜ、区間ごとに色味を変える（のっぺりした一色にしない）
    const km = c.s * 41.3 / 60000, hash = (((i * 73856093) ^ (j * 19349663)) >>> 3) % 16;
    const zone = km < 8.4 ? [1.04, 1, .93] : km < 23.5 ? [.93, .95, .98] : km < 33.5 ? [1.01, .98, .93] : [.94, 1.02, .88];
    const [col, lay] = hash < 7 ? [[.52, .52, .52], L.ASPHALT] : hash < 11 ? [[.55, .53, .49], L.ROCK] : hash < 13 ? [[.46, .55, .36], L.GRASS] : [[.5, .5, .49], L.ROCK];
    const o = { c: col.map((v, n) => v * zone[n] * (lay === L.ASPHALT ? 1.45 : 1)), lay };
    add(x0 + CELL / 2, z0 + CELL / 2, gb => {
      for (const p of polys) for (let k = 1; k < p.length - 1; k++) {
        const A = [p[0][0], Y(...p[0]), p[0][1]]; let B = [p[k][0], Y(...p[k]), p[k][1]], C = [p[k + 1][0], Y(...p[k + 1]), p[k + 1][1]];
        const uv = P => [(P[0] - x0) / 11.5, (P[2] - z0) / 11.5];
        gb.tri(A, B, C, o, uv(A), uv(B), uv(C), [A[0], A[1] - 1000, A[2]]);
      }
    });
  }
}

// win = { s0, s1 }（任意）：格子は帰属 s、川は r.s、掘割は区間の s がその窓にあるものだけ登録する。省略時は全域
export function buildGround(w, win) {
  const inW = s => !win || (s >= win.s0 && s < win.s1);
  mesh(w, 46, 600, 0, (x, z, fn) => w.W.add(x, z, g => fn(g.s)), win);
  // 水面と護岸
  const R = rivers(w), rects = R.map(r => rect(r));
  const stone = { c: [.66, .65, .6], lay: L.ROCK }, cap = { c: [.8, .79, .74] }, wave = { c: [.7, .85, .95], lay: L.WATER, mat: 21 };
  R.forEach((r, idx) => {
    if (!inW(r.s)) return;
    const y = groundAt(r.s) - WATER_DROP, g0 = y + WATER_DROP, c = rect(r);
    const len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), n = Math.max(1, Math.ceil(len / 40));
    const lp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const yy = y + (idx % 5) * .012; // 合流部で面が重ならないように
    for (let i = 0; i < n; i++) {
      const A = lp(c[0], c[1], i / n), B = lp(c[0], c[1], (i + 1) / n), C = lp(c[3], c[2], (i + 1) / n), D = lp(c[3], c[2], i / n);
      w.W.add((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, g => g.s.quadN([A[0], yy, A[1]], [B[0], yy, B[1]], [C[0], yy, C[1]], [D[0], yy, D[1]], [0, 1, 0], wave));
    }
    // 護岸：他の川と合流している所は開ける
    const bank = (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.ceil(l / 12));
      for (let i = 0; i < m; i++) {
        const A = lp(p, q, i / m), B = lp(p, q, (i + 1) / m), M = lp(A, B, .5);
        if (rects.some((o, k) => k !== idx && inside(ccw(o), M))) continue;
        const nx = -(B[1] - A[1]), nz = B[0] - A[0], mid = lp(c[0], c[2], .5), sg = (mid[0] - M[0]) * nx + (mid[1] - M[1]) * nz > 0 ? 1 : -1;
        w.W.add(M[0], M[1], g => {
          g.s.quadN([A[0], y - 1.5, A[1]], [B[0], y - 1.5, B[1]], [B[0], g0 + .15, B[1]], [A[0], g0 + .15, A[1]], [nx * sg, 0, nz * sg], stone);
          g.s.beam([A[0], g0 + .15, A[1]], [B[0], g0 + .15, B[1]], .5, cap);
        });
      }
    };
    bank(c[0], c[1]); bank(c[3], c[2]);
    if (r.capA) bank(c[0], c[3]); if (r.capB) bank(c[1], c[2]);
  });
  // 掘割：両側の擁壁（天端は地面の高さ）と手すり、路肩の外の底
  const wallC = i => ({ c: i % 2 ? [.76, .73, .65] : [.72, .69, .61] }), rail = { c: [.25, .36, .3] };
  for (let i = win ? Math.max(0, Math.ceil(win.s0 / 8)) : 0; ; i++) {
    const s = i * 8; if (s >= w.ROUTE_LEN - 20 || (win && s >= win.s1)) break;
    const e = s + 8; if (!trenchAt(w, s + 4)) continue;
    const covered = w.inTunnelS(s + 4);
    w.add(s + 4, g => {
      const P = (ss, u, y) => { const p = w.pos(ss, u); return [p[0], y, p[2]]; }, ry = w.roadY(s), ry2 = w.roadY(e), gy = groundAt(s), gy2 = groundAt(e), h = Math.max(ry + .1, gy), h2 = Math.max(ry2 + .1, gy2);
      for (const sd of [1, -1]) {
        g.s.quadN(P(s, sd * 10.5, ry - .04), P(s, sd * HOLE_U, ry - .04), P(e, sd * HOLE_U, ry2 - .04), P(e, sd * 10.5, ry2 - .04), [0, 1, 0], { c: [.55, .53, .5], lay: L.ROCK });
        if (covered) continue; // トンネルの壁と屋根は ld_world 側
        const n = w.pos(s, sd > 0 ? -1 : 1), c = w.pos(s, 0), N = [n[0] - c[0], 0, n[2] - c[2]], u = sd * HOLE_U;
        g.s.quadN(P(s, u, ry - .05), P(e, u, ry2 - .05), P(e, u, h2), P(s, u, h), N, wallC(i >> 1));
        const inner = sd * (HOLE_U - .03), low = Math.min(1.5, gy - ry), low2 = Math.min(1.5, gy2 - ry2);
        if (low > .2) g.s.quadN(P(s, inner, ry - .05), P(e, inner, ry2 - .05), P(e, inner, ry2 + low2), P(s, inner, ry + low), N, { c: [.9, .89, .84] });
        if (i % 3 === 0 && gy - ry > 4) g.s.quadN(P(s + 1, inner, h - 1.3), P(s + 6, inner, h - .8), P(s + 6, inner, h), P(s + 1, inner, h), N, { c: [.38, .54, .3], lay: L.FOREST });
        for (const dy of [1.8, 3.6, 5.3]) if (dy < Math.min(gy - ry, gy2 - ry2)) g.det.beam(P(s, sd * 11.17, ry + dy), P(e, sd * 11.17, ry2 + dy), .035, { c: [.5, .48, .42] });
        if (i % 2 === 0 && gy - ry > 2.5) { g.s.beam(P(s + 4, sd * (HOLE_U - .2), ry), P(s + 4, sd * (HOLE_U - .2), h), .6, { c: [.6, .58, .52] }); g.det.beam(P(s + 4, sd * (HOLE_U - .5), h - .5), P(s + 4, sd * (HOLE_U - .5), h), .9, { c: [.5, .48, .43] }); } // R6：控え壁（橋脚・桁の表情）
        g.s.quadN(P(s, sd * (HOLE_U - .04), ry + .01), P(e, sd * (HOLE_U - .04), ry2 + .01), P(e, sd * (HOLE_U - .04), ry2 + .9), P(s, sd * (HOLE_U - .04), ry + .9), N, { c: [.46, .45, .42] }); // 根固めの暗い帯
        g.s.beam(P(s, u, h), P(e, u, h2), .32, { c: [.82, .8, .74] });
        g.det.beam(P(s, u, h + 1.1), P(e, u, h2 + 1.1), .07, rail);
        for (let t = 0; t < 8; t += 2) g.det.beam(P(s + t, u, h), P(s + t, u, h + 1.1), .05, rail);
      }
    });
  }
}
// 読み込み前のチャンク用の粗い地面と水面
export function farGround(w, farT, win) {
  const inW = s => !win || (s >= win.s0 && s < win.s1);
  const gbAt = (x, z) => { const ch = w.chunkAt(x, z); let gb = farT.get(ch); if (!gb) farT.set(ch, gb = new w.GB()); return gb; };
  mesh(w, 138, 600, -.35, (x, z, fn) => fn(gbAt(x, z)), win);
  for (const r of rivers(w)) {
    if (!inW(r.s)) continue;
    const c = rect(r), y = groundAt(r.s) - WATER_DROP, len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), n = Math.max(1, Math.ceil(len / 120));
    const lp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let i = 0; i < n; i++) {
      const A = lp(c[0], c[1], i / n), B = lp(c[0], c[1], (i + 1) / n), C = lp(c[3], c[2], (i + 1) / n), D = lp(c[3], c[2], i / n);
      gbAt((A[0] + C[0]) / 2, (A[1] + C[1]) / 2).quadN([A[0], y - .35, A[1]], [B[0], y - .35, B[1]], [C[0], y - .35, C[1]], [D[0], y - .35, D[1]], [0, 1, 0], { c: [.45, .62, .76], lay: L.WHITE });
    }
  }
}
