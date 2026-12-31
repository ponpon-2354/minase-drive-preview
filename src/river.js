// 水瀬川：表駆動の水面・法面・高水敷・堤防・橋（中央部は現行と同一、東下流は川幅拡大＋高水敷＋東大橋＋南流・河口）
// データ正本：bounds.js の RIVER_EW / RIVER_S / EAST_BRIDGE_X（計画 3.1 / 3.3 / 3.4 / R1・R2・R4・R5）
import { L } from './textures.js?v=0.9.36';
import { clamp } from './math.js?v=0.9.36';
import { RIVER_EW, RIVER_S, EAST_BRIDGE_X } from './bounds.js?v=0.9.36';
import { buildRiverFeatures } from './riverfeat.js?v=0.9.36';

const RIVER_E_EW = RIVER_EW.filter(r => r.x >= 2000);

// 東西流区間（x -3600..3300）の断面パラメータ補間
export function riverProfileEW(x) {
  const T = RIVER_EW;
  if (x <= T[0].x) return { cz: T[0].cz, hw: T[0].hw, twN: T[0].twN, twS: T[0].twS };
  for (let i = 0; i < T.length - 1; i++) {
    if (x <= T[i + 1].x) {
      const a = T[i], b = T[i + 1], t = (x - a.x) / (b.x - a.x);
      return {
        cz: a.cz + (b.cz - a.cz) * t,
        hw: a.hw + (b.hw - a.hw) * t,
        twN: a.twN + (b.twN - a.twN) * t,
        twS: a.twS + (b.twS - a.twS) * t
      };
    }
  }
  const e = T[T.length - 1];
  return { cz: e.cz, hw: e.hw, twN: e.twN, twS: e.twS };
}

// 堤防天端の道路中心 z（side: -1=北岸, +1=南岸）。計画 3.1: roadOff = hw + 9 + tw
export function leveeZ(side, x) {
  const p = riverProfileEW(x);
  const tw = side < 0 ? p.twN : p.twS;
  return Math.round(p.cz + side * (p.hw + 9 + tw));
}

// 南流区間（z 615..2640）の中心 x と水面半幅 hw の補間
const SOUTH_TABLE = [[RIVER_E_EW[RIVER_E_EW.length - 1].x, RIVER_E_EW[RIVER_E_EW.length - 1].cz, RIVER_E_EW[RIVER_E_EW.length - 1].hw], ...RIVER_S];
export function riverProfileS(z) {
  const T = SOUTH_TABLE;
  if (z <= T[0][1]) return { cx: T[0][0], hw: T[0][2] };
  for (let i = 0; i < T.length - 1; i++) {
    if (z <= T[i + 1][1]) {
      const a = T[i], b = T[i + 1], t = (z - a[1]) / (b[1] - a[1]);
      return { cx: a[0] + (b[0] - a[0]) * t, hw: a[2] + (b[2] - a[2]) * t };
    }
  }
  const e = T[T.length - 1];
  return { cx: e[0], hw: e[2] };
}

// 南流区間の西岸堤防道（RM1）の中心 x（川の表から自動算出。路肩＋法面に対して余裕を持たせる）
export function leveeX(z) {
  const p = riverProfileS(z);
  return Math.round(p.cx - (p.hw + 12));
}

// 断面オフセット（片側）：d0=水際法尻, d1=低水法肩, d2=高水敷外端, d3=堤防天端内端（y=-0.05）
// tw=0（x=2000 および南流区間）では d0=hw-2, d1=d2=hw+2, d3=hw+6 となり中央部（530..538 / 592..600）に隙間なく接続する
export function riverCrossSection(hw, tw, yW = -1.9) {
  const k = clamp(tw / 10, 0, 1);
  const yMid = (yW - 0.05) * 0.5;
  const yT = yMid + (-1.1 - yMid) * k;
  const d0 = hw - 2;
  const d1 = hw + 2;
  const d2 = hw + 2 + Math.max(0, tw - 4.5 * k);
  const d3 = hw + 6 + tw - 3.0 * k; // tw>=10 で hw+3+tw（堤防道中心 hw+9+tw の川側に約2.9mの天端余幅を確保）
  return { d0, d1, d2, d3, yT };
}

