// 首都高：沿道の帯の外側に広がる市街地（地面の区画色＋低い建物の面）。
// 世界座標の格子で置くので、カーブの内側や路線が近づく所でも重ならない。
import { L } from './textures.js?v=0.9.21';
import { rng } from './math.js?v=0.9.21';
import { K } from './shuto_kit.js?v=0.9.21';
import { underBridge, KANPACHI, kanpachiDz } from './shuto_west.js?v=0.9.21';
import { RAIL_KM } from './shuto_shibuya.js?v=0.9.21';
import { closedBranches } from './shuto_jct.js?v=0.9.21';
import { rampStreets, rampBlocked } from './shuto_street.js?v=0.9.21';
import { groundAt, wetAt } from './shuto_ground.js?v=0.9.21';
import { inRealSection, NEAR_REAL, nearRealBranch } from './plateau_sections.js?v=0.9.21';

const CELL = 46, NEAR = 62, FAR = 560;
// 川・公園・墓地など建物を置かない帯 [km0, km1, 側(0=両側), 離れの上限, 緑にする]
const OPEN = [
  [1.76, 2.45, 0, 600, false], [8.36, 8.57, 0, 200, false], [8.55, 9.1, 1, 290, false], [9.1, 9.3, 1, 400, false], [9.3, 9.55, 1, 470, false], [9.9, 10.1, 1, 560, false, 1], [10.5, 10.72, 1, 480, false, 1], [10.72, 10.84, 0, 560, false, 1], [10.6, 10.95, -1, 130, false],
  [13.85, 14.55, 1, 160, true], [19.57, 20.38, -1, 175, true], [15.45, 16.55, -1, 210, true], [15.2, 16.9, -1, 430, true],
  [13.9, 14.32, 1, 540, true], [14.9, 15.2, -1, 30, false], [16.26, 16.95, 1, 30, false] // R6-10：塩入の池（u〜+510）と古川（左側・河口側）を追随
];
// 名所の足元 [km, u, 前後のずれ, 半径]
const SPOTS = [
  [8.03, -250, 0, 60], [7.8, -262, 0, 60], [2.4, -150, 0, 40], [4.2, -135, 0, 45], [6.0, -120, 0, 50], [7.75, -108, 0, 55], [.92, 105, 0, 30], [1.0, -175, 0, 35], [6.0, -90, 0, 30],
  [10.98, -104, 0, 40], [16.33, -320, 0, 90], [19.45, 75, 0, 90], [19.62, 75, 10, 50], [22.05, -60, 0, 60], [23.12, 89, -75, 70],
  [27.64, -60, 0, 60], [27.82, -76, 0, 55], [28.05, -112, 0, 75], [27.7, -190, -420, 45], [27.7, -220, -640, 150], [6.0, -90, 0, 35]
];
const GROUND = [[.4, .4, .39], [.45, .43, .4], [.37, .39, .39], [.34, .41, .3], [.43, .39, .37], [.39, .41, .43]];
const WALL = [[.9, .88, .82], [.8, .82, .83], [.93, .92, .9], [.8, .7, .6], [.72, .77, .82], [.84, .78, .68]];
const ROOF = [[.3, .34, .42], [.55, .27, .2], [.25, .38, .33], [.5, .51, .52], [.7, .7, .68], [.4, .32, .27]];

// 本線上の点 a を通る帯（半幅 half）に (x,z) が入るか。dz があれば帯は本線と直角でなく、横位置 u ごとに進行方向へ dz(u) ずれた折れ線（環八）
function bandHit(a, x, z, half, dz) {
  const sn = Math.sin(a.h), cs = Math.cos(a.h), t = (x - a.x) * sn + (z - a.z) * cs;
  if (!dz) return Math.hypot(x - a.x, z - a.z) < FAR && Math.abs(t) < half;
  const u = (x - a.x) * cs - (z - a.z) * sn;
  return Math.abs(u) < FAR && Math.abs(t - dz(u)) < half;
}

