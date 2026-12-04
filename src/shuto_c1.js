// 首都高 都心環状線（C1）区間の固有地物：江戸橋・日本橋 → 銀座の掘割 → 汐留 → 浜崎橋 → 芝公園 → 一ノ橋
// 座標はすべて「路線に沿ったローカル系」：x=u（正が西行きの左）, y=路面からの高さ, z=進行方向。
// 車道（|x|<10.75）の路面〜高さ5mには何も置かない。頭上物は y>=5.6。
import { L } from './textures.js?v=0.9.14';
import { kit, K } from './shuto_kit.js?v=0.9.14';


// 汎用の街並み（shutokoFabric）を置かない範囲。ここは固有地物で埋める。side: 1=左, -1=右
const RESERVED = [[10.45, 11.0, -1], [11.35, 13.9, 0], [13.9, 15.0, 0], [15.45, 16.6, -1]];
export const reservedC1 = (s, side) => RESERVED.some(([a, b, sd]) => (!sd || sd === side) && s >= K(a) - 25 && s < K(b) + 25);

export function buildC1(w) {
  const { place, along, P, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);

  // ───────── 日本橋川と日本橋 ─────────
  // 実形では江戸橋→宝町の本線は日本橋の真上を通らない。橋は右手（西）に見える位置に置く。
  along(10.08, 10.5, 20, (g, s, e) => { for (const sd of [1, -1]) { w.water(g, s, e, sd * 11, sd * 34, w.roadY(s) - 4.5); face(g, s, e, sd * 34, -5, -2.4, { c: [.62, .6, .55], lay: L.ROCK }); } });
  // 本線の右を直角に流れる川と、その上の石造二連アーチ橋（橋は本線と同じ向き）
  for (let z = -18; z <= 18; z += 12) place(K(10.78) + z, gb => gb.quadN([-120, -7.6, -6], [-14, -7.6, -6], [-14, -7.6, 6], [-120, -7.6, 6], [0, 1, 0], { c: [.7, .85, .95], lay: L.WATER, mat: 21 }));
  place(K(10.78), gb => {
    const stone = { c: [.84, .81, .73], lay: L.ROCK }, ring = { c: [.93, .9, .82] }, bronze = { c: [.2, .34, .29] }, x = -42;
    gb.box(x - 9, -2.6, -30, x + 9, -1.8, 30, { c: [.4, .4, .4], lay: L.ASPHALT, bottom: true });
    // 石造2連アーチ：アーチの上は石積みの壁（スパンドレル）で埋める
    const arc = t => -7.4 + 4.4 * Math.sin(Math.PI * t);
    for (const [a, b] of [[-21, 0], [0, 21]]) for (let i = 0; i < 14; i++) {
      const t0 = i / 14, t1 = (i + 1) / 14, z0 = a + (b - a) * t0, z1 = a + (b - a) * t1;
      for (const sd of [-1, 1]) {
        const X = x + sd * 9.2, n = [sd, 0, 0];
        gb.quadN([X, arc(t0), z0], [X, arc(t1), z1], [X, -1.8, z1], [X, -1.8, z0], n, stone);
        gb.beam([X + sd * .15, arc(t0), z0], [X + sd * .15, arc(t1), z1], .65, ring);
      }
      gb.quadN([x - 9.2, arc(t0), z0], [x + 9.2, arc(t0), z0], [x + 9.2, arc(t1), z1], [x - 9.2, arc(t1), z1], [0, -1, 0], { c: [.6, .58, .52], lay: L.ROCK });
    }
    for (const z of [-24, 0, 24]) bx(gb, x, -8.2, z, 20, z ? 6.4 : 3.4, z ? 6 : 2.6, [.76, .73, .66]); // 橋台と中央の橋脚
    // 麒麟像：胴・首・頭と、立てた翼
    const kirin = (X, z, y) => {
      for (const d of [-1, 1]) {
        gb.box(X - .35, y, z + d * .5, X + .35, y + .9, z + d * 1.7, bronze);
        gb.beam([X, y + .8, z + d * 1.5], [X, y + 2, z + d * 1.8], .5, bronze); bx(gb, X, y + 1.8, z + d * 2, .6, .6, .8, bronze.c);
        gb.tri([X, y + .8, z + d * .6], [X, y + .8, z + d * 1.4], [X, y + 2.5, z + d * .4], bronze);
        gb.tri([X, y + .8, z + d * 1.4], [X, y + .8, z + d * .6], [X, y + 2.5, z + d * .4], bronze);
      }
    };
    for (const dx of [-9, 9]) {
      for (let z = -28; z <= 28; z += 1.6) bx(gb, x + dx, -1.8, z, .5, 1.1, .5, [.88, .86, .79]);
      gb.box(x + dx - .45, -.7, -29, x + dx + .45, -.3, 29, stone);
      // 中央：高い照明柱と麒麟像
      bx(gb, x + dx, -1.8, 0, 1.9, 2.4, 4.6, [.86, .83, .75]); kirin(x + dx, 0, .6);
      gb.box(x + dx - .25, .6, -.25, x + dx + .25, 7.4, .25, bronze);
      for (const d of [-1, 1]) { gb.beam([x + dx, 4.6, 0], [x + dx, 5.6, d * 1.6], .22, bronze); bx(gb, x + dx, 5.5, d * 1.6, .7, .8, .7, [1, .92, .7]); }
      bx(gb, x + dx, 7.4, 0, .9, 1, .9, [1, .92, .7]);
      // 両端：獅子像と照明柱
      for (const z of [-25, 25]) {
        bx(gb, x + dx, -1.8, z, 1.8, 2.6, 2.4, [.86, .83, .75]);
        bx(gb, x + dx, .8, z, .8, 1, 1.4, bronze.c); bx(gb, x + dx, 1.6, z + Math.sign(z) * .6, .8, .9, .7, bronze.c);
        gb.box(x + dx - .18, .8, z - Math.sign(z) * 1.1 - .18, x + dx + .18, 4.4, z - Math.sign(z) * 1.1 + .18, bronze);
        bx(gb, x + dx, 4.4, z - Math.sign(z) * 1.1, .7, .8, .7, [1, .92, .7]);
      }
    }
  }, true);
  const nb = w.greenSign(['日本橋 →', 'Nihonbashi'], { bg: '#4a4438', scale: 1.5 });
  place(K(10.7), gb => { bx(gb, -11.6, 0, 0, .3, 3.2, .3, [.6, .62, .62]); board(gb, -11.2, -18, 2.2, 4.6, 0, nb); });
  // 川の奥（右）：三越本店（石造の低層・列柱）と日本橋の高層
  place(K(10.9), gb => {
    const x = -78, c = [.86, .8, .66];
    bx(gb, x, -9, 0, 26, 31, 50, c, 'OFFICE2'); bx(gb, x, 22, 0, 28, 1.6, 52, [.74, .68, .55]);
    for (let z = -21; z <= 21; z += 7) bx(gb, x + 13.4, -9, z, .9, 28, 1.4, [.92, .88, .76]);
    bx(gb, x, 23.6, -14, 12, 7, 12, c, 'OFFICE2'); bx(gb, x, 30.6, -14, 1, 6, 1, [.5, .5, .5]);
  }, true);
  place(K(10.98), gb => { bx(gb, -104, -9, 0, 28, 136, 28, [.62, .7, .76], 'OFFICE'); bx(gb, -104, 127, 0, 20, 8, 20, [.78, .8, .8]); }, true);

  // ───────── 銀座の掘割（築地川跡）：街が路面より上にあり、橋が頭上を渡る ─────────
  const STREET = 7, depth = s => STREET * Math.min(1, Math.max(0, (s - K(11.35)) / 150), Math.max(0, (K(13.9) - s) / 150));
  along(11.35, 13.9, 16, (g, s, e) => {
    const h = depth(s), h2 = depth(e);
    for (const sd of [1, -1]) {
      const u = sd * 11.2, n = sd > 0 ? -1 : 1, c = P(s, 0, 0), nn = P(s, n, 0), N = [nn[0] - c[0], 0, nn[2] - c[2]];
      g.s.quadN(P(s, u, 0), P(e, u, 0), P(e, u, h2), P(s, u, h), N, { c: Math.round(s / 16) % 2 ? [.76, .73, .65] : [.72, .69, .61] });
      for (const yy of [1.8, 3.6, 5.3]) if (yy < Math.min(h, h2)) g.det.beam(P(s, sd * 11.17, yy), P(e, sd * 11.17, yy), .035, { c: [.5, .48, .42] });
      g.s.beam(P(s, u, h), P(e, u, h2), .32, { c: [.82, .8, .74] });
      g.det.beam(P(s, u, h + 1.1), P(e, u, h2 + 1.1), .07, { c: [.25, .36, .3] });
      for (let t = s; t < e; t += 2) { const hh = depth(t); g.det.beam(P(t, u, hh), P(t, u, hh + 1.1), .05, { c: [.25, .36, .3] }); }
      g.det.beam(P(s + 2, u, 0), P(s + 2, u, h), .16, { c: [.45, .43, .38] });
      // 上の街路
      g.s.quadN(P(s, u, h), P(s, sd * 110, h), P(e, sd * 110, h2), P(e, u, h2), [0, 1, 0], { c: [.5, .5, .49], lay: L.ASPHALT });
      face(g, s, e, sd * 110, -9, Math.max(h, h2), { c: [.55, .55, .53] });
    }
  });
  // 街路橋（実在の橋名。橋脚は掘割の壁の位置だけで、車道には立てない）
  // 橋の位置・名前・順は実データ。13.45〜13.8は長い蓋掛け（汐留の手前）
  for (const [km, name, dp] of [[11.8, '松幡橋', 12], [12.1, '新金橋', 10], [12.23, '新富橋', 10], [12.4, '三吉橋', 16], [12.59, '亀井橋', 9], [12.76, '祝橋', 12], [12.89, '晴海通り・万年橋', 22], [13.02, '采女橋', 10], [13.24, '千代橋', 10], [13.39, '新尾張橋', 10]]) {
    const lay = w.greenSign([name], { bg: '#3d3a30', scale: 3 });
    place(K(km), gb => {
      const y = 5.7;
      gb.box(-12.6, y, -dp / 2, 12.6, STREET + .06, dp / 2, { c: [.56, .55, .51], bottom: true });
      for (const z of [-dp / 2, dp / 2]) { gb.box(-14, STREET, z - .25, 14, STREET + .3, z + .25, { c: [.84, .82, .75] }); gb.box(-14, STREET + 1.15, z - .2, 14, STREET + 1.4, z + .2, { c: [.84, .82, .75] }); for (let x = -13; x <= 13; x += 1.3) bx(gb, x, STREET + .3, z, .25, .85, .25, [.8, .78, .72]); for (const x of [-12, 12]) { bx(gb, x, STREET, z, 1, 2.2, 1, [.8, .77, .68]); bx(gb, x, STREET + 2.2, z, .7, .8, .7, [1, .9, .65]); } }
      board(gb, 4.5, -4.5, y + .05, y + 1.7, -dp / 2 - .05, lay);
      for (const x of [-7, -2.3, 2.3, 7]) gb.box(x - .35, y - .08, -.8, x + .35, y, .8, { c: [1, .86, .58], mat: 8 });
    });
  }
  // 三吉橋は三又（Y字）の橋：本線を渡る床版の中央から、右の岸へ斜めにもう1本の腕が出る（向きは未確認）
  place(K(12.4), gb => {
    const y = 5.7, A = [0, 0], B = [-13.5, 20], n = [.83, .56], w2 = 4.5;
    const q = (p, d, yy) => [p[0] + n[0] * d, yy, p[1] + n[1] * d];
    gb.quadN(q(A, -w2, y), q(A, w2, y), q(B, w2, y), q(B, -w2, y), [0, -1, 0], { c: [.56, .55, .51] });
    gb.quadN(q(A, -w2, STREET + .06), q(A, w2, STREET + .06), q(B, w2, STREET + .06), q(B, -w2, STREET + .06), [0, 1, 0], { c: [.5, .5, .49], lay: L.ASPHALT });
    for (const d of [-w2, w2]) { gb.beam(q(A, d, 6.35), q(B, d, 6.35), 1.3, { c: [.84, .82, .75] }); gb.beam(q(A, d, STREET + 1.2), q(B, d, STREET + 1.2), .25, { c: [.84, .82, .75] }); }
  });
  // 汐留手前の長い蓋掛け（実形のトンネル扱い区間）
  along(13.5, 13.8, 20, (g, s, e) => { g.s.quadN(P(s, -11.2, 5.8), P(s, 11.2, 5.8), P(e, 11.2, 5.8), P(e, -11.2, 5.8), [0, -1, 0], { c: [.5, .5, .48] }); for (const u of [-5, 5]) g.det.beam(P(s + 4, u, 5.7), P(s + 10, u, 5.7), .14, { c: [1, .86, .56], mat: 8 }); });
  // 掘割の上に迫る銀座（右）と築地（左）の街並み
  const pal = [[.9, .88, .82], [.82, .72, .58], [.66, .34, .26], [.55, .66, .74], [.88, .9, .92], [.72, .7, .66]];
  const ads = ['銀座三越', '松屋銀座', '教文館', '山野楽器', '木村家', '鳩居堂'].map((n, i) => w.greenSign([n], { bg: ['#8a2030', '#222222', '#1d4f6e', '#7a1f1f', '#6b4a2b', '#2f5d50'][i], scale: 2 }));
  let i = 0;
  for (let s = K(11.5); s < K(13.45); s += 34, i++) for (const sd of [1, -1]) {
    if (sd < 0 && (Math.abs(s - K(12.6)) < 40 || Math.abs(s - K(12.85)) < 60)) continue;
    if (sd > 0 && Math.abs(s - K(13.12)) < 70) continue;
    const j = i * 2 + (sd > 0 ? 1 : 0), h = sd < 0 ? 22 + (j * 13) % 21 : 13 + (j * 7) % 15, c = pal[(j * 5) % pal.length], wd = 13 + (j % 3) * 2;
    place(s, gb => {
      bx(gb, sd * (13.5 + wd / 2), depth(s), 0, wd, h, 28, c, j % 3 === 0 ? 'OFFICE' : 'OFFICE2');
      bx(gb, sd * (13.5 + wd / 2), depth(s) + h, 0, wd * .6, 2.2, 12, [.5, .5, .5]);
      if (sd < 0 && j % 4 === 0) sideBoard(gb, -13.45, -9, 9, STREET + 5, STREET + 9.5, ads[(j / 4) % ads.length]);
      else if (j % 3 === 1) gb.box(sd * 13.4 - .15, STREET + 4, -2, sd * 13.4 + .15, STREET + h * .8, -.4, { c: [[.85, .22, .2], [.95, .75, .2], [.2, .5, .75]][j % 3] });
    });
  }
  // 銀座4丁目の時計塔（和光）
  const clock = w.newDyn(ctx => { ctx.fillStyle = '#d8ccb0'; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(128, 128, 112, 0, 7); ctx.fill(); ctx.strokeStyle = '#222'; ctx.lineWidth = 10; ctx.stroke(); for (let a = 0; a < 12; a++) { ctx.beginPath(); ctx.moveTo(128 + Math.sin(a * .5236) * 88, 128 - Math.cos(a * .5236) * 88); ctx.lineTo(128 + Math.sin(a * .5236) * 104, 128 - Math.cos(a * .5236) * 104); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(78, 100); ctx.lineTo(128, 128); ctx.lineTo(176, 68); ctx.stroke(); });
  place(K(12.6), gb => {
    const x = -27, c = [.86, .8, .66], y = STREET;
    bx(gb, x, y, 0, 22, 22, 30, c, 'OFFICE2'); bx(gb, x, y + 22, 0, 23, 1.2, 31, [.76, .7, .56]);
    bx(gb, x, y + 23.2, 0, 9, 11, 9, c); bx(gb, x, y + 34.2, 0, 10, 1, 10, [.76, .7, .56]); bx(gb, x, y + 35.2, 0, 4, 3, 4, [.35, .5, .45]); bx(gb, x, y + 38.2, 0, .4, 6, .4, [.4, .4, .4]);
    board(gb, x + 3.4, x - 3.4, y + 25, y + 31.8, -4.55, clock); sideBoard(gb, x + 4.55, -3.4, 3.4, y + 25, y + 31.8, clock);
  });
  // 歌舞伎座（瓦の大屋根・朱の提灯）と背後の歌舞伎座タワー
  const kbk = w.greenSign(['歌舞伎座'], { bg: '#3a1d14', scale: 2 });
  place(K(12.84), gb => {
    const x = -27, y = STREET;
    bx(gb, x, y, 0, 24, 11, 56, [.94, .92, .86]);
    for (const [z0, z1, yb, r] of [[-30, 30, y + 11, 5], [-12, 12, y + 15, 6]]) gb.gable(x - 13, z0, x + 13, z1, yb, r, { c: [.34, .4, .42], lay: L.KAWARA, tw: 2, gc: [.94, .92, .86] });
    for (let z = -24; z <= 24; z += 6) { bx(gb, -14.6, y + 5, z, .5, 6, .5, [.62, .16, .12]); bx(gb, -14.2, y + 6.5, z + 3, 1, 1.6, 1, [.95, .3, .18]); }
    sideBoard(gb, -14.9, -7, 7, y + 11.2, y + 14.8, kbk);
    bx(gb, -58, y, 6, 22, 100, 40, [.5, .6, .68], 'OFFICE');
  }, true);
  // 左：国立がん研究センター（白い大きな板状棟）
  place(K(13.12), gb => { bx(gb, 34, STREET, 0, 20, 48, 70, [.92, .93, .93], 'OFFICE2'); bx(gb, 34, STREET + 48, -14, 14, 5, 22, [.8, .82, .83]); });

  // ───────── 汐留：右にガラス超高層群とゆりかもめ、左に浜離宮 ─────────
  const dentsu = w.greenSign(['電通'], { bg: '#1d3a5f', scale: 2.5 }), ntv = w.greenSign(['日テレ'], { bg: '#7a2b20', scale: 2.2 });
  // 電通本社：弧を描くガラスの板
  place(K(13.62), gb => { for (let k = -3; k <= 3; k++) bx(gb, -40 - k * k * 1.15, -9, k * 7.2, 15, 186 - Math.abs(k) * 2, 7.6, k % 2 ? [.66, .8, .86] : [.72, .84, .9], 'OFFICE'); }, true);
  // 汐留シティセンター：濃色ガラスの大塔
  place(K(13.76), gb => { bx(gb, -37, -9, 0, 25, 180, 32, [.36, .48, .62], 'OFFICE'); bx(gb, -37, 171, 0, 26, 4, 33, [.78, .82, .85]); bx(gb, -25, -9, 0, 6, 150, 24, [.5, .64, .76], 'OFFICE'); }, true);
  // 日本テレビタワー：赤茶の外殻と鉄骨
  place(K(13.9), gb => { bx(gb, -38, -9, 0, 24, 158, 26, [.6, .36, .3], 'OFFICE'); for (let y = 6; y < 145; y += 28) for (const d of [-1, 1]) gb.beam([-25.7, y, -13 * d], [-25.7, y + 28, 13 * d], .45, { c: [.85, .85, .84] }); bx(gb, -38, 149, 0, 18, 8, 20, [.82, .8, .78]); sideBoard(gb, -25.9, -7, 7, 18, 26, ntv); }, true);
  place(K(14.12), gb => { bx(gb, -38, -9, 0, 22, 132, 26, [.66, .72, .74], 'OFFICE'); sideBoard(gb, -26.9, -6, 6, 30, 38, dentsu); }, true);
  place(K(14.4), gb => bx(gb, -54, -9, 0, 20, 170, 22, [.55, .66, .74], 'OFFICE'), true);
  // ゆりかもめ：右の桁と車両
  along(13.92, 14.85, 24, (g, s, e) => {
    g.s.beam(P(s, -15.5, 7.4), P(e, -15.5, 7.4), 1.3, { c: [.74, .76, .76] });
    for (const d of [-1.9, 1.9]) g.s.beam(P(s, -15.5 + d, 8.4), P(e, -15.5 + d, 8.4), .3, { c: [.62, .64, .66] });
    const p = P(s, -15.5, 7), gy = w.roadY(s) - 9; g.s.box(p[0] - .75, gy, p[2] - .75, p[0] + .75, p[1], p[2] + .75, { c: [.68, .69, .69] });
  });
  place(K(14.45), gb => { for (let c = 0; c < 6; c++) { const z = c * 9.4 - 24; gb.box(-17, 8.7, z, -14, 11.7, z + 8.6, { c: [.93, .94, .95] }); gb.box(-13.99, 10, z + .6, -13.95, 11.2, z + 8, { c: [.16, .24, .32] }); gb.box(-13.99, 9.2, z, -13.94, 9.6, z + 8.6, { c: [.1, .5, .68] }); } });
  // 浜離宮恩賜庭園：石垣・潮入の池・松と広葉樹の森
  along(13.85, 14.5, 20, (g, s, e) => { face(g, s, e, 14, -9, -2, { c: [.56, .54, .48], lay: L.ROCK }); flat(g, s, e, 14, 34, -2, { c: [.4, .56, .3], lay: L.GRASS }); w.water(g, s, e, 34, 66, w.roadY(s) - 2); flat(g, s, e, 66, 120, -2, { c: [.36, .52, .28], lay: L.GRASS }); });
  for (let s = K(13.85), j = 0; s < K(14.5); s += 17, j++) place(s, gb => { tree(gb, 16 + (j % 3) * 5, -2, 0, 1.2 + (j % 2) * .4); tree(gb, 74 + (j % 4) * 8, -2, 6, 1.6); });

  // ───────── 浜崎橋JCT：左へ1号羽田線、頭上に交差、路側の太い橋脚 ─────────
  for (const km of [14.66, 14.72]) place(K(km), gb => { bx(gb, -20, -9, 0, 3, 27, 3.6, [.6, .62, .63]); for (let y = 0; y < 17; y += .8) bx(gb, -18.4, y, 0, .1, .1, 1, [.3, .32, .34]); });
  const haneda = w.greenSign(['1 羽田', '横浜公園 ↖'], { bg: '#006b3c', scale: .85 });
  place(K(14.5), gb => { for (const x of [10.9, 3.4]) bx(gb, x === 3.4 ? .15 : x, 0, 0, .3, 7.6, .3, [.68, .7, .72]); gb.box(0, 7.3, -.15, 10.9, 7.6, .15, { c: [.68, .7, .72] }); board(gb, 10, 3.6, 5.8, 9.4, -.2, haneda); });

  // ───────── 芝公園：増上寺の大屋根・三解脱門と東京タワー（実形では右手＝北） ─────────
  along(15.55, 16.5, 20, (g, s, e) => { face(g, s, e, -13, -9, -3, { c: [.58, .56, .5], lay: L.ROCK }); w.water(g, s, e, -13, -22, w.roadY(s) - 5); flat(g, s, e, -22, -130, -3, { c: [.42, .56, .32], lay: L.GRASS }); });
  for (let s = K(15.55), j = 0; s < K(16.5); s += 15, j++) place(s, gb => {
    if (Math.abs(s - K(15.72)) > 60) tree(gb, -(24 + (j % 3) * 3.5), -3, 0, .9 + (j % 3) * .15);
    if (Math.abs(s - K(16.3)) > 70) tree(gb, -(62 + (j % 5) * 9), -3, 7, 1.5);
  });
  // 三解脱門（朱塗りの二重門）
  place(K(15.72), gb => {
    const x = -38, y = -3, red = [.76, .2, .13];
    for (const z of [-10, -3.5, 3.5, 10]) for (const dx of [-4, 4]) bx(gb, x + dx, y, z, 1.2, 8, 1.2, red);
    bx(gb, x, y + 8, 0, 11, 1.2, 25, red);
    gb.gable(x - 8, -15, x + 8, 15, y + 9.2, 2.6, { c: [.3, .34, .37], lay: L.KAWARA, tw: 2, gc: red });
    bx(gb, x, y + 10.5, 0, 8, 5.5, 20, red); for (let z = -8; z <= 8; z += 3.2) bx(gb, x + 4.05, y + 11.4, z, .1, 3.2, 1.2, [.95, .9, .8]);
    gb.gable(x - 8, -15, x + 8, 15, y + 16, 5.5, { c: [.28, .32, .35], lay: L.KAWARA, tw: 2, gc: red });
  }, true);
  // 大殿：反りのある大屋根
  place(K(16.05), gb => {
    const x = -56, y = -3;
    bx(gb, x, y, 0, 30, 2.5, 52, [.72, .7, .64]); bx(gb, x, y + 2.5, 0, 24, 9, 44, [.86, .82, .72]);
    for (let z = -20; z <= 20; z += 5) bx(gb, x + 12.3, y + 2.5, z, .7, 9, .9, [.55, .2, .14]);
    gb.gable(x - 19, -29, x + 19, 29, y + 11.5, 6, { c: [.26, .34, .34], lay: L.KAWARA, tw: 2, gc: [.86, .82, .72] });
    bx(gb, x, y + 15, 0, 14, 3, 40, [.86, .82, .72]);
    gb.gable(x - 13, -26, x + 13, 26, y + 18, 9, { c: [.24, .31, .32], lay: L.KAWARA, tw: 2, gc: [.86, .82, .72] });
    bx(gb, x, y + 26.6, 0, 1.2, 1.4, 50, [.2, .25, .26]);
  }, true);
  // 東京タワー：裾が反って広がる赤白の格子塔。大展望台と特別展望台
  place(K(16.33), gb => {
    const x = -88, y = -3, H = 195, red = [.93, .32, .12], white = [.96, .95, .92];
    const half = t => 2.2 + 28 * Math.pow(1 - t, 2.4), N = 14;
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, w0 = half(t0), w1 = half(t1), c = { c: Math.floor(k / 2) % 2 ? white : red };
      for (let n = 0; n < 4; n++) {
        const [ax, az] = C[n], [bx_, bz] = C[(n + 1) % 4];
        const A0 = [x + ax * w0, y + H * t0, az * w0], A1 = [x + ax * w1, y + H * t1, az * w1], B0 = [x + bx_ * w0, y + H * t0, bz * w0], B1 = [x + bx_ * w1, y + H * t1, bz * w1];
        gb.beam(A0, A1, 1.4 - t0 * .8, c); gb.beam(A1, B1, .6, c);
        if (k > 0) { gb.beam(A0, B1, .38, c); gb.beam(B0, A1, .38, c); }
      }
    }
    // 脚元のアーチとフットタウン
    for (const z of [-half(0), half(0)]) for (let k = 0; k < 8; k++) { const f = i => { const t = i / 8; return [x - half(.04) + t * 2 * half(.04), y + 6 + 11 * Math.sin(Math.PI * t), z * .93]; }; gb.beam(f(k), f(k + 1), .7, { c: red }); }
    bx(gb, x, y, 0, 30, 9, 30, [.82, .8, .76], 'OFFICE2');
    for (const [t, wd, h] of [[.45, 8, 8], [.75, 4.6, 5]]) { const s2 = half(t) + wd * .45; bx(gb, x, y + H * t, 0, s2 * 2, h, s2 * 2, [.95, .94, .9]); bx(gb, x, y + H * t + h * .35, 0, s2 * 2 + .2, h * .3, s2 * 2 + .2, [.18, .24, .3]); }
    for (let k = 0; k < 6; k++) bx(gb, x, y + H + k * 7, 0, 2 - k * .25, 7, 2 - k * .25, k % 2 ? white : red);
  }, true);

  // ───────── 一ノ橋JCT：古川の上を走り、左へ2号目黒線が分かれる ─────────
  along(16.5, 17.1, 20, (g, s, e) => { w.water(g, s, e, 11, 26, w.roadY(s) - 4); face(g, s, e, 26, -9, -2, { c: [.6, .58, .52], lay: L.ROCK }); });
  const meguro = w.greenSign(['2 目黒', '↖'], { bg: '#006b3c', scale: .85 });
  place(K(16.7), gb => { bx(gb, 10.9, 0, 0, .3, 7.6, .3, [.68, .7, .72]); bx(gb, .15, 0, 0, .3, 7.6, .3, [.68, .7, .72]); gb.box(0, 7.3, -.15, 10.9, 7.6, .15, { c: [.68, .7, .72] }); board(gb, 10, 3.6, 5.8, 9.4, -.2, meguro); });
}
