// 首都高の高架下：本線の下を通る一般道（京葉道路・国道246号・甲州街道など）と歩道、高架の床版の側面と裏面。
import { L } from './textures.js?v=0.9.24';
import { kit, K } from './shuto_kit.js?v=0.9.24';
import { plazaEdge } from './shuto_toll.js?v=0.9.24';
import { wetAt, groundAt, trenchAt } from './shuto_ground.js?v=0.9.24';
import { closedBranches, endState } from './shuto_jct.js?v=0.9.24';
import { deckHit } from './shuto_pier.js?v=0.9.24';

// 路側に出す通り名 [km, 名前]
const NAMES = [[1.3, '京葉道路'], [14.3, '海岸通り'], [16.33, '桜田通り'], [19.0, '六本木通り'], [22.3, '国道246号'], [28.7, '甲州街道'], [31.9, '甲州街道']];

// ───────── ランプが地上に降りた先の街路 ─────────
// 接地した端から短い取り付けを延ばし、路線と直角の通りに丁字でつなぐ。通りは高架下の道（|u|<17）の側へも延びる。
// 返すのは {pts:[[s,u],...]4点, kind} の列。水面・掘割・本線や低い分岐桁に掛かる区切りは作らない。
export function rampStreets(w) {
  if (w._rampStreets) return w._rampStreets;
  const out = [], cells = new Set(), done = [], cell = (x, z) => Math.floor(x / 10) * 100003 + Math.floor(z / 10);
  const list = closedBranches(w).map(([h, p]) => [h, p, p.map(q => w.pos(...q))]);
  const add = (pts, kind) => {
    const q = pts.map(([s, u]) => w.pos(s, u)), s = (pts[0][0] + pts[2][0]) / 2, u = (pts[0][1] + pts[2][1]) / 2, g = groundAt(s), c = [(q[0][0] + q[2][0]) / 2, (q[0][2] + q[2][2]) / 2];
    if (trenchAt(w, s) || q.some(p => wetAt(w, p[0], p[2]) || w.roadNear(p[0], p[2], g - .5, g + 1, 11)) || w.hitsLoop(c[0], c[1], c[0], c[1], 30)) return false;
    if (kind !== 'apron' && deckHit(w, c[0], c[1], 3, g + 4.8, g + 4.9)) return false; // 低い桁の下はくぐれない
    out.push({ pts, kind, s });
    for (let a = 0; a <= 1; a += .25) for (let b = 0; b <= 1; b += .25) cells.add(cell(q[0][0] + (q[1][0] - q[0][0]) * a + (q[3][0] - q[0][0]) * b, q[0][2] + (q[1][2] - q[0][2]) * a + (q[3][2] - q[0][2]) * b));
    return true;
  };
  list.forEach(([half, pts], k) => {
    for (const atStart of [true, false]) {
      if (endState(w, list, k, atStart) !== 'ground') continue;
      const [s, u] = pts[atStart ? 0 : pts.length - 1], prev = pts[atStart ? 1 : pts.length - 2], dir = s >= prev[0] ? 1 : -1, sg = u >= 0 ? 1 : -1, a = Math.abs(u);
      if (s < 40 || s > w.ROUTE_LEN - 40 || w.inTunnelS(s)) continue;
      const h = Math.max(3.4, half), sx = s + dir * 14;
      add([[s - dir * 4, u - h], [s - dir * 4, u + h], [sx - dir * 5, u + h], [sx - dir * 5, u - h]], 'apron');
      if (done.some(([a0, b0]) => Math.abs(a0 - sx) < 26 && b0 === sg)) continue; // 近くの端は同じ通りにつなぐ
      done.push([sx, sg]);
      const inner = Math.min(16, a - h), outer = a + 62;
      for (let v = inner; v < outer - .1; v += 7) { const e = Math.min(outer, v + 7); add([[sx - 5, sg * v], [sx + 5, sg * v], [sx + 5, sg * e], [sx - 5, sg * e]], Math.abs((v + e) / 2 - a) < h + 3.5 ? 'cross' : 'street'); }
    }
  });
  return (w._rampStreets = Object.assign(out, { has: (x, z) => cells.has(cell(x, z)) }));
}
// 接地した街路や分岐桁の下には建物を置かない
export const rampBlocked = (w, x, z, s) => rampStreets(w).has(x, z) || deckHit(w, x, z, 2.5, groundAt(s), groundAt(s) + 60);

