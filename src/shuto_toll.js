// 首都高の本線料金所：車線の間にブース島とブースを置き、大屋根を架ける。外側は料金所広場へ広がる。
// ブース島には当たり判定の壁を置く（先端は尖らせて横へ滑る）。食い込み検査では料金所の前後を除外して別枠で数える。
import { L } from './textures.js?v=0.9.15';
import { kit, K } from './shuto_kit.js?v=0.9.15';

// side: 1=西行き側(u>0), -1=東行き側(u<0)。isl=島の中心の|u|, edge=広場の端の|u|
export const TOLLS = [
  { km: 6.4, name: '錦糸町本線料金所', sides: [1, -1], isl: [4.35, 8.4, 12.3], edge: 15.2, flat: 80, taper: 90 },
  { km: 14.05, name: '汐留料金所', sides: [1, -1], isl: [4.35, 8.4, 11.6], edge: 13.7, flat: 60, taper: 80 },
  { km: 30.85, name: '永福料金所', sides: [-1], isl: [4.35, 8.4, 12.3], edge: 15.4, flat: 80, taper: 90 }, // 上り（東行き）専用
  { km: 37.5, name: '三鷹本線料金所', sides: [1, -1], isl: [4.35, 8.4, 13, 18, 23.5, 29, 34.5], edge: 38.5, flat: 160, taper: 130 }
];
// その地点の広場の端の|u|（料金所でなければ 0）
export function plazaEdge(s, side) {
  for (const t of TOLLS) {
    if (!t.sides.includes(side)) continue;
    const d = Math.abs(s - K(t.km)); if (d < t.flat + t.taper) return 10.05 + (t.edge - 10.05) * Math.min(1, (t.flat + t.taper - d) / t.taper);
  }
  return 0;
}

// 料金所の前後で通常の車線境界線を消し、島を避ける導流線に差し替える範囲
const markLen = t => t.flat + t.taper * .6;
export const tollMarked = (s, side) => TOLLS.some(t => t.sides.includes(side) && Math.abs(s - K(t.km)) < markLen(t));

