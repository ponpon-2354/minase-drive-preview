// 首都高 7号小松川線：荒川大橋（斜張橋）→ 住宅密集地と竪川 → 小松川JCT → 錦糸町。西向きなので右（u<0）が北。
import { L } from './textures.js?v=0.9.14';
import { rng } from './math.js?v=0.9.14';
import { kit, K } from './shuto_kit.js?v=0.9.14';
import { plazaEdge } from './shuto_toll.js?v=0.9.14';

export const reservedArakawa = s => s < K(8.0) + 25;
// 荒川の上は両側の地面を川底まで下げ、透ける高欄にして川面と河川敷を見せる
export const arakawaBed = s => s > K(.17) && s < K(.78);

export function buildArakawa(w) {
  const { place, along, P, flat, face, bx, board, tree, ramp, overpass } = kit(w);

  // ───────── 荒川：河川敷のグラウンドと堤防、広い川面 ─────────
  along(.17, .78, 20, (g, s, e) => {
    const km = s * 41.3 / 60000, wet = km > .27 && km < .68;
    for (const sd of [1, -1]) {
      if (wet) w.water(g, s, e, sd * 0, sd * 190, w.roadY(s) - 2.6);
      else { flat(g, s, e, sd * 10.8, sd * 190, -2.2, { c: [.46, .64, .3], lay: L.GRASS }); if (Math.floor(s / 20) % 4 === 0) flat(g, s, e, sd * 24, sd * 70, -2.15, { c: [.76, .62, .44], lay: L.FIELD }); }
    }
  });
  for (const km of [.17, .78]) place(K(km), gb => { for (const sd of [1, -1]) gb.box(sd > 0 ? 12 : -190, -9, -7, sd > 0 ? 190 : -12, -.4, 7, { c: [.4, .56, .28], lay: L.GRASS }); });
  // 荒川大橋の斜張橋（写真で確定）：中央径間160m（ゲーム内約232）の両端に、中央分離帯の白い垂直単柱が2基。
  // 1面吊り：各塔から前後両側へ2本ずつ。車道の上には何も張り出さない。
  const PYLONS = [.39, .55], H = 56, white = { c: [.93, .94, .95] };
  for (const km of PYLONS) {
    place(K(km), gb => {
      gb.box(-.36, -2, -1.1, .36, H, 1.1, white);
      gb.box(-.4, H, -1.2, .4, H + 1, 1.2, { c: [.8, .82, .84] });
      bx(gb, 0, -9, 0, 14, 7.4, 6, [.66, .66, .63]);
    }, true);
    w.add(K(km), g => {
      const n0 = g.s.a.length;
      for (const d of [-1, 1]) for (const [len, top] of [[52, H - 14], [100, H - 3]]) {
        const a = P(K(km) + d, 0, top), b = P(K(km) + d * (1 + len), 0, .8), at = t => { const p = P(K(km) + d * (1 + len * t), 0, 0), q = t * t * t; return a.map((v, i) => { const c = v + (b[i] - v) * t; return i === 1 ? c : c + (p[i] - c) * q; }); }; // 上は直線、桁に近い所は分離帯に沿わせる
        for (let n = 0; n < 8; n++) g.s.beam(at(n / 8), at((n + 1) / 8), .26, white);
        const p = at(1); g.s.box(p[0] - .3, p[1] - .8, p[2] - .3, p[0] + .3, p[1] + .3, p[2] + .3, { c: [.7, .72, .74] });
      }
      const v = g.s.a; for (let i = n0 + 11; i < v.length; i += 13) if (v[i] < 100) v[i] += 100;
    });
  }
  const arakawa = w.greenSign(['荒川', 'Arakawa Riv.'], { bg: '#1d5a8a', scale: 1.5 });
  place(K(.24), gb => { bx(gb, 11.3, 0, 0, .3, 4.4, .3, [.6, .62, .62]); board(gb, 15, 10.9, 2.4, 5.4, 0, arakawa); });
  // 下流側（左）に並ぶ船堀橋と、その先のタワーホール船堀
  along(.2, .75, 20, (g, s, e) => { g.s.beam(P(s, 72, -.4), P(e, 72, -.4), 1.5, { c: [.46, .66, .6] }); if (Math.floor(s / 20) % 5 === 0) { const p = P(s, 72, -1.5); g.s.box(p[0] - 1.2, p[1] - 7, p[2] - 1.2, p[0] + 1.2, p[1], p[2] + 1.2, { c: [.7, .7, .68] }); } });
  place(K(.92), gb => { bx(gb, 105, -9, 0, 9, 92, 9, [.9, .88, .82], 'OFFICE2'); bx(gb, 105, 83, 0, 18, 11, 18, [.7, .82, .88], 'OFFICE'); bx(gb, 105, 94, 0, 12, 3, 12, [.82, .82, .8]); }, true);
  place(K(1.0), gb => { for (let k = 0; k < 8; k++) gb.cyl(-175, -9 + k * 8.4, 0, 5.2 - k * .45, 8.4, 8, { c: k % 2 ? [.8, .87, .95] : [.72, .8, .9] }, false); gb.cyl(-175, 37, 0, 6.5, 2.8, 12, { c: [.55, .65, .8] }); gb.cyl(-175, 58, 0, .6, 18, 6, { c: [.55, .65, .8] }); }, true);

  // ───────── 下町の住宅密集：瓦と陸屋根の2〜3階、ところどころにマンションと町工場 ─────────
  const R = rng(7077), walls = [[.9, .87, .8], [.82, .84, .84], [.93, .92, .89], [.78, .68, .58], [.72, .76, .8]], roofs = [[.28, .32, .4], [.52, .24, .18], [.22, .34, .3], [.36, .36, .38], [.44, .3, .22]];
  for (let s = 20; s < K(8.0); s += 11) {
    if (s > K(.14) && s < K(.84)) continue;
    for (const sd of [1, -1]) for (const [u0, base] of [[14.5, -4], [27, -4.5], [41, -5]]) {
      if (sd < 0 && s > K(5.65) && s < K(6.2) && u0 > 20) continue; // 錦糸町の駅前ビル群の足元
      if (u0 < 20 && (plazaEdge(s, sd) > 11 || s < K(.19))) continue; // 料金所広場・一之江の坂
      if (sd > 0 && s > K(1.45) && s < K(1.66) && u0 > 20) continue;
      const x = sd * (u0 + 4 + R() * 3), wd = 7 + R() * 3.5, dp = 7 + R() * 3, h = 5 + R() * 3, c = walls[(R() * 5) | 0], rc = roofs[(R() * 5) | 0], pick = R();
      place(s + R() * 3, gb => {
        if (pick < .06) { bx(gb, x, -9, 0, wd + 2, 17 + h, dp + 2, c, 'MANSION'); bx(gb, x, 8 + h, 0, 3, 2, 3, [.6, .6, .6]); }
        else if (pick < .13) { bx(gb, x, -9, 0, wd + 4, 9 + h * .4, dp + 3, [.74, .77, .78]); gb.gable(x - wd / 2 - 2, -dp / 2 - 1.5, x + wd / 2 + 2, dp / 2 + 1.5, h * .4, 1.6, { c: [.4, .55, .66], lay: L.METAL, tw: 2, gc: [.74, .77, .78] }); }
        else { gb.box(x - wd / 2, -9, -dp / 2, x + wd / 2, base + h, dp / 2, { c, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } }); gb.gable(x - wd / 2, -dp / 2, x + wd / 2, dp / 2, base + h, 2.2, { c: rc, lay: L.KAWARA, tw: 2, gc: c }); }
      });
    }
  }
  // 竪川：高架の左右に細い水面（小松川より西）
  along(2.5, 8.0, 40, (g, s, e) => w.water(g, s, e, -7, -15, w.roadY(s) - 7.6)); // 実形では竪川は中心線のやや右下

  // 小松川JCT：中央環状線(C2)のランプが頭上と左右を横切る
  // 実形(OSM)で本線の上を越えるのは 1.98km の C2 本線。ランプの上下は shuto_branches.js
  overpass(1.98, 7, 16); overpass(2.01, 12.5, 7);
  // 錦糸町：右手の駅前ビル群
  const names = [['PARCO', '#222222'], ['丸井', '#a11d2b'], ['アルカキット', '#1d5a8a'], ['ロッテシティ', '#7a1f1f']].map(([n, bg]) => w.greenSign([n], { bg, scale: 2 }));
  [[5.7, -38, 30], [5.82, -52, 46], [5.95, -34, 26], [6.08, -48, 38]].forEach(([km, x, h], i) => place(K(km), gb => {
    bx(gb, x, -9, 0, 22, h + 9, 36, [[.88, .86, .82], [.7, .76, .82], [.84, .72, .66], [.9, .9, .9]][i], i === 1 ? 'OFFICE' : 'OFFICE2');
    gb.panel(x + 11.05, 9, x + 11.05, -9, h - 8, h - 1, .08, [1, 0, 0], { c: [1, 1, 1], mat: 16, lay: names[i] });
  }));
  place(K(6.0), gb => { bx(gb, -90, -9, 0, 20, 98, 22, [.78, .74, .68], 'MANSION'); bx(gb, -90, 89, 0, 12, 5, 12, [.5, .5, .52]); }, true);
}
