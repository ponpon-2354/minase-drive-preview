// 海岸（SHORE(x) に沿った陸地草地・砂浜・海面・防潮堤・防潮林・河口導流堤・南の島影）
// 計画 3.1 / 3.5 / 3.6 / C1・C5。水面は既存の川の L.WATER / mat 21 の流儀に合わせ y = -1.02（河口 y = -1.05 へ接続）
import { L } from './textures.js?v=0.9.38';
import { rng, clamp } from './math.js?v=0.9.38';
import { SHORE, HARBOR, SHORE_MARGIN } from './bounds.js?v=0.9.38';
import { riverProfileS, leveeX } from './river.js?v=0.9.38';
import { coastRoadZ } from './roads_coast.js?v=0.9.38';

export const SEA_Y = -1.02;
export const HARBOR_QUAY_Z = 2498;
export const HARBOR_X0 = HARBOR.x0 - 2; // 1558（岸壁の西端）
export const HARBOR_X1 = HARBOR.x1 + 2; // 1842（岸壁の東端）
export const COAST_EAST_JOIN_Z = 2380;  // x>=2000 で river.js の東側草地と繋ぐ境界 z
const X_RM_END = leveeX(2440);          // 3305（CR4 東端 / RM1d 南端）

// 南流区間・河口での川岸（堤防天端外端）x。z = 2380..2760 付近の草地・砂浜の切り抜きに使う
function riverBankBounds(z) {
  const p = riverProfileS(Math.min(z, 2640));
  const extra = z > 2640 ? (z - 2640) * 0.375 : 0; // 2640→2760 で hw 130→175 と揃える
  const d3 = p.hw + extra + 6;
  return { xW: p.cx - d3, xE: p.cx + d3 };
}

// 砂浜の陸側境界 z（平地 y=-0.05 の南端、ここから汀線 SHORE(x) へ緩やかに下る）
export function beachLandZ(x) {
  if (x >= HARBOR_X0 && x <= HARBOR_X1) return HARBOR_QUAY_Z;
  const sh = SHORE(x);
  const natural = Math.max(2020, sh - 180);
  if (x >= -450 && x <= X_RM_END) {
    return Math.min(sh - 60, coastRoadZ(x) + 18);
  }
  if (x > -550 && x < -450) {
    const t = (x + 550) / 100;
    const zCr = Math.min(sh - 60, coastRoadZ(-450) + 18);
    return natural + (zCr - natural) * t;
  }
  if (x > X_RM_END && x < X_RM_END + 80) {
    const t = (x - X_RM_END) / 80;
    const zCr = Math.min(sh - 60, coastRoadZ(X_RM_END) + 18);
    return zCr + (natural - zCr) * t;
  }
  return natural;
}

// 砂浜の接地高さ（道路・海辺の町・漁港・既存地区は 0 のまま不変。砂浜の斜面のみ海面へ下る）
export function coastGroundY(x, z) {
  if (z <= 2020) return 0;
  if (x >= HARBOR_X0 && x <= HARBOR_X1) return 0;
  const rb = riverBankBounds(z);
  if (x >= rb.xW - 4 && x <= rb.xE + 4) return 0;
  const z0 = beachLandZ(x);
  if (z <= z0) return 0;
  const sh = SHORE(x);
  if (z >= sh) return SEA_Y + 0.05;
  const t = clamp((z - z0) / Math.max(1, sh - z0), 0, 1);
  // 砂浜メッシュ（y = -0.05 → -1.02）に一致させ、道路基準 +0.05 を載せる
  return (SEA_Y + 0.05) * t;
}

