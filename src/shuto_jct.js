// 首都高のJCT・出入口の形。分岐道路は実形データ(shuto_branches.js)、出入口の左右と位置も実形から（西行き基準）。
// 本線は1本の床版なので、右側の出口・合流は対向車線の外側に分かれる形で見え、手前の中央寄りに予告の門型を置く。
import { L } from './textures.js?v=0.9.14';
import { BRANCHES } from './shuto_branches.js?v=0.9.14';
import { K } from './shuto_kit.js?v=0.9.14';

// [cum km, 種類(x=出口・分岐, e=入口・合流), 側(1=左, -1=右), 案内の文字]
export const RAMPS = [
  [1.72, 'x', 1, 'C2 小松川JCT'], [5.75, 'x', 1, '錦糸町 出口'], [6.48, 'e', 1, ''], [9.16, 'x', -1, '箱崎 出口'], [9.53, 'x', -1, '9号 湾岸線'], [9.78, 'e', 1, ''],
  [10.21, 'x', -1, '神田橋・北池袋'], [10.74, 'e', -1, ''], [11.06, 'x', 1, '宝町 出口'], [11.51, 'x', -1, '京橋JCT'], [13.33, 'e', 1, ''], [13.99, 'e', 1, ''],
  [14.6, 'x', 1, '1 羽田線'], [15.11, 'e', 1, ''], [15.83, 'x', -1, '芝公園 出口'], [16.7, 'e', -1, ''], [16.8, 'x', 1, '2 目黒線'], [17.28, 'e', -1, ''],
  [17.34, 'x', -1, '飯倉 出口'], [18.24, 'x', -1, 'C1 霞が関'], [18.53, 'e', -1, ''], [20.01, 'x', 1, '高樹町 出口'], [21.74, 'e', 1, ''], [22.57, 'x', 1, '渋谷 出口'],
  [23.32, 'x', -1, '3 東名'], [25.54, 'e', -1, ''], [26.55, 'x', -1, '初台南 出口'], [27.04, 'x', -1, 'C2 5号方面'], [28.34, 'e', -1, ''],
  [30.82, 'x', 1, '永福 出口'], [31.22, 'e', -1, ''], [32.91, 'x', -1, '高井戸 出口'], [41.13, 'x', 1, '調布 出口']
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 急カーブの外側の赤白の矢羽根（半径約220m未満の所だけ）
export function curveChevrons(w, g, s0, s1) {
  for (let s = s0; s < s1 - 1; s += 10) {
    const k = (w.at(s + 15).h - w.at(s - 5).h) / 20; if (Math.abs(k) < 1 / 220) continue;
    const u = (k > 0 ? -1 : 1) * 10.02, p = w.pos(s, u, .2), q = w.pos(s + 5, u, .2), p2 = w.pos(s + 5, u, 1.15), q2 = w.pos(s, u, 1.15), n = w.pos(s, u > 0 ? -1 : 1), c = w.pos(s, 0);
    const N = [n[0] - c[0], 0, n[2] - c[2]];
    g.s.quadN(p, q, p2, q2, N, { c: [.82, .14, .13] });
    const r = w.pos(s + 5, u, .2), t = w.pos(s + 10, u, .2), t2 = w.pos(s + 10, u, 1.15), r2 = w.pos(s + 5, u, 1.15);
    g.s.quadN(r, t, t2, r2, N, { c: [.92, .92, .9] });
  }
}

export function buildJct(w) {
  const back = { c: [.45, .47, .48] }; // 標識の裏（東行きから鏡文字が見えないように）
  // ───────── 分岐・合流・立体交差する道路 ─────────
  const P = (s, u, dy) => w.pos(s, u, dy);
  for (const [half, pts] of BRANCHES) {
    let run = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [s, u, dy] = pts[i], [e, v, ey] = pts[i + 1], len = Math.hypot(e - s, v - u); run += len;
      if (len < .5 || len > 90) continue;
      const nx = -(v - u) / len, nz = (e - s) / len; // (u,s)平面の横向き
      const Q = (ss, uu, d, y) => P(ss + nx * d, uu + nz * d, y);
      const c = [Q(s, u, -half, dy), Q(s, u, half, dy), Q(e, v, half, ey), Q(e, v, -half, ey)], m = P((s + e) / 2, (u + v) / 2, (dy + ey) / 2);
      // 自分が通る車道（重なる段も含む）に掛かる板は置かない。山手トンネル内は外が見えないので作らない
      if ([...c, m].some(([x, y, z]) => w.roadNear(x, z, y - 1.4, y + 1.1)) || w.hitsLoop(m[0], m[2], m[0], m[2], 14) || w.inTunnelS((s + e) / 2)) continue;
      const pier = run > 30;
      if (pier) run = 0;
      w.add(clamp((s + e) / 2, -140, w.ROUTE_LEN + 90), g => {
        const at = (p, d) => [p[0], p[1] + d, p[2]];
        g.s.quadN(c[0], c[1], c[2], c[3], [0, 1, 0], { c: [.36, .37, .38], lay: L.ASPHALT });
        g.s.quadN(at(c[0], -1.15), at(c[1], -1.15), at(c[2], -1.15), at(c[3], -1.15), [0, -1, 0], { c: [.44, .46, .45] });
        // 桁の側面（緑灰の鋼桁）とコンクリートの高欄：どの高さからもデッキの重なりが読めるようにする
        for (const [a, b, o] of [[c[0], c[3], c[1]], [c[1], c[2], c[0]]]) {
          const n = [a[0] - o[0], 0, a[2] - o[2]];
          g.s.quadN(at(a, -1.15), at(b, -1.15), at(b, -.2), at(a, -.2), n, { c: [.34, .48, .42] });
          g.s.quadN(at(a, -.2), at(b, -.2), at(b, 1.05), at(a, 1.05), n, { c: [.76, .76, .72] });
          g.s.quadN(at(a, .02), at(b, .02), at(b, 1.05), at(a, 1.05), [-n[0], 0, -n[2]], { c: [.66, .66, .63] });
        }
        if (pier) { // T形の橋脚
          const gy = w.roadY((s + e) / 2) - 9, top = m[1] - 1.15;
          if (top > gy + 2 && !w.roadNear(m[0], m[2], gy, top, 12.5)) {
            g.s.box(m[0] - .8, gy, m[2] - .8, m[0] + .8, top - .9, m[2] + .8, { c: [.66, .66, .65] });
            const k = (half - .3) / half, mid = (p, q) => [(p[0] + q[0]) / 2, top - .45, (p[2] + q[2]) / 2], A = mid(c[0], c[3]), B = mid(c[1], c[2]), M = mid(A, B), to = p => [M[0] + (p[0] - M[0]) * k, p[1], M[2] + (p[2] - M[2]) * k];
            g.s.beam(to(A), to(B), .9, { c: [.62, .62, .6] });
          }
        }
      });
    }
  }
  // ───────── 本線側の導流帯と出口の案内（実形の位置と左右） ─────────
  for (const [km, kind, side, name] of RAMPS) {
    const s = K(km), tun = w.inTunnelS(s);
    const lay = name ? w.greenSign([name, side > 0 ? '↖ 左' : '右 ↗'], { bg: '#006b3c', scale: 1.15 }) : null;
    for (let t = s - 70; t < s + 30; t += 9) w.add(t, g => { // 白いゼブラ（左は路肩、右は中央寄り）
      const a = side > 0 ? 8.1 : .5, b = side > 0 ? 8.1 + 1.6 * clamp((t - s + 80) / 80, .15, 1) : .5 + .3;
      g.d2.quadN(P(t, a, .025), P(t, b, .025), P(t + 4, b, .025), P(t + 3, a, .025), [0, 1, 0], { c: [.93, .93, .9] });
    });
    if (kind !== 'x') { // 合流は黄色の注意板
      const m = w.greenSign(['合流注意'], { bg: '#a87e05', scale: 1.7 });
      w.add(s - 60, g => { const x = side > 0 ? 10.9 : .12, p = P(s - 60, x, 0), a = side > 0 ? 12.4 : 1.1, b = side > 0 ? 10.4 : -.9, h = w.at(s - 60).h, y = side > 0 ? 2.2 : tun ? 4.85 : 5.8; // トンネル内は天井(6.2)の下に収める
        g.s.box(p[0] - .09, p[1], p[2] - .09, p[0] + .09, p[1] + y, p[2] + .09, { c: [.62, .64, .64] }); const q = P(s - 60, a), r = P(s - 60, b);
        g.s.panel(q[0], q[2], r[0], r[2], p[1] + y, p[1] + y + (tun ? 1.2 : 1.3), .08, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay: m }); g.s.panel(q[0], q[2], r[0], r[2], p[1] + y, p[1] + y + (tun ? 1.2 : 1.3), 0, [Math.sin(h), 0, Math.cos(h)], back); });
      continue;
    }
    if (side > 0) w.add(s - 45, g => { const h = w.at(s - 45).h, y = tun ? 4.85 : 5.7, top = tun ? 6.1 : 8.1, p = P(s - 45, 10.55), a = P(s - 45, 9.9), b = P(s - 45, 5.4);
      g.s.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + top, p[2] + .12, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, 0, [Math.sin(h), 0, Math.cos(h)], back); });
    else w.add(s - 45, g => { const h = w.at(s - 45).h, y = tun ? 4.85 : 5.7, top = tun ? 6.1 : 8.1, p = P(s - 45, 0), a = P(s - 45, 4.6), b = P(s - 45, .2);
      g.s.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + top, p[2] + .12, { c: [.62, .64, .64] });
      g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, .1, [-Math.sin(h), 0, -Math.cos(h)], { c: [1, 1, 1], mat: 16, lay }); g.s.panel(a[0], a[2], b[0], b[2], a[1] + y, a[1] + top, 0, [Math.sin(h), 0, Math.cos(h)], back); });
  }
}
