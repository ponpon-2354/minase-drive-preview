// 首都高の橋脚の配置（本線・分岐共通）。柱は、本線の車道・他の分岐の車道・料金所広場・PA車線に立てない。
// 真下が使えない所は、門型（両側の柱と横梁）や逆L型（片側の柱と横梁）にする。
// 配置は {s, cols:[[x, z, 半幅, 下端, 上端]], beam:[[x,y,z],[x,y,z]], yaw} の列。描くのは drawPier。
import { groundAt, wetAt } from './shuto_ground.js?v=0.9.20';
import { closedBranches } from './shuto_jct.js?v=0.9.20';
import { plazaEdge } from './shuto_toll.js?v=0.9.20';
import { rampStreets } from './shuto_street.js?v=0.9.20';

const CELL = 40, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const CLEAR = 4.0, DEPTH = 1.15; // 下の車道に要る高さと、分岐の桁の厚み

function deckIndex(w) {
  if (w._deckIndex) return w._deckIndex;
  const H = new Map();
  closedBranches(w).forEach(([half, pts], k) => {
    const P = pts.map(q => w.pos(...q));
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], g = { a, b, half, k, i }, seen = new Set();
      for (let t = 0; t <= 1.001; t += .2) {
        const x = Math.floor((a[0] + (b[0] - a[0]) * t) / CELL), z = Math.floor((a[2] + (b[2] - a[2]) * t) / CELL), key = x * 100003 + z;
        if (seen.has(key)) continue; seen.add(key);
        let L = H.get(key); if (!L) H.set(key, L = []); L.push(g);
      }
    }
  });
  return (w._deckIndex = H);
}
// 半幅 r の柱や梁（高さ y0〜y1）が、分岐の車道（とその上の空間・桁）に掛かるか。own=[分岐番号, 区切り番号] は自分の桁
export function deckHit(w, x, z, r, y0, y1, own) {
  const H = deckIndex(w), gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  for (let i = gx - 1; i <= gx + 1; i++) for (let j = gz - 1; j <= gz + 1; j++) for (const g of H.get(i * 100003 + j) || []) {
    if (own && g.k === own[0] && Math.abs(g.i - own[1]) < 5) continue;
    const { a, b } = g, dx = b[0] - a[0], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) >= g.half + r) continue;
    const y = a[1] + (b[1] - a[1]) * t;
    if (y0 < y + CLEAR && y1 > y - .9) return true;
  }
  return false;
}
function colOK(w, x, z, r, y0, y1, own) {
  if (w.roadNear(x, z, y0, y1, 10.8 + r) || deckHit(w, x, z, r, y0, y1, own)) return false;
  const p = w.project(x, z, y1), a = Math.abs(p.u), side = p.u >= 0 ? 1 : -1;
  if (a < 24 && y1 > w.roadY(p.s) - .5 && y1 < w.roadY(p.s) + 8 && (a < plazaEdge(p.s, side) + r || w.facLane(p.s, side) && a < 14 + r)) return false;
  // 地面に立つ柱は、高架下の一般道の車線（中央帯と歩道はよい）と、ランプ先の街路も避ける
  if (y0 < w.terrainH(p.s, p.u) + 1) {
    if (w.elevated(p.s) && a + r > 1.3 && a - r < 16.6 && !(a < .3)) return false;
    if (rampStreets(w).has(x, z)) return false;
  }
  return true;
}
function beamOK(w, A, B, y0, y1, own) {
  const n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 2));
  for (let i = 0; i <= n; i++) { const x = A[0] + (B[0] - A[0]) * i / n, z = A[1] + (B[1] - A[1]) * i / n; if (w.roadNear(x, z, y0, y1, 10.6) || deckHit(w, x, z, .5, y0, y1, own)) return false; }
  return true;
}