// 水面高さ：通常 -1.9、河口付近（z 2400..2640）で海面（-1.05）へ緩やかに接続
function waterYAt(z) {
  if (z <= 2400) return -1.9;
  return -1.9 + 0.85 * clamp((z - 2400) / 240, 0, 1);
}

// 高水敷・法面の接地高さ（x>2000 の東西下流のみ。堤防天端・道路上は 0、東大橋は city.surfaces が 0 を返す）
export function riverGroundY(x, z) {
  if (x <= 2000 || x >= 3320 || z <= 420 || z >= 730) return 0;
  const p = riverProfileEW(x), dz = z - p.cz, tw = dz < 0 ? p.twN : p.twS;
  if (tw <= 0.1) return 0;
  const d = Math.abs(dz), cs = riverCrossSection(p.hw, tw, -1.9);
  if (d >= cs.d3) return 0;
  const fy = cs.yT + 0.05; // 道路 y=0 基準の相対高さ（-1.05）
  if (d <= cs.d2) return fy;
  const t = (d - cs.d2) / Math.max(0.1, cs.d3 - cs.d2);
  return fy * (1 - t);
}

// 東大橋の定義（pre で city.bridges / city.surfaces へ登録する）
export function eastBridgeSpec(outSp) {
  const x = EAST_BRIDGE_X;
  const zN = leveeZ(-1, x), zS = leveeZ(1, x);
  const z0 = zN + 4.5, z1 = zS - 4.5; // 北詰・南詰の交差点（dike hw=3.1）を外して欄干を配置
  return { x, hw: outSp.hw + 0.1, sp: outSp, z0, z1, zN, zS, name: 'みなせひがしおおはし', east: true };
}

// 前処理：東大橋を city.bridges と city.surfaces に登録（buildRoads / onBridge / allowed で参照される）
export function riverPre(city, outSp) {
  const eb = eastBridgeSpec(outSp);
  city.bridges.push(eb);
  city.eastBridge = eb;
  city.surfaces.push({ x0: eb.x - eb.hw - 1.0, x1: eb.x + eb.hw + 1.0, z0: eb.zN - 4, z1: eb.zS + 4, y: () => 0 });
}

// 東側（x>=2000）の川の中心線リボン点列を構築（RIVER_EW の x>=2000 + RIVER_S + 河口拡幅）
function buildEastRibbon() {
  // 元ステーション：[x, z, hw, twL(北/東), twR(南/西)]
  const raw = [
    ...RIVER_E_EW.map(r => [r.x, r.cz, r.hw, r.twN, r.twS]),
    ...RIVER_S.map((r, i) => [r[0], r[1], r[2], i === 0 ? 8 : 0, i === 0 ? 10 : 0]),
    [3415, 2760, 175, 0, 0] // 海岸線（z≈2640）の先の河口開き
  ];
  // 各頂点の単位左法線（下流を見て左＝北→東）を前後の線分方向から平均し、始点は厳密に (0,-1) に固定
  const segN = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const dx = raw[i + 1][0] - raw[i][0], dz = raw[i + 1][1] - raw[i][1], l = Math.hypot(dx, dz) || 1;
    segN.push([dz / l, -dx / l]);
  }
  const vN = raw.map((_, i) => {
    if (i === 0) return [0, -1];
    if (i === raw.length - 1) return segN[segN.length - 1];
    const a = segN[i - 1], b = segN[i], nx = a[0] + b[0], nz = a[1] + b[1], l = Math.hypot(nx, nz) || 1;
    return [nx / l, nz / l];
  });
  // 約50mごとに細分化しつつ法線も滑らかに補間
  const pts = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i], b = raw[i + 1], na = vN[i], nb = vN[i + 1];
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(dist / 50));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const nx = na[0] + (nb[0] - na[0]) * t, nz = na[1] + (nb[1] - na[1]) * t, nl = Math.hypot(nx, nz) || 1;
      pts.push({
        x: a[0] + (b[0] - a[0]) * t,
        z: a[1] + (b[1] - a[1]) * t,
        hw: a[2] + (b[2] - a[2]) * t,
        twL: a[3] + (b[3] - a[3]) * t,
        twR: a[4] + (b[4] - a[4]) * t,
        nx: nx / nl, nz: nz / nl,
        rawIdx: k === 0 ? i : -1
      });
    }
  }
  const last = raw[raw.length - 1], nl = vN[vN.length - 1];
  pts.push({ x: last[0], z: last[1], hw: last[2], twL: last[3], twR: last[4], nx: nl[0], nz: nl[1], rawIdx: raw.length - 1 });
  // 各点の左右オフセット座標を事前計算
  for (const p of pts) {
    p.yW = waterYAt(p.z);
    p.csL = riverCrossSection(p.hw, p.twL, p.yW);
    p.csR = riverCrossSection(p.hw, p.twR, p.yW);
    p.atL = d => [p.x + p.nx * d, p.z + p.nz * d];
    p.atR = d => [p.x - p.nx * d, p.z - p.nz * d];
    p.pL = p.atL(p.csL.d3);
    p.pR = p.atR(p.csR.d3);
  }
  return pts;
}

