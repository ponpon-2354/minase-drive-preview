// 箱崎PAのビル外観：JCTの左側を外壁と屋根で閉じた建物にする。ランプが建物に出入りする所は壁に開口を空ける。
// 本線に沿う (s,u) で張るのでカーブでも車道に出ない（|u|>=14.5）。形は簡略（実物の外形は要確認）。
import { L } from './textures.js?v=0.9.24';
import { groundAt } from './shuto_ground.js?v=0.9.24';
import { deckHit } from './shuto_pier.js?v=0.9.24';

const K = km => km * 60000 / 41.3, U0 = 14.5, U1 = 66, S0 = -45, S1 = 85, MID = K(9.7);
export const inHakozaki = (s, u) => s > MID + S0 - 8 && s < MID + S1 + 8 && u > U0 - 3 && u < U1 + 8;

export function buildHakozaki(w) {
  const ry = w.roadY(MID), gy = groundAt(MID) - 1, TOP = ry + 30;
  const P = (s, u, y) => { const p = w.pos(MID + s, u); return [p[0], y, p[2]]; };
  const FR = w.routes[2]; // N2-b: 実エッジの深川線がビルを貫く所も開口にする（桁の高さ範囲に掛かる所だけ）
  const fukHit = (x, z, y0, y1) => FR && y0 < FR.Y[0] + 4 && y1 > FR.Y[0] - .9 && FR.distTo(x, z) < 10.5 + 2.6;
  const open = (s, u, y0, y1) => { const p = w.pos(MID + s, u); return deckHit(w, p[0], p[2], 2.6, y0, y1) || fukHit(p[0], p[2], y0, y1); };
  const wallC = { c: [.8, .79, .74] }, band = { c: [.62, .64, .62] }, glass = { c: [.9, .93, .95], lay: L.OFFICE2 }, dark = { c: [.12, .13, .15], mat: 18 };
  // 高さの帯：[下端, 上端, 材]。路面+8〜16 の正面は吹き抜けの駐車階（中の床と車は facility 側）
  const rows = [[gy, ry - 4, wallC], [ry - 4, ry - 3, band], [ry - 3, ry + 3, glass], [ry + 3, ry + 4, band], [ry + 4, ry + 8, glass], [ry + 8, ry + 9, band], [ry + 9, ry + 15, dark], [ry + 15, ry + 16, band], [ry + 16, ry + 22, wallC], [ry + 22, ry + 23, band], [ry + 23, ry + 29, wallC], [ry + 29, TOP + 1.2, band]];
  // 長手の2面（本線側と外側）
  for (const u of [U0, U1]) for (let s = S0; s < S1; s += 5) {
    w.add(MID + s, g => {
      const n = w.pos(MID + s, u === U0 ? -1 : 1), c = w.pos(MID + s, 0), N = [n[0] - c[0], 0, n[2] - c[2]];
      for (const [y0, y1, m] of rows) {
        if (open(s + 2.5, u, y0, y1)) continue;
        g.s.quadN(P(s, u, y0), P(s + 5, u, y0), P(s + 5, u, y1), P(s, u, y1), N, m);
        g.s.quadN(P(s, u, y0), P(s + 5, u, y0), P(s + 5, u, y1), P(s, u, y1), [-N[0], 0, -N[2]], { c: [.4, .41, .4] });
      }
      if (s % 10 === 0 && !open(s, u, gy, TOP)) g.s.beam(P(s, u + (u === U0 ? -.15 : .15), gy), P(s, u + (u === U0 ? -.15 : .15), TOP), .35, { c: [.7, .69, .64] });
    });
  }
  // 両端の面
  for (const [s, dir] of [[S0, -1], [S1, 1]]) w.add(MID + s, g => {
    const h = w.at(MID + s).h, N = [Math.sin(h) * dir, 0, Math.cos(h) * dir];
    for (let u = U0; u < U1 - .1; u += 5.15) for (const [y0, y1, m] of rows) {
      if (open(s, u + 2.6, y0, y1)) continue;
      g.s.quadN(P(s, u, y0), P(s, u + 5.15, y0), P(s, u + 5.15, y1), P(s, u, y1), N, m);
      g.s.quadN(P(s, u, y0), P(s, u + 5.15, y0), P(s, u + 5.15, y1), P(s, u, y1), [-N[0], 0, -N[2]], { c: [.4, .41, .4] });
    }
  });
  // 屋根と屋上の設備
  for (let s = S0, i = 0; s < S1; s += 10, i++) w.add(MID + s + 5, g => {
    g.s.quadN(P(s, U0, TOP), P(s, U1, TOP), P(s + 10, U1, TOP), P(s + 10, U0, TOP), [0, 1, 0], { c: [.55, .57, .56] });
    g.s.quadN(P(s, U0, TOP - .6), P(s, U1, TOP - .6), P(s + 10, U1, TOP - .6), P(s + 10, U0, TOP - .6), [0, -1, 0], { c: [.45, .46, .45] });
    if (i % 2) { const p = P(s + 5, 28 + (i % 3) * 10, TOP); g.s.box(p[0] - 3, TOP, p[2] - 3, p[0] + 3, TOP + 2.6, p[2] + 3, { c: [.72, .73, .72] }); }
  });
  // 大きな館名：本線側の壁と、手前（西行きから見える）の端の面
  const sign = w.greenSign(['箱崎PA', 'このビルの3階'], { bg: '#0b4f8a', scale: 2.4 });
  w.add(MID + 10, g => { const a = P(-6, U0 - .3, 0), b = P(28, U0 - .3, 0), n = w.pos(MID + 10, -1), c = w.pos(MID + 10, 0); g.s.panel(a[0], a[2], b[0], b[2], ry + 17, ry + 27, .1, [n[0] - c[0], 0, n[2] - c[2]], { c: [1, 1, 1], mat: 16, lay: sign }); });
  w.add(MID + S0, g => { const h = w.at(MID + S0).h, a = P(S0 - .3, 44, 0), b = P(S0 - .3, U0 + 1, 0); g.s.panel(a[0], a[2], b[0], b[2], ry + 18, ry + 28, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay: sign }); });
}
