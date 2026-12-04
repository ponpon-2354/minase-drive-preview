// 首都高 両国JCT → 6号向島線（隅田川西岸）→ 箱崎JCT の固有地物。西行き基準：実形では隅田川は左（u>0）。
import { L } from './textures.js?v=0.9.13';
import { kit, K } from './shuto_kit.js?v=0.9.13';
import { arakawaBed } from './shuto_arakawa.js?v=0.9.13';

const RESERVED = [[7.7, 8.38, -1], [8.38, 8.55, -1], [8.38, 9.55, 1], [9.8, 10.4, -1]];
export const reservedRyogoku = (s, side) => RESERVED.some(([a, b, sd]) => sd === side && s >= K(a) - 25 && s < K(b) + 25);
// 隅田川の区間は、川面が見えるように右側の地面を川底まで下げる
export const riverBed = (s, u) => (Math.abs(u) > 10 && (arakawaBed(s) || (s > K(8.38) && s < K(8.55)))) || (u > 10 && s >= K(8.55) && s < K(9.52));

export function buildRyogoku(w) {
  const { place, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);

  // ───────── 隅田川：護岸・川面・対岸の隅田川テラスと街並み（左） ─────────
  along(8.55, 9.52, 20, (g, s, e) => {
    face(g, s, e, 13, -6, -1, { c: [.64, .62, .56], lay: L.ROCK });
    w.water(g, s, e, 13, 92, w.roadY(s) - 1.8);
    face(g, s, e, 92, -6, .2, { c: [.74, .72, .66], lay: L.ROCK });
    flat(g, s, e, 92, 104, .2, { c: [.42, .58, .32], lay: L.GRASS });
    flat(g, s, e, 104, 190, .2, { c: [.52, .52, .51], lay: L.ASPHALT });
  });
  // 8.46km：隅田川を東岸から西岸へ渡る（両側が水面）
  along(8.38, 8.55, 20, (g, s, e) => { for (const sd of [1, -1]) w.water(g, s, e, sd * 11, sd * 92, w.roadY(s) - 1.8); });
  for (let s = K(8.55), j = 0; s < K(9.45); s += 31, j++) place(s, gb => {
    const c = [[.84, .82, .76], [.7, .74, .78], [.8, .68, .6], [.9, .9, .9]][j % 4];
    bx(gb, 118 + (j % 3) * 9, 0, 0, 16, 12 + (j * 7) % 22, 22, c, 'OFFICE2');
    tree(gb, 97, .2, 8, 1.1);
  });
  // 川を渡る橋（本線から横に見る）。sd=1 左、-1 右
  const span = (gb, col, sd) => { gb.box(sd > 0 ? 13 : -92, .2, -6, sd > 0 ? 92 : -13, 1.4, 6, { c: col, bottom: true }); for (const x of [34, 71]) bx(gb, sd * x, -6, 0, 4, 5.1, 14, [.66, .64, .58]); };
  const nameplate = (km, name, bg, sd) => { const lay = w.greenSign([name], { bg, scale: 2.4 }); place(K(km) - 6, gb => { bx(gb, sd * 11.6, 0, 0, .3, 3.2, .3, [.6, .62, .62]); board(gb, sd > 0 ? 17 : -11.2, sd > 0 ? 11.2 : -17, 2.2, 3.9, 0, lay); }); };
  // 両国橋（渡る手前の右手＝北）：桁橋と橙色の球形親柱
  place(K(8.36), gb => { const c = [.78, .8, .74]; span(gb, c, -1); for (let x = -90; x <= -14; x += 9.5) for (const z of [-6, 6]) { bx(gb, x, 1.4, z, .35, 2.2, .35, [.3, .4, .36]); bx(gb, x, 3.6, z, 1.1, 1.1, 1.1, [1, .62, .2]); } });
  // 新大橋（左）：橙黄色の主塔1本の斜張橋
  place(K(8.98), gb => { const c = [.95, .6, .14]; span(gb, [.72, .72, .7], 1); for (const z of [-5.5, 5.5]) { bx(gb, 52, -5, z, 2.2, 31, 1.4, c); for (let k = 1; k <= 4; k++) for (const d of [-1, 1]) gb.beam([52, 12 + k * 3.2, z], [52 + d * k * 8.6, .6, z], .22, c); } gb.box(50.8, 22, -5.5, 53.2, 23.4, 5.5, { c, bottom: true }); }, true);
  // 清洲橋（左）：青い自碇式吊橋
  place(K(9.38), gb => {
    const c = [.16, .46, .8]; span(gb, c, 1);
    for (const z of [-6, 6]) {
      for (const x of [34, 71]) bx(gb, x, -3, z, 2.4, 21, 1.6, c);
      const pts = [[13, .8], [34, 18], [43, 8.5], [52.5, 5], [62, 8.5], [71, 18], [92, .8]];
      for (let i = 0; i < pts.length - 1; i++) { gb.beam([pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], .55, { c }); if (i > 0) gb.beam([pts[i][0], pts[i][1], z], [pts[i][0], .5, z], .14, { c }); }
    }
    for (const x of [34, 71]) gb.box(x - 1, 15, -6, x + 1, 16.4, 6, { c, bottom: true });
  }, true);
  nameplate(8.36, '両国橋', '#2f4f46', -1); nameplate(8.98, '新大橋', '#8a4a10', 1); nameplate(9.38, '清洲橋', '#14508a', 1);

  // ───────── 両国：国技館（緑の方形大屋根）と江戸東京博物館 ─────────
  const kokugi = w.greenSign(['両国国技館'], { bg: '#4a1f1a', scale: 2.4 });
  place(K(8.03), gb => {
    const x = -50, y = -4, h = 15, a = 30, wall = [.86, .83, .74], roof = { c: [.2, .5, .4] };
    bx(gb, x, y, 0, 52, h, 52, wall); bx(gb, x, y + h - 1.6, 0, 54, 1.6, 54, [.6, .22, .16]);
    const top = [x, y + h + 17, 0], c = [[x - a, y + h, -a], [x + a, y + h, -a], [x + a, y + h, a], [x - a, y + h, a]];
    for (let i = 0; i < 4; i++) { gb.tri(c[i], c[(i + 1) % 4], top, roof, [0, 0], [0, 0], [0, 0], [x, y, 0]); gb.beam(c[i], top, .6, { c: [.12, .32, .27] }); }
    bx(gb, x, y + h + 16, 0, 5, 3, 5, [.2, .5, .4]); bx(gb, x, y + h + 19, 0, 2, 3, 2, [.9, .74, .25]);
    sideBoard(gb, x + 26.2, -13, 13, y + 6, y + 11.5, kokugi);
  }, true);
  place(K(7.8), gb => { const x = -62; for (const dx of [-9, 9]) for (const dz of [-12, 12]) bx(gb, x + dx, -9, dz, 5, 22, 5, [.74, .73, .7]); bx(gb, x, 13, 0, 40, 6, 60, [.84, .84, .82]); bx(gb, x, 19, 0, 46, 8, 66, [.78, .79, .78]); bx(gb, x, 27, 0, 30, 4, 50, [.66, .68, .7]); }, true);

  // ───────── 東京スカイツリー：7号の前方右。近づくほど大きく（段階配置） ─────────
  for (const [km, u, h] of [[2.4, -150, 100], [4.2, -135, 145], [6.0, -120, 195], [7.75, -108, 255]]) place(K(km), gb => {
    const x = u, y = -9, body = { c: [.8, .87, .95] }, rim = { c: [.55, .65, .8] };
    for (let k = 0; k < 10; k++) { const t = k / 10; gb.cyl(x, y + h * t * .8, 0, h * (.062 - .036 * t), h * .081, k < 4 ? 6 : 10, k % 2 ? body : { c: [.72, .8, .9] }, false); }
    for (const [t, r] of [[.55, .075], [.71, .052]]) { gb.cyl(x, y + h * t, 0, h * r, h * .028, 12, rim); gb.cyl(x, y + h * (t + .028), 0, h * r * .8, h * .018, 12, body); }
    gb.cyl(x, y + h * .8, 0, h * .014, h * .13, 8, rim); gb.cyl(x, y + h * .93, 0, h * .006, h * .09, 6, body);
  }, true);

  // ───────── 箱崎：T-CAT、頭上に重なるJCTのデッキ、左のロータリー ─────────
  const tcat = w.greenSign(['T-CAT', '箱崎'], { bg: '#10406b', scale: 1.8 });
  place(K(9.7), gb => sideBoard(gb, -18.8, -8, 8, 1.5, 8, tcat));
  // 本線に沿ってかぶさる上層デッキ（天井）。橋脚は路端の外
  along(9.98, 10.28, 18, (g, s, e) => {
    g.s.quadN(P(s, -12, 7.4), P(s, 12, 7.4), P(e, 12, 7.4), P(e, -12, 7.4), [0, -1, 0], { c: [.46, .47, .46] });
    for (const u of [-12, 12]) { g.s.beam(P(s, u, 7.8), P(e, u, 7.8), .55, { c: [.62, .63, .6] }); g.s.beam(P(s, u, 7.15), P(e, u, 7.15), .22, { c: [.28, .5, .38] }); }
    for (const u of [-5, 5]) g.det.beam(P(s + 3, u, 7.25), P(s + 8, u, 7.25), .14, { c: [1, .86, .56], mat: 8 });
  });
  for (let s = K(9.99), j = 0; s < K(10.28); s += 52, j++) place(s, gb => { for (const x of [-13.6, 13.6]) bx(gb, x, -9, 0, 3.2, 16.6, 3.6, [.67, .67, .64]); gb.box(-15.2, 6.2, -1.6, 15.2, 7.4, 1.6, { c: [.6, .61, .59], bottom: true }); });
  // 箱崎ロータリー：右（実形の出口は右側）の下層を回る円形の一方通行路
  place(K(10.02), gb => {
    const cx = -70, y = -2.5;
    for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16, at = (t, r, dy) => [cx + Math.sin(t) * r, y + dy, Math.cos(t) * r];
      gb.quadN(at(a, 19, 0), at(a, 29, 0), at(b, 29, 0), at(b, 19, 0), [0, 1, 0], { c: [.34, .35, .36], lay: L.ASPHALT });
      for (const r of [19, 29]) gb.beam(at(a, r, .6), at(b, r, .6), .55, { c: [.76, .76, .73] });
      if (i % 4 === 0) { const p = at(a, 24, -.2); bx(gb, p[0], -9, p[2], 1.6, 6.3, 1.6, [.66, .66, .64]); } }
    bx(gb, cx, -9, 0, 3, 26, 3, [.66, .66, .64]);
  });
}
