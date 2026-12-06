// 首都高の固有地物を置くための共通ヘルパー。
// 座標は「路線に沿ったローカル系」：x=u（正が西行きの左）, y=路面からの高さ, z=進行方向。
// 車道（|x|<10.75）の路面〜高さ5mには何も置かない（work-shots/tests/intrude.mjs で検査）。
import { L } from './textures.js?v=0.9.15';
import { groundAt } from './shuto_ground.js?v=0.9.15';

export const K = km => km * 60000 / 41.3; // 実キロ程(cum km) → ゲーム内 s

export function kit(w) {
  // 路線の向きに合わせた局所座標で組み立てる。base=原点の高さ。
  // 局所 y=-9（橋脚や建物の「足元」の書き方）の頂点は、実際の地面の少し下へ置き直す
  const frame = (s, base, fn, far) => w.add(s, g => {
    const a = w.at(s), y = base ?? a.y, n0 = g.s.a.length, d0 = g.det.a.length, foot = groundAt(s) - 2.5;
    for (const b of [g.s, g.det]) b.setXf(a.x, y, a.z, a.h);
    fn(g.s, g.det);
    for (const b of [g.s, g.det]) b.clearXf();
    for (const [v, from] of [[g.s.a, n0], [g.det.a, d0]]) for (let i = from + 1; i < v.length; i += 13) { const ly = v[i] - y; if (ly <= -8.9 && ly >= -10.6) v[i] = foot; }
    if (far) { const v = g.s.a; for (let i = n0 + 11; i < v.length; i += 13) if (v[i] < 100) v[i] += 100; } // 霧に沈みにくい目印
  });
  const place = (s, fn, far = false) => frame(s, null, fn, far); // 本線に付く物：y=路面から
  // place と同じ座標だが、y=-9 付近の置き直しをしない（地表の舗装など、書いた高さのまま置く物。置き直すと地面に埋まる）
  const exact = (s, fn) => w.add(s, g => { const a = w.at(s); g.s.setXf(a.x, a.y, a.z, a.h); fn(g.s); g.s.clearXf(); });
  const land = (s, fn, far = false, off = 9) => frame(s, groundAt(s) + off, fn, far); // 地面に立つ物：y=-off が地面
  // 路線に沿う帯（カーブに追従）
  const along = (km0, km1, step, fn) => { for (let s = K(km0); s < K(km1) - .5; s += step) { const e = Math.min(K(km1), s + step); w.add(s, g => fn(g, s, e)); } };
  const P = (s, u, y) => w.pos(s, u, y);
  const flat = (g, s, e, u0, u1, y, o) => g.s.quadN(P(s, u0, y), P(s, u1, y), P(e, u1, y), P(e, u0, y), [0, 1, 0], o);
  const face = (g, s, e, u, y0, y1, o) => { const n = P(s, u > 0 ? -1 : 1, 0), c = P(s, 0, 0); g.s.quadN(P(s, u, y0), P(e, u, y0), P(e, u, y1), P(s, u, y1), [n[0] - c[0], 0, n[2] - c[2]], o); };
  const bx = (gb, x, y0, z, wd, h, dp, c, win) => { if (!win && wd >= 6 && dp >= 6 && h >= 8 && y0 < -4) win = h > 24 ? 'OFFICE2' : 'MANSION'; /* R6：無地の大きな壁面に窓を付ける */ return gb.box(x - wd / 2, y0, z - dp / 2, x + wd / 2, y0 + h, z + dp / 2, win ? { c, side: { lay: L[win], tw: 5, th: win === 'OFFICE' ? 12 : 7 } } : { c }); };
  // 進行方向から読める文字板（xl>xr：左端から右端）
  const board = (gb, xl, xr, y0, y1, z, lay) => { gb.panel(xl, z, xr, z, y0, y1, .06, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay }); gb.panel(xl, z, xr, z, y0, y1, 0, [0, 0, 1], { c: [.45, .47, .48] }); }; // 裏は灰色（東行きから鏡文字が見えないように）
  // 道路側を向いた壁面の文字板
  const sideBoard = (gb, x, z0, z1, y0, y1, lay) => x > 0 ? gb.panel(x, z0, x, z1, y0, y1, .08, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay }) : gb.panel(x, z1, x, z0, y0, y1, .08, [1, 0, 0], { c: [1, 1, 1], mat: 16, lay });
  const tree = (gb, x, y, z, sc) => w.tree(gb, 'green', x, y, z, sc, w.R);
  // 地面基準の帯：y=0 が地面
  const G = (s, u, y) => { const p = w.pos(s, u); return [p[0], groundAt(s) + y, p[2]]; };
  const gflat = (g, s, e, u0, u1, y, o) => g.s.quadN(G(s, u0, y), G(s, u1, y), G(e, u1, y), G(e, u0, y), [0, 1, 0], o);
  const gface = (g, s, e, u, y0, y1, o) => { const n = w.pos(s, u > 0 ? -1 : 1), c = w.pos(s, 0); g.s.quadN(G(s, u, y0), G(e, u, y0), G(e, u, y1), G(s, u, y1), [n[0] - c[0], 0, n[2] - c[2]], o); };
  // 分岐・合流ランプ（路端の外だけ。|u| の中心は14.5以上にする）
  const ramp = (km0, km1, side, u0, u1, y0, y1) => along(km0, km1, 12, (g, s, e) => {
    const t = x => (x - K(km0)) / (K(km1) - K(km0)), U = x => side * (u0 + (u1 - u0) * t(x)), Y = x => y0 + (y1 - y0) * t(x);
    const q = (x, du, dy) => P(x, U(x) + du, Y(x) + dy);
    g.s.quadN(q(s, -3, 0), q(s, 3, 0), q(e, 3, 0), q(e, -3, 0), [0, 1, 0], { c: [.36, .37, .38], lay: L.ASPHALT });
    g.s.quadN(q(s, -3, -1.1), q(s, 3, -1.1), q(e, 3, -1.1), q(e, -3, -1.1), [0, -1, 0], { c: [.55, .57, .56] });
    for (const du of [-3, 3]) { g.s.beam(q(s, du, .45), q(e, du, .45), .45, { c: [.74, .74, .71] }); g.s.beam(q(s, du, -.75), q(e, du, -.75), .35, { c: [.33, .5, .42] }); }
    if (Math.round((s - K(km0)) / 12) % 3 === 1) { const p = q(s, 0, -1.1), gy = groundAt(s) - 1; g.s.box(p[0] - .7, gy, p[2] - .7, p[0] + .7, p[1], p[2] + .7, { c: [.66, .66, .65] }); }
  });
  // 頭上を横切る高架（橋脚は路端の外）
  const overpass = (km, y, depth) => { place(K(km), gb => {
    for (const x of [-14.5, 14.5]) bx(gb, x, -9, 0, 2.6, y + 9, 3, [.68, .68, .66]);
    const x1 = 34 + (y + 1.6 - (groundAt(K(km)) - w.roadY(K(km)) + .3)) * 6, y1 = groundAt(K(km)) - w.roadY(K(km)) + .3;
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) { const t = k / 4, x = sd * (34 + (x1 - 34) * t), top = y + 1.6 + (y1 - y - 1.6) * t - 1.2; if (top > y1 + 1) bx(gb, x, -9, 0, 1.8, top + 9, Math.min(3, depth), [.68, .68, .66]); }
  }); exact(K(km), gb => {
    const gl = groundAt(K(km)) - w.roadY(K(km));
    gb.box(-34, y, -depth / 2, 34, y + 1.6, depth / 2, { c: [.62, .63, .62], bottom: true });
    gb.box(-34, y + 1.6, -depth / 2, 34, y + 2.7, -depth / 2 + .4, { c: [.76, .76, .73] });
    gb.box(-34, y + .1, -depth / 2 - .12, 34, y + .5, -depth / 2, { c: [.26, .45, .36] });
    // 両側は取り付け坂で地面の道路まで下ろす（本線の幅だけの板にしない）
    const y1 = gl + .3, x1 = 34 + (y + 1.6 - y1) * 6, h = depth / 2, road = { c: [.36, .37, .38], lay: L.ASPHALT };
    for (const sd of [1, -1]) {
      const a = [sd * 34, y + 1.6], b = [sd * x1, y1];
      gb.quadN([a[0], a[1], -h], [a[0], a[1], h], [b[0], b[1], h], [b[0], b[1], -h], [0, 1, 0], road);
      gb.quadN([a[0], a[1] - 1.2, -h], [a[0], a[1] - 1.2, h], [b[0], b[1] - 1.2, h], [b[0], b[1] - 1.2, -h], [0, -1, 0], { c: [.55, .57, .56] });
      for (const z of [-h, h]) gb.beam([a[0], a[1] + .4, z], [b[0], b[1] + .4, z], .5, { c: [.76, .76, .73] });
    }
  }); };

  return { place, exact, land, along, G, gflat, gface, P, flat, face, bx, board, sideBoard, tree, ramp, overpass };
}
