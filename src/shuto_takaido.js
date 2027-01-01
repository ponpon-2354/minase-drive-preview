// R7 大2：高井戸IC。右側（u<0、実形データのランプ）の足元に地上の側道を通し、環八との交差・ランプの接続を見せる。
// 側道は地上（groundAt）の2車線＋歩道。ランプの接地点（s=32.96/33.24、u≈-20）から斜めの取り付け路で側道につなぐ。
import { L } from './textures.js?v=0.9.42';
import { kit, K } from './shuto_kit.js?v=0.9.42';
import { groundAt } from './shuto_ground.js?v=0.9.42';

const A = 32.72, B = 34.06, U0 = 24, U1 = 31, SW = 35;
export function buildTakaido(w) {
  const { along, G, gflat, place, land } = kit(w);
  const sd = -1;
  const asph = { c: [.36, .37, .38], lay: L.ASPHALT }, walk = { c: [.68, .66, .62] }, line = { c: [.93, .93, .9] }, yel = { c: [.9, .72, .2] };
  const links = [[32.88, 26, 32.96, 21.5], [33.24, 20.5, 33.33, 27]];
  // 幅6の取り付け路の本線側の縁が各帯に届く範囲だけ、縁石と白線を切る。
  const gaps = outer => links.map(([a, u, b, v]) => {
    const cross = K(a + (b - a) * (outer + 3 - u) / (v - u));
    return u > v ? [K(a), Math.min(K(b), cross)] : [Math.max(K(a), cross), K(b)];
  });
  const curb = gaps(U0 - .3), stripe = gaps(U0 + .45);
  // 側道本体
  along(A, B, 12, (g, s, e) => {
    gflat(g, s, e, sd * U0, sd * U1, .05, asph);
    gflat(g, s, e, sd * (U1 + .3), sd * SW, .16, walk);          // 外側の歩道
    const interrupted = (ranges, u, v, y, mat) => {
      let start = s;
      for (const [a, b] of ranges) {
        if (b <= start || a >= e) continue;
        if (start < a) gflat(g, start, a, sd*u, sd*v, y, mat);
        start = b;
      }
      if (start < e) gflat(g, start, e, sd*u, sd*v, y, mat);
    };
    interrupted(curb, U0 - .3, U0 - 1.2, .16, walk);
    interrupted(stripe, U0 + .25, U0 + .45, .08, line);
    gflat(g, s, e, sd * (U1 - .45), sd * (U1 - .25), .08, line);
    gflat(g, s, e, sd * (U0 + U1) / 2 - .12, sd * (U0 + U1) / 2 + .12, .08, yel);
  });
  // ランプ接地点から側道への取り付け路（斜め）
  for (const [k0, u0, k1, u1] of links) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const sa = K(k0) + (K(k1) - K(k0)) * i / n, sb = K(k0) + (K(k1) - K(k0)) * (i + 1) / n, ua = u0 + (u1 - u0) * i / n, ub = u0 + (u1 - u0) * (i + 1) / n;
      w.add(sa, g => g.s.quadN(G(sa, sd * (ua - 3), .06), G(sa, sd * (ua + 3), .06), G(sb, sd * (ub + 3), .06), G(sb, sd * (ub - 3), .06), [0, 1, 0], asph));
    }
  }
  // 両端の交差街路（環八側へ出る道）。幅12、地上
  for (const km of [A + .02, B - .02]) {
    const s0 = K(km), ee = s0 + 9;
    for (let u = U0 - 1; u < 190; u += 24) w.add(s0, g => {
      const ub = Math.min(190, u + 24);
      g.s.quadN(G(s0, sd * u, .05), G(s0, sd * ub, .05), G(ee, sd * ub, .05), G(ee, sd * u, .05), [0, 1, 0], asph);
      g.s.quadN(G(s0 + 4.4, sd * u, .08), G(s0 + 4.4, sd * ub, .08), G(s0 + 4.6, sd * ub, .08), G(s0 + 4.6, sd * u, .08), [0, 1, 0], yel);
    });
  }
  // 側道の街路灯・信号・「高井戸IC」案内
  const ic = w.greenSign(['高井戸IC', '環八通り'], { bg: '#006b3c', scale: 2 });
  for (let s = K(A + .1); s < K(B); s += 38) land(s, gb => {
    const x = sd * (U1 + 1.4); gb.box(x - .12, -9, -.12, x + .12, -9 + 7.5, .12, { c: [.45, .47, .48] }); gb.box(x - .35, -9 + 7.4, -.2, x + .1, -9 + 7.7, .2, { c: [.9, .85, .6], mat: 8 });
  });
  place(K(32.62), gb => { // 側道入口の案内（本線の右外に立つ）
    gb.box(-17.1, -9, -.15, -16.9, 7, .15, { c: [.65, .67, .69] });
    gb.panel(-14, 0, -20, 0, 4.2, 6.6, .08, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: ic });
  });
}
