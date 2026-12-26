// 首都高 3号渋谷線：谷町JCT → 六本木ヒルズ → 青山 → 渋谷の谷 → 大橋JCT。西向きなので左（u>0）が南。
import { L } from './textures.js?v=0.9.22';
import { rng } from './math.js?v=0.9.22';
import { kit, K } from './shuto_kit.js?v=0.9.22';
import { surfaceY } from './shuto_town.js?v=0.9.22';
import { groundAt, loopOutline, wetAt } from './shuto_ground.js?v=0.9.22';
import { closedBranches } from './shuto_jct.js?v=0.9.22';
import { rampBlocked } from './shuto_street.js?v=0.9.22';
import { inRealSection } from './plateau_sections.js?v=0.9.22';

const RESERVED = [[19.15, 20.35, 0], [21.45, 22.65, 0], [22.95, 23.55, 1]];
export const reservedShibuya = (s, side) => RESERVED.some(([a, b, sd]) => (!sd || sd === side) && s >= K(a) - 25 && s < K(b) + 25);
export const COVER = [18.45, 18.8]; // 谷町JCT直後の蓋掛け
export const RAIL_KM = 22.13; // 渋谷駅（JR）の線路が本線の下を直角に横切る位置
export const shibuyaDip = s => { const t = Math.abs(s * 41.3 / 60000 - 22) / .5; return t >= 1 ? 0 : 8 * Math.min(1, (1 - t * t) * 1.35); }; // 谷の深さ
export function buildShibuya(w) {
  const { place, land, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);
  const R = rng(3303);

  // ───────── 谷町JCT直後の蓋掛け（約350m）：両端の坑口、柱と腰壁、梁、2列の照明 ─────────
  const [C0, C1] = COVER;
  along(C0, C1, 10, (g, s, e) => {
    g.s.quadN(P(s, -11.4, 6.2), P(s, 11.4, 6.2), P(e, 11.4, 6.2), P(e, -11.4, 6.2), [0, -1, 0], { c: [.62, .61, .57] });
    g.s.quadN(P(s, -11.6, 7.5), P(s, 11.6, 7.5), P(e, 11.6, 7.5), P(e, -11.6, 7.5), [0, 1, 0], { c: [.55, .56, .52] });
    g.s.beam(P(s, -11, 6.05), P(s, 11, 6.05), .45, { c: [.46, .46, .43] });
    for (const sd of [1, -1]) {
      face(g, s, e, sd * 10.7, 0, 2.2, { c: [.84, .83, .77], lay: L.TUNNELWALL });
      face(g, s, e, sd * 11.5, 6.2, 7.5, { c: [.66, .65, .61] });
      g.s.beam(P(s, sd * 10.9, 0), P(s, sd * 10.9, 6.2), .8, { c: [.72, .71, .66] }); // 柱
      g.s.beam(P(s, sd * 10.8, 5.9), P(e, sd * 10.8, 5.9), .55, { c: [.6, .59, .55] });
      for (const u of [sd * 3.6, sd * 9]) g.det.beam(P(s + 2, u, 6.08), P(s + 7, u, 6.08), .2, { c: [1, .74, .36], mat: 8 });
    }
  });
  const cover = w.greenSign(['谷町', '蓋掛け区間'], { bg: '#2a2a2a', scale: 1.2 });
  for (const [km, dir] of [[C0, -1], [C1, 1]]) place(K(km), gb => {
    const c = [.78, .76, .7];
    for (const sd of [1, -1]) bx(gb, sd * 12.2, -9, 0, 2.2, 18, 2, c);
    gb.box(-13.3, 6.2, -1, 13.3, 9, 1, { c, bottom: true });
    for (let x = -10; x <= 10; x += 2) gb.box(x - .45, 6.2, dir * 1.02 - .05, x + .45, 6.6, dir * 1.02 + .05, { c: (x / 2) % 2 ? [.1, .1, .1] : [.95, .76, .12] });
    if (dir < 0) board(gb, 4, -4, 6.9, 8.8, -1.15, cover);
  });
  const exit = w.greenSign(['3 東名・渋谷', '↑ 直進'], { bg: '#006b3c', scale: 1.5 });
  place(K(C1 + .06), gb => { for (const x of [11.2, .15]) bx(gb, x, 0, 0, .3, 9.4, .3, [.68, .7, .72]); gb.box(0, 9.1, -.15, 11.3, 9.4, .15, { c: [.68, .7, .72] }); board(gb, 10.8, 1, 5.7, 10, -.2, exit); });

  // ───────── 青山霊園（右の高台に墓石の列と桜・松の木立） ─────────
  // 霊園はランプと接地先の街路（|u|<96）の外側。ランプが墓地へ降りないように離す
  for (let s = K(19.57), j = 0; s < K(20.38); s += 13, j++) land(s, gb => {
    for (let u = 100; u < 145; u += 5.5) if ((Math.round(u) + j) % 4 > .6) { bx(gb, -u, -9, 0, 1.6, .5, 2.2, [.62, .62, .6]); bx(gb, -u, -8.5, 0, .8, 1.6 + (j % 3) * .35, 1, [.8, .8, .78]); }
    tree(gb, -(98 + (j * 17) % 50), -9, 5, 1.1 + (j % 3) * .25);
    tree(gb, -(149 + (j % 4) * 8), -9, 0, 1.7);
  });

  // ───────── 六本木ヒルズ森タワー：角の丸い太い超高層と、けやき坂側の低層棟 ─────────
  const roppongi = w.greenSign(['六本木ヒルズ'], { bg: '#222a33', scale: 2.4 });
  land(K(19.45), gb => {
    const x = 58, y = -9, glass = { c: [.55, .68, .74], lay: L.OFFICE };
    bx(gb, x, y, 0, 46, 16, 64, [.84, .76, .62], 'OFFICE2');
    gb.cyl(x, y + 16, 0, 23, 150, 16, { c: [.86, .93, .96], lay: L.OFFICE2 }, false);
    for (const [dx, dz] of [[-21, 0], [21, 0], [0, -21], [0, 21]]) bx(gb, x + dx, y + 16, dz, dx ? 7 : 22, 154, dz ? 7 : 22, glass.c, 'OFFICE');
    for (let yy = 36; yy < 166; yy += 22) gb.cyl(x, y + yy, 0, 23.6, 1.1, 16, { c: [.86, .88, .88] }, false);
    gb.cyl(x, y + 166, 0, 26, 7, 16, { c: [.42, .52, .6] }); gb.cyl(x, y + 173, 0, 21, 6, 16, { c: [.8, .84, .86] });
    sideBoard(gb, 34.9, -17, 17, 1, 6, roppongi);
  }, true);
  const hills = w.greenSign(['六本木ヒルズ', '森タワー ↖'], { bg: '#0b4f8a', scale: 1.5 });
  for (const km of [19.12, 19.34]) place(K(km), gb => { for (const x of [11.4, 17.6]) bx(gb, x, -9, 0, .3, 14, .3, [.6, .62, .62]); board(gb, 18, 11, 2.4, 6, 0, hills); }, true);
  if (!inRealSection(K(19.62))) land(K(19.62), gb => { for (const [x, z, h] of [[62, 30, 74], [88, -10, 66]]) bx(gb, x, -9, z, 18, h, 22, [.7, .6, .5], 'MANSION'); }, true);

  // ───────── 青山トンネル前後：右の高台に青山学院（赤レンガと時計塔）、左は低層と緑 ─────────
  for (const [km, h] of [[20.72, 11], [20.82, 13]]) land(K(km), gb => { bx(gb, -34, -9, 0, 20, h, 40, [.66, .32, .24], 'OFFICE2'); gb.gable(-44, -20, -24, 20, h - 9, 4, { c: [.34, .38, .42], lay: L.KAWARA, tw: 2, gc: [.66, .32, .24] }); });
  land(K(20.76), gb => { bx(gb, -30, -9, 26, 7, 26, 7, [.72, .38, .28]); gb.gable(-34, 22, -26, 30, 17, 6, { c: [.3, .46, .4], tw: 2, gc: [.72, .38, .28] }); bx(gb, -30, 9.6, 22.4, 4, 4, .2, [.95, .94, .88]); }, true);
  const aogaku = w.greenSign(['青山学院'], { bg: '#134a30', scale: 2.4 });
  place(K(20.8), gb => { bx(gb, -11.6, 0, 0, .3, 2.6, .3, [.6, .62, .62]); board(gb, -11.2, -18, 2.4, 4.4, 0, aogaku); });
  // 青山：本線の両脇まで中低層のビルと住宅が建て込む（トンネルの箱が単独で立って見えないように）
  const A = rng(2070), wallA = [[.88, .85, .78], [.76, .6, .5], [.72, .76, .8], [.9, .9, .88], [.66, .62, .56]];
  for (let s = K(20.4), j = 0; s < K(21.32); s += 12.5, j++) land(s, gb => {
    const real = inRealSection(s); // 案2：実データ区間では建物を描かない（A() の消費順は不変）
    for (const sd of [1, -1]) for (const u0 of [18, 31, 45, 58]) {
      if (A() < .08 || (sd < 0 && u0 < 50 && s > K(20.69) && s < K(20.9))) continue; // 右手の青山学院は残す
      const u = u0 + A() * 2 - 1, x = sd * u, p = w.pos(s, sd * u);
      if (rampBlocked(w, p[0], p[2], s)) continue;
      const wd = 9 + A() * 2, ht = 6 + A() * (u0 < 20 ? 10 : 20), c = wallA[(A() * 5) | 0];
      if (real) continue;
      if (ht < 11 && u0 > 20) { bx(gb, x, -9, 0, wd, ht, 10, c); gb.gable(x - wd / 2, -5, x + wd / 2, 5, ht - 9, 2.2, { c: [.34, .36, .42], lay: L.KAWARA, tw: 2, gc: c }); }
      else { bx(gb, x, -9, 0, wd, ht, 11, c, 'OFFICE2'); bx(gb, x, ht - 9, 0, wd * .5, 1.2, 4, [.55, .56, .55]); }
    }
    if (j % 4 === 0) w.tree(gb, 'green', (j % 8 ? 1 : -1) * 13.6, -9, 5, .8, A);
  });

  // ───────── 渋谷の谷：駅に向かって高くなるビルの壁と、屋上・壁面を埋める看板 ─────────
  const ads = [['TSUTAYA', '#1b3c8c'], ['西武', '#14508a'], ['東急', '#b3261e'], ['MAGNET', '#222222'], ['宮益坂', '#2a2f36'], ['道玄坂', '#7a2bb8'], ['大型ビジョン', '#006a86'], ['カラオケ', '#d35400']].map(([n, bg]) => w.greenSign([n], { bg, scale: 2.2 }));
  const cols = [[.88, .86, .82], [.66, .72, .78], [.78, .6, .5], [.92, .92, .93], [.55, .58, .62], [.34, .36, .4], [.86, .74, .56]];
  let j = 0;
  for (let s = K(21.48); s < K(22.62); s += 19, j++) for (const sd of [1, -1]) {
    if (Math.abs(s - K(RAIL_KM)) < 78) continue; // 線路の通り道
    const near = 1 - Math.min(1, Math.abs(s - K(22.05)) / 420); // 駅に近いほど高い
    const n = j * 2 + (sd > 0 ? 1 : 0), h = 11 + (n * 7) % 13 + near * (10 + (n * 13) % 22), wd = 10 + n % 5, dp = 13 + (n * 3) % 5, x = sd * (14.5 + wd / 2);
    if (!inRealSection(s)) place(s, gb => {
      bx(gb, x, -9, 0, wd, h + 9, dp, cols[(n * 3) % 7], n % 3 ? 'OFFICE2' : 'OFFICE');
      // 進行方向を向いた壁面看板（縦に重ねる）と、道路を向いた看板、屋上の広告塔
      for (let k = 0, y = 2; y < h - 3.5 && k < 3; k++, y += 4.6) if ((n + k) % 4 !== 3) board(gb, x + wd * .46, x - wd * .46, y, y + 3.4, -dp / 2 - .12, ads[(n + k * 3) % ads.length]);
      if (n % 3 !== 2) sideBoard(gb, x - sd * (wd / 2 + .05), -dp * .38, dp * .38, 2.5, 6.5, ads[(n + 3) % ads.length]);
      if (n % 2 === 0) { bx(gb, x, h, 0, .4, 2, .4, [.4, .4, .42]); board(gb, x + 5, x - 5, h + 1.6, h + 6, -.2, ads[(n + 5) % ads.length]); }
      if (n % 7 === 3) board(gb, x + wd * .5, x - wd * .5, h - 9, h - 1, -dp / 2 - .2, ads[6]);
    });
    // 後ろの2列目（谷の斜面を埋める雑居ビル）
    if (j % 2 === 0 && !inRealSection(s + 9)) land(s + 9, gb => { const k = n * 5 + 1; bx(gb, sd * (38 + k % 7), -9, 0, 14, 16 + (k * 11) % 20 + near * 14, 22, cols[k % 7], k % 2 ? 'OFFICE2' : 'MANSION'); });
  }
  // 右（北）の少し奥：SHIBUYA 109（銀色の円筒）と QFRONT（ガラス面の大型映像）
  const s109 = w.greenSign(['SHIBUYA', '109'], { bg: '#c2185b', scale: 1.5 }), qf = w.greenSign(['QFRONT'], { bg: '#006a86', scale: 1.8 });
  land(K(22.16), gb => { gb.cyl(-66, -9, 0, 7, 44, 14, { c: [.82, .83, .85], lay: L.OFFICE2 }); bx(gb, -76, -9, 0, 16, 36, 20, [.8, .8, .82], 'OFFICE2'); sideBoard(gb, -58.6, -3.5, 3.5, 24, 32, s109); }, true);
  land(K(22.3), gb => { bx(gb, -64, -9, 0, 16, 38, 22, [.45, .62, .72], 'OFFICE'); sideBoard(gb, -55.9, -7, 7, 14, 24, qf); }, true);
  // 渋谷ヒカリエ（右・手前）、スクランブルスクエア（右・駅直上）、セルリアンタワー（左）
  const sky = w.greenSign(['SHIBUYA', 'SCRAMBLE SQ.'], { bg: '#1c2a36', scale: 1.4 });
  land(K(21.81), gb => { for (const [y, wd, h, c] of [[-9, 30, 36, [.82, .8, .76]], [27, 26, 24, [.5, .6, .68]], [51, 28, 20, [.86, .82, .72]], [71, 22, 56, [.62, .72, .8]]]) bx(gb, -56, y, 0, wd, h, wd, c, 'OFFICE'); }, true);
  land(K(22.05), gb => { bx(gb, -52, -9, 0, 34, 192, 40, [.7, .83, .9], 'OFFICE'); bx(gb, -52, 183, 0, 35, 3, 41, [.92, .94, .95]); for (const dz of [-20.2, 20.2]) bx(gb, -35.2, -9, dz, .8, 195, .8, [.93, .95, .96]); sideBoard(gb, -34.8, -15, 15, 20, 31, sky); }, true);
  land(K(22.42), gb => { bx(gb, 55, -9, 0, 30, 150, 30, [.76, .72, .66], 'OFFICE2'); bx(gb, 55, 141, 0, 24, 6, 24, [.55, .52, .48]); }, true);
  // 渋谷駅：谷の底から立つ鉄道高架を本線が直角にまたぐ。ホームと屋根、緑の帯の山手線と埼京線
  const eki = w.greenSign(['渋谷駅', 'JR 山手線'], { bg: '#0b6b3a', scale: 1.6 });
  place(K(RAIL_KM), gb => {
    const Y = -5.2, W = 42; // 軌道の高さと幅の半分
    gb.box(-260, Y - 1.4, -W, 260, Y, W, { c: [.34, .33, .32], lay: L.ROCK, bottom: true });
    // 線路ごとの道床の間は保線通路（明るい帯）で分け、駅ビルが線路の上をまたぐ（一面の平面に見せない）
    for (const z of [-40, -30, -21, -12, 0, 12, 21, 30, 40]) gb.box(-260, Y, z - .7, 260, Y + .12, z + .7, { c: [.6, .6, .58] });
    for (const [x0, x1, h] of [[-92, -46, 17], [44, 82, 12], [140, 175, 9]]) { gb.box(x0, Y + 6.8, -W - 2, x1, Y + 6.8 + h, W + 2, { c: [.66, .66, .64], side: { lay: L.OFFICE2, tw: 5, th: 7 }, bottom: true }); gb.box(x0 + 4, Y + 6.8 + h, -W + 8, x1 - 4, Y + 8.4 + h, W - 8, { c: [.55, .57, .58] }); for (const x of [x0 + 1, x1 - 1]) for (const z of [-W + 1, W - 1]) bx(gb, x, Y, z, 1.4, 6.8, 1.4, [.7, .7, .68]); }
    for (const z of [-W, W]) { gb.box(-260, Y, z - .4, 260, Y + 1.1, z + .4, { c: [.8, .78, .72] }); }
    for (let x = -250; x <= 250; x += 22) if (Math.abs(x) > 18) for (const z of [-W + 3, 0, W - 3]) bx(gb, x, -9, z, 3, 9 + Y - 1.4, 3, [.66, .65, .6]);
    for (const x of [-18, 18]) for (const z of [-W + 3, W - 3]) bx(gb, x, -9, z, 3.4, 9 + Y - 1.4, 3.4, [.66, .65, .6]);
    const tracks = [-39, -3, 3, 39];
    for (const z of tracks) for (const d of [-1.2, 1.2]) gb.box(-260, Y, z + d - .18, 260, Y + .3, z + d + .18, { c: [.78, .76, .74] });
    // ホームと屋根（両側に張り出す駅）
    for (const [x0, x1] of [[-110, -16], [16, 90]]) {
      for (const z of [-21, 21]) { gb.box(x0, Y, z - 3, x1, Y + 1.2, z + 3, { c: [.82, .8, .74] }); gb.box(x0, Y + 1.2, z - 3, x1, Y + 1.35, z - 2.5, { c: [.95, .8, .1] }); gb.box(x0, Y + 4.6, z - 3.6, x1, Y + 5, z + 3.6, { c: [.35, .5, .45], bottom: true }); for (let x = x0 + 4; x < x1; x += 12) bx(gb, x, Y + 1.2, z, .4, 3.4, .4, [.5, .5, .52]); }
    }
    // 電車（10m級の車体を並べる）：山手線（黄緑）と埼京線（緑）
    for (const [x0, z, n, col] of [[-100, -39, 7, [.55, .8, .15]], [30, -3, 6, [.55, .8, .15]], [-130, 3, 6, [.05, .55, .3]], [20, 39, 7, [.05, .55, .3]]]) for (let c = 0; c < n; c++) {
      const x = x0 + c * 12.6;
      gb.box(x, Y + .4, z - 2, x + 12, Y + 4, z + 2, { c: [.9, .91, .92] }); gb.box(x + .5, Y + 2.1, z - 2.06, x + 11.5, Y + 3.2, z + 2.06, { c: [.15, .22, .3] }); gb.box(x, Y + 1.1, z - 2.08, x + 12, Y + 1.8, z + 2.08, { c: col }); gb.box(x + .6, Y + 4, z - 1.4, x + 11.4, Y + 4.4, z + 1.4, { c: [.55, .57, .6] });
    }
    for (let x = -240; x <= 240; x += 30) if (Math.abs(x) > 16) { for (const z of [-W + 1, W - 1]) gb.box(x - .15, Y, z - .15, x + .15, Y + 6.5, z + .15, { c: [.4, .42, .45] }); gb.box(x - .1, Y + 6.2, -W + 1, x + .1, Y + 6.4, W - 1, { c: [.4, .42, .45] }); } // 架線柱
  }, true);
  place(K(RAIL_KM) - 70, gb => { bx(gb, 11.2, 0, 0, .35, 9.4, .35, [.6, .62, .62]); gb.box(3.6, 9.1, -.15, 11.2, 9.4, .15, { c: [.6, .62, .62] }); board(gb, 10.8, 3.6, 5.8, 9.1, -.2, eki); });

  // ───────── 大橋JCT：本線が中で周回する巨大なコンクリートの円筒（目黒天空庭園が屋上） ─────────
  const ohashi = w.greenSign(['大橋JCT', '目黒天空庭園'], { bg: '#3d4a42', scale: 1.5 });
  // 外壁は角の丸い方形（超楕円）で閉じ、本線が抜ける高さだけを開ける
  { const L0 = w.loop, N = 72, ring = loopOutline(w, N), TOP = 36, H = i => TOP + 5 * Math.sin(i / N * Math.PI * 2), base = -54;
    const IN = Math.max(0, L0.r - 17); // 中央の吹き抜け（中庭）の半径（周回は真円ではないので余裕を取る）
    const A = (i, y, k = 1) => { const p = ring[((i % N) + N) % N]; return [L0.x + (p[0] - L0.x) * k, y, L0.z + (p[1] - L0.z) * k]; };
    const kin = i => { const p = ring[i % N]; return IN / Math.hypot(p[0] - L0.x, p[1] - L0.z); };
    for (let i = 0; i < N; i++) {
      const m = A(i, 0), mid = [(m[0] + A(i + 1, 0)[0]) / 2, (m[2] + A(i + 1, 0)[2]) / 2];
      const crosses = (y0, y1) => [0, .5, 1].some(t => { const a = A(i, 0), b = A(i + 1, 0); return w.roadNear(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, y0, y1, 12); });
      w.W.add(mid[0], mid[1], g => {
        const c = { c: i % 2 ? [.72, .72, .69] : [.67, .67, .64] }, n = [mid[0] - L0.x, 0, mid[1] - L0.z], gy = groundAt(K(23.45));
        for (let y = base; y < TOP - 8; y += 4) { const last = y + 4 >= TOP - 8; if (!crosses(y, y + 4)) g.s.quadN(A(i, y), A(i + 1, y), A(i + 1, last ? H(i + 1) : y + 4), A(i, last ? H(i) : y + 4), n, c); }
        if (!crosses(gy, H(i))) g.s.beam(A(i, gy, 1.004), A(i, H(i) + .6, 1.004), .45, { c: [.5, .5, .48] });
        for (const y of [4, 14, 24]) if (!crosses(y - 1, y + 1)) g.s.beam(A(i, y, 1.005), A(i + 1, y, 1.005), .6, { c: [.24, .27, .28] });
        // 屋上：外周の園路と植栽が輪になる庭園。裏面（天井）も張る
        const band = (t0, t1, dy, o, ny = 1) => { const at = (j, t) => { const k = 1 + (kin(j) - 1) * t; return A(j, H(j) + dy, k); }; g.s.quadN(at(i, t0), at(i + 1, t0), at(i + 1, t1), at(i, t1), [0, ny, 0], o); };
        // R7 小10：競技場（白い周回路＋芝）に見えないよう、園路は細い褐色の砂利にして一部を途切れさせ、花壇・低木帯・芝を混ぜた庭園にする（形・大きさは不変）
        const bed = i % 7 === 3 ? [.78, .5, .62] : i % 5 === 1 ? [.86, .74, .3] : i % 4 === 0 ? [.3, .5, .26] : [.42, .6, .3];
        band(0, .2, 0, { c: bed, lay: L.GRASS }); if (i % 6 !== 2) band(.2, .27, .06, { c: [.58, .48, .38] }); band(.27, .5, 0, { c: i % 3 ? [.3, .5, .25] : [.5, .62, .3], lay: L.FOREST }); band(.5, .8, 0, { c: i % 2 ? [.36, .56, .3] : [.44, .6, .3], lay: L.GRASS }); if (i % 5 !== 0) band(.8, .88, .06, { c: [.58, .48, .38] }); band(.88, 1, 0, { c: [.28, .46, .24], lay: L.FOREST });
        band(0, 1, -1.2, { c: [.46, .46, .43] }, -1);
        g.s.beam(A(i, H(i) + .9), A(i + 1, H(i + 1) + .9), .7, { c: [.84, .84, .8] });
        // 中庭を囲む内壁と、中庭の床
        const ka = kin(i), kb = kin(i + 1), ia = y => A(i, y, ka), ib = y => A(i + 1, y, kb);
        for (let y = base; y < TOP - 8; y += 4) { const last = y + 4 >= TOP - 8; if (!w.roadNear(ia(0)[0], ia(0)[2], y, y + 4, 11)) g.s.quadN(ia(y), ib(y), ib(last ? H(i + 1) : y + 4), ia(last ? H(i) : y + 4), [-n[0], 0, -n[2]], { c: [.6, .6, .57] }); }
        g.s.tri([L0.x, gy + .3, L0.z], ia(gy + .3), ib(gy + .3), { c: [.44, .6, .34], lay: L.GRASS }, [0, 0], [0, 0], [0, 0], [L0.x, gy - 100, L0.z]);
        g.s.beam(A(i, H(i) + .7, ka), A(i + 1, H(i + 1) + .7, kb), .5, { c: [.84, .84, .8] });
        for (const [t, step] of [[.12, 2], [.34, 1], [.6, 2], [.7, 3]]) if (i % step === 0) { const k = 1 + (kin(i) - 1) * t, p = A(i, H(i), k); w.tree(g.s, t === .6 || (t === .34 && i % 3 === 0) ? 'sakura' : t === .34 && i % 5 === 1 ? 'pine' : 'green', p[0], p[1], p[2], t === .34 ? .6 + (i % 4) * .15 : .9, w.R); }
      });
    }
  }
  // 筒の周りの街区（空地にしない）。地面の高さは一番近い本線に合わせる
  if (w.loop) {
    const L0 = w.loop, near = [], G = rng(2351), decks = closedBranches(w).flatMap(([, pts]) => pts.map(([s, u]) => w.pos(s, u)));
    for (let s = K(22.4); s < K(26); s += 20) near.push([w.at(s), s]);
    const R1 = (L0.r + 17) * 1.19;
    for (let ring = 0; ring < 4; ring++) {
      const r = R1 + 12 + ring * 23, n = Math.floor(Math.PI * 2 * r / 23);
      for (let i = 0; i < n; i++) {
        const a = (i + (ring % 2) * .5) / n * Math.PI * 2, x = L0.x + Math.cos(a) * r, z = L0.z + Math.sin(a) * r, wd = 11 + G() * 6, h = 9 + G() * (ring ? 22 : 12), c = [[.9, .88, .82], [.76, .8, .84], [.8, .68, .6], [.93, .93, .9]][(G() * 4) | 0];
        let best = null, bd = 1e9; for (const [p, s] of near) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }
        const u = (x - w.at(best).x) * Math.cos(w.at(best).h) - (z - w.at(best).z) * Math.sin(w.at(best).h), y = surfaceY(w, best, bd * (u >= 0 ? 1 : -1));
        if (inRealSection(best)) continue; // 案2：実データ区間では汎用の街区ビルを置かない（G() は消費済み）
        if (wetAt(w, x, z, wd) || w.roadNear(x, z, -80, 120, wd + 12) || decks.some(p => Math.hypot(p[0] - x, p[2] - z) < wd + 8)) continue;
        w.W.add(x, z, g => g.s.box(x - wd / 2, y - 6, z - wd / 2, x + wd / 2, y + h, z + wd / 2, { c, side: { lay: h > 18 ? L.OFFICE2 : L.HOUSE, tw: h > 18 ? 5 : 3.5, th: h > 18 ? 12 : 2.9 } }));
      }
    }
  }
  place(K(23.15), gb => board(gb, 21, 11.2, 3.2, 6.6, 0, ohashi));
  if (!inRealSection(K(23.12))) place(K(23.12), gb => { for (const [x, z, h] of [[82, -40, 165], [96, -110, 118]]) { bx(gb, x, -9, z, 28, h, 28, [.8, .74, .66], 'MANSION'); bx(gb, x, h - 9, z, 20, 5, 20, [.55, .5, .45]); } }, true);
  // 大橋の筒の内側：山手トンネル入口からしばらくは打ち放しコンクリートの壁とリブ（C2へ下る周回路）
  const loop = w.greenSign(['大橋JCT', '40 急カーブ'], { bg: '#b8860b', scale: 1.4 });
  along(23.52, 24.4, 14, (g, s, e) => {
    for (const sd of [1, -1]) {
      face(g, s, e, sd * 10.34, 0, 6.1, { c: [.5, .49, .46] });
      g.s.beam(P(s, sd * 10.25, 0), P(s, sd * 10.25, 6), .22, { c: [.34, .34, .32] });
      for (let t = s; t < e; t += 7) g.det.beam(P(t, sd * 10.2, 1.2), P(t + 4, sd * 10.2, 2.2), .22, { c: [.95, .72, .08], mat: 8 });
    }
    g.s.beam(P(s, -10.3, 6.05), P(s, 10.3, 6.05), .2, { c: [.4, .4, .38] });
  });
  place(K(23.56), gb => board(gb, 8.5, 2.5, 4.9, 6.1, 0, loop));
}