// 大きなクワッドを最大 maxLen m 以下に細分して G.quadN に流す（深度精度対策）
function subQuadGrass(G, a, b, c, d, y = -0.05, maxLen = 220) {
  const lu = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - d[0], c[1] - d[1]));
  const lv = Math.max(Math.hypot(d[0] - a[0], d[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
  const nu = Math.max(1, Math.ceil(lu / maxLen)), nv = Math.max(1, Math.ceil(lv / maxLen));
  const lerp2 = (u, v) => {
    const x0 = a[0] + (b[0] - a[0]) * u, z0 = a[1] + (b[1] - a[1]) * u;
    const x1 = d[0] + (c[0] - d[0]) * u, z1 = d[1] + (c[1] - d[1]) * u;
    return [x0 + (x1 - x0) * v, z0 + (z1 - z0) * v];
  };
  const o = { c: [1, 1, 1], lay: L.GRASS };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q0 = lerp2(i / nu, j / nv), q1 = lerp2((i + 1) / nu, j / nv), q2 = lerp2((i + 1) / nu, (j + 1) / nv), q3 = lerp2(i / nu, (j + 1) / nv);
    G.quadN([q0[0], y, q0[1]], [q1[0], y, q1[1]], [q2[0], y, q2[1]], [q3[0], y, q3[1]], [0, 1, 0], o,
      [[q0[0] / 20, q0[1] / 20], [q1[0] / 20, q1[1] / 20], [q2[0] / 20, q2[1] / 20], [q3[0] / 20, q3[1] / 20]]);
  }
}

// 東側の川（水面・低水法面・高水敷・堤防法面）と、それを避けた東側草地（x 2000..4000, z 300..4000）を隙間なく生成
function buildEastRiverMesh(city) {
  const G = city.global;
  const pts = buildEastRibbon();
  const waterO = { c: [1, 1, 1], lay: L.WATER, mat: 21 };
  const slopeO = { c: [0.45, 0.55, 0.32], lay: L.GRASS };
  const lowSlopeO = { c: [0.48, 0.54, 0.36], lay: L.GRASS };
  const terrO = { c: [0.76, 0.88, 0.64], lay: L.GRASS };
  const uvW = p => [p[0] / 10, p[1] / 10];
  const uvG = p => [p[0] / 20, p[1] / 20];

  const qStrip = (a0, a1, b1, b0, y0, y1, ny0, ny1, nHoriz, o, uvFn) => {
    const p0 = [a0[0], y0, a0[1]], p1 = [a1[0], y0, a1[1]], p2 = [b1[0], y1, b1[1]], p3 = [b0[0], y1, b0[1]];
    const n = nHoriz ? [nHoriz[0] * 0.2, 1, nHoriz[1] * 0.2] : [0, 1, 0];
    G.quadN(p0, p1, p2, p3, n, o, [uvFn(a0), uvFn(a1), uvFn(b1), uvFn(b0)]);
    void ny0; void ny1;
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i], B = pts[i + 1];
    // 1. 水面（左岸水際 hw+1 〜 右岸水際 hw+1。法尻の下に 1m 潜らせて隙間防止）
    const wAL = A.atL(A.hw + 1), wBL = B.atL(B.hw + 1), wBR = B.atR(B.hw + 1), wAR = A.atR(A.hw + 1);
    G.quadN([wAL[0], A.yW, wAL[1]], [wBL[0], B.yW, wBL[1]], [wBR[0], B.yW, wBR[1]], [wAR[0], A.yW, wAR[1]], [0, 1, 0], waterO,
      [uvW(wAL), uvW(wBL), uvW(wBR), uvW(wAR)]);

    // 2. 左右の法面・高水敷（各側：d0→d1 低水法面、d1→d2 高水敷、d2→d3 堤防法面）
    for (const side of ['L', 'R']) {
      const sgn = side === 'L' ? -1 : 1; // 法面の傾き法線向き（川中心向き）
      const atA = side === 'L' ? A.atL : A.atR, atB = side === 'L' ? B.atL : B.atR;
      const csA = side === 'L' ? A.csL : A.csR, csB = side === 'L' ? B.csL : B.csR;
      const nH = [sgn * (A.nx + B.nx) * 0.5, sgn * (A.nz + B.nz) * 0.5];
      const a0 = atA(csA.d0), b0 = atB(csB.d0), a1 = atA(csA.d1), b1 = atB(csB.d1);
      const a2 = atA(csA.d2), b2 = atB(csB.d2), a3 = atA(csA.d3), b3 = atB(csB.d3);
      const hasTerr = A.twL > 0.1 || B.twL > 0.1 || A.twR > 0.1 || B.twR > 0.1;
      // 低水法面
      qStrip(a0, b0, b1, a1, A.yW, csA.yT, 0, 0, nH, hasTerr ? lowSlopeO : slopeO, uvG);
      // 高水敷（幅が 0 でないとき）
      if ((side === 'L' ? (A.twL > 0.05 || B.twL > 0.05) : (A.twR > 0.05 || B.twR > 0.05))) {
        G.quadN([a1[0], csA.yT, a1[1]], [b1[0], csB.yT, b1[1]], [b2[0], csB.yT, b2[1]], [a2[0], csA.yT, a2[1]], [0, 1, 0], terrO,
          [uvG(a1), uvG(b1), uvG(b2), uvG(a2)]);
      }
      // 堤防法面（高水敷→堤防天端 y=-0.05）
      G.quadN([a2[0], csA.yT, a2[1]], [b2[0], csB.yT, b2[1]], [b3[0], -0.05, b3[1]], [a3[0], -0.05, a3[1]], [nH[0] * 0.25, 1, nH[1] * 0.25], slopeO,
        [uvG(a2), uvG(b2), uvG(b3), uvG(a3)]);
    }
  }

  // 3. 河口先の開いた海接続エプロン（z 2760..3050、海面の y=-1.05）
  const last = pts[pts.length - 1];
  const mL0 = last.atL(last.hw + 1), mR0 = last.atR(last.hw + 1);
  const mL1 = [Math.min(3950, mL0[0] + 220), 3050], mR1 = [Math.max(2950, mR0[0] - 220), 3050];
  G.quadN([mL0[0], -1.05, mL0[1]], [mL1[0], -1.05, mL1[1]], [mR1[0], -1.05, mR1[1]], [mR0[0], -1.05, mR0[1]], [0, 1, 0], waterO,
    [uvW(mL0), uvW(mL1), uvW(mR1), uvW(mR0)]);

  // 4. 東側の草地（x 2000..4000, z 300..4000 のうち川と堤防法面の外側を隙間なく埋める）
  // 左岸（北→東）の折れ曲がり点：rawIdx === 6（(3380, 700)）を境に北辺 z=300 接続と東辺 x=4000 接続へ分ける
  const iBendL = pts.findIndex(p => p.rawIdx === 6);
  for (let i = 0; i < iBendL; i++) {
    const a = pts[i].pL, b = pts[i + 1].pL;
    subQuadGrass(G, [a[0], 300], [b[0], 300], b, a);
  }
  { // 北東の角（iBendL の左岸点 → (pL.x, 300) → (4000, 300) → (4000, pL.z)）
    const p = pts[iBendL].pL;
    subQuadGrass(G, [p[0], 300], [4000, 300], [4000, p[1]], p);
  }
  const zClip = 2380; // 南端 z>=2380 は海岸（coast.js：COAST_EAST_JOIN_Z）へ引き継ぎ、海面・砂浜に草が被らないよう切り抜く
  for (let i = iBendL; i < pts.length - 1; i++) {
    const a = pts[i].pL, b = pts[i + 1].pL;
    if (a[1] >= zClip && b[1] >= zClip) continue;
    const b2 = b[1] > zClip ? [a[0] + (b[0] - a[0]) * ((zClip - a[1]) / (b[1] - a[1])), zClip] : b;
    subQuadGrass(G, a, [4000, a[1]], [4000, b2[1]], b2);
  }

  // 右岸（南→西：走行可能な RE1 南・河口平野 RE2・海沿い東 RS）：rawIdx === 7（(3430, 850)）の z を境に分割
  const iBendR = pts.findIndex(p => p.rawIdx === 7);
  const zSplit = pts[iBendR].pR[1];
  for (let i = 0; i < iBendR; i++) {
    const a = pts[i].pR, b = pts[i + 1].pR;
    subQuadGrass(G, a, b, [b[0], zSplit], [a[0], zSplit]);
  }
  for (let i = iBendR; i < pts.length - 1; i++) {
    const a = pts[i].pR, b = pts[i + 1].pR;
    if (a[1] >= zClip && b[1] >= zClip) continue;
    const b2 = b[1] > zClip ? [a[0] + (b[0] - a[0]) * ((zClip - a[1]) / (b[1] - a[1])), zClip] : b;
    subQuadGrass(G, [2000, a[1]], a, b2, [2000, b2[1]]);
  }

  // 5. ミニマップの水面帯（約40m刻みで東下流・南流・河口を反映）
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const aL = a.atL(a.hw), aR = a.atR(a.hw), bL = b.atL(b.hw), bR = b.atR(b.hw);
    city.mm.water.push({
      x0: Math.min(aL[0], aR[0], bL[0], bR[0]) - 2,
      x1: Math.max(aL[0], aR[0], bL[0], bR[0]) + 2,
      z0: Math.min(aL[1], aR[1], bL[1], bR[1]) - 2,
      z1: Math.max(aL[1], aR[1], bL[1], bR[1]) + 2
    });
  }
}

