// 首都高：高架脇（本線から 20〜70）の空きを、低いビルと家で埋める。
// 他の地物をすべて組んだ後にチャンクの最後の命令として走り、すでに何か立っている所（g.s の頂点）には置かない。
import { L } from './textures.js?v=0.9.20';
import { rng } from './math.js?v=0.9.20';
import { K } from './shuto_kit.js?v=0.9.20';
import { groundAt, wetAt, trenchAt } from './shuto_ground.js?v=0.9.20';
import { plazaEdge } from './shuto_toll.js?v=0.9.20';
import { underBridge, cutAt } from './shuto_west.js?v=0.9.20';
import { reservedArakawa } from './shuto_arakawa.js?v=0.9.20';
import { rampStreets } from './shuto_street.js?v=0.9.20';
import { closedBranches } from './shuto_jct.js?v=0.9.20';
import { keepOpen } from './shuto_town.js?v=0.9.20';
import { inRealSection, nearRealBranch } from './plateau_sections.js?v=0.9.20';

const WALL = [[.9, .88, .82], [.76, .79, .81], [.92, .91, .88], [.76, .62, .52], [.68, .72, .76], [.82, .74, .62], [.58, .46, .4]];
const ROOF = [[.3, .34, .42], [.55, .27, .2], [.25, .38, .33], [.46, .47, .48], [.62, .62, .6], [.4, .32, .27]];
const CELL = 3;

