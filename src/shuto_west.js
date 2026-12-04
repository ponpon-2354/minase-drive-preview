// 首都高 山手トンネル → 4号新宿線 → 中央道（調布ICまで）。西向きなので右（u<0）が北。
import { L } from './textures.js?v=0.9.14';
import { rng } from './math.js?v=0.9.14';
import { kit, K } from './shuto_kit.js?v=0.9.14';
import { plazaEdge } from './shuto_toll.js?v=0.9.14';

// 左右とも汎用の街並みは使わず、ここで置く
export const reservedWest = s => s > K(27.5) - 25;
// 中央道は地表〜低い高架：地面を路面の少し下まで上げて、家の屋根と木立が見えるようにする
export const chuoGround = s => s > K(34.45) ? -1.6 * Math.min(1, (s - K(34.45)) / 200) - 9 * Math.max(0, 1 - (s - K(34.45)) / 200) : null;

// 分岐・合流口（実形ですべて右）。壁が開くのは a〜b（10刻み＝トンネル壁の分割に合わせる）
const FORKS = [[25.47, '富ヶ谷 合流', true], [26.5, '初台南 出口', false], [26.98, 'C2 5号方面', false]].map(([km, name, merge]) => {
  const a = Math.round((K(km) + (merge ? 90 : 0)) / 10) * 10; return { km, name, merge, a, b: a + 90 };
});
export const forkOpen = (s, side) => side < 0 && FORKS.some(f => s > f.a && s < f.b);

