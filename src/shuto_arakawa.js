// 首都高 7号小松川線：荒川大橋（斜張橋）→ 住宅密集地と竪川 → 小松川JCT → 錦糸町。西向きなので右（u<0）が北。
import { L } from './textures.js?v=0.9.22';
import { rng } from './math.js?v=0.9.22';
import { kit, K } from './shuto_kit.js?v=0.9.22';
import { plazaEdge } from './shuto_toll.js?v=0.9.22';
import { groundAt } from './shuto_ground.js?v=0.9.22';
import { inRealSection } from './plateau_sections.js?v=0.9.22';

export const reservedArakawa = s => s < K(8.0) + 25;
// 渡河位置は OSM 座標：中川 1.875km、荒川 2.23km。橋（桁）は 1.80〜2.45km
export const TATE = [24, -24]; // 竪川の両岸の u（R6-7：川の半幅21の外。川は km3.21〜8.42、3.21〜3.5 は斜め）
export const BRIDGE_KM = [1.8, 2.45];

export function buildArakawa(w) {
  const { place, land, along, P, G, gflat, flat, face, bx, board, tree, ramp, overpass } = kit(w);

  // ───────── 荒川と中川：水面は shuto_ground.js。ここは河川敷のグラウンドと、南北に続く堤防 ─────────
  // 川は本線と直角にまっすぐ流れる。kmA〜kmB の帯を u=-900〜900 に敷く
  const strip = (kmA, kmB, y, o) => { for (let u = -900; u < 900; u += 150) w.add(K((kmA + kmB) / 2), g => g.s.quadN(G(K(kmA), u, y), G(K(kmA), u + 150, y), G(K(kmB), u + 150, y), G(K(kmB), u, y), [0, 1, 0], o)); };
  for (const [a, b] of [[2.07, 2.147], [2.313, 2.4]]) strip(a, b, .1, { c: [.46, .64, .3], lay: L.GRASS });
  for (const [a, b] of [[2.095, 2.125], [2.335, 2.37]]) for (let u = -820; u < 800; u += 190) w.add(K(a), g => g.s.quadN(G(K(a), u, .18), G(K(a), u + 110, .18), G(K(b), u + 110, .18), G(K(b), u, .18), [0, 1, 0], { c: [.76, .62, .44], lay: L.FIELD }));
  // 堤防（台形断面、天端は管理道路）：中川の東岸、中堤（C2 が走る）、荒川の西岸
  for (const [km, half] of [[1.805, 30], [1.97, 52], [2.415, 34]]) for (let u = -900; u < 900; u += 150) w.add(K(km), g => {
    const s = K(km), H = 5, top = half - 20, P3 = (u, ds, y) => G(s + ds, u, y);
    const q = (d0, y0, d1, y1, n, o) => g.s.quadN(P3(u, d0, y0), P3(u + 150, d0, y0), P3(u + 150, d1, y1), P3(u, d1, y1), n, o);
    const h = w.at(s).h, F = [Math.sin(h), .8, Math.cos(h)], B = [-F[0], .8, -F[2]];
    q(-half, 0, -top, H, B, { c: [.42, .58, .29], lay: L.GRASS }); q(top, H, half, 0, F, { c: [.42, .58, .29], lay: L.GRASS });
    q(-top, H, top, H, [0, 1, 0], { c: [.46, .62, .32], lay: L.GRASS }); q(-5, H + .05, 5, H + .05, [0, 1, 0], { c: [.5, .5, .5], lay: L.ASPHALT });
  });
  // 中堤の上を走る中央環状線（高架。川に沿って南北に続く）
  for (let u = -870; u < 870; u += 60) if (Math.abs(u) > 40) w.add(K(1.97), g => {
    const s = K(1.97), q = (a, b, y0, y1, o) => g.s.quadN(G(s + a, u, y0), G(s + a, u + 60, y0), G(s + b, u + 60, y1), G(s + b, u, y1), [0, 1, 0], o);
    q(-11, 11, 12, 12, { c: [.36, .37, .38], lay: L.ASPHALT });
    for (const d of [-11, 11]) { g.s.beam(G(s + d, u, 11.4), G(s + d, u + 60, 11.4), 1.4, { c: [.34, .48, .42] }); g.s.beam(G(s + d, u, 13), G(s + d, u + 60, 13), .9, { c: [.76, .76, .72] }); }
    const p = G(s, u + 30, 11.4); g.s.box(p[0] - 1.4, p[1] - 7, p[2] - 1.4, p[0] + 1.4, p[1], p[2] + 1.4, { c: [.68, .68, .66] });
  });
  // 箱桁（側面と裏面）と太い橋脚
  along(1.8, 2.45, 20, (g, s, e) => {
    for (const sd of [1, -1]) {
      const n = P(s, sd, 0), c = P(s, 0, 0), N = [n[0] - c[0], 0, n[2] - c[2]];
      g.s.quadN(P(s, sd * 11, -1.4), P(e, sd * 11, -1.4), P(e, sd * 11, .15), P(s, sd * 11, .15), N, { c: [.8, .8, .77] });
      g.s.quadN(P(s, sd * 8.5, -3.4), P(e, sd * 8.5, -3.4), P(e, sd * 11, -1.4), P(s, sd * 11, -1.4), N, { c: [.45, .6, .66] });
    }
    g.s.quadN(P(s, -8.5, -3.4), P(s, 8.5, -3.4), P(e, 8.5, -3.4), P(e, -8.5, -3.4), [0, -1, 0], { c: [.36, .46, .5] });
  });
  for (let km = 1.84; km < 2.43; km += .06) place(K(km), gb => { bx(gb, 0, -9.5, 0, 6, 5.2, 3.4, [.72, .72, .7]); bx(gb, 0, -4.4, 0, 19, 1.1, 4, [.72, .72, .7]); });
  // 荒川大橋の斜張橋（写真で確定）：中央径間160m（ゲーム内約232）の両端に、中央分離帯の白い垂直単柱が2基。
  // 1面吊り：各塔から前後両側へ2本ずつ。車道の上には何も張り出さない。
  const PYLONS = [2.17, 2.29], H = 56, white = { c: [1, 1, 1] };
  for (const km of PYLONS) {
    place(K(km), gb => {
      gb.box(-.7, -2, -1.8, .7, H, 1.8, { c: [1, 1, 1], mat: 8 }); // R7：陰で灰色に見えないよう明るい白の単柱（塔の形は変えない）
      gb.box(-.8, H, -2, .8, H + 1.2, 2, { c: [.8, .82, .84] });
      bx(gb, 0, -9.5, 0, 14, 8, 6, [.66, .66, .63]);
    }, true);
    w.add(K(km), g => {
      const n0 = g.s.a.length;
      for (const d of [-1, 1]) for (const [len, top] of [[28, H - 18], [52, H - 13], [76, H - 8], [100, H - 3]]) {
        const a = P(K(km) + d, 0, top), b = P(K(km) + d * (1 + len), 0, .8), at = t => { const p = P(K(km) + d * (1 + len * t), 0, 0), q = t * t * t; return a.map((v, i) => { const c = v + (b[i] - v) * t; return i === 1 ? c : c + (p[i] - c) * q; }); }; // 上は直線、桁に近い所は分離帯に沿わせる
        for (let n = 0; n < 8; n++) g.s.beam(at(n / 8), at((n + 1) / 8), .5, white);
        const p = at(1); g.s.box(p[0] - .3, p[1] - .8, p[2] - .3, p[0] + .3, p[1] + .3, p[2] + .3, { c: [.7, .72, .74] });
      }
      const v = g.s.a; for (let i = n0 + 11; i < v.length; i += 13) if (v[i] < 100) v[i] += 100;
    });
  }
  const arakawa = w.greenSign(['荒川', 'Arakawa Riv.'], { bg: '#1d5a8a', scale: 1.5 });
  place(K(2.1), gb => { bx(gb, 11.3, 0, 0, .3, 4.4, .3, [.6, .62, .62]); board(gb, 15, 10.9, 2.4, 5.4, 0, arakawa); });
  land(K(.92), gb => { bx(gb, 105, -9, 0, 9, 92, 9, [.9, .88, .82], 'OFFICE2'); bx(gb, 105, 83, 0, 18, 11, 18, [.7, .82, .88], 'OFFICE'); bx(gb, 105, 94, 0, 12, 3, 12, [.82, .82, .8]); }, true);
  land(K(1.0), gb => { for (let k = 0; k < 8; k++) gb.cyl(-175, -9 + k * 8.4, 0, 5.2 - k * .45, 8.4, 8, { c: k % 2 ? [.8, .87, .95] : [.72, .8, .9] }, false); gb.cyl(-175, 37, 0, 6.5, 2.8, 12, { c: [.55, .65, .8] }); gb.cyl(-175, 58, 0, .6, 18, 6, { c: [.55, .65, .8] }); }, true);

  // ───────── 下町の住宅密集：瓦と陸屋根の2〜3階、ところどころにマンションと町工場 ─────────
  const R = rng(7077), walls = [[.9, .87, .8], [.82, .84, .84], [.93, .92, .89], [.78, .68, .58], [.72, .76, .8]], roofs = [[.28, .32, .4], [.52, .24, .18], [.22, .34, .3], [.36, .36, .38], [.44, .3, .22]];
  for (let s = 20; s < K(8.0); s += 11) {
    if (s > K(1.76) && s < K(2.46)) continue;
    if (inRealSection(s)) continue; // R2 実在区間は PLATEAU 建物に任せる
    for (const sd of [1, -1]) for (const [u1, base] of [[14.5, -4], [27, -4.5], [41, -5]]) {
      const u0 = s > K(2.45) ? u1 + 6 : u1; // 竪川の区間は川の外側に建てる
      if (sd < 0 && s > K(5.65) && s < K(6.2) && u1 > 20) continue; // 錦糸町の駅前ビル群の足元
      if (u1 < 20 && (plazaEdge(s, sd) > 11 || s < K(.32))) continue; // 料金所広場・一之江の坂
      if (sd > 0 && s > K(1.45) && s < K(1.66) && u1 > 20) continue;
      if (s > K(1.6) && s < K(2.65) && u1 < 40) continue; // 小松川JCT のランプ
      if (Math.abs(s - K(3.2)) < 28) continue; // 旧中川
      if (s > K(3.21) && u1 < (s < K(3.5) ? 40 : 20)) continue; // R6-7：竪川（半幅21）の水面と歩道に掛かる最も近い列は置かない
      const x = sd * (u0 + 4 + R() * 3), wd = 7 + R() * 3.5, dp = 7 + R() * 3, h = 5 + R() * 3, c = walls[(R() * 5) | 0], rc = roofs[(R() * 5) | 0], pick = R();
      land(s + R() * 3, gb => {
        if (pick < .06) { bx(gb, x, -9, 0, wd + 2, 17 + h, dp + 2, c, 'MANSION'); bx(gb, x, 8 + h, 0, 3, 2, 3, [.6, .6, .6]); }
        else if (pick < .13) { bx(gb, x, -9, 0, wd + 4, 9 + h * .4, dp + 3, [.74, .77, .78]); gb.gable(x - wd / 2 - 2, -dp / 2 - 1.5, x + wd / 2 + 2, dp / 2 + 1.5, h * .4, 1.6, { c: [.4, .55, .66], lay: L.METAL, tw: 2, gc: [.74, .77, .78] }); }
        else { gb.box(x - wd / 2, -9, -dp / 2, x + wd / 2, base + h, dp / 2, { c, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } }); gb.gable(x - wd / 2, -dp / 2, x + wd / 2, dp / 2, base + h, 2.2, { c: rc, lay: L.KAWARA, tw: 2, gc: c }); }
      });
    }
  }
  // 竪川：7号は約5km、川の真上を走る。水面と護岸は shuto_ground.js。ここは高架の床版と川沿いの歩道・並木、橋
  along(2.5, 8.0, 20, (g, s, e) => {
    // 高架の床版：側面と裏面
    g.s.quadN(P(s, -10.75, -1.5), P(s, 10.75, -1.5), P(e, 10.75, -1.5), P(e, -10.75, -1.5), [0, -1, 0], { c: [.55, .57, .56] });
    for (const sd of [1, -1]) { const n = P(s, sd, 0), c = P(s, 0, 0); g.s.quadN(P(s, sd * 10.75, -1.5), P(e, sd * 10.75, -1.5), P(e, sd * 10.75, 0), P(s, sd * 10.75, 0), [n[0] - c[0], 0, n[2] - c[2]], { c: [.4, .52, .46] }); }
    if (s >= K(3.21)) for (const u of TATE) { // R6-7：歩道は川のある 3.21km 以降だけ
      const o = u > 0 ? 1 : -1;
      gflat(g, s, e, u, u + o * 5, .14, { c: [.8, .76, .66] });
      g.det.beam(G(s, u + o * .4, 1.1), G(e, u + o * .4, 1.1), .14, { c: [.2, .42, .5] });
    }
  });
  for (let s = K(3.3), j = 0; s < K(7.95); s += 24, j++) land(s, gb => { for (const u of TATE) tree(gb, u + Math.sign(u) * (3.2 + (j % 3) * .3), -9, (j % 4) * 3 - 4, .75 + (j % 3) * .12); });
  // 川に架かる橋：床版は水面の上、欄干と親柱は左右の岸で目立つ色
  const BC = [[.82, .2, .14], [.16, .44, .72], [.2, .52, .36], [.88, .62, .12]];
  // R6-7：川は 3.21km 以降（3.5 までは斜め）。旧橋列 2.75 起点の 0.42 刻みのうち 3.21 未満（2.75・3.17）を外し、色の順は据え置き
  for (let km = 2.75, k = 0; km < 8.0; km += .42, k++) if (km > 3.3) land(K(km), gb => {
    const c = BC[k % 4];
    gb.box(TATE[1] - 3, -3.9, -5, TATE[0] + 3, -3.2, 5, { c: [.7, .7, .67], bottom: true });
    for (const z of [-3.6, 0, 3.6]) gb.box(TATE[1] - 2.6, -5.0, z - .4, TATE[0] + 2.6, -3.9, z + .4, { c: [.44, .46, .46] }); // R6：下の主桁
    for (const x of [TATE[1] + 1, TATE[0] - 1]) gb.box(x - .6, -6.4, -4.6, x + .6, -3.9, 4.6, { c: [.52, .52, .5] }); // 橋台
    for (const z of [-5, 5]) {
      gb.box(TATE[1] - 3, -2.2, z - .25, TATE[0] + 3, -1.8, z + .25, { c });
      for (let x = TATE[1] - 2; x <= TATE[0] + 2; x += 3) gb.box(x - .15, -3.2, z - .15, x + .15, -2.2, z + .15, { c });
      for (const u of TATE) { bx(gb, u + Math.sign(u) * 2.5, -3.2, z, 1.2, 3.2, 1.2, [.84, .82, .76]); bx(gb, u + Math.sign(u) * 2.5, 0, z, .8, .8, .8, [1, .9, .65]); }
    }
  }, false, 3.5);
  // 川の上にいることを示す板（左の路肩）
  const tate = w.greenSign(['竪川', 'この下は川'], { bg: '#1d5a8a', scale: 1.5 });
  for (const km of [3.9, 5.2, 6.85, 7.6]) place(K(km), gb => { bx(gb, 11.3, -1, 0, .3, 5, .3, [.6, .62, .62]); board(gb, 15.4, 10.9, 2, 5, 0, tate); });

  // 小松川JCT：中央環状線(C2)のランプが頭上と左右を横切る
  // 実形(OSM)で本線の上を越えるのは 1.98km の C2 本線。ランプの上下は shuto_branches.js
  overpass(2.01, 12.5, 7);
  // C2 本線は地面へ下りず、水平のまま左右へ長く続く高架（遮音壁と橋脚つき）
  const c2 = w.greenSign(['C2 中央環状線  小松川JCT'], { bg: '#006b3c', scale: 1.3 });
  place(K(1.98), gb => {
    gb.box(-420, 7, -8, 420, 8.8, 8, { c: [.7, .71, .69], bottom: true });
    for (const z of [-8, 8]) {
      gb.box(-420, 7.1, z - .15, 420, 7.7, z + .15, { c: [.26, .5, .4] });
      gb.box(-420, 8.8, z - .1, 420, 11.4, z + .1, { c: [.82, .85, .86] });
      for (let x = -420; x <= 420; x += 7) gb.box(x - .14, 8.8, z - .22, x + .14, 11.6, z + .22, { c: [.45, .5, .52] });
    }
    for (let x = 14.5; x < 420; x += 38) for (const sd of [1, -1]) { bx(gb, sd * x, -9, 0, 2.6, 16, 5, [.7, .7, .68]); bx(gb, sd * x, 5.6, 0, 3.4, 1.4, 15, [.7, .7, .68]); }
    board(gb, 10.4, -3, 8.6, 11.2, -8.4, c2);
  }, true);
  // 小松川JCT：本線の左右から分かれ、らせん状に上がって中堤の中央環状線につながる4本のランプ
  const spline = (pts, t) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, p = k => pts[Math.max(0, Math.min(n, k))];
    return p(i).map((_, d) => { const a = p(i - 1)[d], b = p(i)[d], c = p(i + 1)[d], e = p(i + 2)[d]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f * f * f); }); };
  const loopRamp = pts => { // pts=[km, u, 路面からの高さ]
    const N = 30, Q = Array.from({ length: N + 1 }, (_, i) => spline(pts, i / N));
    for (let i = 0; i < N; i++) { const [a, b] = [Q[i], Q[i + 1]], sa = K(a[0]), sb = K(b[0]);
      w.add((sa + sb) / 2, g => {
        const A = P(sa, a[1], a[2]), B = P(sb, b[1], b[2]), l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, nx = -(B[2] - A[2]) / l * 4, nz = (B[0] - A[0]) / l * 4;
        const e = (p, k, dy) => [p[0] + nx * k, p[1] + dy, p[2] + nz * k];
        g.s.quadN(e(A, -1, 0), e(A, 1, 0), e(B, 1, 0), e(B, -1, 0), [0, 1, 0], { c: [.36, .37, .38], lay: L.ASPHALT });
        g.s.quadN(e(A, -1, -1.2), e(A, 1, -1.2), e(B, 1, -1.2), e(B, -1, -1.2), [0, -1, 0], { c: [.46, .48, .47] });
        for (const k of [-1, 1]) { g.s.beam(e(A, k, -.6), e(B, k, -.6), 1.1, { c: [.34, .48, .42] }); g.s.beam(e(A, k, .6), e(B, k, .6), .8, { c: [.78, .78, .74] }); }
        const gy = groundAt(sa);
        if (i % 4 === 2 && A[1] - 1.2 > gy + 2 && !w.roadNear(A[0], A[2], gy, A[1], 13)) g.s.box(A[0] - 1.1, gy - 2.5, A[2] - 1.1, A[0] + 1.1, A[1] - 1.2, A[2] + 1.1, { c: [.68, .68, .66] });
      });
    }
  };
  for (const sd of [1, -1]) {
    loopRamp([[1.68, sd * 14.5, .2], [1.75, sd * 27, 1.5], [1.83, sd * 52, 4], [1.9, sd * 92, 6], [1.945, sd * 140, 7], [1.965, sd * 200, 6]]);
    loopRamp([[2.62, sd * 14.5, .2], [2.45, sd * 24, 2.5], [2.27, sd * 50, 6], [2.14, sd * 95, 10], [2.05, sd * 150, 9], [1.995, sd * 220, 7]]);
  }
  // 錦糸町：右手の駅前ビル群
  const names = [['PARCO', '#222222'], ['丸井', '#a11d2b'], ['アルカキット', '#1d5a8a'], ['ロッテシティ', '#7a1f1f']].map(([n, bg]) => w.greenSign([n], { bg, scale: 2 }));
  [[5.7, -56, 30], [5.82, -62, 46], [5.95, -56, 26], [6.08, -58, 38]].forEach(([km, x, h], i) => land(K(km), gb => {
    bx(gb, x, -9, 0, 22, h + 9, 36, [[.88, .86, .82], [.7, .76, .82], [.84, .72, .66], [.9, .9, .9]][i], i === 1 ? 'OFFICE' : 'OFFICE2');
    gb.panel(x + 11.05, 9, x + 11.05, -9, h - 8, h - 1, .08, [1, 0, 0], { c: [1, 1, 1], mat: 16, lay: names[i] });
  }));
  land(K(6.0), gb => { bx(gb, -90, -9, 0, 20, 98, 22, [.78, .74, .68], 'MANSION'); bx(gb, -90, 89, 0, 12, 5, 12, [.5, .5, .52]); }, true);
}
