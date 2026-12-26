// 首都高の追加地物（修正ラウンド3）：区間ごとの街の顔（銀座は c1、永福は west）、箱崎の街区、
// 4号・中央道の遮音壁の上端・金属防護柵・トラス門型標識・送電鉄塔・中央の照明、高井戸IC の南側ランプ。
// 形は実写の雰囲気合わせで、個々の位置は地図と照合していない（要確認）。
import { L } from './textures.js?v=0.9.20';
import { rng } from './math.js?v=0.9.20';
import { kit, K } from './shuto_kit.js?v=0.9.20';
import { groundAt, wetAt, trenchAt } from './shuto_ground.js?v=0.9.20';
import { closedBranches } from './shuto_jct.js?v=0.9.20';
import { inRealSection } from './plateau_sections.js?v=0.9.20';

export function buildDeco(w) {
  const { place, land, along, P, G, bx, board, ramp } = kit(w);
  const R = rng(3131), decks = closedBranches(w).flatMap(([, pts]) => pts.map(([s, u]) => w.pos(s, u)));
  // 建物を置ける場所か（水面・掘割・車道・分岐の桁を避ける）
  const free = (s, u, r) => { const p = w.pos(s, u); return !wetAt(w, p[0], p[2], r) && !w.hitsLoop(p[0], p[2], p[0], p[2], r) && !w.roadNear(p[0], p[2], -80, 120, r + 11) && !decks.some(d => Math.hypot(d[0] - p[0], d[2] - p[2]) < r + 6); };
  const lot = (km0, km1, sides, step, u0, span, r, fn) => { for (let s = K(km0), j = 0; s < K(km1); s += step, j++) for (const sd of sides) { const u = sd * (u0 + R() * span); if (free(s, u, r) && !(Math.abs(u) < 14 && trenchAt(w, s))) land(s, gb => fn(gb, u, sd, j, s)); } };

  // 箱崎：下層の街区（左）とロータリー周りのビル
  lot(9.68, 10.42, [1], 28, 26, 8, 10, (gb, u, sd, j, s) => { if (inRealSection(s)) return; const h = 16 + (j * 11) % 24; bx(gb, u, -9, 0, 14, h, 20, [[.84, .82, .76], [.66, .72, .78], [.78, .62, .52]][j % 3], j % 2 ? 'OFFICE2' : 'MANSION'); bx(gb, u, h - 9, 0, 7, 2, 8, [.52, .53, .54]); });
  lot(9.9, 10.36, [-1], 30, 114, 8, 10, (gb, u, sd, j, s) => inRealSection(s) || Math.abs(j * 30 + K(9.9) - K(10.12)) < 20 || bx(gb, u, -9, 0, 15, 20 + (j * 13) % 26, 20, [[.9, .88, .82], [.6, .68, .76]][j % 2], 'OFFICE2'));

  // 芝公園〜飯倉：寺の瓦屋根と土塀、けやきの並木
  lot(15.0, 17.3, [1], 34, 27, 12, 11, (gb, u, sd, j, s) => {
    if (j % 3 === 2) { if (!inRealSection(s)) bx(gb, u, -9, 0, 14, 20, 18, [.8, .74, .66], 'OFFICE2'); return; }
    const wd = 8 + (j % 3) * 2;
    bx(gb, u, -9, 0, wd * 2, 1, 22, [.72, .7, .64]); bx(gb, u, -8, 0, wd * 1.6, 4.5, 15, [.88, .85, .76]);
    gb.gable(u - wd, -10, u + wd, 10, -3.5, 5, { c: [.27, .33, .35], lay: L.KAWARA, tw: 2, gc: [.88, .85, .76] });
    bx(gb, u - sd * (wd + 3), -9, 0, 1, 2.6, 30, [.84, .8, .68]);
    for (const z of [-14, 14]) w.tree(gb, 'pine', u + wd, -9, z, 1.1, w.R);
  });
  // 六本木：中層の雑居ビルとマンションが主で、間に形の違う超高層がまばらに立つ（同じ塔を並べない）
  lot(18.95, 20.45, [1, -1], 36, 24, 16, 11, (gb, u, sd, j, s) => {
    if (inRealSection(s)) return; // 案2：港区実データ区間では汎用ビルを置かない
    if (sd > 0 && Math.abs(j * 36 + K(18.95) - K(19.45)) < 90) return; // 森タワーの足元
    const k = j * 2 + (sd > 0 ? 1 : 0), kind = [0, 1, 2, 0, 3, 1, 0, 2, 4, 1, 0, 2, 5][k % 13];
    const wall = [[.86, .82, .74], [.72, .5, .4], [.9, .9, .88], [.6, .64, .68], [.8, .72, .6]][(k * 3) % 5], h = 12 + (k * 17) % 17;
    if (kind === 0) { bx(gb, u, -9, 0, 15, h + 9, 18, wall, 'MANSION'); bx(gb, u + 3, h, 3, 4, 2.4, 5, [.55, .55, .54]); } // マンション
    else if (kind === 1) { bx(gb, u, -9, 0, 13, h + 5, 15, wall, 'OFFICE2'); for (let y = -3; y < h - 5; y += 4.5) gb.box(u - sd * 6.8, y, -7.6, u - sd * 6.4, y + 2.2, 7.6, { c: [[.8, .2, .3], [.2, .3, .7], [.9, .8, .3], [.9, .9, .9]][(k + (y | 0)) & 3] }); } // 雑居ビルと袖看板
    else if (kind === 2) { bx(gb, u, -9, 0, 18, h - 1, 24, wall, 'OFFICE'); bx(gb, u + sd * 3, h - 10, -3, 10, 9, 14, wall, 'OFFICE'); w.tree(gb, 'green', u - sd * 5, h - 10, 8, .7, w.R); } // 段状の屋上
    else if (kind === 3) { bx(gb, u, -9, 0, 22, 12, 24, [.82, .76, .66], 'OFFICE2'); gb.cyl(u, 3, 0, 8.5, 48, 12, { c: [.5, .68, .72], lay: L.OFFICE2 }); gb.cyl(u, 51, 0, 6, 3, 12, { c: [.86, .88, .88] }); } // 円筒の塔
    else if (kind === 4) { bx(gb, u, -9, 0, 11, 66, 28, [.38, .48, .6], 'OFFICE'); bx(gb, u, 57, 0, 11.6, 2, 28.6, [.82, .84, .86]); } // 薄い板状棟
    else { let y = -9; for (const [wd, hh] of [[20, 30], [16, 22], [12, 16]]) { bx(gb, u, y, 0, wd, hh, wd, [.78, .74, .68], 'OFFICE2'); y += hh; } } // 段々の塔
  });

  // 山手トンネル出口の掘割の両側：地面に建つビル
  lot(27.5, 27.62, [1, -1], 24, 24, 10, 10, (gb, u, sd, j) => bx(gb, u, -9, 0, 13, 22 + (j * 11) % 22, 18, [[.84, .8, .72], [.6, .68, .76], [.88, .89, .88]][j % 3], j % 2 ? 'OFFICE2' : 'MANSION'));

  // ───────── 4号・中央道 ─────────
  // 金属の防護柵：2段のビームと支柱を途切れなく
  const rail = { c: [.8, .82, .83] };
  along(28.0, 40.95, 10, (g, s, e) => {
    for (const sd of [1, -1]) {
      if (w.fac.some(f => sd === f.side && e > f.s - 230 && s < f.s + 120)) continue;
      for (const y of [.5, .82]) g.det.beam(P(s, sd * 9.93, y), P(e, sd * 9.93, y), .13, rail);
      for (let t = s; t < e; t += 2.5) g.det.beam(P(t, sd * 9.98, 0), P(t, sd * 9.98, .9), .09, { c: [.55, .57, .58] });
    }
  });
  // 遮音壁の上端の形：円筒の吸音体／内側へ折れた板／透明板（枠だけ）を区間で替える
  const tops = [[30.95, 32.2, 7.5, 10.25, [1, -1], 'pipe'], [32.2, 33.1, 7.5, 10.25, [1, -1], 'bend'], [34.0, 34.45, 5.6, 10.25, [1, -1], 'glass'],
    [34.97, 35.55, 8.4, 10.6, [1, -1], 'bend'], [35.55, 36.3, 8.4, 10.6, [1], 'pipe'], [37.9, 38.9, 8.4, 10.6, [1, -1], 'glass'], [39.1, 40.1, 8.4, 10.6, [1], 'pipe'], [40.1, 40.88, 8.4, 10.6, [1], 'bend']];
  for (const [a, b, y0, u, sides, kind] of tops) along(a, b, 10, (g, s, e) => {
    for (const sd of sides) {
      const x = sd * u, y = y0 === 7.5 ? wallH(s, sd, y0) : y0; if (y < 5) continue; // 壁を低くした所は上端も付けない
      if (kind === 'pipe') { g.s.beam(P(s, x - sd * .2, y + .45), P(e, x - sd * .2, y + .45), .75, { c: [.56, .62, .64] }); for (let t = s; t < e; t += 5) g.det.beam(P(t, x, y), P(t, x - sd * .2, y + .45), .12, rail); }
      else if (kind === 'bend') { g.s.quadN(P(s, x, y), P(e, x, y), P(e, x - sd * 1.1, y + 1.3), P(s, x - sd * 1.1, y + 1.3), [0, -1, 0], { c: [.78, .8, .78], lay: L.METAL }); g.s.beam(P(s, x - sd * 1.1, y + 1.3), P(e, x - sd * 1.1, y + 1.3), .14, rail); for (let t = s; t < e; t += 5) g.det.beam(P(t, x, y), P(t, x - sd * 1.1, y + 1.3), .12, rail); }
      else { for (const dy of [.9, 1.8]) g.det.beam(P(s, x, y + dy), P(e, x, y + dy), .1, { c: [.6, .76, .82] }); for (let t = s; t < e; t += 2.5) g.det.beam(P(t, x, y), P(t, x, y + 1.8), .08, rail); }
    }
  });
  // トラスの門型標識
  const steel = { c: [.62, .66, .68] };
  for (const [km, lines] of [[28.9, ['永福 出口', '3km']], [32.45, ['高井戸 出口', '500m']], [35.4, ['中央道', '調布 7km']], [36.9, ['三鷹料金所', '1km']], [39.0, ['深大寺BS', '調布IC 3km']], [40.45, ['調布 出口', '700m']]]) {
    const lay = w.greenSign(lines, { bg: '#006b3c', scale: 1.2 });
    place(K(km), gb => {
      const H = 7.1;
      for (const x of [-10.35, .0, 10.35]) gb.box(x - .17, 0, -.17, x + .17, H + 1.1, .17, steel);
      for (const y of [H, H + 1.1]) for (const z of [-.45, .45]) gb.beam([-10.35, y, z], [10.35, y, z], .13, steel);
      for (let x = -10.35, k = 0; x < 10.3; x += 1.15, k++) for (const z of [-.45, .45]) { gb.beam([x, H, z], [x, H + 1.1, z], .07, steel); gb.beam([x, H + (k % 2) * 1.1, z], [x + 1.15, H + (1 - k % 2) * 1.1, z], .07, steel); }
      board(gb, 9.2, 2.2, 6.1, 9.4, -.55, lay);
    });
  }
  // 中央分離帯の照明（両腕）
  along(33.9, 37.2, 40, (g, s) => {
    const a = P(s, 0, .8), t = P(s, 0, 9.4); g.det.beam(a, t, .16, { c: [.5, .52, .53] });
    for (const sd of [1, -1]) { const tip = P(s, sd * 2.6, 9.7); g.det.beam(t, tip, .1, { c: [.5, .52, .53] }); g.det.box(tip[0] - .3, tip[1] - .1, tip[2] - .3, tip[0] + .3, tip[1] + .1, tip[2] + .3, { c: [1, .92, .74], mat: 8 }); }
  });
  // 送電鉄塔の列（右＝北の少し奥）と電線
  for (const [km, u] of [[29.6, -62], [31.6, -70], [33.2, -58], [39.4, -64], [40.6, -56]]) land(K(km), gb => {
    const c = { c: [.4, .43, .47] }, y0 = -9, h = 50;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gb.beam([u + dx * 5, y0, dz * 5], [u + dx, h, dz], .36, c);
    for (let y = 0; y < h - 8; y += 9) { const a = 5 - 4 * (y + 9) / (h + 9); for (const dz of [-a, a]) { gb.beam([u - a, y, dz], [u + a, y + 8, dz], .13, c); gb.beam([u + a, y, dz], [u - a, y + 8, dz], .13, c); } }
    for (const y of [36, 43, 50]) { gb.beam([u - 9, y, 0], [u + 9, y, 0], .28, c); for (const x of [-8.5, 8.5]) for (let k = 0; k < 8; k++) { const q = t => y - 1 - 3.2 * (1 - (t * 2 - 1) ** 2); gb.beam([u + x, q(k / 8), -70 + 140 * k / 8], [u + x, q((k + 1) / 8), -70 + 140 * (k + 1) / 8], .26, { c: [.16, .16, .18] }); } } // R7：細い点線に見えないよう、たるみのある太めの連続線にする
  }, true);
  // R7 中5：青山トンネル2か所の坑口。庇つきの厚いコンクリート枠と黄黒の縁取り（運転席から被覆の出入りが読める）
  for (const [s0, dz] of [[30340, 1], [30500, -1], [30700, 1], [30830, -1]]) place(s0, gb => {
    const z0 = dz > 0 ? 0 : -3.2, z1 = z0 + 3.2, con = { c: [.7, .7, .67] };
    gb.box(-13.2, 6.1, z0, 13.2, 8.6, z1, { ...con, bottom: true });           // 上の梁（庇）
    gb.box(10.9, -1.6, z0, 13.2, 8.6, z1, con); gb.box(-13.2, -1.6, z0, -10.9, 8.6, z1, con); // 左右の壁柱
    for (let x = -12.8, k = 0; x < 12.8; x += .8, k++) gb.box(x, 5.7, dz > 0 ? z0 - .12 : z1, x + .8, 6.1, dz > 0 ? z0 : z1 + .12, { c: k % 2 ? [.12, .12, .12] : [.95, .76, .12] });
  });
  // 高井戸IC：環八の交差の手前と先で、南（左）の側道へ下りる／上がるランプ
  const drop = km => groundAt(K(km)) - w.roadY(K(km)) + .3;
  ramp(33.14, 33.5, 1, 15, 44, 0, drop(33.5)); ramp(33.62, 33.96, 1, 44, 15, drop(33.62), 0);
  along(33.46, 33.66, 12, (g, s, e) => g.s.quadN(G(s, 41, .3), G(s, 47, .3), G(e, 47, .3), G(e, 41, .3), [0, 1, 0], { c: [.36, .37, .38], lay: L.ASPHALT }));
  const taka = w.greenSign(['高井戸IC', '環八通り ↖'], { bg: '#006b3c', scale: 1.4 });
  place(K(33.12), gb => { for (const x of [11, 17.4]) gb.box(x - .15, -2, -.15, x + .15, 3.4, .15, steel); board(gb, 18, 10.8, 3.2, 6.6, 0, taka); });
}
// 左の高い壁を低くする区間（高井戸の南側ランプが見えるように）
// R7：左（南）ランプは従来どおり33.1〜34.0を開ける。加えて実形データのランプがある右（u<0）も32.85〜33.5を低い柵だけにし、環八交差付近（33.45〜33.65）は両側を開ける
// R7 中6：住宅区間の遮音壁は170m単位で高さを変える（低い所は沿道の屋根・緑が見える）
export const wallH = (t, side, h) => { const b = Math.floor(t / 170), r = Math.abs(Math.sin(b * 12.9898 + side * 78.233) * 43758.5453) % 1; return r < .2 ? 2.4 : r < .42 ? h * .62 : h; };
export const takaidoOpen = (s, side) => (side > 0 && s > K(33.1) && s < K(34.0)) || (side < 0 && s > K(32.85) && s < K(33.5)) || (s > K(33.45) && s < K(33.65));