function buildRampStreets(w) {
  const road = { c: [.78, .8, .84], lay: L.ASPHALT }, walk = { c: [.72, .69, .63], lay: L.WHITE }, white = { c: [.9, .9, .87] };
  for (const { pts, kind, s } of rampStreets(w)) w.add(s, g => {
    const Q = ([ss, uu], dy) => { const p = w.pos(ss, uu); return [p[0], Math.max(w.terrainH(ss, uu), groundAt(ss)) + dy, p[2]]; };
    const lift = kind === 'apron' ? .2 : .17;
    g.s.quadN(...pts.map(p => Q(p, lift)), [0, 1, 0], road);
    if (kind === 'apron') return;
    const [s0, u0] = pts[0], [s1] = pts[1], u1 = pts[2][1];
    const strip = (a, b, dy, o, v0 = u0, v1 = u1) => g.s.quadN(Q([a, v0], dy), Q([b, v0], dy), Q([b, v1], dy), Q([a, v1], dy), [0, 1, 0], o);
    strip(s0 - 3, s0, .3, walk); strip(s1, s1 + 3, .3, walk);
    strip((s0 + s1) / 2 - .15, (s0 + s1) / 2 + .15, .21, white, u0 + (u1 - u0) * .15, u0 + (u1 - u0) * .65);
    if (kind === 'cross') { // 横断歩道と信号
      for (let a = s0 + .6; a < s1 - 1; a += 2) strip(a, a + 1, .23, white, u0, u0 + Math.sign(u1 - u0) * 2.4);
      const p = Q([s1 + 1.6, u0], 0);
      g.det.box(p[0] - .12, p[1], p[2] - .12, p[0] + .12, p[1] + 5, p[2] + .12, { c: [.55, .57, .58] });
      g.det.box(p[0] - .7, p[1] + 5, p[2] - .3, p[0] + .7, p[1] + 5.6, p[2] + .3, { c: [.2, .22, .22] });
      g.det.box(p[0] - .55, p[1] + 5.15, p[2] - .34, p[0] - .2, p[1] + 5.45, p[2] + .34, { c: [.2, .9, .6], mat: 8 });
    }
  });
}

export function buildStreet(w) {
  buildRampStreets(w);
  const { place, P, bx, board } = kit(w);
  const road = { c: [.78, .8, .84], lay: L.ASPHALT }, walk = { c: [.72, .69, .63], lay: L.WHITE }, white = { c: [.9, .9, .87] }, yellow = { c: [.92, .72, .2] };
  for (let s = 0; s < w.ROUTE_LEN - 30; s += 10) {
    if (!w.elevated(s + 5)) continue;
    const e = s + 10;
    w.add(s + 5, g => {
      // 高架の床版：裏面と側面
      const deck = (A, B, C, D, n, c) => { if (!w.cutsRoad(A, B, C, D)) g.s.quadN(A, B, C, D, n, { c }); };
      deck(P(s, -10.75, -1.55), P(s, 10.75, -1.55), P(e, 10.75, -1.55), P(e, -10.75, -1.55), [0, -1, 0], [.56, .58, .57]);
      for (const sd of [1, -1]) {
        if (plazaEdge(s + 5, sd)) continue;
        const n = P(s, sd, 0), c = P(s, 0, 0), N = [n[0] - c[0], 0, n[2] - c[2]];
        deck(P(s, sd * 10.76, -1.55), P(e, sd * 10.76, -1.55), P(e, sd * 10.76, .02), P(s, sd * 10.76, .02), N, [.7, .71, .68]);
      }
      const flat = (u0, u1, dy, o, a = s, b = e) => {
        const Q = (ss, u) => { const p = w.pos(ss, u); return [p[0], w.terrainH(ss, u) + dy, p[2]]; };
        const A = Q(a, u0), B = Q(a, u1), C = Q(b, u1), D = Q(b, u0);
        if (![A, B, C, D].some(p => wetAt(w, p[0], p[2])) && !w.hitsLoop(A[0], A[2], B[0], B[2]) && !w.cutsRoad(A, B, C, D)) g.s.quadN(A, B, C, D, [0, 1, 0], o);
      };
      for (const [u0, u1] of [[-17, -8], [-8, 0], [0, 8], [8, 17]]) flat(u0, u1, .14, road);
      for (const sd of [1, -1]) {
        flat(sd * 17, sd * 21, .3, walk);
        flat(sd * .25, sd * .55, .17, yellow);
        flat(sd * 15.6, sd * 15.95, .17, white);
        for (const u of [6.4, 11]) flat(sd * u, sd * (u + .25), .17, white, s, s + 4);
      }
      if (Math.round(s / 10) % 24 === 6) for (let u = -15; u <= 15; u += 2.4) flat(u, u + 1.2, .19, white, s + 2, s + 7); // 横断歩道
    });
  }
  for (const [km, name] of NAMES) {
    const lay = w.greenSign([name], { bg: '#1f4f8a', scale: 2.4 });
    place(K(km), gb => { const y = w.terrainH(K(km), 19) - w.roadY(K(km)); bx(gb, 19, y, 0, .3, 6, .3, [.6, .62, .62]); board(gb, 23, 15, y + 4.2, y + 6.4, 0, lay); });
  }
}