// ───────── 本線の橋脚（30間隔） ─────────
// 橋脚の配置は背骨だけを相手にする（遅延計算で、実行時には project が多エッジになっているため。N1-b）
function onSpine(w, f) { const p = w.spineOnly; w.spineOnly = true; try { return f(); } finally { w.spineOnly = p; } }
export function mainPiers(w) { return w._mainPiers || onSpine(w, () => mainPiers0(w)); }
export function branchPiers(w) { return w._branchPiers || onSpine(w, () => branchPiers0(w)); }
function mainPiers0(w) {
  if (w._mainPiers) return w._mainPiers;
  const out = [];
  for (let sp0 = 30; sp0 <= w.ROUTE_LEN; sp0 += 30) {
    const t0 = w.terrainH(sp0, 0); if (w.inTunnelS(sp0) || w.roadY(sp0) - 1.35 < t0 + 1) continue;
    for (const ds of [0, 7, -7, 12, -12]) {
      const sp = sp0 + ds, c = w.pos(sp, 0), top = w.roadY(sp) - 1.35, base = w.terrainH(sp, 0), cap = top - 1.0;
      const foot = u => { const p = w.pos(sp, u); return Math.min(w.terrainH(sp, u), base) - (wetAt(w, p[0], p[2]) ? 3.5 : 0); };
      const col = (u, r) => { const p = w.pos(sp, u), y0 = foot(u); return colOK(w, p[0], p[2], r, y0, top) ? [p[0], p[2], r, y0, cap + .05] : null; };
      const beam = (u0, u1) => { const a = w.pos(sp, u0), b = w.pos(sp, u1); return beamOK(w, [a[0], a[2]], [b[0], b[2]], cap, top) ? [[a[0], cap + .5, a[2]], [b[0], cap + .5, b[2]]] : null; };
      const portal = Math.floor(sp0 / 900) % 3 === 2; // 区間によって T形と門型を混ぜる
      let pier = null;
      if (!portal) { const m = col(0, 1.15), bm = m && beam(-8.6, 8.6); if (bm) pier = { cols: [m], beam: bm, kind: 'T' }; }
      if (!pier) {
        const find = sg => { for (const u of w.elevated(sp) ? [18.4, 20.5, 23, 26, 30] : [7.2, 5, 9, 11.8, 14.5, 17.5, 21, 25]) { const c1 = col(sg * u, .75); if (c1) return [sg * u, c1]; } return null; };
        const L = find(1), R = find(-1);
        if (L && R) { const bm = beam(Math.max(8.4, L[0] + .7), Math.min(-8.4, R[0] - .7)); if (bm) pier = { cols: [L[1], R[1]], beam: bm, kind: 'gate' }; }
        if (!pier) for (const one of [L, R]) { if (!one || Math.abs(one[0]) > (w.elevated(sp) ? 21 : 12)) continue; const sg = Math.sign(one[0]), bm = beam(sg * Math.max(8.4, Math.abs(one[0]) + .7), -sg * 8.4); if (bm) { pier = { cols: [one[1]], beam: bm, kind: 'L' }; break; } }
      }
      if (pier) { out.push({ ...pier, s: sp, yaw: w.at(sp).h, top }); break; }
    }
  }
  return (w._mainPiers = out);
}

// ───────── 分岐の橋脚 ─────────
function branchPiers0(w) {
  if (w._branchPiers) return w._branchPiers;
  const out = [];
  closedBranches(w).forEach(([half, pts], k) => {
    const P = pts.map(q => w.pos(...q)); let run = 99;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]); if (len < .5) continue;
      run += len;
      if (run < 26 && i !== P.length - 2) continue;
      for (const t of [.5, .15, .85]) {
        const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], nx = -(b[2] - a[2]) / len, nz = (b[0] - a[0]) / len;
        const gs = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, top = m[1] - DEPTH, gy = groundAt(gs) - (wetAt(w, m[0], m[2]) ? 3.5 : 0), cap = top - .9, own = [k, i];
        if (top < gy + 2) { run = 0; break; } // 地面すれすれの桁に柱は要らない
        const at = o => [m[0] + nx * o, m[2] + nz * o];
        const col = (o, r) => { const [x, z] = at(o); return colOK(w, x, z, r, gy, top, own) ? [x, z, r, gy, cap + .05] : null; };
        const beam = (o0, o1) => { const A = at(o0), B = at(o1); return beamOK(w, A, B, cap, top, own) ? [[A[0], cap + .45, A[1]], [B[0], cap + .45, B[1]]] : null; };
        const e = half - .3;
        let pier = null;
        const mid = col(0, .85), bm0 = mid && beam(-e, e); if (bm0) pier = { cols: [mid], beam: bm0, kind: 'T' };
        if (!pier) for (const o of [half + 1, -half - 1, half + 3.5, -half - 3.5]) { const c1 = col(o, .75), sg = Math.sign(o), bm = c1 && beam(o + sg * .6, -sg * e); if (bm) { pier = { cols: [c1], beam: bm, kind: 'L' }; break; } }
        if (!pier) {
          const find = sg => { for (const d of [1, 4, 8, 13, 18, 24, 30, 36]) { const c1 = col(sg * (half + d), .75); if (c1) return [sg * (half + d), c1]; } return null; };
          const L = find(1), R = find(-1);
          if (L && R) { const bm = beam(L[0] + .6, R[0] - .6); if (bm) pier = { cols: [L[1], R[1]], beam: bm, kind: 'gate' }; }
        }
        if (pier) { out.push({ ...pier, s: gs, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), top, own }); run = 0; break; }
      }
    }
  });
  return (w._branchPiers = out);
}

export function drawPier(g, p) {
  const col = { c: [.66, .67, .67] }, cc = { c: [.6, .61, .6] };
  for (const [x, z, r, y0, y1] of p.cols) { g.s.setXf(x, 0, z, p.yaw); g.s.box(-r, y0, -r * .8, r, y1, r * .8, col); g.s.clearXf(); }
  g.s.beam(p.beam[0], p.beam[1], .48, cc);
}