// 大きなクワッドを細分して G.quadN に流す（深度精度対策）
function subQuad(G, a, b, c, d, y, o, tw = 20, maxLen = 200) {
  const lu = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - d[0], c[1] - d[1]));
  const lv = Math.max(Math.hypot(d[0] - a[0], d[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
  const nu = Math.max(1, Math.ceil(lu / maxLen)), nv = Math.max(1, Math.ceil(lv / maxLen));
  const lerp2 = (u, v) => {
    const x0 = a[0] + (b[0] - a[0]) * u, z0 = a[1] + (b[1] - a[1]) * u;
    const x1 = d[0] + (c[0] - d[0]) * u, z1 = d[1] + (c[1] - d[1]) * u;
    return [x0 + (x1 - x0) * v, z0 + (z1 - z0) * v];
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q0 = lerp2(i / nu, j / nv), q1 = lerp2((i + 1) / nu, j / nv), q2 = lerp2((i + 1) / nu, (j + 1) / nv), q3 = lerp2(i / nu, (j + 1) / nv);
    G.quadN([q0[0], y, q0[1]], [q1[0], y, q1[1]], [q2[0], y, q2[1]], [q3[0], y, q3[1]], [0, 1, 0], o,
      [[q0[0] / tw, q0[1] / tw], [q1[0] / tw, q1[1] / tw], [q2[0] / tw, q2[1] / tw], [q3[0] / tw, q3[1] / tw]]);
  }
}

// 区間 [xa, xb] の草地（zStart → beachLandZ）と砂浜（4帯＋波打ち際の白波）を 20m 刻みで生成
function buildCoastSection(G, xa, xb, zStart, step = 20, includeBeach = true, clipRiver = null) {
  if (xb <= xa + 0.1) return;
  const n = Math.max(1, Math.round((xb - xa) / step));
  const grassO = { c: [1, 1, 1], lay: L.GRASS };
  const sandDry = { c: [0.98, 0.93, 0.80], lay: L.FIELD };
  const sandMid = { c: [0.90, 0.84, 0.69], lay: L.FIELD };
  const sandWet = { c: [0.66, 0.61, 0.50], lay: L.FIELD };
  const sandSub = { c: [0.45, 0.48, 0.46], lay: L.FIELD };
  const foamO = { c: [0.90, 0.95, 0.97] };
  const uv = (x, z, tw = 16) => [x / tw, z / tw];

  const xOf = (i, z) => {
    let x = xa + (xb - xa) * (i / n);
    if (clipRiver === 'west') x = Math.min(x, riverBankBounds(z).xW + 1);
    else if (clipRiver === 'east') x = Math.max(x, riverBankBounds(z).xE - 1);
    return x;
  };

  for (let i = 0; i < n; i++) {
    const x0 = xa + (xb - xa) * (i / n), x1 = xa + (xb - xa) * ((i + 1) / n);
    const l0 = beachLandZ(x0), l1 = beachLandZ(x1);
    // 1. 陸側の草地（zStart .. beachLandZ）
    if (Math.max(l0, l1) > zStart + 0.5) {
      const a0 = [xOf(i, zStart), zStart], b0 = [xOf(i + 1, zStart), zStart];
      const a1 = [xOf(i, l0), Math.max(zStart, l0)], b1 = [xOf(i + 1, l1), Math.max(zStart, l1)];
      if (b0[0] > a0[0] + 0.1 || b1[0] > a1[0] + 0.1) {
        subQuad(G, a0, b0, b1, a1, -0.05, grassO, 20, 200);
      }
    }
    if (!includeBeach) continue;
    // 2. 砂浜メッシュ（beachLandZ → SHORE → 水面下へ 16m 潜らせて隙間防止）
    const sh0 = SHORE(x0), sh1 = SHORE(x1);
    const zA0 = l0, zA1 = l1;
    const zB0 = l0 + (sh0 - l0) * 0.55, zB1 = l1 + (sh1 - l1) * 0.55;
    const zC0 = Math.max(zB0 + 2, sh0 - 16), zC1 = Math.max(zB1 + 2, sh1 - 16);
    const zD0 = sh0, zD1 = sh1;
    const zE0 = sh0 + 16, zE1 = sh1 + 16;

    const strip = (za0, za1, ya, zb0, zb1, yb, o) => {
      const p0 = [xOf(i, za0), ya, za0], p1 = [xOf(i + 1, za1), ya, za1];
      const p2 = [xOf(i + 1, zb1), yb, zb1], p3 = [xOf(i, zb0), yb, zb0];
      if (p1[0] <= p0[0] + 0.05 && p2[0] <= p3[0] + 0.05) return;
      G.quadN(p0, p1, p2, p3, [0, 1, 0.02], o, [uv(p0[0], za0), uv(p1[0], za1), uv(p2[0], zb1), uv(p3[0], zb0)]);
    };
    strip(zA0, zA1, -0.05, zB0, zB1, -0.40, sandDry);
    strip(zB0, zB1, -0.40, zC0, zC1, -0.84, sandMid);
    strip(zC0, zC1, -0.84, zD0, zD1, SEA_Y, sandWet);
    strip(zD0, zD1, SEA_Y, zE0, zE1, SEA_Y - 0.28, sandSub);

    // 3. 波打ち際の白い泡帯（汀線にわずかに乗る細帯）
    const f0 = [xOf(i, sh0 - 1.2), SEA_Y + 0.015, sh0 - 1.2], f1 = [xOf(i + 1, sh1 - 1.2), SEA_Y + 0.015, sh1 - 1.2];
    const f2 = [xOf(i + 1, sh1 + 2.2), SEA_Y + 0.015, sh1 + 2.2], f3 = [xOf(i, sh0 + 2.2), SEA_Y + 0.015, sh0 + 2.2];
    if (f1[0] > f0[0] + 0.1) G.quadN(f0, f1, f2, f3, [0, 1, 0], foamO);
  }
}

// 海面メッシュ（L.WATER, mat 21, y = -1.02。汀線から南へ x ±6000, z 5200 まで分割生成）
function buildSeaSurface(city) {
  const G = city.global;
  const seaO = { c: [0.88, 1.0, 1.12], lay: L.WATER, mat: 21 };
  const uvW = (x, z) => [x / 18, z / 18];

  // 汀線帯（x -4000..4000、40m 刻みで SHORE(x)-6 → z=2900 を隙間なく覆う）
  const step = 40;
  for (let x = -4000; x < 4000; x += step) {
    const x1 = x + step;
    const inH = x >= HARBOR_X0 && x1 <= HARBOR_X1;
    const zN0 = inH ? HARBOR_QUAY_Z - 2 : (x >= HARBOR_X0 - step && x <= HARBOR_X1 ? Math.min(SHORE(x) - 6, HARBOR_QUAY_Z - 2) : SHORE(x) - 6);
    const zN1 = inH ? HARBOR_QUAY_Z - 2 : (x1 >= HARBOR_X0 && x1 <= HARBOR_X1 + step ? Math.min(SHORE(x1) - 6, HARBOR_QUAY_Z - 2) : SHORE(x1) - 6);
    // 河口区間（x 3240..3560）は z=2638 から開始して river.js の水面（y=-1.05）と段差なく重ねる
    const zA = (x >= 3240 && x <= 3560) ? 2638 : zN0;
    const zB = (x1 >= 3240 && x1 <= 3560) ? 2638 : zN1;
    const zS = 2900;
    G.quadN([x, SEA_Y, zA], [x1, SEA_Y, zB], [x1, SEA_Y, zS], [x, SEA_Y, zS], [0, 1, 0], seaO,
      [uvW(x, zA), uvW(x1, zB), uvW(x1, zS), uvW(x, zS)]);
  }
  // 漁港内の静かな水面（岸壁 z=2498〜z=2720 を確実に覆う）
  G.quadN([HARBOR_X0 - 1, SEA_Y, HARBOR_QUAY_Z - 1], [HARBOR_X1 + 1, SEA_Y, HARBOR_QUAY_Z - 1],
    [HARBOR_X1 + 1, SEA_Y, 2720], [HARBOR_X0 - 1, SEA_Y, 2720], [0, 1, 0],
    { c: [0.84, 0.96, 1.06], lay: L.WATER, mat: 21 },
    [uvW(HARBOR_X0, HARBOR_QUAY_Z), uvW(HARBOR_X1, HARBOR_QUAY_Z), uvW(HARBOR_X1, 2720), uvW(HARBOR_X0, 2720)]);

  // 外洋の広がり（左右の遠方 x -6000..-4000 / 4000..6000 と南沖 z 2900..5200。250〜500m タイル分割）
  const tile = (x0, z0, x1, z1, st) => {
    for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) {
      const xa = x, xb = Math.min(x1, x + st), za = z, zb = Math.min(z1, z + st);
      G.quadN([xa, SEA_Y, za], [xb, SEA_Y, za], [xb, SEA_Y, zb], [xa, SEA_Y, zb], [0, 1, 0], seaO,
        [uvW(xa, za), uvW(xb, za), uvW(xb, zb), uvW(xa, zb)]);
    }
  };
  tile(-6000, 2200, -4000, 2900, 350);
  tile(4000, 2635, 6000, 2900, 350);
  tile(-6000, 2900, 6000, 5200, 460);

  // ミニマップへ海面を登録（80m 刻みで海岸線を反映＋漁港内水域）
  for (let x = -3700; x < 3700; x += 80) {
    const x1 = Math.min(3700, x + 80), xm = (x + x1) * 0.5;
    const zTop = (xm >= HARBOR_X0 && xm <= HARBOR_X1) ? HARBOR_QUAY_Z : SHORE(xm);
    city.mm.water.push({ x0: x, x1, z0: zTop, z1: 3100 });
  }
}

// 防潮堤（CR の海側 +18m に沿って高さ 1.6m のコンクリ壁。磯辺の浜の出入口と漁港は開ける）
const SEAWALL_GAPS = [
  [416, 442],   // 磯辺海水浴場 西口
  [608, 636],   // 見晴らし通り終点 正面口
  [756, 782],   // 磯辺海水浴場 中央口
  [916, 942],   // 磯辺海水浴場 東口
  [1455, 1955]  // 水瀬漁港エリア（岸壁が海側境界）
];
function inSeawallGap(x) {
  for (const [a, b] of SEAWALL_GAPS) if (x >= a && x <= b) return true;
  return false;
}

function buildSeawallAndProps(city) {
  const step = 20;
  const wallC = { c: [0.78, 0.78, 0.76] };
  const capC = { c: [0.87, 0.87, 0.84] };
  const pillarC = { c: [0.70, 0.70, 0.68] };

  for (let x = -450; x < X_RM_END; x += step) {
    const x1 = Math.min(X_RM_END, x + step), xm = (x + x1) * 0.5;
    if (inSeawallGap(xm)) continue;
    const z0 = coastRoadZ(x) + 18, z1 = coastRoadZ(x1) + 18;
    const dx = x1 - x, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dx, dz);
    const zm = (z0 + z1) * 0.5;
    city.addWall(x, z0, x1, z1, -0.5, 1.8);
    city.add(xm, zm, g => {
      g.s.setXf(xm, 0, zm, yaw);
      g.s.box(-0.48, -0.15, -len * 0.5 - 0.1, 0.48, 1.55, len * 0.5 + 0.1, wallC);
      g.s.box(-0.56, 1.55, -len * 0.5 - 0.1, 0.56, 1.72, len * 0.5 + 0.1, capC);
      g.s.clearXf();
    });
  }
  // 浜の出入口（水門の門柱）
  for (const [ga, gb] of SEAWALL_GAPS.slice(0, 4)) {
    for (const gx of [ga, gb]) {
      const gz = coastRoadZ(gx) + 18;
      city.addBox(gx - 0.6, gz - 0.6, gx + 0.6, gz + 0.6, 'p');
      city.add(gx, gz, g => {
        g.s.box(gx - 0.55, 0, gz - 0.55, gx + 0.55, 2.3, gz + 0.55, pillarC);
        g.det.cbox(gx, 2.4, gz, 1.3, 0.2, 1.3, capC);
      });
    }
  }

  // 汀線手前の立入禁止杭（磯辺の浜など海へ近づける範囲の目印：SHORE(x) - SHORE_MARGIN）
  for (let x = 360; x <= 1120; x += 42) {
    const z = SHORE(x) - SHORE_MARGIN;
    const y = coastGroundY(x, z) - 0.05;
    city.add(x, z, g => {
      g.det.cyl(x, y, z, 0.06, 1.05, 5, { c: [0.62, 0.50, 0.36] });
      g.det.cbox(x, y + 0.85, z, 0.72, 0.32, 0.06, { c: [0.95, 0.88, 0.18] });
    });
  }

  // 海岸道路の海側街灯（約 55m おき）
  for (let x = -410; x <= X_RM_END - 40; x += 55) {
    const z = coastRoadZ(x) + 7.2;
    const d = [1, 0];
    city.addBox(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 'p');
    city.add(x, z, g => city.streetLight(g, x, z, d, 2.2, true));
  }

  // 防潮林（クロマツ帯：西側 -420..120 と東側 2120..3240 の防潮堤の海側）
  const pine = (gb, x, y, z, s, R) => {
    const h = 6.5 * s, r = 2.0 * s;
    gb.cyl(x, y - 0.2, z, 0.22 * s, 2.6 * s, 5, { c: [0.36, 0.27, 0.20] }, false);
    const c = [0.22 + R() * 0.08, 0.36 + R() * 0.08, 0.22 + R() * 0.05];
    gb.cbox(x, y + 3.4 * s, z, r * 1.9, 1.5 * s, r * 1.9, { c, lay: L.TREE });
    gb.cbox(x + (R() - 0.5) * 0.6, y + 4.7 * s, z + (R() - 0.5) * 0.6, r * 1.4, 1.4 * s, r * 1.4, { c, lay: L.TREE });
    gb.cbox(x, y + h - 0.7 * s, z, r * 0.9, 1.1 * s, r * 0.9, { c, lay: L.TREE });
  };
  const Rp = rng(0x3C03 + 71);
  for (const [xa, xb] of [[-420, 120], [2120, 3240]]) {
    for (let x = xa; x <= xb; x += 18) {
      for (let row = 0; row < 2; row++) {
        const px = x + (Rp() - 0.5) * 7;
        const pz = coastRoadZ(px) + 25 + row * 12 + (Rp() - 0.5) * 4;
        const py = coastGroundY(px, pz) - 0.05;
        const s = 0.8 + Rp() * 0.45, seed = (Rp() * 1e6) | 0;
        city.addBox(px - 0.35, pz - 0.35, px + 0.35, pz + 0.35, 'p');
        city.add(px, pz, g => pine(g.det, px, py, pz, s, rng(seed)));
      }
    }
  }

  // 河口の水門（3318, 2465）と導流堤（川が砂浜を切って海へ出る両岸の短い堤）
  {
    const gx = 3318, gz = 2465;
    city.addBox(gx - 3.5, gz - 2.2, gx + 3.5, gz + 2.2);
    city.add(gx, gz, g => {
      g.s.box(gx - 3.2, -1.2, gz - 1.8, gx + 3.2, 2.8, gz + 1.8, { c: [0.68, 0.68, 0.66] });
      g.s.box(gx - 1.8, -1.0, gz - 1.9, gx + 1.8, 1.4, gz + 1.9, { c: [0.22, 0.36, 0.48] });
      g.det.cbox(gx, 3.4, gz, 2.2, 1.2, 1.4, { c: [0.42, 0.48, 0.52] });
    });
    // 導流堤（河口両端から沖へ 65m）
    for (const [jx, jz0, jz1] of [[3272, 2635, 2705], [3548, 2635, 2705]]) {
      city.add(jx, (jz0 + jz1) * 0.5, g => {
        g.s.box(jx - 3.2, SEA_Y - 1.2, jz0, jx + 3.2, 1.1, jz1, { c: [0.72, 0.72, 0.70] });
        g.s.box(jx - 2.4, 1.1, jz0, jx + 2.4, 1.45, jz1, { c: [0.80, 0.80, 0.78] });
      });
    }
  }
}

