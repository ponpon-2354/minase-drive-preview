// 首都高 山手トンネル → 4号新宿線 → 中央道（調布ICまで）。西向きなので右（u<0）が北。
import { L } from './textures.js?v=0.9.42';
import { rng } from './math.js?v=0.9.42';
import { kit, K } from './shuto_kit.js?v=0.9.42';
import { plazaEdge } from './shuto_toll.js?v=0.9.42';
import { groundAt } from './shuto_ground.js?v=0.9.42';
import { inRealSection } from './plateau_sections.js?v=0.9.42';

// 左右とも汎用の街並みは使わず、ここで置く
export const reservedWest = s => s > K(27.5) - 25;
// 中央道の跨道橋 [km, 桁下高, 幅]。underBridge は橋と取り付け坂の通り道（pad = 建物の半分の奥行き）
const BRIDGES = [[35.75, 9, 6], [36.45, 6.6, 7], [36.95, 9.2, 6], [37.95, 9, 6], [38.35, 9, 10], [39.35, 8.4, 6], [39.73, 8.4, 6], [40.15, 8.4, 8], [40.61, 8.4, 6]];
// 切土の区間 [km0, km1, 側]：のり面と、その上の木立
const CUTS = [[35.55, 36.3, [-1]], [36.6, 37.12, [1, -1]], [37.72, 37.9, [1, -1]], [38.9, 39.1, [1, -1]], [39.1, 40.88, [-1]]];
export const cutAt = (km, sd) => CUTS.some(([a, b, sides]) => km > a - .01 && km < b + .01 && sides.includes(sd));
// 環八通り：背骨との交点は実測 km 33.50（OSM ref=311。R6-12）。「34.66〜34.95km」は烏山の覆蓋の区間で、環八の km ではない
export const KANPACHI = [33.5, 6.4, 24];
// 環八は背骨に直角でなく、離れるほど km がずれる折れ線（実測 R6-5：実m -500/-300/-100/0/+100/+300/+500 → km 33.69/33.65/33.53/33.50/33.48/33.44/33.40）。
// 本線からの横位置 u（ゲームm、左が正。実m×1.08）に対する、交点からの進行方向のずれ（ゲームm）。範囲外は端の傾きで延長
const KP_U = [-500, -300, -100, 0, 100, 300, 500].map(m => m * 1.08), KP_KM = [33.69, 33.65, 33.53, 33.50, 33.48, 33.44, 33.40];
export const kanpachiDz = u => {
  const n = KP_U.length, i = u <= KP_U[0] ? 0 : u >= KP_U[n - 1] ? n - 2 : KP_U.findIndex((v, j) => u >= v && u < KP_U[j + 1]);
  return (KP_KM[i] + (KP_KM[i + 1] - KP_KM[i]) * (u - KP_U[i]) / (KP_U[i + 1] - KP_U[i]) - KANPACHI[0]) * K(1);
};
export const underBridge = (s, pad) => [...BRIDGES, KANPACHI].some(([km, , depth]) => Math.abs(s - K(km)) < depth / 2 + pad);

// 分岐・合流口（実形ですべて右）。壁が開くのは a〜b（10刻み＝トンネル壁の分割に合わせる）
const FORKS = [[25.47, '富ヶ谷 合流', true], [26.5, '初台南 出口', false], [26.98, 'C2 5号方面', false]].map(([km, name, merge]) => {
  const a = Math.round((K(km) + (merge ? 90 : 0)) / 10) * 10; return { km, name, merge, a, b: a + 90 };
});
export const forkOpen = (s, side) => side < 0 && FORKS.some(f => s > f.a && s < f.b);