// 東大橋（全長約230m：床版・桁・欄干・親柱・橋脚7本・街灯）の実体化
function buildEastBridge(city, b) {
  const x = b.x, hw = b.hw, z0 = b.z0, z1 = b.z1;
  for (const s of [-1, 1]) city.addWall(x + s * (hw + 0.2), z0, x + s * (hw + 0.2), z1, -1.5, 1.3);
  // チャンク境界（z=500）をまたぐので 2〜3 区間に分けて登録する
  const cuts = [z0, 500, 600, z1];
  for (let k = 0; k < cuts.length - 1; k++) {
    const za = cuts[k], zb = cuts[k + 1], zm = (za + zb) / 2;
    const extA = k === 0 ? 2.5 : 0, extB = k === cuts.length - 2 ? 2.5 : 0;
    city.add(x, zm, g => {
      // 床版下面と主桁（桁下 y=-0.75）
      g.s.box(x - hw - 0.5, -0.75, za - extA, x + hw + 0.5, -0.02, zb + extB, { c: [0.62, 0.62, 0.6], noTop: true, bottom: true });
      // 両側のコンクリート高欄＋青い上桟（既存橋と同系統）
      for (const s of [-1, 1]) {
        const rx = x + s * (hw + 0.2);
        g.s.box(rx - 0.25, 0, za, rx + 0.25, 0.75, zb, { c: [0.82, 0.82, 0.8] });
        g.s.box(rx - 0.06, 0.75, za, rx + 0.06, 1.15, zb, { c: [0.35, 0.45, 0.6] });
        // 欄干の支柱（12mおき）
        for (let z = Math.ceil(za / 12) * 12; z < zb; z += 12) {
          g.det.cbox(rx, 0.95, z, 0.14, 0.4, 0.14, { c: [0.45, 0.52, 0.62] });
        }
      }
    });
  }
  // 橋脚 7 本（水面＋高水敷を等間隔で支える）
  for (let k = 0; k < 7; k++) {
    const pz = z0 + 25 + k * ((z1 - z0 - 50) / 6);
    city.add(x, pz, g => {
      g.s.box(x - 1.8, -4.0, pz - 1.2, x + 1.8, -1.15, pz + 1.2, { c: [0.55, 0.55, 0.53] });
      g.s.box(x - hw - 0.2, -1.15, pz - 1.4, x + hw + 0.2, -0.75, pz + 1.4, { c: [0.64, 0.64, 0.62] });
    });
  }
  // 親柱（北詰・南詰）と橋上照明（両側 45m おき）
  for (const pz of [z0, z1]) {
    city.add(x, pz, g => {
      for (const s of [-1, 1]) g.s.cbox(x + s * (hw + 0.2), 0.95, pz, 0.55, 1.9, 0.55, { c: [0.7, 0.7, 0.68] });
    });
  }
  for (let z = z0 + 22; z < z1 - 15; z += 45) {
    for (const s of [-1, 1]) {
      const lx = x + s * (hw + 0.2);
      city.add(x, z, g => {
        g.det.cyl(lx, 0.75, z, 0.08, 6.2, 6, { c: [0.6, 0.62, 0.64] }, false);
        g.det.beam([lx, 6.85, z], [lx - s * 1.6, 7.05, z], 0.05, { c: [0.6, 0.62, 0.64] });
        g.det.cbox(lx - s * 1.6, 6.95, z, 0.5, 0.14, 0.3, { c: [0.95, 0.97, 1], mat: 8 });
      });
    }
  }
}