// 南の水平線に浮かぶ低い島影2つ（計画 3.6：x 2400 / 3200, z 4200, 高さ 60m, 霧色 mat 9）
export function coastIslands(M) {
  const islands = [
    { cx: 2400, cz: 4200, rx: 380, rz: 190, h: 58 },
    { cx: 3200, cz: 4200, rx: 310, rz: 160, h: 48 }
  ];
  const col = [0.36, 0.44, 0.46];
  for (const isl of islands) {
    const N = 8;
    const tip = [isl.cx, isl.h, isl.cz];
    for (let k = 0; k < N; k++) {
      const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
      const p0 = [isl.cx + Math.cos(a0) * isl.rx, SEA_Y - 0.5, isl.cz + Math.sin(a0) * isl.rz];
      const p1 = [isl.cx + Math.cos(a1) * isl.rx, SEA_Y - 0.5, isl.cz + Math.sin(a1) * isl.rz];
      M.tri(p0, p1, tip, { c: col, mat: 9 }, [0, 0], [0, 0], [0, 0], [isl.cx, isl.h * 0.3, isl.cz]);
    }
  }
}

// 後処理：海岸地形（草地切り抜き・砂浜・海面・防潮堤・防潮林・河口導流堤）を構築
export function coastPost(city) {
  const G = city.global;
  // 1. x -4000..1558（西海岸・磯辺：z 2000 から砂浜・汀線まで）
  buildCoastSection(G, -4000, -550, 2000, 50, true);
  buildCoastSection(G, -550, HARBOR_X0, 2000, 20, true);
  // 2. x 1558..1842（漁港陸地：z 2000..2498 の平地のみ。砂浜は作らず港内水域へ）
  buildCoastSection(G, HARBOR_X0, HARBOR_X1, 2000, 20, false);
  // 3. x 1842..2000（港町東：z 2000 から砂浜・汀線まで）
  buildCoastSection(G, HARBOR_X1, 2000, 2000, 20, true);
  // 4. x 2000..3316（河口西側：river.js の東側草地 z=2380 から接続し、川岸西縁で切り抜き）
  buildCoastSection(G, 2000, 3260, COAST_EAST_JOIN_Z, 20, true);
  buildCoastSection(G, 3260, 3318, COAST_EAST_JOIN_Z, 12, true, 'west');
  // 5. x 3495..4000（河口東側・柵外：river.js の東側草地 z=2380 から接続し、川岸東縁から海まで）
  buildCoastSection(G, 3495, 3560, COAST_EAST_JOIN_Z, 16, true, 'east');
  buildCoastSection(G, 3560, 4000, COAST_EAST_JOIN_Z, 40, true);

  // 海面＋ミニマップ水面登録
  buildSeaSurface(city);
  // 防潮堤・出入口・汀線杭・海側街灯・防潮林・河口水門・導流堤
  buildSeawallAndProps(city);
}
