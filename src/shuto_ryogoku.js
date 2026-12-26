// 首都高 両国JCT → 6号向島線（隅田川西岸）→ 箱崎JCT の固有地物。西行き基準：実形では隅田川は左（u>0）。
import { L } from './textures.js?v=0.9.23';
import { kit, K } from './shuto_kit.js?v=0.9.23';
import { girderBridge, cableStayedBridge, suspensionBridge, deckArchBridge, tiedArchBridge } from './shuto_bridges.js?v=0.9.23';
import { groundAt } from './shuto_ground.js?v=0.9.23';

const RESERVED = [[7.7, 8.38, -1], [8.38, 8.55, -1], [8.38, 9.55, 1], [9.8, 10.4, -1]];
export const reservedRyogoku = (s, side) => RESERVED.some(([a, b, sd]) => sd === side && s >= K(a) - 25 && s < K(b) + 25);
// 竪川の上は両側の高欄を透かして川面を見せる。両国の手前は右（北）の高欄を透かして、上流の橋を見せる
export const openRail = (s, side) => (s > K(1.8) && s < K(2.45)) || (s > K(21.84) && s < K(22.0)) || (s > K(3.21) && s < K(8.42)) || (side < 0 && s > K(8.08) && s < K(8.38)) || (side > 0 && s > K(8.55) && s < K(9.56)) || (s > K(10.73) && s < K(10.83)); // 後半は日本橋川と、6号左の隅田川を見せる
export function buildRyogoku(w) {
  const { place, land, along, P, G, gflat, flat, face, bx, board, sideBoard, tree, ramp, overpass } = kit(w);

  // ───────── 隅田川の対岸（左）：隅田川テラスと街並み。水面と護岸は shuto_ground.js ─────────
  // 対岸（川の左岸＝u の大きい側）の u。川は 8.75:202／9.0:180／9.25:319／9.5:428 と本線から離れる（R6-8。shuto_ground.js の隅田川の中心＋半幅）。テラス・街並みはこれに追随
  const FARB = [[8.75, 202], [9.0, 180], [9.25, 319], [9.5, 428]];
  const farU = s => { const km = s * 41.3 / 60000; let i = 0; while (i < FARB.length - 2 && FARB[i + 1][0] < km) i++; const [k0, u0] = FARB[i], [k1, u1] = FARB[i + 1]; return u0 + (u1 - u0) * Math.max(0, Math.min(1, (km - k0) / (k1 - k0))); };
  along(8.75, 9.46, 20, (g, s, e) => { const fs = farU(s), fe = farU(e), q = (a, b, y, o) => g.s.quadN(G(s, fs + a, y), G(s, fs + b, y), G(e, fe + b, y), G(e, fe + a, y), [0, 1, 0], o); q(4, 15, .14, { c: [.42, .58, .32], lay: L.GRASS }); q(15, 55, .1, { c: [.52, .52, .51], lay: L.ASPHALT }); });
  // 両国大橋（首都高）：川に立つ橋脚、側面の桁、高い欄干と灯り、両端の親柱と橋名
  along(8.38, 8.55, 8, (g, s, e) => {
    for (const sd of [1, -1]) {
      const n = P(s, sd, 0), c = P(s, 0, 0), N = [n[0] - c[0], 0, n[2] - c[2]];
      g.s.quadN(P(s, sd * 10.8, -3), P(e, sd * 10.8, -3), P(e, sd * 10.8, .5), P(s, sd * 10.8, .5), N, { c: [.2, .5, .72] });
      g.s.beam(P(s, sd * 10.7, 2.1), P(e, sd * 10.7, 2.1), .32, { c: [.3, .66, .9] });
      g.s.beam(P(s, sd * 10.7, .6), P(e, sd * 10.7, .6), .24, { c: [.86, .88, .88] });
      for (let t = s; t < e; t += 2) g.det.beam(P(t, sd * 10.7, .5), P(t, sd * 10.7, 2.1), .14, { c: [.3, .66, .9] });
    }
    g.s.quadN(P(s, -10.8, -3), P(s, 10.8, -3), P(e, 10.8, -3), P(e, -10.8, -3), [0, -1, 0], { c: [.3, .42, .5] });
  });
  // 鋼箱桁を支える門型橋脚（路面より上には何も立てない）
  for (let s = K(8.38) + 12; s < K(8.55); s += 36) place(s, gb => {
    for (const x of [-8.2, 8.2]) { bx(gb, x, -9, 0, 3, 4.6, 3.6, [.74, .72, .66]); }
    gb.box(-11, -4.6, -2, 11, -3, 2, { c: [.7, .69, .64], bottom: true });
  });
  const ohashi = w.greenSign(['両国大橋', '隅田川'], { bg: '#1d5a8a', scale: 1.6 });
  place(K(8.385) - 4, gb => { bx(gb, 11.6, 0, 0, .3, 2.6, .3, [.6, .62, .62]); board(gb, 17.6, 11.4, 2.4, 5.8, 0, ohashi); });
  for (let s = K(8.75), j = 0; s < K(9.45); s += 31, j++) land(s, gb => {
    const c = [[.84, .82, .76], [.7, .74, .78], [.8, .68, .6], [.9, .9, .9]][j % 4];
    const f = farU(s);
    bx(gb, f + 27 + (j % 3) * 9, -9, 0, 16, 12 + (j * 7) % 22, 22, c, 'OFFICE2');
    tree(gb, f + 7, -9, 8, 1.1);
  });
  // ───────── 隅田川の橋（形は shuto_bridges.js） ─────────
  const nameplate = (km, name, bg, sd) => { const lay = w.greenSign([name], { bg, scale: 2.4 }); place(K(km) - 6, gb => { bx(gb, sd * 11.6, 0, 0, .3, 3.2, .3, [.6, .62, .62]); board(gb, sd > 0 ? 17 : -11.2, sd > 0 ? 11.2 : -17, 2.2, 3.9, 0, lay); }); };
  // 新大橋・清洲橋（左）。橋は本線と直角に川を渡る（R6-8：川の位置が本線から離れたので長さ・位置を追随。新大橋は川 u≒18〜180、清洲橋は u≒170〜380）
  land(K(8.98), gb => cableStayedBridge(gb, 8, 192, 2, -4.5), true, 2.9);
  land(K(9.38), gb => suspensionBridge(gb, 155, 395, 2, -4.5), true, 2.9);
  // 両国橋・蔵前橋・吾妻橋は渡河点より上流（北）。自車の高架に隠れないよう、橋面は路面より少し高くしてある。実形どおり 7号の東側から右前方に斜めに見える。
  // 川は南北、橋は東西。北向きの川を世界座標で作る（距離は圧縮：実距離は約0.2/0.8/2.1km北）
  {
    const C = { ...w.at(K(8.46)), y: groundAt(K(8.46)) + .9 }, YAW = -Math.PI / 2; // 局所 x=西（橋の長さ方向）, z=北（上流）
    const world = (x, z, fn) => w.W.add(C.x - z, C.z + x, g => {
      const n0 = g.s.a.length; g.s.setXf(C.x, C.y, C.z, YAW); fn(g.s); g.s.clearXf();
      const v = g.s.a; for (let i = n0 + 11; i < v.length; i += 13) if (v[i] < 100) v[i] += 100;
    });
    const WY = -2.5, HL = 44;
    for (let z = 70; z < 420; z += 26) world(0, z + 13, gb => {
      for (const sd of [1, -1]) {
        tree(gb, sd * (HL + 7), -.9, z + 12, 1);
        if (sd > 0) { const k = (z / 26) | 0; bx(gb, HL + 30 + (k % 3) * 12, -.9, z + 13, 16, 12 + (k * 7) % 9, 20, [[.84, .82, .76], [.7, .74, .78], [.8, .68, .6]][k % 3], 'OFFICE2'); }
      }
    });
    world(0, 220, gb => { gb.setXf(...tr(C, 220), YAW); girderBridge(gb, -HL, HL, 5, WY); });
    world(0, 295, gb => { gb.setXf(...tr(C, 295), YAW); deckArchBridge(gb, -HL, HL, 8, WY); });
    world(0, 375, gb => { gb.setXf(...tr(C, 375), YAW); tiedArchBridge(gb, -HL, HL, 4, WY, 15); });
    function tr(c, z) { return [c.x - z, c.y, c.z]; } // 北へ z
  }
  nameplate(8.24, '両国橋', '#2f4f46', -1); nameplate(8.98, '新大橋', '#8a4a10', 1); nameplate(9.38, '清洲橋', '#14508a', 1);

  // ───────── 両国：国技館（緑の方形大屋根）と江戸東京博物館 ─────────
  const kokugi = w.greenSign(['両国国技館'], { bg: '#4a1f1a', scale: 2.4 });
  land(K(8.03), gb => {
    const x = -250, y = -4, h = 15, a = 30, wall = [.86, .83, .74], roof = { c: [.2, .5, .4] };
    bx(gb, x, -9, 0, 52, y + 9, 52, [.7, .68, .62]); bx(gb, x, y, 0, 52, h, 52, wall); bx(gb, x, y + h - 1.6, 0, 54, 1.6, 54, [.6, .22, .16]);
    const top = [x, y + h + 17, 0], c = [[x - a, y + h, -a], [x + a, y + h, -a], [x + a, y + h, a], [x - a, y + h, a]];
    for (let i = 0; i < 4; i++) { gb.tri(c[i], c[(i + 1) % 4], top, roof, [0, 0], [0, 0], [0, 0], [x, y, 0]); gb.beam(c[i], top, .6, { c: [.12, .32, .27] }); }
    bx(gb, x, y + h + 16, 0, 5, 3, 5, [.2, .5, .4]); bx(gb, x, y + h + 19, 0, 2, 3, 2, [.9, .74, .25]);
    sideBoard(gb, x + 26.2, -13, 13, y + 6, y + 11.5, kokugi);
  }, true);
  land(K(7.8), gb => { const x = -262; for (const dx of [-9, 9]) for (const dz of [-12, 12]) bx(gb, x + dx, -9, dz, 5, 22, 5, [.74, .73, .7]); bx(gb, x, 13, 0, 40, 6, 60, [.84, .84, .82]); bx(gb, x, 19, 0, 46, 8, 66, [.78, .79, .78]); bx(gb, x, 27, 0, 30, 4, 50, [.66, .68, .7]); }, true);

  // 総武線（高速の背骨と平行に走る高架の鉄道。実測：国技館（u=-250）のさらに向こう、実約410m＝k=1.436で u≈-590。R6-11で -150 から補正）
  const U = -590; // 総武線の高架の u
  along(7.55, 8.36, 24, (g, s, e) => {
    g.s.beam(G(s, U, 9), G(e, U, 9), 2, { c: [.66, .65, .6] });
    for (const d of [-5, 5]) { g.s.beam(G(s, U + d, 10.4), G(e, U + d, 10.4), 1, { c: [.8, .78, .72] }); g.det.beam(G(s, U + d * .4, 10.2), G(e, U + d * .4, 10.2), .25, { c: [.45, .4, .36] }); }
    const p = G(s, U, 8); g.s.box(p[0] - 1.5, groundAt(s) - 1, p[2] - 1.5, p[0] + 1.5, p[1], p[2] + 1.5, { c: [.68, .67, .63] });
  });
  land(K(7.95), gb => { for (let c = 0; c < 8; c++) { const z = c * 11 - 44; gb.box(U - 2, 1.4, z, U + 2, 5, z + 10.4, { c: [.9, .91, .92] }); gb.box(U + 2.05, 3, z + .6, U + 2.1, 4.2, z + 9.8, { c: [.15, .22, .3] }); gb.box(U + 2.06, 2, z, U + 2.11, 2.7, z + 10.4, { c: [.95, .8, .1] }); } });
  // ───────── 箱崎：T-CAT、頭上に重なるJCTのデッキ ─────────
  // 本線に沿ってかぶさる上層デッキ（天井）。橋脚は路端の外
  along(9.98, 10.28, 18, (g, s, e) => {
    g.s.quadN(P(s, -12, 7.4), P(s, 12, 7.4), P(e, 12, 7.4), P(e, -12, 7.4), [0, -1, 0], { c: [.46, .47, .46] });
    for (const u of [-12, 12]) { g.s.beam(P(s, u, 7.8), P(e, u, 7.8), .55, { c: [.62, .63, .6] }); g.s.beam(P(s, u, 7.15), P(e, u, 7.15), .22, { c: [.28, .5, .38] }); }
    for (const u of [-5, 5]) g.det.beam(P(s + 3, u, 7.25), P(s + 8, u, 7.25), .14, { c: [1, .86, .56], mat: 8 });
  });
  for (const s of [...Array.from({ length: 8 }, (_, j) => K(9.99) + j * 52).filter(s => s < K(10.27)), K(10.275)]) place(s, gb => { for (const x of [-13.6, 13.6]) bx(gb, x, -9, 0, 3.2, 16.6, 3.6, [.67, .67, .64]); gb.box(-15.2, 6.2, -1.6, 15.2, 7.4, 1.6, { c: [.6, .61, .59], bottom: true }); });
  // 箱崎PAの手前の案内（PA はビルの3階で、運転席からは見上げないと分からないため）
  const hakopa = w.greenSign(['箱崎PA ↖', 'このビルの3階'], { bg: '#0b4f8a', scale: 1.5 });
  place(K(9.62), gb => { bx(gb, 11.2, 0, 0, .3, 2.6, .3, [.6, .62, .62]); board(gb, 16.4, 10.9, 2.4, 5.4, 0, hakopa); });
  // 箱崎ロータリー：本線の下層の地上にある一方通行の環道。周りを街区が囲み、本線脇からランプが下りる（形は簡略・要確認）
  const RS = K(10.12), RU = -70, RR = 30;
  w.add(RS, g => {
    const gy = groundAt(RS), c = w.pos(RS, RU), N = 40;
    const at = (a, r, dy) => [c[0] + Math.cos(a) * r, gy + dy, c[2] + Math.sin(a) * r];
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2;
      g.s.quadN(at(a, RR - 11, .22), at(b, RR - 11, .22), at(b, RR, .22), at(a, RR, .22), [0, 1, 0], { c: [.24, .25, .27], lay: L.ASPHALT });
      for (const r of [RR - 10.6, RR - .4]) g.s.quadN(at(a, r - .2, .25), at(b, r - .2, .25), at(b, r + .2, .25), at(a, r + .2, .25), [0, 1, 0], { c: [.93, .93, .9] });
      if (i % 3 === 0) g.s.quadN(at(a, RR - 5.7, .26), at((a + b) / 2, RR - 5.7, .26), at((a + b) / 2, RR - 5.3, .26), at(a, RR - 5.3, .26), [0, 1, 0], { c: [.93, .93, .9] });
      g.s.quadN(at(a, 0, .4), at(a, RR - 11, .4), at(b, RR - 11, .4), at(b, 0, .4), [0, 1, 0], { c: [.38, .54, .3], lay: L.GRASS });
      g.s.beam(at(a, RR - 11, .45), at(b, RR - 11, .45), .5, { c: [.82, .8, .74] });
    }
    for (let k = 0; k < 9; k++) w.tree(g.s, 'green', c[0] + Math.cos(k * .7) * (4 + k), gy + .4, c[2] + Math.sin(k * .7) * (4 + k), .9, w.R);
  });
  ramp(9.84, 10.08, -1, 14.5, 52, 0, groundAt(K(10.08)) - w.roadY(K(10.08)) + .4); // 下層へ下りるランプ
  // ロータリーの取り付け道路（地上）：ランプの下端から環道へ、環道から本線の下の街路へ、先の街区へ
  for (const [a, b] of [[[K(10.08), -52], [K(10.1), -52]], [[K(10.095), -51], [RS, RU + RR - 5]], [[RS, RU + RR - 5], [RS, 16]], [[RS + RR - 5, RU], [K(10.4), RU]], [[RS, RU - RR + 5], [RS, -190]]]) {
    const A = w.pos(a[0], a[1]), B = w.pos(b[0], b[1]), dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 5.5, nz = dx / l * 5.5, gy = groundAt(RS) + .2;
    for (let t = 0, n = Math.ceil(l / 20); t < n; t++) {
      const at = k => [A[0] + dx * k / n, A[2] + dz * k / n], p = at(t), q = at(t + 1);
      w.W.add(p[0], p[1], g => {
        const V = (c, d, y = gy) => [c[0] + nx * d, y, c[1] + nz * d];
        g.s.quadN(V(p, -1), V(p, 1), V(q, 1), V(q, -1), [0, 1, 0], { c: [.24, .25, .27], lay: L.ASPHALT });
        for (const d of [-.9, .9]) g.s.quadN(V(p, d - .035, gy + .04), V(p, d + .035, gy + .04), V(q, d + .035, gy + .04), V(q, d - .035, gy + .04), [0, 1, 0], { c: [.93, .93, .9] });
      });
    }
  }
}