// 後処理：中央・西部の川（現行と完全同一）＋東下流・南流・河口＋橋（既存9本＋東大橋）＋河川敷施設
export function riverPost(city) {
  const G = city.global;
  const tflat = (x0, z0, x1, z1, y, o, tw, st = 250) => {
    for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) G.flat(x, z, Math.min(x1, x + st), Math.min(z1, z + st), y, o, tw);
  };
  // --- 中央部・西部（x -4000..2000）：現行 world.js と完全に同一の水面・法面 ---
  tflat(-4000, 536, 2000, 594, -1.9, { c: [1, 1, 1], lay: L.WATER, mat: 21 }, 10);
  for (let x = -4000; x < 2000; x += 250) {
    const u0 = (x + 4000) / 20, u1 = u0 + 12.5;
    G.quadN([x, -0.05, 530], [x + 250, -0.05, 530], [x + 250, -1.9, 538], [x, -1.9, 538], [0, 1, 0.2], { c: [0.45, 0.55, 0.32], lay: L.GRASS }, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    G.quadN([x, -1.9, 592], [x + 250, -1.9, 592], [x + 250, -0.05, 600], [x, -0.05, 600], [0, 1, -0.2], { c: [0.45, 0.55, 0.32], lay: L.GRASS }, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
  }
  city.mm.water.push({ x0: -3600, x1: 2000, z0: 534, z1: 596 });

  // --- 東下流・南流・河口（x>=2000）と東側草地 ---
  buildEastRiverMesh(city);

  // --- 橋（既存 9 本は現行と完全同一、東大橋は専用ビルダー） ---
  for (const b of city.bridges) {
    if (b.east) { buildEastBridge(city, b); continue; }
    const x = b.x, hw = b.hw;
    for (const s of [-1, 1]) city.addWall(x + s * (hw + 0.2), 529, x + s * (hw + 0.2), 601, -1, 1.3);
    city.add(x, 565, g => {
      g.s.box(x - hw - 0.5, -1.3, 524, x + hw + 0.5, -0.02, 606, { c: [0.62, 0.62, 0.6], noTop: true });
      for (const s of [-1, 1]) {
        g.s.box(x + s * (hw + 0.2) - 0.25, 0, 529, x + s * (hw + 0.2) + 0.25, 0.75, 601, { c: [0.82, 0.82, 0.8] });
        g.s.box(x + s * (hw + 0.2) - 0.06, 0.75, 529, x + s * (hw + 0.2) + 0.06, 1.15, 601, { c: [0.35, 0.45, 0.6] });
      }
      for (const z of [548, 566, 584]) g.s.box(x - 1.5, -4, z - 1.2, x + 1.5, -1.3, z + 1.2, { c: [0.55, 0.55, 0.53] });
      for (const z of [529, 601]) for (const s of [-1, 1]) g.s.cbox(x + s * (hw + 0.2), 0.9, z, 0.5, 1.8, 0.5, { c: [0.7, 0.7, 0.68] });
    });
  }

  // --- 中州・河川敷施設・下流堤防の桜並木・展望台 ---
  buildRiverFeatures(city, { riverProfileEW, leveeZ, riverCrossSection });
}