// 建物を置かない所（川・公園・名所の足元・本線を直角に横切る道路や線路）
export function keepOpen(w, s, u, x, z) {
  const km = s * 41.3 / 60000, side = u >= 0 ? 1 : -1, d = Math.abs(u);
  if (OPEN.some(([a, b, sd, max]) => (!sd || sd === side) && km >= a && km < b && d < max)) return true;
  if (SPOTS.some(([k, v, dz, r]) => { if (Math.abs(K(k) + dz - s) > 400) return false; const p = w.pos(K(k) + dz, v); return Math.hypot(x - p[0], z - p[2]) < r * .7 + 7; })) return true;
  return [[KANPACHI[0], 18, kanpachiDz], [1.98, 14], [RAIL_KM, 46]].some(([k, half, dz]) => { const a = w.at(K(k)); return bandHit(a, x, z, half + 7, dz); });
}

// 地上の高さ（本線の高さとは無関係）
export const surfaceY = (w, s) => groundAt(s);

// 格子ごとに一番近い路線の位置（s と左右の離れ u）。全域を w 上に1度だけ作って使い回す（PERF-b2：窓ごとに排出だけを帰属 s で絞る。
// 路線が折り返して離れた s が空間的に近い所でも最近傍の帰属がずれない）
function townCells(w) {
  if (w._townCells) return w._townCells;
  const cells = new Map();
  for (let s = 0; s <= w.ROUTE_LEN; s += 25) {
    const a = w.at(s), ci = Math.floor(a.x / CELL), cj = Math.floor(a.z / CELL), n = Math.ceil(FAR / CELL);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const dx = (i + .5) * CELL - a.x, dz = (j + .5) * CELL - a.z, d = Math.hypot(dx, dz); if (d > FAR) continue;
      const k = i * 100003 + j, c = cells.get(k);
      if (!c || d < c.d) cells.set(k, { i, j, d, s, u: dx * Math.cos(a.h) - dz * Math.sin(a.h) >= 0 ? d : -d });
    }
  }
  return (w._townCells = cells);
}
// 分岐道路の真下の格子（全域・1度だけ）
function townDeck(w) {
  if (w._townDeck) return w._townDeck;
  const deck = new Set();
  for (const [, pts] of closedBranches(w)) for (let i = 0; i < pts.length - 1; i++) for (let t = 0; t <= 1; t += .25) {
    const p = w.pos(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t);
    deck.add(key(Math.floor(p[0] / CELL), Math.floor(p[2] / CELL)));
  }
  return (w._townDeck = deck);
}
const key = (i, j) => i * 100003 + j;