// win = { s0, s1 }（任意）：走査する s の範囲。省略時は全域。ループ添字 j は全域と同じ（j = (s-40)/14。シードが j 由来のため）。
// taken / jobs は窓をまたいで共有する（w._infill）。チャンクごとの命令は、そのチャンクのジョブ配列が初めて作られた窓で1回だけ登録し、
// 後続の窓が同じ配列へ追加する。追加時にそのチャンクが構築済み（または構築中）なら dirty を立て、main の streamChunks が作り直す。
export function buildInfill(w, win) {
  const st = w._infill || (w._infill = { taken: new Set(), jobs: new Map(), decks: null });
  const dk = (x, z) => Math.floor(x / 16) * 100003 + Math.floor(z / 16);
  if (!st.decks) {
    const decks = st.decks = new Set();
    for (const [, pts] of closedBranches(w)) for (let i = 0; i < pts.length - 1; i++) for (let t = 0; t <= 1; t += .2) {
      const p = w.pos(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t);
      for (const a of [-9, 0, 9]) for (const b of [-9, 0, 9]) decks.add(dk(p[0] + a, p[2] + b));
    }
  }
  const { decks, taken, jobs } = st, streets = rampStreets(w), fresh = [];
  for (let j = win ? Math.max(0, Math.ceil((win.s0 - 40) / 14)) : 0; ; j++) {
    const s = 40 + 14 * j; if (s >= w.ROUTE_LEN - 60 || (win && s >= win.s1)) break;
    for (const sd of [1, -1]) for (let row = 0; row < 4; row++) {
    const km = s * 41.3 / 60000, R = rng((j * 977 + row * 31 + (sd > 0 ? 7 : 3)) >>> 0), u = sd * ((km > 28 && km < 32 ? 24.5 : 21) + row * 15 + R() * 2 + (R() - .5) * 7), p = w.pos(s + (R() - .5) * 11, u), x = p[0], z = p[2];
    if (inRealSection(s)) continue; // 案2：実データ区間の近景は PLATEAU のみ
    if (nearRealBranch(x, z)) continue; // 案2（枝路線：深川線）：枝の実データ回廊（中心線から NEAR_REAL 以内）は PLATEAU のみ
    if (w.inTunnelS(s) || reservedArakawa(s) || underBridge(s, 9) || plazaEdge(s, sd) > 11) continue;
    if (w.fac.some(f => f.side === sd && s > f.s - 260 && s < f.s + 480)) continue;
    if (sd > 0 && ((km > 33.1 && km < 34) || km > 40.85 || (km > 9.55 && km < 10.45))) continue; // 高井戸の南側ランプ・調布出口・箱崎の下層
    if (sd < 0 && ((km > 34.2 && km < 34.6) || (km > 37.15 && km < 37.3) || (km > 37.72 && km < 37.85) || (km > 39.7 && km < 40.35) || (km > 9.9 && km < 10.35))) continue; // 緑地・ロータリー
    if (km > 34 && cutAt(km, sd)) continue;
    if (keepOpen(w, s, u, x, z) || wetAt(w, x, z, 8) || (Math.abs(u) < 26 && trenchAt(w, s)) || decks.has(dk(x, z))) continue;
    if ([[-6, -6], [6, -6], [-6, 6], [6, 6], [0, 0]].some(([a, b]) => streets.has(x + a, z + b)) || w.hitsLoop(x, z, x, z, 30)) continue;
    if (w.roadNear(x, z, -80, 120, 18)) continue;
    if (R() < .16) continue; // R7：ところどころ空ける（粒度の変化）
    const k = Math.floor(x / 12) * 100003 + Math.floor(z / 12);
    if (taken.has(k)) continue; taken.add(k);
    const ch = w.chunkAt(x, z); let a = jobs.get(ch); if (!a) { jobs.set(ch, a = []); fresh.push(a); } else if (ch.m || ch.pend) ch.dirty = true;
    a.push({ x, z, s, km, h: w.at(s).h, sd, row, seed: (j * 4099 + row * 53 + sd + 2) >>> 0 });
    }
  }
  for (const list of fresh) w.W.add(list[0].x, list[0].z, g => {
    // すでにある立体の占有（地面から1より高く、足元が低いもの）
    const occ = new Set(), a = g.s.a, key = (i, j) => i * 100003 + j;
    let gy0 = 0; for (const q of list) gy0 += groundAt(q.s); gy0 /= list.length;
    for (let i = 0; i + 38 < a.length; i += 39) {
      const y0 = Math.min(a[i + 1], a[i + 14], a[i + 27]), y1 = Math.max(a[i + 1], a[i + 14], a[i + 27]);
      if (y1 < gy0 + 1.2 || y0 > gy0 + 7) continue;
      const x0 = Math.min(a[i], a[i + 13], a[i + 26]), x1 = Math.max(a[i], a[i + 13], a[i + 26]), z0 = Math.min(a[i + 2], a[i + 15], a[i + 28]), z1 = Math.max(a[i + 2], a[i + 15], a[i + 28]);
      if ((x1 - x0) * (z1 - z0) > 2500) continue; // 斜めの長い部材
      for (let p = Math.floor(x0 / CELL); p <= Math.floor(x1 / CELL); p++) for (let q = Math.floor(z0 / CELL); q <= Math.floor(z1 / CELL); q++) occ.add(key(p, q));
    }
    for (const b of list) {
      const R = rng(b.seed), c = Math.cos(b.h), n = Math.sin(b.h);
      const house = b.km < 8.5 || b.km > 28.6, mid = b.km >= 8.5 && b.km < 23.5;
      let ht = mid ? 8 + R() * 12 : house ? 4.5 + R() * (b.km > 33.5 ? 2.5 : 4.5) : 6 + R() * 9;
      if (b.sd < 0 && b.km > 14.9 && b.km < 16.6) ht = 5 + R() * 4; // 東京タワーが手前から見える高さ
      const hw = 3.4 + R() * 3.4, hd = 3.8 + R() * 3.2;
      const free = (() => { for (let lx = -hw; lx <= hw + .1; lx += CELL) for (let lz = -hd; lz <= hd + .1; lz += CELL) if (occ.has(key(Math.floor((b.x + c * lx + n * lz) / CELL), Math.floor((b.z - n * lx + c * lz) / CELL)))) return false; return true; })();
      if (!free) continue;
      const y = groundAt(b.s), wall = WALL[(R() * WALL.length) | 0], roof = ROOF[(R() * ROOF.length) | 0], low = ht < 9.5;
      g.s.setXf(b.x, y, b.z, b.h);
      g.s.box(-hw, -2.5, -hd, hw, ht, hd, { c: wall, side: { lay: low ? L.HOUSE : R() < .5 ? L.MANSION : L.OFFICE2, tw: low ? 3.5 : 5, th: low ? 2.9 : 7 } });
      if (low && house) g.s.gable(-hw, -hd, hw, hd, ht, 1.6, { c: roof, lay: L.KAWARA, tw: 2, gc: wall });
      else if (ht < 16 && R() < .42) g.s.gable(-hw, -hd, hw, hd, ht, 1.4 + R() * 1.4, { c: roof, lay: L.KAWARA, tw: 2, gc: wall }); // R7：陸屋根ばかりにしない
      else { g.s.box(-hw - .15, ht, -hd - .15, hw + .15, ht + .45, hd + .15, { c: roof }); if (R() < .75) g.s.box(-hw * .45, ht + .45, -hd * .4, hw * (.1 + R() * .3), ht + 1.4 + R() * 1.6, hd * (.1 + R() * .3), { c: ROOF[(R() * ROOF.length) | 0] }); } // 屋上は壁色（白）にせず屋根色で塗る
      g.s.clearXf();
    }
  });
}