export function buildToll(w) {
  const { place, along, P, flat, bx } = kit(w);
  const etc = w.greenSign(['ETC'], { bg: '#6a2a9a', scale: 3 }), gen = w.greenSign(['一般'], { bg: '#006b3c', scale: 3 }), mix = w.greenSign(['ETC/一般'], { bg: '#1d4f9c', scale: 2 });
  for (const t of TOLLS) {
    const s0 = K(t.km), half = (t.flat + t.taper) / (60000 / 41.3);
    // 広場の舗装と外周の高欄
    along(t.km - half, t.km + half, 10, (g, s, e) => {
      for (const sd of t.sides) {
        const a = plazaEdge(s + .1, sd) || 10.05, b = plazaEdge(e - .1, sd) || 10.05;
        const A = P(s, sd * 10.4, -.05), B = P(s, sd * (a + .6), -.05), C = P(e, sd * (b + .6), -.05), D = P(e, sd * 10.4, -.05);
        g.s.quadN(A, B, C, D, [0, 1, 0], { c: [.43, .44, .45], lay: L.ASPHALT });
        const dn = p => [p[0], p[1] - 1.35, p[2]];
        g.s.quadN(dn(A), dn(B), dn(C), dn(D), [0, -1, 0], { c: [.6, .61, .6] });
        const q = P(s, sd * a, 0), r = P(e, sd * b, 0), up = (p, h) => [p[0], p[1] + h, p[2]];
        g.s.quadN(up(q, -1.4), up(r, -1.4), up(r, 1.1), up(q, 1.1), [-sd * Math.cos(w.at(s).h), 0, sd * Math.sin(w.at(s).h)], { c: [.72, .72, .69] });
        g.s.beam(up(q, 1.4), up(r, 1.4), .1, { c: [.55, .57, .58] });
      }
    });
    // 島の当たり判定：先端（±16.2）→側面（±13）の六角形の輪郭を線分の壁にする
    { const a = w.at(s0), c = Math.cos(a.h), n = Math.sin(a.h), W = (x, z) => [a.x + c * x + n * z, a.z - n * x + c * z];
      for (const sd of t.sides) for (const u of t.isl) {
        const x = sd * u, ring = [[x, -16.2], [x + .55, -13], [x + .55, 13], [x, 16.2], [x - .55, 13], [x - .55, -13]].map(p => W(...p));
        ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; w.W.addWall(p[0], p[1], q[0], q[1], a.y - 4, a.y + 5); });
        const m0 = W(x, -15), m1 = W(x, 15); w.W.addWall(m0[0], m0[1], m1[0], m1[1], a.y - 4, a.y + 5); // 中心線にも置く（車の角が島の幅の中に残らないように）
      } }
    const name = w.greenSign([t.name, 'TOLL GATE'], { bg: '#006b3c', scale: 1.1 });
    place(s0, gb => {
      const both = t.sides.length === 2;
      for (const sd of t.sides) {
        const X = u => sd * u, box = (u0, u1, y0, y1, z0, z1, c, o) => gb.box(Math.min(X(u0), X(u1)), y0, z0, Math.max(X(u0), X(u1)), y1, z1, { c, ...o });
        for (const u of t.isl) {
          box(u - .55, u + .55, 0, .38, -13, 13, [.76, .76, .72]); // 島
          for (const d of [-1, 1]) for (let k = 0; k < 4; k++) box(u - .5 + k * .04, u + .5 - k * .04, 0, .55 - k * .03, d * (13 + k * .8) - .4, d * (13 + k * .8) + .4, k % 2 ? [.1, .1, .1] : [.95, .76, .12]); // 島の先端の黄黒
          box(u - .46, u + .46, .38, 1.3, -1.7, 1.7, [.86, .87, .85]); box(u - .48, u + .48, 1.3, 2.3, -1.6, 1.6, [.16, .24, .32]); box(u - .52, u + .52, 2.3, 2.75, -1.85, 1.85, [.9, .91, .9]); // ブース
          for (const z of [-3.6, 3.6]) box(u - .16, u + .16, .38, 5.4, z - .16, z + .16, [.66, .68, .7]); // 屋根の柱
          for (const z of [-10, 10]) { box(u - .07, u + .07, .38, 2.6, z - .07, z + .07, [.5, .52, .54]); box(u - .28, u + .28, 2.6, 3.1, z - .18, z + .18, [.2, .2, .24]); box(u - .1, u + .1, 3.1, 3.3, z - .1, z + .1, [.7, .35, .9], { mat: 8 }); }
        }
        // 大屋根と車線ごとの表示灯・案内板（進入側の面）
        const E = t.edge - .4;
        box(0, E, 5.4, 6.15, -7, 7, [.84, .85, .85], { bottom: true });
        for (const z of [-7.12, 7]) box(0, E, 5.75, 6.15, z, z + .12, [.12, .45, .32]);
        box(E - .3, E, 0, 5.4, -.3, .3, [.65, .67, .69]);
        const U = [.35, ...t.isl, t.edge], front = -sd * 7.3; // 西行きは -z 面、東行きは +z 面が進入側
        for (let i = 0; i < U.length - 1; i++) {
          const c = (U[i] + U[i + 1]) / 2; if (U[i + 1] - U[i] < 2.4) continue;
          box(c - .5, c + .5, 5.2, 5.4, front - .12, front + .12, i === 0 ? [.55, .25, .75] : [.2, .85, .45], { mat: 8 });
          const lay = i === 0 ? etc : i === 1 ? mix : gen, a = X(c) + sd * 1.35, b = X(c) - sd * 1.35;
          gb.panel(a, front, b, front, 6.25, 7.75, .08, [0, 0, -sd], { c: [1, 1, 1], mat: 16, lay });
          gb.panel(b, front, a, front, 6.25, 7.75, 0, [0, 0, sd], { c: [.45, .47, .48] }); // 裏は灰色
        }
        const a = X(7.6), b = X(1.4);
        gb.panel(a, front * .6, b, front * .6, 7.9, 10.3, .05, [0, 0, -sd], { c: [1, 1, 1], mat: 16, lay: name });
        gb.panel(b, front * .6, a, front * .6, 7.9, 10.3, 0, [0, 0, sd], { c: [.45, .47, .48] });
        { // R7：遠くから料金所と分かる高い名称板（低い大屋根だけでは約300m手前まで見えなかった）
          const A = X(t.edge - 2.5), B = X(2.2), fz = front * .6;
          gb.panel(A, fz, B, fz, 12.5, 17, .05, [0, 0, -sd], { c: [1, 1, 1], mat: 16, lay: name });
          gb.panel(B, fz, A, fz, 12.5, 17, 0, [0, 0, sd], { c: [.45, .47, .48] });
          gb.box(Math.min(A, B), 12.2, fz - .15, Math.max(A, B), 12.5, fz + .15, { c: [.65, .67, .69] });
          for (const u of [2.2, t.edge - 2.5]) box(u - .25, u + .25, 0, 12.5, fz - .25, fz + .25, [.65, .67, .69]);
          box(0, E, 6.15, 6.6, front - .2, front + .2, [.95, .55, .1]); // 大屋根の縁の橙帯
        }
        for (const x of [1.6, 7.4]) box(x - .1, x + .1, 6.15, 7.9, front * .6 - .1, front * .6 + .1, [.65, .67, .69]);
      }
      // 中央の柱（分離帯の中）
      for (const z of [-3.6, 3.6]) gb.box(-.34, 0, z - .34, .34, 5.4, z + .34, { c: [.65, .67, .69] });
      if (!both) gb.box(-.34, 5.4, -7, .34, 6.15, 7, { c: [.84, .85, .85], bottom: true });
      if (t.km === 37.5) bx(gb, 46, -9, 10, 12, 19.4, 26, [.86, .86, .83], 'OFFICE2'); // 管理事務所
    }, true);
    // 車線の線はブースの車線へ誘導する：島の列へ向かって広がり、島の手前で左右に分かれる（進入側・退出側とも）
    for (const sd of t.sides) for (const d of [1, -1]) for (const u of t.isl) {
      const L0 = markLen(t), path = [[L0, Math.min(u, u > 5 ? 7.85 : u)], [38, u]];
      const seg = (z0, u0, z1, u1, dashed) => { const n = Math.ceil((z0 - z1) / 5);
        for (let i = 0; i < n; i++) { if (dashed && i % 2) continue;
          const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, ua = u0 + (u1 - u0) * i / n, ub = u0 + (u1 - u0) * (i + 1) / n, A = s0 - d * a, B = s0 - d * b;
          w.add(A, g => g.d2.quadN(P(A, sd * (ua - .09), .02), P(A, sd * (ua + .09), .02), P(B, sd * (ub + .09), .02), P(B, sd * (ub - .09), .02), [0, 1, 0], { c: [1, 1, 1] }));
        } };
      seg(path[0][0], path[0][1], path[1][0], path[1][1], true);
      for (const v of [u - .75, u + .75]) { seg(38, u, 18, v, false); seg(18, v, 2, v, false); }
    }
    // 進入側の島の手前のゼブラ
    for (const sd of t.sides) w.add(s0 - sd * 28, g => {
      for (const u of t.isl) for (let k = 0; k < 6; k++) {
        const z = s0 - sd * (18 + k * 3.4), hw = .55 * (1 - k / 7);
        g.d2.quadN(P(z, sd * (u - hw), .025), P(z, sd * (u + hw), .025), P(z - sd * 1.6, sd * (u + hw), .025), P(z - sd * 1.6, sd * (u - hw), .025), [0, 1, 0], { c: [.93, .93, .9] });
      }
    });
  }
}