// win = { s0, s1 }（任意）：帰属 s（c.s）が [s0, s1) の格子だけを排出する。省略時は全域（従来どおり）
export function buildTown(w, win) {
  const cells = townCells(w), deck = townDeck(w);
  const spots = SPOTS.map(([km, u, dz, r]) => { const p = w.pos(K(km) + dz, u); return [p[0], p[2], r]; });
  const river = w.at(K(8.46)); // 両国橋より上流の隅田川（shuto_ryogoku.js と同じ置き方）
  const across = [[KANPACHI[0], 16, kanpachiDz], [1.98, 12], [RAIL_KM, 44]].map(([km, half, dz]) => [w.at(K(km)), half, dz]); // 環八（実測の折れ線）・C2・渋谷の線路の通り道（本線と直角の直線）
  for (const c of cells.values()) {
    if (win && !(c.s >= win.s0 && c.s < win.s1)) continue;
    if (c.d < NEAR - 20) continue;
    const x = (c.i + .5) * CELL, z = (c.j + .5) * CELL, km = c.s * 41.3 / 60000, side = c.u >= 0 ? 1 : -1;
    const road = across.some(([a, half, dz]) => bandHit(a, x, z, half + CELL / 2, dz));
        if (w.hitsLoop(x, z, x, z, 40)) continue;
    // 名所の足元と路線の近くは、地面と街路だけ敷く（黒い穴を作らない）
    const empty = c.d < NEAR || spots.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + CELL / 2);
    if (w.fac.some(f => f.side === side && c.d < 150 && c.s > f.s - 260 && c.s < f.s + 480)) continue;
    if (side > 0 && km > 33.1 && km < 34.0 && c.d < 80) continue; // 高井戸の南側ランプ
    const open = OPEN.find(([a, b, sd, max]) => (!sd || sd === side) && km >= a && km < b && c.d < max);
    const R = rng((c.i * 7349 + c.j * 9151) >>> 0), y = surfaceY(w, c.s, c.u);
    const park = side < 0 && km > 15.2 && km < 16.9 && c.d < 430 && c.d >= NEAR && !road && !wetAt(w, x, z, CELL * .55); // 芝公園の樹林（塔の足元以外）
    const bare = !park && (road || empty || wetAt(w, x, z, CELL * .55) || (!!open && !open[4])), green = !bare && !wetAt(w, x, z, CELL * .55) && (!!open || R() < .05), far = c.d > 400, central = (km > 8 && km < 23.5) || (km > 27 && km < 28.6);
    // 接地した街路が通る区画は地面だけにする
    let street = false;
    for (let a = -20; a <= 20 && !street; a += 8) for (let b = -20; b <= 20; b += 8) if (rampStreets(w).has(x + a, z + b)) { street = true; break; }
    const dist = c.d;
    const demote = (inRealSection(c.s) && c.d < NEAR_REAL) || nearRealBranch(x, z); // 案2：実データ区間の近景はランダム建物を置かない（地面・緑・街路は従来どおり）
    w.W.add(x, z, g => {
      const R = rng((c.i * 7349 + c.j * 9151 + 17) >>> 0), h = far ? CELL / 2 : CELL / 2 - 3, gy = y + .12;
      if (c.d < NEAR || wetAt(w, x, z, CELL * .55)) return; // 道の色の地面は shuto_ground.js
      const col = green ? [.4, .56, .32] : GROUND[(R() * GROUND.length) | 0];
      g.s.quadN([x - h, gy, z - h], [x + h, gy, z - h], [x + h, gy, z + h], [x - h, gy, z + h], [0, 1, 0], { c: col, lay: green ? L.FOREST : L.ASPHALT });
      if (green) {
        const near = spots.some(([a, b]) => Math.hypot(x - a, z - b) < 62); // 名所の足元は開ける
        for (let k = 0; k < (park ? (near ? 2 : 11) : 3); k++) w.tree(g.s, k % 5 === 4 ? 'pine' : 'green', x - 19 + R() * 38, y - .2, z - 19 + R() * 38, (park ? 1.4 : 1) + R() * .7, R);
        return;
      }
      if (demote) return;
      if (street || bare || (side > 0 && km > 9.55 && km < 9.9 && c.d < 105) || (side > 0 && km > 40.95 && km < 41.34 && c.d < 130) || deck.has(key(c.i, c.j)) || (c.d < 165 && underBridge(c.s, CELL / 2))) return;
      // 区画の使い方を区間ごとに変える（同じ4棟の並びを繰り返さない）
      const [pFactory, pDanchi, pHouses, pLot, pTower] = km < 8.5 ? [.2, .16, .34, .01, 0] // 江東・江戸川：町工場と団地
        : km < 23.5 ? [0, .05, .03, .01, .22] // 都心：超高層と広場
        : km < 33.5 ? [0, .18, .26, .01, .04] // 渋谷〜杉並：マンションと住宅
        : [.05, .07, .5, .1, 0]; // 中央道沿い：戸建てと畑
      // 区間の顔：銀座は間口の狭い高いビルと看板、芝は寺と緑、六本木はガラスの超高層、永福は庭の多い住宅と商店
      if (km > 11.3 && km < 13.9 && R() < .75) {
        for (const ox of [-12, 0, 12]) for (const oz of [-9, 10]) {
          const ht = 14 + R() * 16, bx = x + ox, bz = z + oz, top = y + ht;
          g.s.box(bx - 5, y - 3, bz - 8, bx + 5, top, bz + 8, { c: [[.93, .9, .84], [.82, .7, .58], [.7, .36, .28], [.62, .72, .8], [.95, .95, .96], [.28, .3, .34]][(R() * 6) | 0], side: { lay: R() < .5 ? L.OFFICE2 : L.OFFICE, tw: 4, th: 7 } });
          for (let yy = 7; yy < ht - 2; yy += 7) g.s.box(bx - 5.2, y + yy, bz - 8.2, bx + 5.2, y + yy + .35, bz + 8.2, { c: [.78, .76, .72] });
          if (R() < .18) g.s.box(bx - 3, top + .6, bz - .4, bx + 3, top + 2.4, bz + .4, { c: [[.62, .2, .18], [.22, .34, .52], [.9, .9, .87]][(R() * 3) | 0] });
        }
        return;
      }
      if (km > 14.9 && km < 17.4 && R() < .3) {
        g.s.box(x - 18, y - 1, z - 18, x + 18, y + .5, z + 18, { c: [.76, .72, .62] }); g.s.box(x - 10, y + .5, z - 7, x + 10, y + 5, z + 7, { c: [.88, .84, .74] });
        g.s.gable(x - 13, z - 10, x + 13, z + 10, y + 5, 6, { c: [.27, .33, .35], lay: L.KAWARA, tw: 2, gc: [.88, .84, .74] });
        for (let k = 0; k < 6; k++) w.tree(g.s, 'pine', x - 16 + (k % 3) * 16, y + .3, z + (k < 3 ? -15 : 15), 1 + R() * .6, R);
        return;
      }
      if (km > 18.6 && km < 20.6 && R() < .55) {
        const ht = 30 + R() * 60, c = [[.58, .74, .86], [.4, .5, .6], [.82, .86, .88]][(R() * 3) | 0];
        g.s.box(x - 15, y - 3, z - 15, x + 15, y + 5, z + 15, { c: [.8, .74, .64], side: { lay: L.OFFICE2, tw: 5, th: 7 } });
        g.s.box(x - 7, y + 5, z - 8, x + 7, y + ht, z + 8, { c, side: { lay: L.OFFICE, tw: 5, th: 12 } });
        g.s.box(x - 7.4, y + ht, z - 8.4, x + 7.4, y + ht + 1.4, z + 8.4, { c: [.92, .94, .95] });
        w.tree(g.s, 'green', x + 18, y, z + 12, 1.2, R); w.tree(g.s, 'green', x - 18, y, z - 10, 1.2, R);
        return;
      }
      if (km > 29.8 && km < 32.8 && R() < .55) {
        for (const ox of [-11, 11]) for (const oz of [-11, 11]) {
          const wall = WALL[(R() * WALL.length) | 0], top = y + 5.4, bx = x + ox, bz = z + oz;
          g.s.box(bx - 4.5, y - 3, bz - 4.5, bx + 4.5, top, bz + 4.5, { c: wall, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } });
          g.s.gable(bx - 5, bz - 5, bx + 5, bz + 5, top, 2.2, { c: ROOF[(R() * ROOF.length) | 0], lay: L.KAWARA, tw: 2, gc: wall });
          w.tree(g.s, R() < .2 ? 'sakura' : 'green', bx + 7, y - .2, bz + 3, .9 + R() * .6, R);
        }
        return;
      }
      let pick = R();
      if ((pick -= pFactory) < 0) { // 町工場・倉庫：のこぎり屋根か長い切妻
        const c = [[.74, .76, .78], [.86, .84, .76], [.62, .7, .74]][(R() * 3) | 0], rc = [[.42, .5, .6], [.6, .62, .62], [.62, .34, .24]][(R() * 3) | 0];
        for (const oz of [-9, 9]) { g.s.box(x - 18, y - 3, z + oz - 7.5, x + 18, y + 6, z + oz + 7.5, { c }); for (let k = -18; k < 18; k += 12) g.s.gable(x + k, z + oz - 7.5, x + k + 12, z + oz + 7.5, y + 6, 2.2, { c: rc, gc: c }); }
        return;
      }
      if ((pick -= pDanchi) < 0) { // 板状の団地・マンション2棟
        const c = [[.9, .86, .76], [.82, .86, .88], [.8, .68, .6]][(R() * 3) | 0], ht = 15 + R() * 14, turn = R() < .5;
        for (const o of [-9, 10]) { const [cx, cz, hw, hd] = turn ? [x + o, z, 5, 17] : [x, z + o, 17, 5]; g.s.box(cx - hw, y - 3, cz - hd, cx + hw, y + ht, cz + hd, { c, side: { lay: L.MANSION, tw: 5, th: 7 } }); g.s.box(cx - 2, y + ht, cz - 2, cx + 2, y + ht + 2.2, cz + 2, { c: [.62, .62, .6] }); }
        return;
      }
      if ((pick -= pHouses) < 0) { // 戸建てが3×3で並ぶ
        for (const ox of [-12.5, 0, 12.5]) for (const oz of [-12.5, 0, 12.5]) {
          if (R() < .15) { w.tree(g.s, 'green', x + ox, y - .2, z + oz, .6 + R() * .5, R); continue; }
          const hw = 3.2 + R() * 1.8, hd = 3.2 + R() * 1.8, top = y + 3.2 + (R() < .65 ? 2.6 : 0), wall = WALL[(R() * WALL.length) | 0];
          g.s.box(x + ox - hw, y - 3, z + oz - hd, x + ox + hw, top, z + oz + hd, { c: wall, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } });
          g.s.gable(x + ox - hw, z + oz - hd, x + ox + hw, z + oz + hd, top, 1.8, { c: ROOF[(R() * ROOF.length) | 0], lay: L.KAWARA, tw: 2, gc: wall });
        }
        return;
      }
      if ((pick -= pLot) < 0) { // 空き区画：郊外は畑、都心は駐車場、縁に木
        const farm = km > 33.5;
        for (let k = -15; k <= 15; k += 6) g.s.box(x - 17, gy - .02, z + k - (farm ? 1.8 : .15), x + 17, gy + (farm ? .35 : .04), z + k + (farm ? 1.8 : .15), { c: farm ? [.42, .5, .26] : [.9, .9, .87] });
        for (let k = 0; k < 4; k++) w.tree(g.s, 'green', x - 17 + k * 11, y - .2, z + (k % 2 ? 18 : -18), .8 + R() * .5, R);
        return;
      }
      if ((pick -= pTower) < 0) { // 低層の基壇に超高層1棟（R6：高架に近い区画は低くする）
        const ht = dist < 110 ? 14 + R() * 12 : 45 + R() * 55, wd = 9 + R() * 5, c = [[.62, .74, .84], [.84, .84, .82], [.5, .56, .64], [.78, .68, .58]][(R() * 4) | 0];
        g.s.box(x - 17, y - 3, z - 17, x + 17, y + 7, z + 17, { c: [.82, .8, .76], side: { lay: L.OFFICE2, tw: 5, th: 12 } });
        g.s.box(x - wd, y + 7, z - wd * .8, x + wd, y + ht, z + wd * .8, { c, side: { lay: R() < .5 ? L.OFFICE : L.OFFICE2, tw: 5, th: 12 } });
        g.s.box(x - wd * .5, y + ht, z - wd * .4, x + wd * .5, y + ht + 3 + R() * 5, z + wd * .4, { c: [.55, .56, .58] });
        return;
      }
      for (const [ox, oz] of [[-1, 0], [0, 15], [1, -15]]) { // 4棟の間を埋める低い建物
        const ht = 4 + R() * 4, wall = WALL[(R() * WALL.length) | 0];
        g.s.box(x + ox - 3.4, y - 3, z + oz - 4, x + ox + 3.4, y + ht, z + oz + 4, { c: wall, side: { lay: L.HOUSE, tw: 3.5, th: 2.9 } });
      }
      for (const [ox, oz] of [[-11, -11], [12, -10], [-10, 12], [11, 11]]) {
        const tall = dist >= 110 && R() < (central ? .3 : .06), wd = (tall ? 13 : 11) + R() * 7, dp = (tall ? 12 : 10) + R() * 7;
        const ht = tall ? (central ? 18 + R() * 34 : 15 + R() * 12) : 5 + R() * 6, bx = x + ox + R() * 3 - 1.5, bz = z + oz + R() * 3 - 1.5;
        const top = y + ht, wall = WALL[(R() * WALL.length) | 0];
        g.s.box(bx - wd / 2, y - 3, bz - dp / 2, bx + wd / 2, top, bz + dp / 2, { c: wall, side: { lay: tall ? L.OFFICE2 : L.HOUSE, tw: tall ? 5 : 3.5, th: tall ? 12 : 2.9 } });
        g.s.box(bx - wd / 2 - .2, top, bz - dp / 2 - .2, bx + wd / 2 + .2, top + .5, bz + dp / 2 + .2, { c: ROOF[(R() * ROOF.length) | 0] });
      }
    });
  }
}
