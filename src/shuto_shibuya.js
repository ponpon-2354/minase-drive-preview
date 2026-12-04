// 首都高 3号渋谷線：谷町JCT → 六本木ヒルズ → 青山 → 渋谷の谷 → 大橋JCT。西向きなので左（u>0）が南。
import { L } from './textures.js?v=0.9.14';
import { rng } from './math.js?v=0.9.14';
import { kit, K } from './shuto_kit.js?v=0.9.14';

const RESERVED = [[19.15, 20.35, 0], [20.65, 21.25, 0], [21.45, 22.65, 0], [22.95, 23.55, 1]];
export const reservedShibuya = (s, side) => RESERVED.some(([a, b, sd]) => (!sd || sd === side) && s >= K(a) - 25 && s < K(b) + 25);
// 青山トンネル付近は路面が地表に下りる／青山霊園は路面に近い高台
export const aoyamaGround = (s, u) => Math.abs(u) > 10.4 && ((s > K(20.68) && s < K(21.2)) ? -.6 : (u < 0 && s > K(19.55) && s < K(20.4)) ? -2.4 : null);

export function buildShibuya(w) {
  const { place, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);
  const R = rng(3303);

  // ───────── 青山霊園（右の高台に墓石の列と桜・松の木立） ─────────
  for (let s = K(19.57), j = 0; s < K(20.38); s += 13, j++) place(s, gb => {
    for (let u = 17; u < 62; u += 5.5) if ((u + j) % 4 > .6) { bx(gb, -u, -2.4, 0, 1.6, .5, 2.2, [.62, .62, .6]); bx(gb, -u, -1.9, 0, .8, 1.6 + (j % 3) * .35, 1, [.8, .8, .78]); }
    tree(gb, -(15 + (j * 17) % 50), -2.4, 5, 1.1 + (j % 3) * .25);
    tree(gb, -(66 + (j % 4) * 8), -2.4, 0, 1.7);
  });

  // ───────── 六本木ヒルズ森タワー：角の丸い太い超高層と、けやき坂側の低層棟 ─────────
  const roppongi = w.greenSign(['六本木ヒルズ'], { bg: '#222a33', scale: 2.4 });
  place(K(19.45), gb => {
    const x = 58, y = -9, glass = { c: [.55, .68, .74], lay: L.OFFICE };
    bx(gb, x, y, 0, 46, 16, 64, [.84, .76, .62], 'OFFICE2');
    gb.cyl(x, y + 16, 0, 23, 150, 16, { c: [.62, .75, .82], lay: L.OFFICE2 }, false);
    for (const [dx, dz] of [[-21, 0], [21, 0], [0, -21], [0, 21]]) bx(gb, x + dx, y + 16, dz, dx ? 7 : 22, 154, dz ? 7 : 22, glass.c, 'OFFICE');
    for (let yy = 36; yy < 166; yy += 22) gb.cyl(x, y + yy, 0, 23.6, 1.1, 16, { c: [.86, .88, .88] }, false);
    gb.cyl(x, y + 166, 0, 26, 7, 16, { c: [.42, .52, .6] }); gb.cyl(x, y + 173, 0, 21, 6, 16, { c: [.8, .84, .86] });
    sideBoard(gb, 34.9, -17, 17, 1, 6, roppongi);
  }, true);
  place(K(19.62), gb => { for (const [x, z, h] of [[62, 30, 74], [88, -10, 66]]) bx(gb, x, -9, z, 18, h, 22, [.7, .6, .5], 'MANSION'); }, true);

  // ───────── 青山トンネル前後：右の高台に青山学院（赤レンガと時計塔）、左は低層と緑 ─────────
  for (const [km, h] of [[20.72, 11], [20.82, 13]]) place(K(km), gb => { bx(gb, -34, -.6, 0, 20, h, 40, [.66, .32, .24], 'OFFICE2'); gb.gable(-44, -20, -24, 20, h - .6, 4, { c: [.34, .38, .42], lay: L.KAWARA, tw: 2, gc: [.66, .32, .24] }); });
  place(K(20.76), gb => { bx(gb, -30, -.6, 26, 7, 26, 7, [.72, .38, .28]); gb.gable(-34, 22, -26, 30, 25.4, 6, { c: [.3, .46, .4], tw: 2, gc: [.72, .38, .28] }); bx(gb, -30, 18, 22.4, 4, 4, .2, [.95, .94, .88]); }, true);
  const aogaku = w.greenSign(['青山学院'], { bg: '#134a30', scale: 2.4 });
  place(K(20.8), gb => { bx(gb, -11.6, 0, 0, .3, 2.6, .3, [.6, .62, .62]); board(gb, -11.2, -18, 2.4, 4.4, 0, aogaku); });
  for (let s = K(20.68), j = 0; s < K(21.2); s += 12, j++) place(s, gb => { tree(gb, -(15 + (j % 2) * 4), -.6, 0, 1.2); tree(gb, 15 + (j % 3) * 4, -.6, 4, 1.1); tree(gb, 36 + (j % 4) * 6, -.6, 0, 1.5); });

  // ───────── 渋谷の谷：駅前の超高層と、壁の上を埋める看板 ─────────
  const ads = [['SHIBUYA 109', '#c2185b'], ['TSUTAYA', '#1b3c8c'], ['西武', '#14508a'], ['東急', '#b3261e'], ['MAGNET', '#222222'], ['渋谷駅', '#0b6b3a'], ['QFRONT', '#006a86'], ['道玄坂', '#7a2bb8']].map(([n, bg]) => w.greenSign([n], { bg, scale: 2.2 }));
  const cols = [[.88, .86, .82], [.66, .72, .78], [.78, .6, .5], [.92, .92, .93], [.55, .58, .62]];
  let j = 0;
  for (let s = K(21.48); s < K(22.62); s += 27, j++) for (const sd of [1, -1]) {
    const n = j * 2 + (sd > 0 ? 1 : 0), h = 20 + (n * 11) % 24, wd = 11 + n % 4, x = sd * (14.5 + wd / 2);
    place(s, gb => {
      bx(gb, x, -9, 0, wd, h, 22, cols[(n * 3) % 5], n % 3 ? 'OFFICE2' : 'OFFICE');
      const lay = ads[n % ads.length], top = h - 9;
      // 進行方向を向いた面と、道路を向いた面の両方に看板
      if (n % 2 === 0) board(gb, x + wd / 2 - .5, x - wd / 2 + .5, Math.max(2, top - 8), top - 1, -11.1, lay);
      if (n % 3 !== 2) sideBoard(gb, x - sd * (wd / 2 + .05), -7, 7, 2.2, 7.5, ads[(n + 3) % ads.length]);
      if (n % 5 === 0) bx(gb, x, top, 0, wd * .8, 5, 1, [.92, .24, .2]);
    });
  }
  // 渋谷ヒカリエ（右・手前）、スクランブルスクエア（右・駅直上）、セルリアンタワー（左）
  const sky = w.greenSign(['SHIBUYA', 'SCRAMBLE SQ.'], { bg: '#1c2a36', scale: 1.4 });
  place(K(21.81), gb => { for (const [y, wd, h, c] of [[-9, 30, 36, [.82, .8, .76]], [27, 26, 24, [.5, .6, .68]], [51, 28, 20, [.86, .82, .72]], [71, 22, 56, [.62, .72, .8]]]) bx(gb, -56, y, 0, wd, h, wd, c, 'OFFICE'); }, true);
  place(K(22.05), gb => { bx(gb, -52, -9, 0, 34, 192, 40, [.7, .83, .9], 'OFFICE'); bx(gb, -52, 183, 0, 35, 3, 41, [.92, .94, .95]); for (const dz of [-20.2, 20.2]) bx(gb, -35.2, -9, dz, .8, 195, .8, [.93, .95, .96]); sideBoard(gb, -34.8, -15, 15, 20, 31, sky); }, true);
  place(K(22.42), gb => { bx(gb, 55, -9, 0, 30, 150, 30, [.76, .72, .66], 'OFFICE2'); bx(gb, 55, 141, 0, 24, 6, 24, [.55, .52, .48]); }, true);
  // 渋谷駅の歩道橋と線路（本線は谷をまたぐ）
  along(21.95, 22.06, 20, (g, s, e) => { for (const sd of [1, -1]) flat(g, s, e, sd * 11, sd * 14, -4, { c: [.5, .48, .44] }); });
  place(K(22.0), gb => { gb.box(-80, -7, -7, 80, -5.6, 7, { c: [.46, .44, .4], bottom: true }); for (const x of [-44, 24]) for (let c = 0; c < 3; c++) { gb.box(x + c * 9, -5.6, -1.6, x + c * 9 + 8.6, -2.4, 1.6, { c: [.8, .82, .82] }); gb.box(x + c * 9, -4.6, -1.65, x + c * 9 + 8.6, -4, 1.65, { c: [.5, .76, .2] }); } });

  // ───────── 大橋JCT：本線が中で周回する巨大なコンクリートの円筒（目黒天空庭園が屋上） ─────────
  const ohashi = w.greenSign(['大橋JCT', '目黒天空庭園'], { bg: '#3d4a42', scale: 1.5 });
  // 外壁は角の丸い方形（超楕円）で閉じ、本線が抜ける高さだけを開ける
  { const L0 = w.loop, N = 72, R0 = L0.r + 17, TOP = 26, H = i => TOP + 7 * Math.sin(i / N * Math.PI * 2), base = -42, rot = w.at(K(23.45)).h;
    const A = (t, rr, y) => { const k = rr / Math.pow(Math.cos(t + rot) ** 4 + Math.sin(t + rot) ** 4, .25); return [L0.x + Math.cos(t) * k, y, L0.z + Math.sin(t) * k]; };
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, m = A((a + b) / 2, R0, 0);
      const crosses = (y0, y1) => [a, (a + b) / 2, b].some(t => { const p = A(t, R0, 0); return w.roadNear(p[0], p[2], y0, y1, 12); });
      w.W.add(m[0], m[2], g => {
        const c = { c: i % 2 ? [.72, .72, .69] : [.67, .67, .64] }, n = [Math.cos(a), 0, Math.sin(a)];
        for (let y = base; y < TOP - 7; y += 4) { const top = y + 4 >= TOP - 7; if (!crosses(y, y + 4)) g.s.quadN(A(a, R0, y), A(b, R0, y), A(b, R0, top ? H(i + 1) : y + 4), A(a, R0, top ? H(i) : y + 4), n, c); }
        if (!crosses(-9, TOP + 8)) g.s.beam(A(a, R0 + .3, -9), A(a, R0 + .3, H(i) + 1), .45, { c: [.5, .5, .48] });
        for (const y of [-4, 4, 12]) if (!crosses(y - 1, y + 1)) g.s.beam(A(a, R0 + .35, y), A(b, R0 + .35, y), .6, { c: [.24, .27, .28] });
        g.s.quadN(A(a, R0, H(i)), A(b, R0, H(i + 1)), A(b, R0 - 14, H(i + 1)), A(a, R0 - 14, H(i)), [0, 1, 0], { c: [.38, .58, .3], lay: L.GRASS });
        g.s.beam(A(a, R0, H(i) + .8), A(b, R0, H(i + 1) + .8), .7, { c: [.84, .84, .8] });
        if (i % 3 === 0) { const p = A(a, R0 - 7, H(i)); if (!w.roadNear(p[0], p[2], p[1], p[1] + 7, 13)) w.tree(g.s, 'green', p[0], p[1], p[2], 1.1, w.R); }
      });
    }
  }
  place(K(23.15), gb => board(gb, 21, 11.2, 3.2, 6.6, 0, ohashi));
  place(K(23.12), gb => { for (const [x, z, h] of [[82, -40, 165], [96, -110, 118]]) { bx(gb, x, -9, z, 28, h, 28, [.8, .74, .66], 'MANSION'); bx(gb, x, h - 9, z, 20, 5, 20, [.55, .5, .45]); } }, true);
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