export function buildWest(w) {
  const { place, exact, land, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);

  // ───────── 山手トンネル：右側の分岐・合流口。壁が開いて側道の坑が斜めに広がり、分岐端で二つの坑に分かれる ─────────
  for (const f of FORKS) {
    const merge = f.merge, len = f.b - f.a, dir = merge ? -1 : 1, nose = merge ? f.a : f.b;
    const far = s => -10.4 - 9 * Math.max(0, Math.min(1, (merge ? f.b - s : s - f.a) / len)); // 側道側の壁の u
    for (let s = f.a; s < f.b; s += 10) w.add(s, g => {
      const e = s + 10, o = far(s), q = far(e), wall = { c: [.5, .44, .3], lay: L.TUNNELWALL, mat: 18 }; // 側道の壁は暖色で明るく
      g.s.quadN(P(s, -10.4, 0), P(s, o, 0), P(e, q, 0), P(e, -10.4, 0), [0, 1, 0], { c: [.62, .62, .62], lay: L.ASPHALT });
      g.s.quadN(P(s, -10.4, 6.2), P(s, o, 6.2), P(e, q, 6.2), P(e, -10.4, 6.2), [0, -1, 0], { c: [.46, .46, .46] });
      const n = P(s, 0, 0), m = P(s, -1, 0); g.s.quadN(P(s, o, 0), P(e, q, 0), P(e, q, 6.2), P(s, o, 6.2), [n[0] - m[0], 0, n[2] - m[2]], wall);
      g.s.beam(P(s, o + .15, 5), P(e, q + .15, 5), .3, { c: [1, .86, .5], mat: 18 }); g.s.beam(P(s, o + .2, 1.1), P(e, q + .2, 1.1), .22, { c: [.95, .95, .9], mat: 18 });
      g.s.beam(P(s, -10.35, 6.05), P(e, -10.35, 6.05), .32, { c: [1, .72, .12], mat: 18 }); // 開口の上縁
      g.d2.quadN(P(s, -10.2, .03), P(s, -9.95, .03), P(s + 5, -9.95, .03), P(s + 5, -10.2, .03), [0, 1, 0], { c: [.93, .93, .9] });
    });
    // 分岐端（合流端）：奥へ続く暗い側道の坑、黄黒の縁取り、衝突緩衝材と中柱
    w.add(nose, g => {
      const o = far(merge ? nose + .1 : nose - .1), z = nose + dir * .6;
      g.s.quadN(P(z, -11.1, 0), P(z, o, 0), P(z, o, 5), P(z, -11.1, 5), [-dir * Math.sin(w.at(z).h), 0, -dir * Math.cos(w.at(z).h)], { c: [.04, .04, .05] });
      g.s.beam(P(nose, -10.7, 5.2), P(nose, o, 5.2), .45, { c: [.9, .66, .1] });
      for (let k = 0; k < 8; k++) g.s.beam(P(nose, -10.55, .25 + k * .62), P(nose, -10.55, .25 + (k + 1) * .62), .55, { c: k % 2 ? [.1, .1, .1] : [.95, .76, .12] });
      for (let k = 0; k < 3; k++) g.s.beam(P(nose - dir * (1 + k), -10.5, .25), P(nose - dir * (1 + k), -10.5, 1.1 - k * .2), .5, { c: [.9, .45, .08] });
    });
    // 手前の導流帯と出口標識
    along(f.km, f.km + .13, 12, (g, s, e) => { for (let t = s; t < e; t += 4) g.d2.quadN(P(t, -9.2, .02), P(t, -7.9, .02), P(t + 2, -7.9, .02), P(t + 2, -9.2, .02), [0, 1, 0], { c: [.93, .93, .9] }); });
    const lay = w.greenSign([f.name, '↗'], { bg: '#006b3c', scale: 1.3 });
    place(K(f.km) - 20, gb => board(gb, -3.2, -9.8, 4.85, 6.15, 0, lay));
  }

  // ───────── 山手トンネル内装：明るいパネル、天井の照明列、非常口・非常電話・消火栓、ジェットファン ─────────
  const exitSign = w.greenSign(['非常口', 'EXIT ➜'], { bg: '#087a3c', scale: 1.7 }), sos = w.greenSign(['SOS', '非常電話'], { bg: '#b3261e', scale: 1.6 });
  const yt = w.D.tunnels.find(t => t[2] === '山手トンネル');
  for (let s = yt[0] + 10, n = 0; s < yt[1] - 10; s += 10, n++) w.add(s + 5, g => {
    const e = s + 10, loop = s < K(24.4), glow = c => ({ c, mat: 18 });
    const round = w.shieldAt(s + 5);
    for (const sd of [1, -1]) {
      if (forkOpen(s + 5, sd)) continue;
      const u = sd * 10.3;
      if (!loop && !round) { // 腰の白いパネル（自発光で暗いトンネルでも明るく見える）
        face(g, s, e - .25, u, .9, 3.4, glow(n % 2 ? [.4, .42, .4] : [.36, .38, .37]));
        face(g, s, e, u, .25, .9, glow([.1, .1, .1]));
        face(g, s, e, u, 3.4, 3.62, glow(sd > 0 ? [.08, .3, .26] : [.34, .22, .06]));
        face(g, s, e, u, 3.62, 6.15, glow([.1, .1, .095]));
      }
      g.d2.quadN(P(s, sd * 9.75, .02), P(s, sd * 9.9, .02), P(s + 3, sd * 9.9, .02), P(s + 3, sd * 9.75, .02), [0, 1, 0], { c: [1, .75, .2] });
      g.det.beam(P(s + 1, sd * (round ? 10.3 : 10.2), 4.75), P(s + 8, sd * (round ? 10.3 : 10.2), 4.75), .2, glow([.85, .78, .55]));
    }
    if (!round) g.s.quadN(P(s, -10.3, 6.16), P(s, 10.3, 6.16), P(e, 10.3, 6.16), P(e, -10.3, 6.16), [0, -1, 0], glow(n % 2 ? [.09, .09, .09] : [.075, .075, .078]));
    for (const u of [-4.6, 4.6]) g.det.beam(P(s + 2, u, round ? 8.4 : 6.08), P(s + 7, u, round ? 8.4 : 6.08), .24, glow([.9, .88, .75]));
  });
  // 非常口は約150ゲームmごと（左右交互）、非常電話・消火栓は約72ゲームmごと
  const wallBox = (s, sd, z0, z1, y0, y1, off, c) => w.add(s, g => face(g, s + z0, s + z1, sd * (10.26 - off), y0, y1, { c, mat: 18 }));
  const wallText = (s, sd, len, y0, y1, lay) => place(s, gb => { const x = sd * 10.2; sd > 0 ? gb.panel(x, 0, x, len, y0, y1, .04, [-1, 0, 0], { c: [.95, .95, .95], mat: 24, lay }) : gb.panel(x, len, x, 0, y0, y1, .04, [1, 0, 0], { c: [.95, .95, .95], mat: 24, lay }); });
  for (let s = yt[0] + 90, k = 0; s < yt[1] - 60; s += 150, k++) {
    const sd = k % 2 && !forkOpen(s, -1) && !forkOpen(s + 9, -1) ? -1 : 1;
    // 非常口：灰色の扉と緑の枠、上に小さな標示（大きな色板に見えないように）
    wallBox(s, sd, 0, 2, 0, 2.4, .02, [.12, .3, .2]); wallBox(s, sd, .25, 1.75, 0, 2.15, .05, [.44, .47, .45]);
    wallText(s, sd, 2, 2.55, 3.2, exitSign);
    for (let t = 8; t < 30; t += 7) wallBox(s, sd, t, t + .5, 1.2, 1.38, .05, [.12, .6, .28]); // 非常口への誘導灯
  }
  for (let s = yt[0] + 40; s < yt[1] - 40; s += 72) {
    if (forkOpen(s, -1) || forkOpen(s + 4, -1)) continue;
    wallBox(s, -1, 0, 1.1, .7, 1.75, .03, [.38, .1, .08]); wallBox(s, -1, .2, .9, 1.15, 1.5, .06, [.55, .52, .48]); wallText(s, -1, 1.1, 1.85, 2.35, sos);
    wallBox(s, 1, 0, .8, .6, 1.4, .03, [.36, .1, .07]); wallBox(s, 1, .3, .55, 1.48, 1.66, .05, [.8, .16, .12]);
  }
  for (let s = K(24.6); s < yt[1] - 100; s += 220) place(s, gb => { for (const x of [-7.2, -5.6, 5.6, 7.2]) { gb.box(x - .55, 5.15, 0, x + .55, 6.05, 5, { c: [.5, .53, .55], bottom: true }); gb.box(x - .4, 5.3, -.1, x + .4, 5.9, 0, { c: [.08, .08, .09] }); } });

  // ───────── 初台〜西新宿：右手の副都心 ─────────
  // 東京オペラシティ（丸い頂部を持つ板状の超高層）
  place(K(27.64), gb => {
    const x = -46, y = -9; bx(gb, x, y, 0, 20, 150, 34, [.82, .8, .74], 'OFFICE');
    // 既存6段の幅と高さを断面の節点にして、段差のない丸屋根にする。
    const roof = { c: [.74, .72, .68] };
    let r = 10, h = 141;
    for (let i = 0; i < 6; i++) {
      const next = 10 * Math.cos(i / 6 * 1.4), top = 141 + i * 2.2 + 2.3;
      const len = Math.hypot(top - h, r - next);
      for (const d of [-1, 1]) {
        const z = d * 17, a = x + d * r, b = x + d * next;
        gb.quadN([a,h,-17], [a,h,17], [b,top,17], [b,top,-17], [d*(top-h)/len,(r-next)/len,0], roof);
        gb.quadN([x-r,h,z], [x+r,h,z], [x+next,top,z], [x-next,top,z], [0,0,d], roof);
      }
      r = next; h = top;
    }
    gb.flat(x-r, -17, x+r, 17, h, roof);
    bx(gb, x + 3, y, 30, 24, 24, 24, [.7, .66, .6], 'OFFICE2'); }, true);
  // 新宿パークタワー（高さの違う3棟と三角屋根）
  place(K(27.82), gb => { for (const [z, h] of [[-17, 160], [0, 144], [17, 126]]) { bx(gb, -76, -9, z, 22, h, 16, [.62, .66, .7], 'OFFICE'); gb.gable(-87, z - 8, -65, z + 8, h - 9, 13, { c: [.4, .52, .5], tw: 2, gc: [.62, .66, .7] }); } }, true);
  // 東京都庁：下部は一体、上で二本に分かれ、丸いアンテナが付く
  const tocho = w.greenSign(['東京都庁'], { bg: '#4a4a52', scale: 2.4 });
  // 塔の並ぶ向きは進入側（27.7km）の視線に直角にする（路線の向きに合わせると前後に重なって1本に見える）。位置は同じ
  { const o = P(K(28.05), -112, 0), eye = P(K(27.7), 4.35, 0), yaw = Math.atan2(o[0] - eye[0], o[2] - eye[2]), base = groundAt(K(28.05)) + 9;
    w.add(K(28.05), g => {
      const gb = g.s, n0 = gb.a.length, x = 0, y = -9, c = [.74, .72, .72];
      gb.setXf(o[0], base, o[2], yaw);
      bx(gb, x, y, 0, 70, 100, 28, c, 'OFFICE2');
      for (const d of [-25, 25]) { bx(gb, x + d, 91, 0, 20, 92, 26, c, 'OFFICE2'); bx(gb, x + d, 183, 0, 15, 22, 19, c, 'OFFICE2'); bx(gb, x + d, 205, 0, 17, 3, 21, [.52, .5, .52]); for (const z of [-5, 5]) gb.cylX(x + d + 10, 168, z, 4, 1.4, 10, { c: [.93, .93, .94] }); bx(gb, x + d, 208, 0, 1, 16, 1, [.5, .5, .5]); }
      board(gb, 20, -20, -8 + 40, -8 + 50, -14.3, tocho);
      gb.clearXf();
      const v = gb.a; for (let i = n0 + 11; i < v.length; i += 13) if (v[i] < 100) v[i] += 100;
    });
  }
  // ───────── 4号・中央道の沿道：住宅の屋根が壁の上に続く ─────────
  const R = rng(4040), walls = [[.9, .87, .8], [.82, .84, .84], [.93, .92, .89], [.78, .68, .58], [.72, .76, .8]], roofs = [[.28, .32, .4], [.52, .24, .18], [.22, .34, .3], [.36, .36, .38], [.44, .3, .22]];
  const ads = [['住友不動産', '#14508a'], ['京王', '#a11d6b'], ['ビジネスホテル', '#1f5a30'], ['予備校', '#b3261e']].map(([n, bg]) => w.greenSign([n], { bg, scale: 2 }));
  const green = (s, sd) => (sd < 0 && s > K(34.2) && s < K(34.6)) || (sd < 0 && s > K(37.15) && s < K(37.85)) || (sd < 0 && s > K(39.7) && s < K(40.35));
  for (let s = K(27.58); s < K(41.15); s += 13) {
    const km = s * 41.3 / 60000;
    const real = inRealSection(s); // 案2：実データ区間では汎用の沿道建物を置かない（R() の消費順は不変、樹木は残す）
    if (km > 37.3 && km < 37.7) continue; // 三鷹料金所の広場
    if (underBridge(s + 2, 11)) continue;
    const high = km > 30.8 && km < 34.45, ground = km >= 34.6; // 遮音壁の回廊／地表区間
    for (const sd of [1, -1]) {
      if (sd > 0 && km > 40.92) continue; // 調布の出口ランプ
      if (sd > 0 && km > 33.1 && km < 34.0) continue; // 高井戸の南側ランプ
      if (sd < 0 && km > 32.7 && km < 34.1) continue; // 高井戸の右側ランプ・側道（shuto_takaido.js）
      if (sd < 0 && ((km < 28.3) || (km > 30.7 && km < 31.0))) continue; // 副都心と永福PA
      if (green(s, sd) || (km < 31.2 && plazaEdge(s, sd) > 11)) continue;
      if (cutAt(km, sd)) continue;
      const dense = km > 27.65 && km < 30.8;
      for (const [u0, up] of [[km > 28 && km < 32 ? 17.5 : 14.5, 0], [27, -.6], [41, -1]]) { // R7 小11：4号の高架脇の最前列は約3m離す
        if (dense && u0 < 40) { // 4号の新宿寄り：8〜14階が道路際に並ぶ
          const r1 = R(), r2 = R(), r3 = R(), h = (u0 < 20 ? 9 : 18) + r1 * (u0 < 20 ? 17 : 24), d = 10.5 + r2 * 2, wd = 8 + r3 * 4, x = sd * (u0 + 1 + wd / 2), cc = [[.84, .8, .72], [.6, .45, .36], [.88, .89, .88], [.55, .62, .7], [.72, .62, .5], [.47, .5, .54]][(r2 * 997 | 0) % 6];
          if (!real) place(s, gb => { bx(gb, x, -9, 0, wd, 9 + h, d, cc, ['MANSION', 'OFFICE2', 'OFFICE'][(r3 * 991 | 0) % 3]); bx(gb, x + sd, h, 0, wd * .45, 1.6 + r1 * 2, d * .4, [.55, .55, .54]); if (r1 > .82) board(gb, x + wd / 2 - .6, x - wd / 2 + .6, h - 5, h - 1.2, -d / 2 - .1, ads[(r2 * 983 | 0) % ads.length]); });
          continue;
        }
        const x = sd * (u0 + 4 + R() * 3), wd = 7 + R() * 3.5, dp = 7 + R() * 3, h = 5 + R() * 2.5, c = walls[(R() * 5) | 0], rc = roofs[(R() * 5) | 0], pick = R();
        const top = (high ? 6.6 : ground ? 3.6 : 2.2) + up + (h - 6);
        if (ground && pick > .93) continue;
        if (ground && pick > .8) { land(s + R() * 4, gb => { for (let k = 0; k < 3; k++) tree(gb, x + (k - 1) * 3.4, -9, (k * 3) % 7 - 3, 1.1 + (k % 2) * .5); }); continue; }
        if (km > 30.8 && km < 32.8 && u0 < 20 && pick > .55) { // 永福：高架沿いの商店（色の庇）と屋上の給水タンク、庭木
          const aw = [[.82, .24, .2], [.18, .46, .34], [.2, .38, .66], [.9, .66, .16]][(pick * 977 | 0) % 4];
          const tA = R() * 4;
          if (!real) land(s + tA, gb => { bx(gb, x, -9, 0, wd + 1, 9 + h, dp + 2, c, 'MANSION'); gb.box(x - sd * (wd / 2 + 2), -5.4, -dp / 2, x - sd * (wd / 2), -4.8, dp / 2, { c: aw }); bx(gb, x, h, 0, 2.4, 2, 2.4, [.78, .8, .82]); tree(gb, x + sd * 3, -9, dp, 1.5); });
          continue;
        }
        const tB = R() * 4;
        if (real) continue;
        place(s + tB, gb => {
          if (pick < .05) { bx(gb, x, -9, 0, wd + 3, top + 17, dp + 3, c, 'MANSION'); return; }
          if (pick < .19) { const hh = top + 11 + (pick * 97 % 1) * 6, cc = [[.62, .46, .36], [.74, .66, .52], [.5, .54, .58], [.82, .8, .74]][(pick * 997 | 0) % 4]; bx(gb, x, -9, 0, wd + 5, hh, dp + 1, cc, pick < .12 ? 'OFFICE2' : 'MANSION'); bx(gb, x + 2, hh - 9, 1, 2.4, 1.6, 2.4, [.6, .6, .6]); return; }
          gb.box(x - wd / 2, -9, -dp / 2, x + wd / 2, top, dp / 2, { c, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } });
          gb.gable(x - wd / 2, -dp / 2, x + wd / 2, dp / 2, top, 2.2, { c: rc, lay: L.KAWARA, tw: 2, gc: c });
        });
      }
    }
  }
  // 左の高い遮音壁（下はコンクリート、上は波形の遮音板、上端は車道側へ少し曲がる）。実写の車載コマ f001〜f018
  along(27.72, 30.68, 10, (g, s, e) => {
    face(g, s, e, 10.55, 0, 1.5, { c: [.84, .83, .79] });
    face(g, s, e, 10.66, 1.5, 6.2, { c: [.95, .93, .86], lay: L.METAL });
    face(g, s, e, 11, -1.5, 6.2, { c: [.6, .6, .57] });
    g.s.quadN(P(s, 10.66, 6.2), P(e, 10.66, 6.2), P(e, 9.7, 7.4), P(s, 9.7, 7.4), [0, -1, 0], { c: [.8, .79, .73], lay: L.METAL });
    g.s.beam(P(s, 9.7, 7.4), P(e, 9.7, 7.4), .16, { c: [.5, .52, .52] });
    for (const y of [1.5, 3.8]) g.s.beam(P(s, 10.56, y), P(e, 10.56, y), .1, { c: [.55, .55, .52] });
    g.det.beam(P(s, 10.55, 0), P(s, 10.55, 6.2), .18, { c: [.45, .47, .47] });
  });

  // 緑の塊：高井戸公園、井の頭方面、深大寺・神代植物公園（いずれも実形で右＝北）
  for (const [a, b, sd, base] of [[34.2, 34.6, -1, -6], [37.75, 37.85, -1, -1.6], [37.15, 37.3, -1, -1.6], [39.7, 40.35, -1, -1.6]])
    for (let s = K(a), j = 0; s < K(b); s += 11, j++) if (!underBridge(s, 8)) land(s, gb => { for (let k = 0; k < 4; k++) tree(gb, sd * (15 + k * 9 + (j * 7 + k * 3) % 7), -9, (k * 5) % 11, 1.35 + ((j + k) % 3) * .35); });
  const jindai = w.greenSign(['深大寺・神代植物公園'], { bg: '#1f5a30', scale: 2.4 });
  place(K(39.75), gb => { bx(gb, -11.4, 0, 0, .3, 3, .3, [.6, .62, .62]); board(gb, -11, -21, 2.4, 4.4, 0, jindai); });

  // ───────── 高井戸：環八の大きな跨道橋と、その先の烏山の覆蓋（実形34.66〜34.95km。環八そのものは km 33.50） ─────────
  overpass(...KANPACHI);
  // 取り付け坂の先は地上の環八につなぐ（|u| 130 から市街地の端まで。車線・歩道・街路灯・車）
  { const [km, y] = KANPACHI, s = K(km), x1 = 34 + (y + 1.6 - (groundAt(s) - w.roadY(s) + .3)) * 6, gy = groundAt(s) - w.roadY(s) + .45;
    const dzAt = u => kanpachiDz(u) * Math.min(1, Math.max(0, (Math.abs(u) - (x1 - 4)) / 60)); // 橋の取り付け坂の端（ずれ0）から60mかけて実測の位置へ
    for (const sd of [1, -1]) for (let a = x1 - 4, n = 0; a < 560; a += 40, n++) {
      const b = Math.min(560, a + 40);
      exact(s, gb => {
        const da = dzAt(sd * a), db = dzAt(sd * b); // 環八は直角でなく実測の折れ線：帯の両端を進行方向にずらす
        const q = (z0, z1, dy, o) => gb.quadN([sd * a, gy + dy, z0 + da], [sd * a, gy + dy, z1 + da], [sd * b, gy + dy, z1 + db], [sd * b, gy + dy, z0 + db], [0, 1, 0], o);
        q(-12, 12, 0, { c: [.36, .37, .38], lay: L.ASPHALT });
        for (const d of [-1, 1]) { q(d * 12, d * 16, .12, { c: [.68, .66, .62] }); q(d * 11, d * 11.4, .04, { c: [.92, .92, .9] }); q(d * 5.6, d * 5.8, .04, { c: [.92, .92, .9] }); }
        q(-.3, .3, .04, { c: [.9, .72, .2] });
        for (const d of [-1, 1]) { const x = sd * (a + 18), z = d * 13 + dzAt(x); gb.box(x - .15, gy, z - .15, x + .15, gy + 7, z + .15, { c: [.55, .57, .58] }); gb.box(x - .3, gy + 6.8, z - d * 2, x + .3, gy + 7.1, z, { c: [.8, .8, .76], mat: 8 }); }
        if (n % 2 === 0) { const x = sd * (a + 8 + n * 3 % 17), z = sd * (n % 4 ? 8.4 : 2.8) + dzAt(x); gb.box(x - 2.6, gy + .5, z - 1.3, x + 2.6, gy + 1.7, z + 1.3, { c: [[.9, .9, .92], [.2, .3, .5], [.7, .15, .12]][n % 3] }); gb.box(x - 1.4, gy + 1.7, z - 1.2, x + 1.2, gy + 2.5, z + 1.2, { c: [.18, .22, .28] }); }
      });
    }
  }
  const kanpachi = w.greenSign(['環八通り'], { bg: '#006b3c', scale: 2.4 });
  place(K(KANPACHI[0]) - 12.3, gb => board(gb, 9, 2, 6.6, 8.6, 0, kanpachi));
  // 烏山の覆蓋は閉じた箱型。側壁に四角い開口（明かり窓）が並び、天井の両隅に橙の灯具（車載コマ f024）
  along(34.66, 34.95, 14, (g, s, e) => {
    for (const sd of [1, -1]) {
      face(g, s, e, sd * 10.6, 0, 6.4, { c: [.7, .64, .52] });
      face(g, s + 4, s + 10, sd * 10.56, 2.3, 4.6, { c: [.93, .9, .78], mat: 8 }); // 開口
      for (const y of [2.2, 4.7]) g.s.beam(P(s + 3.8, sd * 10.5, y), P(s + 10.2, sd * 10.5, y), .2, { c: [.48, .45, .38] });
      for (const t of [s + 4, s + 7, s + 10]) g.det.beam(P(t, sd * 10.5, 2.3), P(t, sd * 10.5, 4.6), .12, { c: [.48, .45, .38] });
      g.s.beam(P(s, sd * 10.5, 1.5), P(e, sd * 10.5, 1.5), .16, { c: [.5, .48, .42] });
      g.det.box(...(() => { const p = P(s + 2, sd * 10.3, 6.05); return [p[0] - .3, p[1] - .18, p[2] - .3, p[0] + .3, p[1] + .18, p[2] + .3]; })(), { c: [1, .66, .24], mat: 8 });
    }
    g.s.quadN(P(s, -10.6, 6.4), P(s, 10.6, 6.4), P(e, 10.6, 6.4), P(e, -10.6, 6.4), [0, -1, 0], { c: [.2, .19, .17] });
    g.s.quadN(P(s, -11, 7.2), P(s, 11, 7.2), P(e, 11, 7.2), P(e, -11, 7.2), [0, 1, 0], { c: [.55, .56, .52] });
    g.s.beam(P(s, -10.4, 6.2), P(s, 10.4, 6.2), .35, { c: [.4, .37, .3] });
  });
  for (const km of [34.66, 34.95]) place(K(km), gb => { // 両端の坑口
    for (const sd of [1, -1]) bx(gb, sd * 11.5, -1.6, 0, 1.8, 10, 1.4, [.7, .68, .62]);
    gb.box(-12.4, 6.4, -.7, 12.4, 8.4, .7, { c: [.7, .68, .62], bottom: true });
  });

  // ───────── 中央道：区間的な防音壁、送電鉄塔と電線 ─────────
  // 高い壁の掘割（車載コマ f019〜f023：下は白いコンクリート、上は高い遮音板。f036〜f038：左だけ高い）
  for (const [a, b, sides] of [[34.97, 35.55, [1, -1]], [35.55, 36.3, [1]], [37.9, 38.9, [1, -1]], [39.1, 40.88, [1]]]) along(a, b, 10, (g, s, e) => {
    for (const sd of sides) {
      face(g, s, e, sd * 10.55, 0, 1.7, { c: [.82, .82, .78] });
      // f036〜038の片側区間では白い腰壁と暗い上板を分ける。
      const panel = sides.length === 1 ? [.55, .55, .5] : [1.05, 1, .86];
      face(g, s, e, sd * 10.7, 1.7, 8.4, { c: panel, lay: L.METAL });
      face(g, s, e, sd * 11.2, -1.5, 8.4, { c: [.55, .55, .5] }); // 裏側
      g.s.beam(P(s, sd * 10.6, 8.4), P(e, sd * 10.6, 8.4), .22, { c: [.5, .52, .5] });
      g.s.beam(P(s, sd * 10.55, 4.9), P(e, sd * 10.55, 4.9), .1, { c: [.52, .52, .48] });
      for (let t = s; t < e; t += 5) g.det.beam(P(t, sd * 10.55, 1.7), P(t, sd * 10.55, 8.4), .11, { c: [.46, .47, .44] });
    }
  });
  // 跨道橋（車載コマ f033・f034：手すりのある橋が続く）。車道の上の空きは高さ6.6以上
  for (const [km, y, depth] of BRIDGES) {
    overpass(km, y, depth);
    place(K(km), gb => { for (const z of [-depth / 2 + .2, depth / 2 - .2]) { gb.box(-34, y + 3.9, z - .12, 34, y + 4.15, z + .12, { c: [.66, .55, .3] }); for (let x = -33; x <= 33; x += 2.2) gb.box(x - .1, y + 2.6, z - .08, x + .1, y + 3.9, z + .08, { c: [.66, .55, .3] }); } });
  }
  // 切土：草ののり面が路肩から立ち上がり、上に雑木林（実写の中央道の掘割）
  const CR = rng(3940);
  for (const [a, b, sides] of CUTS) {
    along(a, b, 10, (g, s, e) => {
      for (const sd of sides) {
        const q = (ss, u, y) => P(ss, sd * u, y), inward = [P(s, -sd, 0)[0] - P(s, 0, 0)[0], .8, P(s, -sd, 0)[2] - P(s, 0, 0)[2]];
        face(g, s, e, sd * 10.7, -.1, 1.1, { c: [.76, .75, .7] });
        g.s.quadN(q(s, 10.7, 1.1), q(e, 10.7, 1.1), q(e, 20, 7), q(s, 20, 7), inward, { c: [.5, .68, .34], lay: L.GRASS });
        g.s.quadN(q(s, 20, 7), q(e, 20, 7), q(e, 36, 7.4), q(s, 36, 7.4), [0, 1, 0], { c: [.34, .5, .26], lay: L.FOREST });
        g.s.quadN(q(s, 36, 7.4), q(e, 36, 7.4), q(e, 44, -9), q(s, 44, -9), [-inward[0], .5, -inward[2]], { c: [.4, .56, .3], lay: L.FOREST });
        g.s.beam(q(s, 14.5, 3.45), q(e, 14.5, 3.45), .3, { c: [.7, .69, .64] }); // 小段の排水溝
      }
    });
    for (let s = K(a) + 4; s < K(b); s += 9) for (const sd of sides) if (!underBridge(s, 6)) place(s, gb => {
      for (let k = 0; k < 3; k++) w.tree(gb, CR() < .3 ? 'pine' : 'green', sd * (19 + k * 6 + CR() * 4), 6.3 - (k ? 0 : 1), CR() * 6 - 3, .75 + CR() * .7, CR);
      if (CR() < .5) w.tree(gb, 'green', sd * (13.5 + CR() * 3), 2.2 + CR(), 2, .45 + CR() * .25, CR);
    });
  }
  const pylons = [[35.1, 52], [35.9, 44], [36.6, 38], [38.7, 58], [36.85, -56], [38.05, -52], [40.0, 54]];
  for (const [km, u] of pylons) land(K(km), gb => {
    const c = { c: [.42, .44, .48] }, h = 62;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gb.beam([u + dx * 6, -9, dz * 6], [u + dx * 1.2, h, dz * 1.2], .38, c);
    for (let y = 8; y < h; y += 9) { const a = 6 - 4.8 * (y + 2) / (h + 2); for (const dz of [-a, a]) { gb.beam([u - a, y, dz], [u + a, y + 8, dz], .14, c); gb.beam([u + a, y, dz], [u - a, y + 8, dz], .14, c); } }
    for (const y of [46, 54, 62]) { gb.beam([u - 11, y, 0], [u + 11, y, 0], .3, c); for (const x of [-10.5, 10.5]) for (let k = 0; k < 8; k++) { const q = t => y - 1 - 3.6 * (1 - (t * 2 - 1) ** 2); gb.beam([u + x, q(k / 8), -90 + 180 * k / 8], [u + x, q((k + 1) / 8), -90 + 180 * (k + 1) / 8], .26, { c: [.16, .16, .18] }); } }
  }, true);

  // ───────── 調布：左手の細長いタワー、出口の予告 ─────────
  place(K(40.9), gb => { bx(gb, 40, -9, 0, 12, 84, 34, [.78, .74, .68], 'MANSION'); bx(gb, 40, 75, -8, 8, 6, 10, [.5, .5, .52]); }); // 遠景扱いにしない（地面より先に見えて宙に浮くため）
}