export function buildWest(w) {
  const { place, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);

  // ───────── 山手トンネル：右側の分岐・合流口。壁が開いて側道の坑が斜めに広がり、分岐端で二つの坑に分かれる ─────────
  for (const f of FORKS) {
    const merge = f.merge, len = f.b - f.a, dir = merge ? -1 : 1, nose = merge ? f.a : f.b;
    const far = s => -10.4 - 9 * Math.max(0, Math.min(1, (merge ? f.b - s : s - f.a) / len)); // 側道側の壁の u
    for (let s = f.a; s < f.b; s += 10) w.add(s, g => {
      const e = s + 10, o = far(s), q = far(e), wall = { c: [.85, .84, .8], lay: L.TUNNELWALL };
      g.s.quadN(P(s, -10.4, 0), P(s, o, 0), P(e, q, 0), P(e, -10.4, 0), [0, 1, 0], { c: [.62, .62, .62], lay: L.ASPHALT });
      g.s.quadN(P(s, -10.4, 6.2), P(s, o, 6.2), P(e, q, 6.2), P(e, -10.4, 6.2), [0, -1, 0], { c: [.46, .46, .46] });
      const n = P(s, 0, 0), m = P(s, -1, 0); g.s.quadN(P(s, o, 0), P(e, q, 0), P(e, q, 6.2), P(s, o, 6.2), [n[0] - m[0], 0, n[2] - m[2]], wall);
      g.det.beam(P(s + 2, o + .15, 5), P(s + 7, q + .15, 5), .14, { c: [1, .84, .5], mat: 8 });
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

  // ───────── 初台〜西新宿：右手の副都心 ─────────
  // 東京オペラシティ（丸い頂部を持つ板状の超高層）
  place(K(27.64), gb => { const x = -46, y = -9; bx(gb, x, y, 0, 20, 150, 34, [.82, .8, .74], 'OFFICE'); for (let i = 0; i < 6; i++) { const a = i / 6 * 1.4; bx(gb, x, 141 + i * 2.2, 0, 20 * Math.cos(a), 2.3, 34, [.74, .72, .68]); } bx(gb, x + 3, y, 30, 24, 24, 24, [.7, .66, .6], 'OFFICE2'); }, true);
  // 新宿パークタワー（高さの違う3棟と三角屋根）
  place(K(27.82), gb => { for (const [z, h] of [[-17, 160], [0, 144], [17, 126]]) { bx(gb, -76, -9, z, 22, h, 16, [.62, .66, .7], 'OFFICE'); gb.gable(-87, z - 8, -65, z + 8, h - 9, 13, { c: [.4, .52, .5], tw: 2, gc: [.62, .66, .7] }); } }, true);
  // 東京都庁：下部は一体、上で二本に分かれ、丸いアンテナが付く
  const tocho = w.greenSign(['東京都庁'], { bg: '#4a4a52', scale: 2.4 });
  place(K(28.05), gb => {
    const x = -100, y = -9, c = [.74, .72, .72];
    bx(gb, x, y, 0, 28, 140, 62, c, 'OFFICE2');
    for (const z of [-20, 20]) { bx(gb, x, 131, z, 26, 52, 21, c, 'OFFICE2'); bx(gb, x, 183, z, 19, 22, 15, c, 'OFFICE2'); bx(gb, x, 205, z, 21, 3, 17, [.52, .5, .52]); for (const d of [-5, 5]) gb.cylX(x + 14, 168, z + d, 4, 1.4, 10, { c: [.93, .93, .94] }); bx(gb, x, 208, z, 1, 16, 1, [.5, .5, .5]); }
    sideBoard(gb, x + 14.2, -8, 8, 40, 50, tocho);
  }, true);
  // ───────── 4号・中央道の沿道：住宅の屋根が壁の上に続く ─────────
  const R = rng(4040), walls = [[.9, .87, .8], [.82, .84, .84], [.93, .92, .89], [.78, .68, .58], [.72, .76, .8]], roofs = [[.28, .32, .4], [.52, .24, .18], [.22, .34, .3], [.36, .36, .38], [.44, .3, .22]];
  const green = (s, sd) => (sd < 0 && s > K(34.2) && s < K(34.6)) || (sd < 0 && s > K(37.15) && s < K(37.85)) || (sd < 0 && s > K(39.7) && s < K(40.35));
  for (let s = K(27.58); s < K(41.15); s += 13) {
    const km = s * 41.3 / 60000;
    if (km > 37.3 && km < 37.7) continue; // 三鷹料金所の広場
    const high = km > 30.8 && km < 34.45, ground = km >= 34.6; // 遮音壁の回廊／地表区間
    for (const sd of [1, -1]) {
      if (sd > 0 && km > 41.03) continue; // 調布の出口ランプ
      if (sd < 0 && ((km < 28.3) || (km > 30.7 && km < 31.0))) continue; // 副都心と永福PA
      if (green(s, sd) || (km < 31.2 && plazaEdge(s, sd) > 11)) continue;
      for (const [u0, up] of [[14.5, 0], [27, -.6], [41, -1]]) {
        const x = sd * (u0 + 4 + R() * 3), wd = 7 + R() * 3.5, dp = 7 + R() * 3, h = 5 + R() * 2.5, c = walls[(R() * 5) | 0], rc = roofs[(R() * 5) | 0], pick = R();
        const top = (high ? 6.6 : ground ? 3.6 : 2.2) + up + (h - 6);
        if (ground && pick > .86) continue;
        place(s + R() * 4, gb => {
          if (pick < .05) { bx(gb, x, -9, 0, wd + 3, top + 17, dp + 3, c, 'MANSION'); return; }
          gb.box(x - wd / 2, -9, -dp / 2, x + wd / 2, top, dp / 2, { c, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } });
          gb.gable(x - wd / 2, -dp / 2, x + wd / 2, dp / 2, top, 2.2, { c: rc, lay: L.KAWARA, tw: 2, gc: c });
        });
      }
    }
  }
  // 緑の塊：高井戸公園、井の頭方面、深大寺・神代植物公園（いずれも実形で右＝北）
  for (const [a, b, sd, base] of [[34.2, 34.6, -1, -6], [37.75, 37.85, -1, -1.6], [37.15, 37.3, -1, -1.6], [39.7, 40.35, -1, -1.6]])
    for (let s = K(a), j = 0; s < K(b); s += 11, j++) place(s, gb => { for (let k = 0; k < 4; k++) tree(gb, sd * (15 + k * 9 + (j * 7 + k * 3) % 7), base + (k > 1 ? .6 : 0), (k * 5) % 11, 1.35 + ((j + k) % 3) * .35); });
  const jindai = w.greenSign(['深大寺・神代植物公園'], { bg: '#1f5a30', scale: 2.4 });
  place(K(39.75), gb => { bx(gb, -11.4, 0, 0, .3, 3, .3, [.6, .62, .62]); board(gb, -11, -21, 2.4, 4.4, 0, jindai); });

  // ───────── 高井戸：環八の大きな跨道橋と、その先の烏山の覆蓋（実形34.66〜34.95km） ─────────
  overpass(33.55, 6.4, 24);
  const kanpachi = w.greenSign(['環八通り'], { bg: '#006b3c', scale: 2.4 });
  place(K(33.55) - 12.3, gb => board(gb, 9, 2, 6.6, 8.6, 0, kanpachi));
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
  for (const [a, b] of [[35.0, 35.7], [38.2, 39.1]]) along(a, b, 10, (g, s, e) => {
    for (const sd of [1, -1]) { face(g, s, e, sd * 10.7, .9, 3.4, { c: [.74, .74, .7] }); g.s.beam(P(s, sd * 10.7, 3.4), P(s, sd * 10.2, 4.1), .14, { c: [.62, .64, .64] }); g.s.beam(P(s, sd * 10.2, 4.1), P(e, sd * 10.2, 4.1), .1, { c: [.66, .68, .68] }); g.det.beam(P(s, sd * 10.65, .9), P(s, sd * 10.65, 3.4), .09, { c: [.46, .48, .5] }); }
  });
  const pylons = [[35.1, 52], [35.9, 44], [36.6, 38], [38.7, 58]];
  for (const [km, u] of pylons) place(K(km), gb => {
    const c = { c: [.42, .44, .48] }, h = 62;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gb.beam([u + dx * 6, -2, dz * 6], [u + dx * 1.2, h, dz * 1.2], .38, c);
    for (let y = 8; y < h; y += 9) { const a = 6 - 4.8 * (y + 2) / (h + 2); for (const dz of [-a, a]) { gb.beam([u - a, y, dz], [u + a, y + 8, dz], .14, c); gb.beam([u + a, y, dz], [u - a, y + 8, dz], .14, c); } }
    for (const y of [46, 54, 62]) { gb.beam([u - 11, y, 0], [u + 11, y, 0], .3, c); for (const x of [-10.5, 10.5]) gb.beam([u + x, y - 1, -90], [u + x, y - 1, 90], .09, { c: [.2, .2, .22] }); }
  }, true);

  // ───────── 調布：左手の細長いタワー、出口の予告 ─────────
  place(K(40.9), gb => { bx(gb, 40, -9, 0, 12, 84, 34, [.78, .74, .68], 'MANSION'); bx(gb, 40, 75, -8, 8, 6, 10, [.5, .5, .52]); }, true);
}
