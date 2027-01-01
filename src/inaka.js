// 田舎町「宮前」（西：x -3500〜-2000, z 640〜2000）＋河口平野の田園（東：x 2000〜3400, z 1000〜2000）
// 計画 3.2 / 3.4 / I1〜I6：用水路・路地・集落中心の目印・農家屋敷と木造家並み・田畑・溜池・分校・寺・河口平野
import { L } from './textures.js?v=0.9.43';
import { rng } from './math.js?v=0.9.43';
import { txt } from './props.js?v=0.9.43';
import { pickWallRoof, clusterPalette } from './palette.js?v=0.9.43';
import { parcelSeed } from './parcels.js?v=0.9.43';
import { MODELS, pickColor, pickFit } from './carmodels.js?v=0.9.43';
import { farmV4, vinyl, tractor, cherry } from './extras.js?v=0.9.43';
import { leveeX } from './river.js?v=0.9.43';
import { INAKA_ROAD_NAMES } from './roads_inaka.js?v=0.9.43';

const SALT_INAKA = 0x1A01;
const SALT_PLAIN = 0x2B09;

// ---- 道路帯の高速干渉判定（対象領域の道路だけ AABB 付きで抽出） ----
function buildCorridorsInRect(city, rx0, rx1, rz0, rz1) {
  const out = [];
  for (const c of city.corridors || []) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of c.pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    const pad = c.w + 6;
    if (x1 + pad < rx0 || x0 - pad > rx1 || z1 + pad < rz0 || z0 - pad > rz1) continue;
    out.push({ pts: c.pts, w: c.w, x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad });
  }
  return out;
}

function fastCorridorHit(corrs, x, z, margin = 1.0) {
  for (const c of corrs) {
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
    const thr = c.w + margin, thr2 = thr * thr;
    const P = c.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
      const dx = a[0] + vx * t - x, dz = a[1] + vz * t - z;
      if (dx * dx + dz * dz <= thr2) return true;
    }
  }
  return false;
}

function rectHitList(bb, list, pad = 0.5) {
  for (const r of list) {
    if (bb.x1 > r.x0 - pad && bb.x0 < r.x1 + pad && bb.z1 > r.z0 - pad && bb.z0 < r.z1 + pad) return true;
  }
  return false;
}

// 矩形全体が道路帯（corrs）または直線道路と交差しないか 6m 格子で厳密判定（道路が区画の途中を横切るケースを防ぐ）
function rectHitsRoad(city, corrs, x0, z0, x1, z1, margin = 2.5) {
  const nu = Math.max(2, Math.ceil((x1 - x0) / 6));
  const nv = Math.max(2, Math.ceil((z1 - z0) / 6));
  for (let i = 0; i <= nu; i++) {
    const px = x0 + (x1 - x0) * (i / nu);
    for (let j = 0; j <= nv; j++) {
      const pz = z0 + (z1 - z0) * (j / nv);
      if (!city.allowed(px, pz) || straightHit(city, px, pz) || fastCorridorHit(corrs, px, pz, margin)) return true;
    }
  }
  return false;
}

function makeSign(city, lines, bg, fg, fallback = L.SG_SHOP1) {
  if (!city.newDyn) return fallback;
  return city.newDyn((ctx, S) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = fg; ctx.lineWidth = 6; ctx.strokeRect(8, 8, S - 16, S - 16);
    lines.forEach(l => txt(ctx, l[0], S / 2, l[1], l[2], fg, 'center', 228));
  }) ?? fallback;
}

function aabbRot(x, z, yaw, w, d) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const ex = Math.abs(c) * w * 0.5 + Math.abs(s) * d * 0.5;
  const ez = Math.abs(s) * w * 0.5 + Math.abs(c) * d * 0.5;
  return { x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez };
}

function straightHit(city, x, z) {
  for (const r of city.roads) {
    const e = r.sp.ext + 1.5;
    if (r.axis === 'ns' ? (Math.abs(x - r.c) < e && z > r.a - e && z < r.b + e) : (Math.abs(z - r.c) < e && x > r.a - e && x < r.b + e)) return true;
  }
  return false;
}

// v0.9.37 S5 配置台帳：回転建物の実矩形（placeRot の yaw は台帳の yaw と符号が逆）
const fpRect = (x, z, yaw, w, d) => ({ cx: x + Math.sin(yaw) * d * 0.5, cz: z + Math.cos(yaw) * d * 0.5, hw: w / 2, hd: d / 2, yaw: -yaw });
const fpRej = { n: 0 };
const fpHit = (city, x, z, yaw, w, d) => city.footprints.hit(fpRect(x, z, yaw, w, d)).length > 0 && ++fpRej.n > 0;

// 回転した建物の配置と当たり判定登録（districts.js / seaside.js と同流儀）
function placeRot(city, x, z, yaw, w, d, h, fn, kind = 'b', boxInset = 0.6) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cx = x + s * d * 0.5, cz = z + c * d * 0.5;
  const bb = aabbRot(cx, cz, yaw, w, d);
  if (kind) {
    const ax = Math.abs(Math.sin(2 * yaw)) < 0.02;
    if (ax) city.addBox(bb.x0 + boxInset, bb.z0 + boxInset, bb.x1 - boxInset, bb.z1 - boxInset, kind);
    else {
      const W = Math.max(1.2, w - boxInset * 2), D = Math.max(1.2, d - boxInset * 2);
      const nu = Math.max(1, Math.round(W / 3.5)), nv = Math.max(1, Math.round(D / 3.5));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        if (i > 0 && j > 0 && i < nu - 1 && j < nv - 1) continue;
        const u0 = -W * 0.5 + W * i / nu, u1 = -W * 0.5 + W * (i + 1) / nu;
        const v0 = boxInset + D * j / nv, v1 = boxInset + D * (j + 1) / nv;
        let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
        for (const [u, v] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) {
          const qx = x + c * u + s * v, qz = z - s * u + c * v;
          X0 = Math.min(X0, qx); X1 = Math.max(X1, qx); Z0 = Math.min(Z0, qz); Z1 = Math.max(Z1, qz);
        }
        const sh = Math.max(0, (Math.min(X1 - X0, Z1 - Z0) - Math.min(u1 - u0, v1 - v0)) * 0.25);
        city.addBox(X0 + sh, Z0 + sh, X1 - sh, Z1 - sh, kind);
      }
    }
  }
  if (h > 0) city.mm.blds.push({ ...bb, h });
  city.footprints.add(fpRect(x, z, yaw, w, d), { gen: 'inaka', kind: kind || 'b', site: { ...bb } });
  city.add(cx, cz, g => {
    for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].setXf(x, 0, z, yaw);
    fn(g);
    for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].clearXf();
  });
  return bb;
}

// 針葉樹（鎮守の森・寺・屋敷林用）
function cedar(gb, x, z, R, s = 1) {
  s *= 0.85 + R() * 0.5;
  const h = 10.5 * s, r = 2.3 * s;
  const c = [0.24 + R() * 0.08, 0.42 + R() * 0.10, 0.24 + R() * 0.06];
  gb.cyl(x, 0, z, 0.22 * s, 2.8 * s, 5, { c: [0.34, 0.25, 0.18] }, false);
  for (let tier = 0; tier < 2; tier++) {
    const y0 = (2.0 + tier * 2.8) * s, y1 = y0 + (5.2 - tier * 0.5) * s, rr = r * (1 - tier * 0.22);
    for (let k = 0; k < 6; k++) {
      const a0 = k / 6 * Math.PI * 2, a1 = (k + 1) / 6 * Math.PI * 2;
      gb.tri(
        [x + Math.cos(a0) * rr, y0, z + Math.sin(a0) * rr],
        [x + Math.cos(a1) * rr, y0, z + Math.sin(a1) * rr],
        [x, Math.min(h, y1), z],
        { c, lay: L.TREE }, [0, 1], [1, 1], [0.5, 0], [x, y0 + 1.5, z]
      );
    }
  }
}

// 線分上の通行可能区間を抽出（道路・占有矩形・川を避けて農道や用水路を分割）
function clipAxisSegments(axis, c, a, b, isBlocked, step = 4, minLen = 12) {
  const segs = [];
  let start = null;
  for (let t = a; t <= b; t += step) {
    const x = axis === 'ns' ? c : t, z = axis === 'ns' ? t : c;
    const blk = isBlocked(x, z);
    if (!blk) {
      if (start == null) start = t;
    } else if (start != null) {
      const end = Math.max(start, t - step);
      if (end - start >= minLen) segs.push([start, end]);
      start = null;
    }
  }
  if (start != null && b - start >= minLen) segs.push([start, b]);
  return segs;
}

// ============ I3：農家屋敷（母屋＋納屋＋蔵）と木造の家並み（高さ <= 2F） ============
function inakaFootOk(city, x, z, yaw, w, d, used, corrs) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cx = x + s * d * 0.5, cz = z + c * d * 0.5;
  const bb = aabbRot(cx, cz, yaw, w, d);
  if (bb.x0 < -3560 || bb.x1 > -2026 || bb.z0 < 638 || bb.z1 > 1985) return false;
  if (rectHitList(bb, used, 1.2)) return false;
  const nu = Math.max(2, Math.ceil(w / 4.0)), nv = Math.max(2, Math.ceil(d / 4.0));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu - 0.5) * w, v = 0.6 + (j / nv) * (d - 0.6);
    const qx = x + c * u + s * v, qz = z - s * u + c * v;
    if (qz < 632 || qx > -2022) return false;
    if (!city.allowed(qx, qz)) return false;
    if (straightHit(city, qx, qz)) return false;
    if (fastCorridorHit(corrs, qx, qz, 1.2)) return false;
  }
  return true;
}

// 農家屋敷（母屋 T3 寄棟/切妻＋納屋 トタン小屋＋蔵 漆喰＋庭木・薪・干し柿）
function farmhouseCompound(g, R, city, w, d) {
  const wr = pickWallRoof(R, 'farm', 'slope'), wc = wr.wall, rc = wr.roof;
  const barnRoof = pickWallRoof(R, 'showa', 'metal').roof;
  const hw = w * 0.5;
  // 敷地内の土間・庭と生垣
  g.d1.flat(-hw + 0.5, 0.3, hw - 0.5, d - 0.5, 0.014, { c: [0.80, 0.76, 0.64], lay: L.FIELD }, 5);
  // 敷地脇の小さな家庭菜園（空き地・畑感）
  g.d1.flat(-hw + 1.0, 2.0, -hw + 5.2, 8.5, 0.022, { c: [0.78, 0.84, 0.66], lay: L.CROP }, 4);
  // 道路沿いの低い石垣または生垣（中央に出入口を開ける）
  const gateW = 5.5;
  g.det.box(-hw + 0.5, 0, 0.5, -gateW * 0.5, 1.15, 0.85, { c: [0.36, 0.52, 0.30], lay: L.TREE });
  g.det.box(gateW * 0.5, 0, 0.5, hw - 0.5, 1.15, 0.85, { c: [0.36, 0.52, 0.30], lay: L.TREE });
  g.det.box(-hw + 0.5, 0, d - 0.9, hw - 0.5, 1.35, d - 0.55, { c: [0.34, 0.48, 0.28], lay: L.TREE });

  // 1. 母屋（奥寄りに横長 T3 平屋または低 2F。高さ <= 2F）
  const mw = Math.min(w - 6.0, 11.5 + R() * 2.5), md = 7.4 + R() * 1.4;
  const fl = R() < 0.72 ? 1 : 2, mh = fl === 1 ? 3.4 : 5.4;
  const mx0 = -mw * 0.5 - 1.2, mx1 = mx0 + mw, mz0 = Math.max(9.5, d - md - 5.5), mz1 = mz0 + md;
  g.s.box(mx0, 0, mz0, mx1, mh, mz1, { c: wc, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 } });
  g.s.gable(mx0, mz0, mx1, mz1, mh, fl === 1 ? 2.6 : 2.2, { c: rc, lay: L.KAWARA, tw: 2, gc: wc }, 0.75);
  // 縁側＋下屋（道路側）
  g.s.box(mx0 + 0.6, 0, mz0 - 1.3, mx1 - 0.6, 0.42, mz0, { c: [0.58, 0.42, 0.28] });
  g.s.box(mx0 + 0.2, 2.55, mz0 - 1.6, mx1 - 0.2, 2.72, mz0, { c: rc, lay: L.KAWARA });
  // 軒下の干し柿（橙の細い帯）または薪積み
  if (R() < 0.6) {
    g.det.box(mx0 + 1.4, 1.95, mz0 - 1.25, mx0 + 4.4, 2.42, mz0 - 1.15, { c: [0.88, 0.42, 0.12] });
  }
  g.det.box(mx1 + 0.1, 0, mz0 + 1.2, mx1 + 0.85, 1.1, mz0 + 4.2, { c: [0.50, 0.36, 0.22] }); // 薪

  // 2. 納屋（トタン小屋・片流れ屋根、手前右または左）
  const side = R() < 0.5 ? 1 : -1;
  const sw = 5.4 + R() * 1.4, sd = 4.6 + R() * 1.0, sh = 3.1;
  const sx0 = side > 0 ? hw - sw - 1.4 : -hw + 1.4, sx1 = sx0 + sw, sz0 = 3.2, sz1 = sz0 + sd;
  g.s.box(sx0, 0, sz0, sx1, sh, sz1, { c: [0.68, 0.70, 0.72], side: { lay: L.METAL, tw: 5, th: 3.1 } });
  g.s.quadN([sx0 - 0.35, sh + 0.75, sz0 - 0.35], [sx1 + 0.35, sh + 0.75, sz0 - 0.35],
    [sx1 + 0.35, sh, sz1 + 0.35], [sx0 - 0.35, sh, sz1 + 0.35], [0, 0.98, 0.16], { c: barnRoof, lay: L.METAL });

  // 3. 蔵（漆喰白＋黒腰壁＋小窓＋厚い瓦屋根、約 70% の屋敷に配置）
  if (R() < 0.72 && w >= 20) {
    const kw = 4.4 + R() * 0.9, kd = 5.4 + R() * 0.9, kh = 4.7;
    const kx0 = side > 0 ? -hw + 1.6 : hw - kw - 1.6, kx1 = kx0 + kw, kz0 = d - kd - 2.4, kz1 = kz0 + kd;
    g.s.box(kx0, 0, kz0, kx1, 1.9, kz1, { c: [0.22, 0.21, 0.20] }); // 焼杉・なまこ腰壁
    g.s.box(kx0, 1.9, kz0, kx1, kh, kz1, { c: [0.94, 0.92, 0.86] }); // 漆喰
    g.s.gable(kx0, kz0, kx1, kz1, kh, 1.85, { c: [0.28, 0.30, 0.32], lay: L.KAWARA, tw: 2, gc: [0.94, 0.92, 0.86] }, 0.65);
    g.det.box((kx0 + kx1) * 0.5 - 0.45, 3.0, kz0 - 0.06, (kx0 + kx1) * 0.5 + 0.45, 3.8, kz0, { c: [0.18, 0.16, 0.15] }); // 小窓
  }

  // 屋敷林（裏手の杉・庭木）
  cedar(g.det, -hw + 2.5, d - 2.5, R, 0.85);
  city.tree(g.det, hw - 2.8, d - 2.8, R, 0);
  if (R() < 0.5) city.tree(g.det, side > 0 ? -hw + 3.0 : hw - 3.0, 2.2, R, 2);
  return { H: mh + 2.6 };
}

// 和風木造・古民家（districts.js の oldHouse 流儀＋palette.js 'wa'）
function waRuralHouse(g, R, city, cl) {
  const { wall: wc, roof: rc } = pickWallRoof(R, 'wa', 'slope', cl);
  const w = 8.4 + R() * 2.2, d = 7.4 + R() * 1.8;
  const fl = R() < 0.65 ? 1 : 2, H = fl === 1 ? 3.2 : 5.4;
  const z0 = 2.6 + R() * 1.6;
  g.d1.flat(-w * 0.5 - 1.2, 0.3, w * 0.5 + 1.2, z0 + d + 2.2, 0.014, { c: [0.80, 0.76, 0.66], lay: L.FIELD }, 4);
  g.s.box(-w * 0.5, 0, z0, w * 0.5, H, z0 + d, { c: wc, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 } });
  g.s.gable(-w * 0.5, z0, w * 0.5, z0 + d, H, fl === 1 ? 2.3 : 2.0, { c: rc, lay: L.KAWARA, tw: 2, gc: wc }, 0.7);
  g.s.box(-w * 0.5, 2.55, z0 - 1.0, w * 0.5, 2.72, z0, { c: rc, lay: L.KAWARA }); // 下屋
  g.det.box(-w * 0.5 - 1.0, 0, z0 + d + 1.6, w * 0.5 + 1.0, 1.7, z0 + d + 1.78, { c: [0.44, 0.34, 0.24] }); // 板塀
  if (R() < 0.55) g.det.box(-w * 0.5 - 1.0, 0, 0.6, -1.6, 1.4, 0.78, { c: [0.44, 0.34, 0.24] });
  if (R() < 0.5) city.tree(g.det, w * 0.5 + 1.0, z0 + 1.2, R, 2);
  return { H: H + 2.2 };
}

// 昭和の木造戸建て（palette.js 'showa'、高さ <= 2F）
function showaRuralHouse(g, R, city, cl) {
  const metal = R() < 0.55;
  const { wall: wc, roof: rc } = pickWallRoof(R, 'showa', metal ? 'metal' : 'slope', cl);
  const w = 7.6 + R() * 2.2, d = 6.8 + R() * 1.8;
  const fl = R() < 0.55 ? 2 : 1, H = fl === 1 ? 3.0 : 5.5;
  const z0 = 2.8 + R() * 1.6;
  g.d1.flat(-w * 0.5 - 1.2, 0.3, w * 0.5 + 1.2, z0 + d + 2.0, 0.014, { c: [0.80, 0.77, 0.68], lay: L.FIELD }, 4);
  g.s.box(-w * 0.5, 0, z0, w * 0.5, H, z0 + d, { c: wc, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 } });
  g.s.gable(-w * 0.5, z0, w * 0.5, z0 + d, H, 1.75, { c: rc, lay: metal ? L.METAL : L.KAWARA, tw: 2, gc: wc }, 0.5);
  g.s.box(-w * 0.5 + 0.5, 2.45, z0 - 0.9, -w * 0.5 + 3.2, 2.62, z0, { c: rc }); // 玄関庇
  g.det.cbox(w * 0.5 + 0.45, 0.35, z0 + d * 0.45, 0.72, 0.58, 0.32, { c: [0.88, 0.88, 0.86] });
  g.det.box(-w * 0.5 - 1.0, 0, z0 + d + 1.4, w * 0.5 + 1.0, 1.15, z0 + d + 1.6, { c: [0.42, 0.56, 0.34], lay: L.TREE });
  if (R() < 0.45) city.tree(g.det, w * 0.5 + 1.1, z0 + d + 0.4, R, 0);
  return { H: H + 1.8 };
}

// 家の間に挟む小さな畑・空き地（低密度の集落表現）
function villageGardenGap(city, x, z, yaw, w, d, R, used) {
  const bb = placeRot(city, x, z, yaw, w, d, 0, g => {
    const isCrop = R() < 0.65;
    g.d1.flat(-w * 0.48, 0.5, w * 0.48, d - 0.5, 0.015,
      isCrop ? { c: [0.82, 0.88, 0.68], lay: L.CROP } : { c: [0.68, 0.76, 0.50], lay: L.GRASS }, 4);
    if (isCrop) {
      // 小さな支柱と物置箱
      g.det.box(-w * 0.35, 0, d - 3.0, -w * 0.35 + 1.8, 1.8, d - 1.4, { c: [0.68, 0.70, 0.72], side: { lay: L.METAL, tw: 2, th: 1.8 } });
      for (let i = 0; i < 4; i++) g.det.cyl(-w * 0.2 + i * 1.4, 0, d * 0.45, 0.04, 1.6, 4, { c: [0.48, 0.38, 0.24] });
    }
  }, null);
  used.push(bb);
}

function buildInakaHouses(city, used, corrs) {
  const edges = city.edges.filter(e => e.seg && e.seg.curve && e.seg.fwd === e && INAKA_ROAD_NAMES.has(e.seg.name));
  const kt = MODELS.find(m => m.name === 'ハイゼットトラック');
  let houses = 0, compounds = 0, gaps = 0;

  const runFrontage = (e, side, s0, s1, sparse = false) => {
    const mid = city.edgePt(e, e.len * 0.5, 0);
    const R = rng(parcelSeed(SALT_INAKA, Math.round(mid[0]), Math.round(mid[2])) ^ (side > 0 ? 0x55 : 0xAA));
    let clLeft = 0, clWa = null, clShowa = null;
    for (let s = s0; s < s1;) {
      if (clLeft <= 0) {
        clWa = clusterPalette(R, 'wa');
        clShowa = clusterPalette(R, 'showa');
        clLeft = 3 + ((R() * 3) | 0);
      }
      clLeft--;

      // 集落らしく密度を低く：家と家の間に畑や空き地を挟む
      const gapP = sparse ? 0.65 : 0.40;
      if (R() < gapP) {
        const gw = 12 + R() * 12, gd = 14 + R() * 8;
        const sm = s + gw * 0.5;
        if (sm > s1) break;
        const p = city.edgePt(e, sm, side * (e.sp.ext + 1.8));
        const hd = city.headAt(e, sm), yaw = hd + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        if (!sparse && inakaFootOk(city, p[0], p[2], yaw, gw, gd, used, corrs) && !fpHit(city, p[0], p[2], yaw, gw, gd)) {
          villageGardenGap(city, p[0], p[2], yaw, gw, gd, R, used);
          gaps++;
        }
        s += gw + 5.0;
        continue;
      }

      // 種類抽選：農家屋敷（母屋＋納屋＋蔵）36% / 和風木造 32% / 昭和木造 32%
      const k = R();
      const isCompound = k < (sparse ? 0.60 : 0.36);
      const isWa = !isCompound && k < 0.68;
      const w = isCompound ? (20 + R() * 8) : isWa ? (11.5 + R() * 2.5) : (10.5 + R() * 2.5);
      const d = isCompound ? (26 + R() * 7) : isWa ? (15 + R() * 3) : (14.5 + R() * 3);
      const sm = s + w * 0.5;
      if (sm > s1) break;
      const p = city.edgePt(e, sm, side * (e.sp.ext + 2.0));
      // W6 の南半分（z > 1580）は田園に譲る
      if (sparse && p[2] > 1580) { s += w + 12; continue; }
      const hd = city.headAt(e, sm), yaw = hd + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      if (inakaFootOk(city, p[0], p[2], yaw, w, d, used, corrs) && !fpHit(city, p[0], p[2], yaw, w, d)) {
        const seed = (R() * 1e6) | 0;
        const localCl = isWa ? clWa : clShowa;
        const bb = placeRot(city, p[0], p[2], yaw, w, d, isCompound ? 7.0 : 6.2, g => {
          const Rh = rng(seed);
          if (isCompound) farmhouseCompound(g, Rh, city, w, d);
          else if (isWa) waRuralHouse(g, Rh, city, localCl);
          else showaRuralHouse(g, Rh, city, localCl);
        });
        used.push(bb);
        houses++;
        if (isCompound) compounds++;

        // 庭先の軽トラ・乗用車・トラクター（setXf 干渉を避けるためワールド座標で別途登録）
        if (R() < (isCompound ? 0.65 : 0.38)) {
          const useKt = isCompound && kt && R() < 0.72;
          const m = useKt ? kt : pickFit(R, 'res', 4.5, 1.9);
          if (m) {
            const ox = p[0] + Math.sin(yaw) * 4.2 + Math.cos(yaw) * (isCompound ? 0.5 : 1.5);
            const oz = p[2] + Math.cos(yaw) * 4.2 - Math.sin(yaw) * (isCompound ? 0.5 : 1.5);
            if (!fastCorridorHit(corrs, ox, oz, 1.0)) {
              const col = useKt ? { rgb: [0.95, 0.95, 0.95] } : pickColor(m, R);
              const cyaw = yaw + (R() < 0.5 ? Math.PI : 0);
              city.addCarBox(ox, oz, cyaw, m);
              city.add(ox, oz, g => city.bakeCar(g.det, m, col, ox, oz, cyaw));
            }
          }
        } else if (isCompound && R() < 0.35) {
          const tx = p[0] + Math.sin(yaw) * 6.5 - Math.cos(yaw) * 2.5;
          const tz = p[2] + Math.cos(yaw) * 6.5 + Math.sin(yaw) * 2.5;
          if (!fastCorridorHit(corrs, tx, tz, 1.2)) {
            const tyaw = yaw + R() * 0.8;
            city.addBox(tx - 1.0, tz - 1.2, tx + 1.0, tz + 1.2, 'p');
            city.add(tx, tz, g => tractor(g.det, tx, tz, tyaw));
          }
        }
      }
      s += w + (sparse ? 18.0 : 6.5 + R() * 6.0);
    }
  };

  for (const e of edges) {
    const nm = e.seg.name;
    if (nm === '宮前街道（東）' || nm === '宮前街道（中）' || nm === '宮前街道（西）') {
      const endTrim = e.seg.dead ? 22 : 16;
      runFrontage(e, 1, 18, e.len - endTrim, false);
      runFrontage(e, -1, 18, e.len - endTrim, false);
    } else if (nm === '池上通り') {
      runFrontage(e, 1, 22, e.len - 18, false);
      runFrontage(e, -1, 22, e.len - 18, false);
    } else if (nm === '里の外周道') {
      runFrontage(e, 1, 24, e.len - 20, true);
      runFrontage(e, -1, 24, e.len - 20, true);
    }
  }
  city.stats.inakaHouses = houses;
  city.stats.inakaCompounds = compounds;
  city.stats.inakaGaps = gaps; city.stats.inakaFpRej = fpRej.n;
}

// ============ I5：宮前分校・長福寺と墓地 ============
function buildBranchSchool(city, signLay, R, used, corrs) {
  // ☆宮前分校：x -3180..-3080, z 1280..1370（平屋校舎1棟・校庭・鉄棒・朝礼台）
  const x0 = -3180, x1 = -3080, z0 = 1280, z1 = 1370;
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  used.push({ x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: z1 + 4 });
  const bx0 = -3168, bx1 = -3096, bz0 = 1290, bz1 = 1308;
  city.addBox(bx0, bz0, bx1, bz1);
  city.mm.blds.push({ x0: bx0, x1: bx1, z0: bz0, z1: bz1, h: 6.2 });
  city.mm.lots.push({ x0, x1, z0, z1 });

  // 東側正門から W6 方面への短い砂利進入路（道路帯と干渉しない区間だけ）
  const accSegs = clipAxisSegments('ew', 1326, x1, -3002, (x, z) => fastCorridorHit(corrs, x, z, 0.2), 2, 10);
  for (const [xa, xb] of accSegs) {
    city.mm.lanes.push({ axis: 'ew', c: 1326, a: xa, b: xb, w: 2.2, kind: 'farm' });
    used.push({ x0: xa, x1: xb, z0: 1322, z1: 1330 });
    city.add((xa + xb) * 0.5, 1326, g => g.d1.flat(xa, 1323.8, xb, 1328.2, 0.01, { c: [0.80, 0.76, 0.66], lay: L.FIELD }, 4));
  }

  city.add(cx, cz, g => {
    // 校庭（土色）と芝縁
    g.d1.flat(x0, z0, x1, z1, 0.015, { c: [0.79, 0.71, 0.56], lay: L.FIELD }, 6);
    g.d1.flat(x0 + 2, z0 + 2, x1 - 2, bz0 + 2, 0.02, { c: [0.68, 0.78, 0.54], lay: L.GRASS }, 6);
    // 木造平屋校舎（下見板風の明るい壁＋切妻瓦屋根＋玄関ポーチ＋時計）
    g.s.box(bx0, 0, bz0, bx1, 3.9, bz1, { c: [0.92, 0.90, 0.84], mat: 3, side: { lay: L.HOUSE, tw: 7, th: 3.9 } });
    g.s.gable(bx0, bz0, bx1, bz1, 3.9, 2.3, { c: [0.30, 0.34, 0.38], lay: L.KAWARA, tw: 2, gc: [0.92, 0.90, 0.84] }, 0.7);
    // 昇降口ポーチ（南側中央）＋校名看板＋丸時計
    g.s.box(cx - 5, 0, bz1, cx + 5, 3.1, bz1 + 3.2, { c: [0.88, 0.85, 0.78] });
    g.s.gable(cx - 5.2, bz1, cx + 5.2, bz1 + 3.4, 3.1, 1.3, { c: [0.30, 0.34, 0.38], lay: L.KAWARA, tw: 2 }, 0.4);
    g.s.panel(cx - 4.4, bz1 + 3.45, cx + 4.4, bz1 + 3.45, 2.1, 3.0, 0.02, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });
    g.det.cyl(cx, 4.9, bz1 + 0.15, 0.55, 0.12, 12, { c: [0.96, 0.96, 0.94], mat: 18 });
    // 朝礼台 (cx, 1326)
    g.s.box(cx - 1.4, 0, 1324.8, cx + 1.4, 0.65, 1327.0, { c: [0.76, 0.74, 0.70] });
    g.s.box(cx - 0.5, 0.65, 1325.4, cx + 0.5, 1.25, 1326.2, { c: [0.58, 0.44, 0.30] });
    // 鉄棒（3連、校庭西寄り）
    for (let k = 0; k < 4; k++) {
      const px = -3162 + k * 2.2, h = 1.0 + (k % 3) * 0.25;
      g.det.cyl(px, 0, 1352, 0.04, h, 5, { c: [0.65, 0.68, 0.70] });
      if (k < 3) g.det.beam([px, h - 0.04, 1352], [px + 2.2, h - 0.04, 1352], 0.025, { c: [0.80, 0.82, 0.84] });
    }
    // 校庭の白線トラック（簡易楕円矩形）
    g.d2.flat(x0 + 14, 1330, x1 - 14, 1330.2, 0.025, { c: [0.94, 0.94, 0.92] });
    g.d2.flat(x0 + 14, 1360, x1 - 14, 1360.2, 0.025, { c: [0.94, 0.94, 0.92] });
    // 外周の生垣・門柱・桜の木
    g.det.box(x0, 0, z0, x1, 1.2, z0 + 0.6, { c: [0.38, 0.54, 0.32], lay: L.TREE });
    g.det.box(x0, 0, z1 - 0.6, x1, 1.2, z1, { c: [0.38, 0.54, 0.32], lay: L.TREE });
    g.det.box(x0, 0, z0, x0 + 0.6, 1.2, z1, { c: [0.38, 0.54, 0.32], lay: L.TREE });
    g.det.box(x1 - 0.6, 0, z0, x1, 1.2, 1320, { c: [0.38, 0.54, 0.32], lay: L.TREE });
    g.det.box(x1 - 0.6, 0, 1332, x1, 1.2, z1, { c: [0.38, 0.54, 0.32], lay: L.TREE });
    for (const gz of [1320, 1332]) g.s.box(x1 - 1.0, 0, gz - 0.4, x1 + 0.2, 1.85, gz + 0.4, { c: [0.68, 0.65, 0.60] });
    for (let x = x0 + 12; x <= x1 - 12; x += 22) cherry(g.det, x, z1 - 3.5, rng(Math.abs(x * 13) | 0), 0.95);
  });
  city.addBox(cx - 1.5, 1324.6, cx + 1.5, 1327.2, 'p');
  city.pois.push({ t: 'school', x: cx, z: cz, name: '宮前分校' });
  city.stats.inakaSchool = 1;
}

function buildChofukuji(city, signLay, R, used) {
  // ○長福寺と墓地：x -3380..-3290, z 990..1060（本堂・山門・鐘楼・墓地）
  const x0 = -3380, x1 = -3290, z0 = 990, z1 = 1060;
  const cx = -3330, cz = 1025;
  used.push({ x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: z1 + 4 });
  city.mm.green.push({ x0, x1, z0, z1 });
  // 本堂
  const hx0 = -3344, hx1 = -3316, hz0 = 1002, hz1 = 1019;
  city.addBox(hx0, hz0, hx1, hz1);
  city.mm.blds.push({ x0: hx0, x1: hx1, z0: hz0, z1: hz1, h: 9.0 });
  // 墓地区画
  const gx0 = -3376, gx1 = -3350, gz0 = 1002, gz1 = 1052;
  city.addBox(gx0, gz0, gx1, gz1, 'w', -50, 1.2);
  // 山門柱
  for (const dx of [-2.4, 2.4]) city.addBox(cx + dx - 0.3, 1053.5, cx + dx + 0.3, 1056.5, 'p');

  city.add(cx, cz, g => {
    // 境内・石畳・墓地舗装
    g.d1.flat(x0, z0, x1, z1, 0.015, { c: [0.76, 0.74, 0.66], lay: L.FIELD }, 5);
    g.d1.flat(cx - 2.2, hz1, cx + 2.2, z1 + 2, 0.03, { c: [0.74, 0.73, 0.70], lay: L.SIDEWALK }, 2);
    g.d1.flat(gx0, gz0, gx1, gz1, 0.028, { c: [0.78, 0.77, 0.72], lay: L.SIDEWALK }, 2);
    // 本堂（濃い木部＋大屋根瓦＋扁額）
    g.s.box(hx0, 0, hz0, hx1, 0.7, hz1, { c: [0.64, 0.63, 0.60] });
    g.s.box(hx0 + 0.6, 0.7, hz0 + 0.6, hx1 - 0.6, 4.6, hz1 - 0.6, { c: [0.54, 0.40, 0.28] });
    g.s.gable(hx0, hz0, hx1, hz1, 4.6, 4.4, { c: [0.26, 0.28, 0.31], lay: L.KAWARA, tw: 2, gc: [0.54, 0.40, 0.28] }, 1.5);
    g.s.panel(cx - 3.2, hz1 - 0.5, cx + 3.2, hz1 - 0.5, 2.8, 4.0, 0.02, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // 山門 (cx, 1055)
    for (const dx of [-2.4, 2.4]) for (const dz of [-1.0, 1.0]) g.s.cyl(cx + dx, 0, 1055 + dz, 0.16, 3.4, 6, { c: [0.44, 0.30, 0.20] });
    g.s.gable(cx - 3.2, 1053.6, cx + 3.2, 1056.4, 3.4, 1.8, { c: [0.28, 0.30, 0.32], lay: L.KAWARA, tw: 2 }, 0.7);
    // 鐘楼 (-3305, 1034)
    const bx = -3305, bz = 1034;
    for (const dx of [-1.6, 1.6]) for (const dz of [-1.6, 1.6]) g.s.cyl(bx + dx, 0, bz + dz, 0.12, 2.9, 6, { c: [0.46, 0.32, 0.22] });
    g.s.gable(bx - 2.0, bz - 2.0, bx + 2.0, bz + 2.0, 2.9, 1.4, { c: [0.28, 0.30, 0.32], lay: L.KAWARA, tw: 2 }, 0.5);
    g.det.cyl(bx, 1.35, bz, 0.45, 1.05, 10, { c: [0.24, 0.30, 0.26] }); // 梵鐘
    // 墓地（既存 cemetery() の流儀で石碑列＋囲い塀）
    g.s.box(gx0, 0, gz0 - 0.3, gx1, 1.15, gz0, { c: [0.68, 0.68, 0.66] });
    g.s.box(gx0, 0, gz1, gx1, 1.15, gz1 + 0.3, { c: [0.68, 0.68, 0.66] });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 11; j++) {
      const mx = gx0 + 2.4 + i * 4.0, mz = gz0 + 2.6 + j * 4.2;
      const Rs = rng(i * 41 + j * 17 + 7), c = 0.44 + Rs() * 0.28;
      g.s.box(mx - 0.55, 0, mz - 0.55, mx + 0.55, 0.32, mz + 0.55, { c: [0.62, 0.62, 0.60] });
      g.s.box(mx - 0.30, 0.32, mz - 0.20, mx + 0.30, 1.28 + Rs() * 0.32, mz + 0.20, { c: [c, c, c * 1.02] });
    }
    // 周囲の杉木立
    for (let x = x0 + 5; x <= x1 - 5; x += 14) cedar(g.det, x, z0 + 4, R, 1.0);
    for (let z = z0 + 16; z <= z1 - 8; z += 14) cedar(g.det, x1 - 5, z, R, 0.95);
  });
  city.pois.push({ t: 'temple', x: cx, z: cz, name: '長福寺・墓地' });
  city.stats.inakaTemple = 1;
}

// ============ I4：溜池「宮前池」・ビニールハウス群・宮前の水田・畑・茶・果樹園 ============
function buildMiyamaePond(city, R, used) {
  // ★溜池「宮前池」：中心 (-3180, 1700)・半径約 40m
  const cx = -3180, cz = 1700, r = 40;
  used.push({ x0: cx - r - 8, x1: cx + r + 8, z0: cz - r - 8, z1: cz + r + 8 });
  city.mm.water.push({ x0: cx - r + 4, x1: cx + r - 4, z0: cz - r + 4, z1: cz + r - 4 });
  // 池への進入防止（内接矩形＋十字帯）
  city.addBox(cx - 28, cz - 28, cx + 28, cz + 28, 'w', -50, 0.5);
  city.addBox(cx - 36, cz - 16, cx + 36, cz + 16, 'w', -50, 0.5);
  city.addBox(cx - 16, cz - 36, cx + 16, cz + 36, 'w', -50, 0.5);

  const trees = [];
  for (let k = 0; k < 18; k++) {
    const a = k / 18 * Math.PI * 2 + (R() - 0.5) * 0.2;
    const dist = r + 3.5 + R() * 3.5;
    trees.push([cx + Math.cos(a) * dist, cz + Math.sin(a) * dist, R() < 0.45, (R() * 1e6) | 0]);
  }

  city.add(cx, cz, g => {
    const N = 20;
    const wO = { c: [0.68, 0.84, 0.88], lay: L.WATER, mat: 21 };
    const bankO = { c: [0.50, 0.62, 0.36], lay: L.GRASS };
    const rimO = { c: [0.66, 0.65, 0.60] };
    for (let k = 0; k < N; k++) {
      const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const rIn = r - 4, rMid = r, rOut = r + 4.5;
      // 水面（y = -0.58）
      g.d1.tri(
        [cx, -0.58, cz],
        [cx + c0 * rIn, -0.58, cz + s0 * rIn],
        [cx + c1 * rIn, -0.58, cz + s1 * rIn],
        wO, [0, 0], [c0 * 4, s0 * 4], [c1 * 4, s1 * 4], [cx, 10, cz]
      );
      // 内法面（水際→土手天端 y=+0.38）
      g.s.quadN(
        [cx + c0 * rIn, -0.62, cz + s0 * rIn],
        [cx + c1 * rIn, -0.62, cz + s1 * rIn],
        [cx + c1 * rMid, 0.38, cz + s1 * rMid],
        [cx + c0 * rMid, 0.38, cz + s0 * rMid],
        [-c0 * 0.2, 0.96, -s0 * 0.2], bankO
      );
      // 外法面（土手天端→平地 y=-0.05）
      g.s.quadN(
        [cx + c0 * rMid, 0.38, cz + s0 * rMid],
        [cx + c1 * rMid, 0.38, cz + s1 * rMid],
        [cx + c1 * rOut, -0.05, cz + s1 * rOut],
        [cx + c0 * rOut, -0.05, cz + s0 * rOut],
        [c0 * 0.2, 0.96, s0 * 0.2], bankO
      );
    }
    // 東岸の小さな取水樋門（コンクリ箱＋ハンドル）
    g.s.box(cx + r - 3, -0.6, cz - 2.0, cx + r + 1.5, 0.85, cz + 2.0, rimO);
    g.det.cyl(cx + r - 0.8, 0.85, cz, 0.08, 1.1, 6, { c: [0.35, 0.36, 0.38] });
    g.det.cyl(cx + r - 0.8, 1.95, cz, 0.38, 0.08, 10, { c: [0.76, 0.22, 0.16] });
    for (const [tx, tz, isCedar, sd] of trees) {
      const Rt = rng(sd);
      if (isCedar) cedar(g.det, tx, tz, Rt, 0.78);
      else city.tree(g.det, tx, tz, Rt, 2);
    }
  });
  city.pois.push({ t: 'pond', x: cx, z: cz, name: '宮前池' });
  city.stats.inakaPond = 1;
}

function buildGreenhouseCluster(city, used) {
  // ★ビニールハウス群：計画 3.2 (-2300, 1650)
  const cx = -2300, cz = 1650;
  const x0 = cx - 32, x1 = cx + 32, z0 = cz - 28, z1 = cz + 28;
  used.push({ x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: z1 + 4 });
  const kt = MODELS.find(m => m.name === 'ハイゼットトラック');
  for (let row = 0; row < 2; row++) {
    const rz0 = z0 + 2 + row * 28, rz1 = rz0 + 22;
    for (let k = 0; k < 5; k++) {
      const gx0 = x0 + 2 + k * 10.5, gx1 = gx0 + 7.5;
      city.addBox(gx0, rz0, gx1, rz1);
    }
  }
  if (kt) city.addCarBox(x1 - 4, cz, 0, kt);
  city.add(cx, cz, g => {
    g.d1.flat(x0, z0, x1, z1, 0.012, { c: [0.80, 0.76, 0.65], lay: L.FIELD }, 5);
    for (let row = 0; row < 2; row++) {
      const rz0 = z0 + 2 + row * 28, rz1 = rz0 + 22;
      for (let k = 0; k < 5; k++) {
        const gx0 = x0 + 2 + k * 10.5, gx1 = gx0 + 7.5;
        vinyl(g.s, gx0, rz0, gx1, rz1);
      }
    }
    if (kt) city.bakeCar(g.det, kt, { rgb: [0.95, 0.95, 0.95] }, x1 - 4, cz, 0);
  });
  city.stats.inakaGreenhouses = 10;
}

function buildMiyamaeFarmland(city, used, corrs) {
  // 共通の回避ヘルパー：曲線道路・既存直線道路・占有矩形（集落・施設・池・用水路）を避ける
  const fieldBlocked = f => {
    if (rectHitList(f, used, 1.5)) return true;
    return rectHitsRoad(city, corrs, f.x0, f.z0, f.x1, f.z1, 2.6);
  };
  const pointOk = (x, z, pad = 3.0) => {
    if (!city.allowed(x, z) || straightHit(city, x, z) || fastCorridorHit(corrs, x, z, pad)) return false;
    return !rectHitList({ x0: x - pad, x1: x + pad, z0: z - pad, z1: z + pad }, used, 0.5);
  };
  const clipLane = (axis, c, a, b) => clipAxisSegments(axis, c, a, b, (x, z) => !pointOk(x, z, 3.8), 4, 24);

  // 計画 3.2 の用途別種別選択：
  // ・畑ゾーン：x -2700..-2300 × z 1350..1650
  // ・茶・果樹ゾーン：x -3300..-3100 × z 1500..1700
  // ・その他：水田主体（水張り・青田・稲穂）＋少量の畑・ハウス
  const miyamaeKindPick = (f, R) => {
    const mx = (f.x0 + f.x1) * 0.5, mz = (f.z0 + f.z1) * 0.5, k = R();
    if (mx >= -3320 && mx <= -3080 && mz >= 1480 && mz <= 1720) {
      return k < 0.52 ? 'tea' : k < 0.90 ? 'orchard' : 'crop';
    }
    if (mx >= -2700 && mx <= -2300 && mz >= 1350 && mz <= 1650) {
      return k < 0.65 ? 'crop' : k < 0.80 ? 'vinyl' : k < 0.92 ? 'green' : 'orchard';
    }
    return k < 0.36 ? 'water' : k < 0.72 ? 'green' : k < 0.86 ? 'harvest' : k < 0.94 ? 'crop' : k < 0.98 ? 'vinyl' : 'orchard';
  };

  // 農地帯（北の水田帯 z 640..960、集落西・南の田畑 z 960..1980）
  const farmRects = [
    { x0: -3550, x1: -2030, z0: 636, z1: 960 },    // 北の水田帯（川南堤防〜集落北縁）
    { x0: -3550, x1: -2920, z0: 1220, z1: 1980 },  // 南西の水田・茶畑・果樹園（宮前池・分校は回避）
    { x0: -2920, x1: -2030, z0: 1290, z1: 1980 },  // 南東の水田・畑・ハウス（W2/W6 は回避）
    { x0: -2620, x1: -2030, z0: 960, z1: 1290 }    // 東の里山縁（W1a 南北の隙間）
  ];
  for (let i = 0; i < farmRects.length; i++) {
    const r = farmRects[i];
    farmV4(city, r, rng(parcelSeed(SALT_INAKA + 17, r.x0, r.z0 + i)), {
      noFarmhouse: true,
      noLoop: true,
      noCanal: false,
      skipField: fieldBlocked,
      clipLane,
      pointOk,
      kindPick: miyamaeKindPick
    });
  }
}

// ============ I6：河口平野の田園（x 2040..3320, z 1020..2000）＋農協の小屋＋河口排水機場 ============
function buildEstuaryPlain(city, signs, allUsed) {
  const R = rng(SALT_PLAIN);
  const used = allUsed.filter(r => r.x1 >= 1980 && r.z1 >= 980 && r.z0 <= 2100);
  const corrs = buildCorridorsInRect(city, 1980, 3550, 980, 2120);
  const kt = MODELS.find(m => m.name === 'ハイゼットトラック');

  // 1. 農協の小屋 (2900, 1550)
  {
    const x = 2900, z = 1550;
    used.push({ x0: x - 20, x1: x + 20, z0: z - 16, z1: z + 16 });
    city.addBox(x - 12, z - 7, x + 12, z + 7);
    city.mm.blds.push({ x0: x - 12, x1: x + 12, z0: z - 7, z1: z + 7, h: 6.2 });
    if (kt) city.addCarBox(x + 15, z + 2, Math.PI * 0.5, kt);
    city.add(x, z, g => {
      g.d1.flat(x - 18, z - 14, x + 18, z + 14, 0.015, { c: [0.80, 0.78, 0.70], lay: L.FIELD }, 5);
      g.s.box(x - 12, 0, z - 7, x + 12, 4.6, z + 7, { c: [0.88, 0.89, 0.86], side: { lay: L.METAL, tw: 6, th: 4.6 } });
      g.s.box(x - 12.05, 3.5, z - 7.05, x + 12.05, 4.2, z + 7.05, { c: [0.12, 0.52, 0.28] }); // JA 風の緑帯
      g.s.gable(x - 12, z - 7, x + 12, z + 7, 4.6, 1.8, { c: [0.32, 0.42, 0.36], lay: L.METAL, tw: 3 }, 0.4);
      g.s.panel(x + 7, z - 7.08, x - 7, z - 7.08, 2.8, 4.3, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: L.SG_FARMCOOP });
      if (kt) city.bakeCar(g.det, kt, { rgb: [0.95, 0.95, 0.95] }, x + 15, z + 2, Math.PI * 0.5);
    });
    city.pois.push({ t: 'farm', x, z, name: '河口平野 農協倉庫' });
  }

  // 2. 河口排水機場 (3300, 1650)：コンクリート建屋と太い吐出パイプ（RM1 の西側に余裕を持って配置）
  {
    const x = 3300, z = 1650;
    const xRm = leveeX(z); // ~3364
    const pipeEnd = Math.min(x + 34, xRm - 14);
    used.push({ x0: x - 18, x1: pipeEnd + 4, z0: z - 16, z1: z + 16 });
    city.addBox(x - 11, z - 8, x + 11, z + 8);
    city.mm.blds.push({ x0: x - 11, x1: x + 11, z0: z - 8, z1: z + 8, h: 7.5 });
    city.add(x, z, g => {
      g.d1.flat(x - 16, z - 14, pipeEnd + 2, z + 14, 0.015, { c: [0.78, 0.78, 0.75], lay: L.SIDEWALK }, 5);
      // 建屋（RC 2F 相当・高さ 7.2m）
      g.s.box(x - 11, 0, z - 8, x + 11, 7.2, z + 8, { c: [0.80, 0.81, 0.79], mat: 3, side: { lay: L.OFFICE2, tw: 10, th: 7.2 }, top: { lay: L.ROOF, tw: 6 } });
      g.s.box(x - 11.3, 7.2, z - 8.3, x + 11.3, 7.7, z + 8.3, { c: [0.64, 0.66, 0.66] });
      g.s.panel(x - 11.08, z + 5.5, x - 11.08, z - 5.5, 4.8, 6.6, 0.02, [-1, 0, 0], { c: [1, 1, 1], mat: 16, lay: signs.pump });
      // 太い排水パイプ 3 本（建屋東壁から堤防方向へ＋暗渠立坑）
      for (const dz of [-3.6, 0, 3.6]) {
        g.s.beam([x + 11, 2.2, z + dz], [pipeEnd, 1.4, z + dz], 0.65, { c: [0.34, 0.44, 0.50] });
        g.s.box(pipeEnd - 1.2, 0, z + dz - 1.2, pipeEnd + 1.2, 2.1, z + dz + 1.2, { c: [0.66, 0.66, 0.64] });
      }
      // 吸水槽（建屋南西側のコンクリート水路）
      g.s.box(x - 15, -0.7, z - 5, x - 11, 0.15, z + 5, { c: [0.62, 0.62, 0.60], noTop: true });
      g.d1.flat(x - 14.7, z - 4.7, x - 11.2, z + 4.7, -0.45, { c: [0.70, 0.84, 0.90], lay: L.WATER, mat: 21 }, 4);
    });
    city.pois.push({ t: 'facility', x, z, name: '河口排水機場' });
  }

  // 3. 河口平野の疎らな農家・倉庫（高さ <= 2F。E2/E3 沿いに数軒ずつ）
  const plainSpots = [
    [2240, 1435, 0], [2540, 1345, Math.PI], [2760, 1440, 0],
    [2320, 1735, 0], [2680, 1645, Math.PI], [3080, 1350, Math.PI],
    [2180, 1945, Math.PI], [2600, 1950, Math.PI], [2980, 1795, 0]
  ];
  let plainHouses = 0;
  for (const [px, pz, pyaw] of plainSpots) {
    const w = 18, d = 22;
    const bb = aabbRot(px + Math.sin(pyaw) * d * 0.5, pz + Math.cos(pyaw) * d * 0.5, pyaw, w, d);
    if (bb.x1 > leveeX(pz) - 22 || rectHitList(bb, used, 2) || rectHitsRoad(city, corrs, bb.x0, bb.z0, bb.x1, bb.z1, 3.0) || fpHit(city, px, pz, pyaw, w, d)) continue;
    const seed = (R() * 1e6) | 0;
    const placed = placeRot(city, px, pz, pyaw, w, d, 6.2, g => {
      const Rh = rng(seed);
      if (Rh() < 0.55) {
        farmhouseCompound(g, Rh, city, w, d);
      } else {
        // 農機倉庫（平屋トタン）
        g.d1.flat(-w * 0.48, 0.5, w * 0.48, d - 0.5, 0.014, { c: [0.80, 0.77, 0.66], lay: L.FIELD }, 5);
        g.s.box(-7, 0, 5, 7, 4.2, 16, { c: [0.76, 0.78, 0.80], side: { lay: L.METAL, tw: 6, th: 4.2 } });
        g.s.gable(-7, 5, 7, 16, 4.2, 1.5, { c: [0.28, 0.40, 0.48], lay: L.METAL, tw: 3 }, 0.4);
      }
    });
    used.push(placed);
    plainHouses++;
  }
  city.stats.plainHouses = plainHouses;

  // 4. 干拓田（水田・畑）を farmV4 で x 2040..3320, z 1030..1990 に適用
  const plainFieldBlocked = f => {
    const mz = (f.z0 + f.z1) * 0.5;
    if (f.x1 > leveeX(f.z0) - 18 || f.x1 > leveeX(f.z1) - 18 || f.x1 > leveeX(mz) - 18) return true;
    if (rectHitList(f, used, 1.5)) return true;
    return rectHitsRoad(city, corrs, f.x0, f.z0, f.x1, f.z1, 2.8);
  };
  const plainPointOk = (x, z, pad = 3.2) => {
    if (x > leveeX(z) - 18 || !city.allowed(x, z) || straightHit(city, x, z) || fastCorridorHit(corrs, x, z, pad)) return false;
    return !rectHitList({ x0: x - pad, x1: x + pad, z0: z - pad, z1: z + pad }, used, 0.5);
  };
  const plainClipLane = (axis, c, a, b) => clipAxisSegments(axis, c, a, b, (x, z) => !plainPointOk(x, z, 4.0), 4, 24);
  const plainKindPick = (f, Rf) => {
    const k = Rf();
    return k < 0.40 ? 'water' : k < 0.78 ? 'green' : k < 0.90 ? 'harvest' : k < 0.97 ? 'crop' : 'vinyl';
  };

  const plainBands = [
    { x0: 2040, x1: 3320, z0: 1030, z1: 1375 },
    { x0: 2040, x1: 3320, z0: 1420, z1: 1670 },
    { x0: 2040, x1: 3310, z0: 1720, z1: 1980 }
  ];
  for (let i = 0; i < plainBands.length; i++) {
    const r = plainBands[i];
    farmV4(city, r, rng(parcelSeed(SALT_PLAIN + 11, r.x0, r.z0 + i)), {
      noFarmhouse: true,
      noLoop: true,
      noCanal: false,
      skipField: plainFieldBlocked,
      clipLane: plainClipLane,
      pointOk: plainPointOk,
      kindPick: plainKindPick
    });
  }
  for (const r of used) if (!allUsed.includes(r)) allUsed.push(r);
}

// ============ I1：用水路・集落内路地・西端行き止まり柵 ============
function buildInakaInfra(city, signs, used, corrs) {
  // 1. 用水路（計画 3.2：x = -2420 の南北線 z 640..1480。道路横断箇所は暗渠として綺麗に開ける）
  const cx = -2420;
  const canalSegs = clipAxisSegments('ns', cx, 640, 1480, (x, z) => fastCorridorHit(corrs, x, z, 3.2), 2, 8);
  for (const [za, zb] of canalSegs) {
    const ym = (za + zb) * 0.5;
    city.addBox(cx - 1.3, za, cx + 1.3, zb, 'w', -50, 0.12);
    city.mm.water.push({ x0: cx - 1.2, x1: cx + 1.2, z0: za, z1: zb });
    used.push({ x0: cx - 3.5, x1: cx + 3.5, z0: za - 1, z1: zb + 1 });
    city.add(cx, ym, g => {
      // コンクリート三面張りの用水路＋水面
      g.s.box(cx - 1.35, -0.75, za, cx - 1.05, 0.08, zb, { c: [0.68, 0.68, 0.66] });
      g.s.box(cx + 1.05, -0.75, za, cx + 1.35, 0.08, zb, { c: [0.68, 0.68, 0.66] });
      g.d1.flat(cx - 1.05, za, cx + 1.05, zb, -0.42, { c: [0.76, 0.88, 0.94], lay: L.WATER, mat: 21 }, 6);
      // 暗渠の欄干（道路との境目）
      for (const zEnd of [za, zb]) {
        if (zEnd > 644 && zEnd < 1476) {
          g.s.box(cx - 1.5, 0, zEnd - 0.18, cx + 1.5, 0.55, zEnd + 0.18, { c: [0.72, 0.72, 0.70] });
        }
      }
    });
  }

  // 2. 集落内の路地 4 本（計画 3.2：宮前交差点から北へ参道、南へ2本、東へ1本）
  const asph = { c: [0.88, 0.87, 0.84], mat: 7, lay: L.ASPHALT };
  const alleyDefs = [
    { axis: 'ns', c: -2765, a: 1107, b: 1164, w: 2.2, kind: 'lane', gravel: false }, // 神社参道アプローチ（交差点北→鳥居）
    { axis: 'ns', c: -2845, a: 1188, b: 1320, w: 2.1, kind: 'lane', gravel: false }, // 南へ路地 1（商店・駐在所西側）
    { axis: 'ns', c: -2635, a: 1118, b: 1252, w: 2.1, kind: 'lane', gravel: false }, // 南へ路地 2（酒店・公民館東側）
    { axis: 'ew', c: 1248, a: -2845, b: -2635, w: 2.1, kind: 'lane', gravel: false } // 東へ路地（公民館・駐在所の南裏を繋ぐ）
  ];
  for (const al of alleyDefs) {
    const segs = clipAxisSegments(al.axis, al.c, al.a, al.b, (x, z) => fastCorridorHit(corrs, x, z, 0.1), 2, 10);
    for (const [t0, t1] of segs) {
      city.mm.lanes.push({ axis: al.axis, c: al.c, a: t0, b: t1, w: al.w, kind: al.kind });
      const ns = al.axis === 'ns';
      const bb = ns
        ? { x0: al.c - al.w - 0.8, x1: al.c + al.w + 0.8, z0: t0, z1: t1 }
        : { x0: t0, x1: t1, z0: al.c - al.w - 0.8, z1: al.c + al.w + 0.8 };
      used.push(bb);
      city.corridors.push({ pts: ns ? [[al.c, t0], [al.c, t1]] : [[t0, al.c], [t1, al.c]], w: al.w + 0.8, lane: true });
      corrs.push({ pts: ns ? [[al.c, t0], [al.c, t1]] : [[t0, al.c], [t1, al.c]], w: al.w + 0.8, x0: bb.x0 - 4, x1: bb.x1 + 4, z0: bb.z0 - 4, z1: bb.z1 + 4 });
      city.add(ns ? al.c : (t0 + t1) * 0.5, ns ? (t0 + t1) * 0.5 : al.c, g => {
        if (ns) g.d1.flat(al.c - al.w, t0, al.c + al.w, t1, 0.004, asph, 8);
        else g.d1.flat(t0, al.c - al.w, t1, al.c + al.w, 0.004, asph, 8);
      });
    }
  }

  // 3. W1c 西端（-3500, 1090）行き止まり：「通り抜け不可」標識と柵（転回場 r=11m のすぐ西外側に配置）
  const dx = -3512.5, dz = 1090;
  city.addWall(dx, dz - 7.5, dx, dz + 7.5, -1, 1.4);
  used.push({ x0: dx - 2, x1: dx + 2, z0: dz - 9, z1: dz + 9 });
  city.add(dx, dz, g => {
    for (let z = dz - 7.5; z <= dz + 7.5; z += 2.5) g.s.cyl(dx, 0, z, 0.08, 1.15, 6, { c: [0.55, 0.55, 0.53] });
    g.s.box(dx - 0.08, 0.55, dz - 7.5, dx + 0.08, 0.92, dz + 7.5, { c: [0.92, 0.92, 0.90] });
    g.s.box(dx - 0.09, 0.65, dz - 7.5, dx + 0.09, 0.82, dz + 7.5, { c: [0.92, 0.72, 0.12] });
    // 「通り抜け不可」看板（東向き＝走行してくる車に向ける）
    g.det.cyl(dx + 0.4, 0, dz, 0.06, 2.7, 6, { c: [0.55, 0.56, 0.58] });
    g.s.panel(dx + 0.48, dz - 1.3, dx + 0.48, dz + 1.3, 1.5, 2.7, 0.02, [1, 0, 0], { c: [1, 1, 1], mat: 16, lay: signs.deadEnd });
  });
}

// ============ I2：集落中心の目印（神社・公民館・みなせ商店・バス停・宮前交差点・酒店・精米所・駐在所・道祖神） ============
function buildShrine(city, signLay, R, used) {
  // ★水瀬八幡社：境内 x -2840..-2700, z 960..1100、鳥居 (-2765, 1105)
  const x0 = -2840, x1 = -2700, z0 = 960, z1 = 1100;
  const cx = -2765, toriiZ = 1105, hallZ = 1030;
  used.push({ x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: toriiZ + 5 });
  city.mm.green.push({ x0, x1, z0, z1 });
  city.mm.blds.push({ x0: cx - 7, x1: cx + 7, z0: hallZ - 7, z1: hallZ + 4, h: 8 });
  city.addBox(cx - 7, hallZ - 7, cx + 7, hallZ + 4);
  city.addBox(cx + 8.5, 1072, cx + 13.5, 1077, 'p'); // 手水舎
  for (const s of [-1, 1]) city.addBox(cx + s * 3.0 - 0.35, toriiZ - 0.35, cx + s * 3.0 + 0.35, toriiZ + 0.35, 'p');

  // 鎮守の森の樹位置を事前生成（境内周囲に針葉樹＋広葉樹を密植）
  const trees = [];
  for (let z = z0 + 6; z <= z1 - 6; z += 11) {
    for (let x = x0 + 6; x <= x1 - 6; x += 11) {
      const tx = x + (R() - 0.5) * 6, tz = z + (R() - 0.5) * 6;
      // 参道・拝殿前広場・手水舎の周囲は開ける
      if (Math.abs(tx - cx) < 16 && tz > hallZ - 14 && tz < toriiZ + 2) continue;
      if (Math.abs(tx - cx) < 7 && tz >= toriiZ - 8) continue;
      trees.push([tx, tz, R() < 0.62, (R() * 1e6) | 0]);
    }
  }

  city.add(cx, (z0 + z1) * 0.5, g => {
    // 境内地（土・玉砂利）と参道（北へ 40m＋拝殿まで）
    g.d1.flat(x0, z0, x1, z1, 0.018, { c: [0.68, 0.72, 0.56], lay: L.GRASS }, 10);
    g.d1.flat(cx - 18, hallZ - 12, cx + 18, 1094, 0.028, { c: [0.80, 0.77, 0.68], lay: L.FIELD }, 5);
    g.d1.flat(cx - 2.6, hallZ + 4, cx + 2.6, toriiZ + 3, 0.036, { c: [0.76, 0.74, 0.70], lay: L.SIDEWALK }, 2);

    // 鳥居 (-2765, 1105)
    const red = { c: [0.80, 0.16, 0.11] }, blk = { c: [0.15, 0.14, 0.13] };
    for (const s of [-1, 1]) {
      g.s.cyl(cx + s * 3.0, 0, toriiZ, 0.36, 0.55, 8, blk); // 亀腹
      g.s.cyl(cx + s * 3.0, 0.55, toriiZ, 0.27, 5.65, 8, red);
    }
    g.s.box(cx - 4.5, 5.85, toriiZ - 0.36, cx + 4.5, 6.25, toriiZ + 0.36, blk); // 笠木
    g.s.box(cx - 4.2, 5.58, toriiZ - 0.30, cx + 4.2, 5.85, toriiZ + 0.30, red); // 島木
    g.s.box(cx - 3.7, 4.75, toriiZ - 0.22, cx + 3.7, 5.05, toriiZ + 0.22, red); // 貫
    g.s.panel(cx - 0.75, toriiZ + 0.25, cx + 0.75, toriiZ + 0.25, 5.05, 5.60, 0.01, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });

    // 参道沿いの石灯籠（両側 4 対）
    for (const lz of [1095, 1083, 1071, 1055]) {
      for (const s of [-1, 1]) {
        const lx = cx + s * 3.4;
        g.det.cbox(lx, 0.15, lz, 0.75, 0.30, 0.75, { c: [0.66, 0.66, 0.63] });
        g.det.cyl(lx, 0.30, lz, 0.14, 1.05, 6, { c: [0.68, 0.68, 0.65] });
        g.det.cbox(lx, 1.55, lz, 0.45, 0.42, 0.45, { c: [0.92, 0.86, 0.66], mat: 8 });
        g.det.cbox(lx, 1.88, lz, 0.80, 0.24, 0.80, { c: [0.60, 0.60, 0.58] });
      }
    }

    // 手水舎 (cx+11, 1074.5)
    const chx = cx + 11, chz = 1074.5;
    for (const dx of [-1.8, 1.8]) for (const dz of [-1.3, 1.3]) g.s.cyl(chx + dx, 0, chz + dz, 0.11, 2.5, 6, { c: [0.46, 0.32, 0.22] });
    g.s.gable(chx - 2.1, chz - 1.6, chx + 2.1, chz + 1.6, 2.5, 1.1, { c: [0.28, 0.30, 0.32], lay: L.KAWARA, tw: 2 });
    g.det.box(chx - 0.9, 0, chz - 0.55, chx + 0.9, 0.85, chz + 0.55, { c: [0.62, 0.62, 0.60] });
    g.det.flat(chx - 0.75, chz - 0.4, chx + 0.75, chz + 0.4, 0.86, { c: [0.62, 0.82, 0.90], lay: L.WATER, mat: 21 });

    // 拝殿（木造・切妻瓦屋根・賽銭箱・階段）＋奥の本殿
    g.s.box(cx - 6.8, 0, hallZ - 6.5, cx + 6.8, 0.65, hallZ + 3.8, { c: [0.64, 0.63, 0.60] }); // 石段基壇
    g.s.box(cx - 6.2, 0.65, hallZ - 5.8, cx + 6.2, 4.3, hallZ + 2.8, { c: [0.54, 0.38, 0.25] });
    g.s.gable(cx - 6.4, hallZ - 6.0, cx + 6.4, hallZ + 3.0, 4.3, 3.6, { c: [0.24, 0.27, 0.29], lay: L.KAWARA, tw: 2, gc: [0.54, 0.38, 0.25] }, 1.2);
    // 向拝の庇＋柱＋賽銭箱＋白しめ縄風
    g.s.box(cx - 3.2, 3.4, hallZ + 2.8, cx + 3.2, 3.7, hallZ + 5.2, { c: [0.26, 0.29, 0.31], lay: L.KAWARA });
    for (const s of [-1, 1]) g.s.cyl(cx + s * 2.6, 0.65, hallZ + 4.8, 0.16, 2.8, 6, { c: [0.50, 0.34, 0.22] });
    g.det.box(cx - 1.2, 0.65, hallZ + 3.0, cx + 1.2, 1.55, hallZ + 3.9, { c: [0.42, 0.28, 0.18] }); // 賽銭箱
    g.det.beam([cx - 2.4, 3.15, hallZ + 4.6], [cx + 2.4, 3.15, hallZ + 4.6], 0.12, { c: [0.85, 0.78, 0.56] }); // しめ縄
    g.s.panel(cx - 1.6, hallZ + 2.85, cx + 1.6, hallZ + 2.85, 2.6, 3.3, 0.02, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // 本殿（拝殿の北側）
    g.s.box(cx - 3.2, 0.6, hallZ - 12.2, cx + 3.2, 3.8, hallZ - 7.4, { c: [0.58, 0.42, 0.28] });
    g.s.gable(cx - 3.4, hallZ - 12.4, cx + 3.4, hallZ - 7.2, 3.8, 2.5, { c: [0.26, 0.29, 0.31], lay: L.KAWARA, tw: 2 }, 0.8);
    g.glow.flat(cx - 10, hallZ - 2, cx + 10, toriiZ + 2, 0.06, { c: [1.0, 0.88, 0.62], mat: 5, lay: L.GLOW });

    // 鎮守の森
    for (const [tx, tz, isCedar, sd] of trees) {
      const Rt = rng(sd);
      if (isCedar) cedar(g.det, tx, tz, Rt, 0.95);
      else city.tree(g.det, tx, tz, Rt, 0);
    }
  });
  city.pois.push({ t: 'shrine', x: cx, z: hallZ, name: '水瀬八幡社' });
}

function buildCommunityHall(city, signLay, used) {
  // ★宮前公民館：x -2690..-2650, z 1205..1230（平屋・切妻、前にゲートボール小広場・掲示板）
  const x0 = -2690, x1 = -2650, z0 = 1205, z1 = 1230;
  const bx0 = -2686, bx1 = -2658, bz0 = 1213, bz1 = 1228;
  const gx0 = -2690, gx1 = -2650, gz0 = 1192, gz1 = 1212;
  used.push({ x0: x0 - 3, x1: x1 + 3, z0: gz0 - 2, z1: z1 + 3 });
  city.addBox(bx0, bz0, bx1, bz1);
  city.mm.blds.push({ x0: bx0, x1: bx1, z0: bz0, z1: bz1, h: 6.2 });
  city.mm.lots.push({ x0: gx0, x1: gx1, z0: gz0, z1: gz1 });
  city.add((x0 + x1) * 0.5, (gz0 + z1) * 0.5, g => {
    // ゲートボール小広場（土色・白線）
    g.d1.flat(gx0, gz0, gx1, z1, 0.015, { c: [0.80, 0.75, 0.64], lay: L.FIELD }, 6);
    g.d2.flat(gx0 + 4, gz0 + 3, gx1 - 4, gz0 + 3.15, 0.025, { c: [0.94, 0.94, 0.92] });
    g.d2.flat(gx0 + 4, gz1 - 2.15, gx1 - 4, gz1 - 2.0, 0.025, { c: [0.94, 0.94, 0.92] });
    g.d2.flat(gx0 + 4, gz0 + 3, gx0 + 4.15, gz1 - 2, 0.025, { c: [0.94, 0.94, 0.92] });
    g.d2.flat(gx1 - 4.15, gz0 + 3, gx1 - 4, gz1 - 2, 0.025, { c: [0.94, 0.94, 0.92] });
    // 公民館本体（平屋・切妻・玄関庇）
    g.s.box(bx0, 0, bz0, bx1, 3.8, bz1, { c: [0.91, 0.89, 0.82] });
    city.drawHall(g.s, city.frame({ x0: bx0, x1: bx1, z0: bz0, z1: bz1 }, 'n'), 0, bx1 - bx0, 0, true);
    g.s.gable(bx0, bz0, bx1, bz1, 3.8, 2.4, { c: [0.28, 0.34, 0.38], lay: L.KAWARA, tw: 2, gc: [0.91, 0.89, 0.82] }, 0.7);
    g.s.box(-2676, 2.8, bz0 - 2.2, -2668, 3.05, bz0, { c: [0.50, 0.48, 0.44] });
    for (const px of [-2675.5, -2668.5]) g.det.cyl(px, 0, bz0 - 1.9, 0.10, 2.8, 6, { c: [0.52, 0.50, 0.46] });
    g.s.panel(-2667, bz0 - 0.06, -2677, bz0 - 0.06, 3.1, 4.1, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // 地域の掲示板・ベンチ・自販機
    g.det.cyl(gx0 + 3, 0, gz0 + 1.5, 0.06, 2.2, 5, { c: [0.48, 0.36, 0.24] });
    g.det.cyl(gx0 + 5.6, 0, gz0 + 1.5, 0.06, 2.2, 5, { c: [0.48, 0.36, 0.24] });
    g.s.panel(gx0 + 5.6, gz0 + 1.45, gx0 + 3, gz0 + 1.45, 1.0, 2.1, 0.04, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: L.POSTER });
    g.s.box(gx0 + 2.8, 2.15, gz0 + 1.15, gx0 + 5.8, 2.30, gz0 + 1.85, { c: [0.35, 0.32, 0.30] });
    g.det.box(-2656, 0.42, bz0 - 1.4, -2652, 0.50, bz0 - 0.8, { c: [0.58, 0.42, 0.28] });
    city.vending(g, bx1 + 0.7, bz0 + 2.5, Math.PI * 0.5, 2);
    g.glow.flat(bx0 - 4, gz0, bx1 + 4, bz1 + 2, 0.06, { c: [1.0, 0.92, 0.72], mat: 5, lay: L.GLOW });
  });
  city.pois.push({ t: 'hall', x: (bx0 + bx1) * 0.5, z: (bz0 + bz1) * 0.5, name: '宮前公民館' });
}

function buildMinaseStore(city, signLay, used) {
  // ★みなせ商店：x -2810..-2790, z 1205..1225（雑貨・タバコ・自販機2台・庇・ベンチ・看板）
  const x0 = -2810, x1 = -2790, z0 = 1205, z1 = 1225;
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  used.push({ x0: x0 - 3, x1: x1 + 3, z0: 1188, z1: z1 + 3 });
  city.addBox(x0 + 2, z0 + 2, x1 - 2, z1 - 2);
  city.mm.blds.push({ x0: x0 + 2, x1: x1 - 2, z0: z0 + 2, z1: z1 - 2, h: 6.8 });
  const kt = MODELS.find(m => m.name === 'ハイゼットトラック');
  if (kt) city.addCarBox(x1 - 2.5, 1198, Math.PI * 0.5, kt);
  city.add(cx, cz, g => {
    // 商店前広場（W1b へ繋がる舗装・砂利）
    g.d1.flat(x0 - 1, 1184, x1 + 1, z1 + 1, 0.015, { c: [0.82, 0.80, 0.75], lay: L.SIDEWALK }, 4);
    // 木造2階商店本体
    g.s.box(x0 + 2, 0, z0 + 2, x1 - 2, 5.8, z1 - 2, { c: [0.84, 0.78, 0.64], mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 } });
    g.s.gable(x0 + 2, z0 + 2, x1 - 2, z1 - 2, 5.8, 2.0, { c: [0.34, 0.36, 0.38], lay: L.KAWARA, tw: 2, gc: [0.84, 0.78, 0.64] }, 0.6);
    // 1F 店舗正面（ガラス引き戸＋タバコ小窓＋赤い庇）
    g.s.box(x0 + 3, 0, z0 + 1.94, x1 - 3, 2.65, z0 + 2.04, { c: [1, 1, 1], mat: 3, lay: L.SHOP });
    g.s.box(x0 + 1.6, 2.65, z0 + 0.5, x1 - 1.6, 2.82, z0 + 2.0, { c: [0.68, 0.24, 0.18] });
    // 正面看板「みなせ商店」（北向き＝W1b 向き）
    g.s.panel(x1 - 2.4, z0 + 1.85, x0 + 2.4, z0 + 1.85, 2.95, 4.15, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // 自販機 2 台・木製ベンチ・自転車・軽トラ
    city.vending(g, x0 + 3.2, z0 + 1.3, Math.PI, 0);
    city.vending(g, x0 + 4.4, z0 + 1.3, Math.PI, 1);
    g.det.box(cx + 1.2, 0.42, z0 + 0.8, cx + 3.6, 0.50, z0 + 1.4, { c: [0.58, 0.40, 0.24] });
    g.det.box(cx + 1.2, 0.50, z0 + 1.32, cx + 3.6, 0.92, z0 + 1.42, { c: [0.54, 0.36, 0.22] });
    city.bike(g.det, x1 - 3.0, z0 + 0.6, Math.PI * 0.4, 2, 0.05);
    if (kt) city.bakeCar(g.det, kt, { rgb: [0.95, 0.95, 0.95] }, x1 - 2.5, 1198, Math.PI * 0.5);
    g.glow.flat(x0 - 3, z0 - 4, x1 + 3, z0 + 4, 0.06, { c: [1.0, 0.90, 0.68], mat: 5, lay: L.GLOW });
  });
  city.pois.push({ t: 'shop', x: cx, z: cz, name: 'みなせ商店' });
}

function buildBusShelter(city, x, z, yaw, signLay, name, used, corrs) {
  // ★バス停待合小屋（屋根付き・ベンチ・ポール・時刻表看板）
  // 道路帯と干渉しないよう、必要なら法線方向へ最大 4m 逃がす
  let px = x, pz = z;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  for (let shift = 0; shift <= 5; shift += 0.8) {
    const tx = x + s * shift, tz = z + c * shift;
    if (!fastCorridorHit(corrs, tx, tz, 1.8) && !fastCorridorHit(corrs, tx + s * 1.4, tz + c * 1.4, 0.8)) {
      px = tx; pz = tz; break;
    }
  }
  const bb = placeRot(city, px, pz, yaw, 4.2, 2.2, 2.8, g => {
    g.d1.flat(-2.4, -0.3, 2.4, 2.4, 0.018, { c: [0.78, 0.78, 0.76], lay: L.SIDEWALK }, 2);
    // 木造＋トタン片流れ屋根の待合小屋
    g.s.box(-1.8, 0, 1.85, 1.8, 2.35, 2.05, { c: [0.64, 0.50, 0.36] }); // 背板
    g.s.box(-1.8, 0, 0.35, -1.65, 2.35, 1.95, { c: [0.64, 0.50, 0.36] }); // 側板
    g.s.box(1.65, 0, 0.35, 1.8, 2.35, 1.95, { c: [0.64, 0.50, 0.36] });
    g.s.quadN([-2.1, 2.65, 0.0], [2.1, 2.65, 0.0], [2.1, 2.30, 2.25], [-2.1, 2.30, 2.25], [0, 0.98, 0.16], { c: [0.24, 0.40, 0.52], lay: L.METAL });
    // ベンチ
    g.det.box(-1.5, 0.42, 1.15, 1.5, 0.50, 1.75, { c: [0.58, 0.42, 0.28] });
    // 停留所名＋時刻表ボード
    g.s.panel(1.3, 1.82, -1.3, 1.82, 1.25, 2.15, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // バス停ポール
    city.busStop(g.det, 2.2, 0.3, [0, -1]);
  }, 'p', 0.2);
  used.push({ x0: bb.x0 - 1.5, x1: bb.x1 + 1.5, z0: bb.z0 - 1.5, z1: bb.z1 + 1.5 });
  city.pois.push({ t: 'bus', x: px, z: pz, name: 'バス停「' + name + '」' });
}

function buildVillageCenterExtras(city, signs, used, corrs) {
  // ★宮前交差点 (-2760, 1170) の小物群（ポスト・自販機・電柱・カーブミラー）
  const ix = -2760, iz = 1170;
  const hubItems = [
    { x: ix - 7.5, z: iz + 7.5, fn: (g, x, z) => { city.postBox(g.det, x, z); } },
    { x: ix - 9.5, z: iz + 7.5, fn: (g, x, z) => { city.vending(g, x, z, Math.PI, 0); } },
    { x: ix + 8.0, z: iz - 6.8, fn: (g, x, z) => { city.utilPole(g, x, z, [1, 0], true); } },
    { x: ix - 8.2, z: iz - 6.8, fn: (g, x, z) => { city.curveMirror(g.det, x, z, Math.PI * 0.25, 0, true); } },
    { x: ix + 7.2, z: iz + 8.0, fn: (g, x, z) => { city.utilPole(g, x, z, [0, 1], true); } }
  ];
  for (const it of hubItems) {
    if (fastCorridorHit(corrs, it.x, it.z, 0.6)) continue;
    city.addBox(it.x - 0.45, it.z - 0.45, it.x + 0.45, it.z + 0.45, 'p');
    city.add(it.x, it.z, g => it.fn(g, it.x, it.z));
  }

  // ☆酒店 (-2650, 1135)：木造2階
  {
    const x = -2650, z = 1135;
    used.push({ x0: x - 8, x1: x + 8, z0: z - 7, z1: z + 8 });
    city.addBox(x - 5.5, z - 4.5, x + 5.5, z + 4.5);
    city.mm.blds.push({ x0: x - 5.5, x1: x + 5.5, z0: z - 4.5, z1: z + 4.5, h: 6.5 });
    city.add(x, z, g => {
      g.d1.flat(x - 7, z - 6.5, x + 7, z + 6, 0.014, { c: [0.80, 0.78, 0.72], lay: L.SIDEWALK }, 4);
      g.s.box(x - 5.5, 0, z - 4.5, x + 5.5, 5.6, z + 4.5, { c: [0.88, 0.85, 0.78], mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 } });
      g.s.gable(x - 5.5, z - 4.5, x + 5.5, z + 4.5, 5.6, 1.9, { c: [0.30, 0.32, 0.36], lay: L.KAWARA, tw: 2, gc: [0.88, 0.85, 0.78] }, 0.6);
      g.s.box(x - 5.2, 2.55, z - 5.7, x + 5.2, 2.75, z - 4.5, { c: [0.24, 0.34, 0.48] });
      g.s.panel(x + 4.0, z - 4.6, x - 4.0, z - 4.6, 2.9, 3.9, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signs.sake });
      for (let k = 0; k < 3; k++) g.det.cbox(x - 4.2 + k * 0.7, 0.35, z - 5.1, 0.55, 0.7, 0.45, { c: k % 2 ? [0.86, 0.70, 0.16] : [0.20, 0.44, 0.72] });
      city.vending(g, x + 4.3, z - 5.1, Math.PI, 1);
    });
    city.pois.push({ t: 'shop', x, z, name: '宮前酒店' });
  }

  // ☆精米所 (-2900, 1230)：トタン張り小屋
  {
    const x = -2900, z = 1230;
    used.push({ x0: x - 6, x1: x + 6, z0: z - 6, z1: z + 6 });
    city.addBox(x - 3.6, z - 2.6, x + 3.6, z + 2.6);
    city.mm.blds.push({ x0: x - 3.6, x1: x + 3.6, z0: z - 2.6, z1: z + 2.6, h: 3.5 });
    city.add(x, z, g => {
      g.d1.flat(x - 5.5, z - 5.5, x + 5.5, z + 4.5, 0.015, { c: [0.78, 0.76, 0.70], lay: L.FIELD }, 4);
      g.s.box(x - 3.5, 0, z - 2.5, x + 3.5, 3.0, z + 2.5, { c: [0.72, 0.74, 0.76], side: { lay: L.METAL, tw: 4, th: 3.0 } });
      g.s.quadN([x - 3.9, 3.4, z - 3.0], [x + 3.9, 3.4, z - 3.0], [x + 3.9, 2.9, z + 3.0], [x - 3.9, 2.9, z + 3.0], [0, 0.98, 0.16], { c: [0.24, 0.44, 0.34], lay: L.METAL });
      g.s.panel(x + 2.6, z - 2.58, x - 2.6, z - 2.58, 2.1, 2.9, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signs.mill });
      g.det.cyl(x + 4.2, 0, z + 0.5, 0.9, 3.4, 8, { c: [0.68, 0.70, 0.72] }); // 糠タンク
    });
    city.pois.push({ t: 'shop', x, z, name: '宮前精米所' });
  }

  // ☆駐在所 (-2780, 1240)：小さな平屋＋赤色灯
  {
    const x = -2780, z = 1240;
    used.push({ x0: x - 6.5, x1: x + 6.5, z0: z - 5.5, z1: z + 5.5 });
    city.addBox(x - 4.2, z - 3.2, x + 4.2, z + 3.2);
    city.mm.blds.push({ x0: x - 4.2, x1: x + 4.2, z0: z - 3.2, z1: z + 3.2, h: 4.5 });
    city.add(x, z, g => {
      g.d1.flat(x - 6, z - 5, x + 6, z + 4.5, 0.015, { c: [0.82, 0.81, 0.78], lay: L.SIDEWALK }, 4);
      g.s.box(x - 4.2, 0, z - 3.2, x + 4.2, 3.2, z + 3.2, { c: [0.92, 0.90, 0.85], mat: 3, side: { lay: L.SHOP, tw: 5, th: 3.2 } });
      g.s.gable(x - 4.2, z - 3.2, x + 4.2, z + 3.2, 3.2, 1.3, { c: [0.28, 0.30, 0.34], lay: L.KAWARA, tw: 2 }, 0.5);
      g.s.panel(x + 2.4, z - 3.26, x - 2.4, z - 3.26, 2.3, 3.1, 0.02, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signs.police });
      g.det.cyl(x + 4.4, 2.8, z - 3.3, 0.16, 0.28, 8, { c: [1.0, 0.15, 0.12], mat: 18 }); // 赤色灯
      city.bike(g.det, x - 4.8, z - 2.4, 0.2, 0, 0);
    });
    city.pois.push({ t: 'koban', x, z, name: '宮前駐在所' });
  }

  // ☆道祖神・小祠・庚申塚（集落の辻に 6 か所）
  const jizoSpots = [
    [-2535, 1076, 0.3],
    [-2745, 1148, -0.5],
    [-2986, 1206, 0.8],
    [-2675, 1320, -0.4],
    [-2962, 1625, 0.2],
    [-3242, 1118, 0.1]
  ];
  for (const [jx, jz, jyaw] of jizoSpots) {
    if (fastCorridorHit(corrs, jx, jz, 1.2)) continue;
    city.addBox(jx - 0.8, jz - 0.8, jx + 0.8, jz + 0.8, 'p');
    used.push({ x0: jx - 2.0, x1: jx + 2.0, z0: jz - 2.0, z1: jz + 2.0 });
    city.add(jx, jz, g => {
      g.s.setXf(jx, 0, jz, jyaw);
      g.s.box(-0.75, 0, -0.65, 0.75, 0.35, 0.65, { c: [0.64, 0.64, 0.60] }); // 石の台座
      g.s.box(-0.42, 0.35, -0.35, 0.42, 1.25, 0.35, { c: [0.58, 0.56, 0.52] }); // 石祠・道祖神
      g.s.box(-0.28, 0.65, 0.34, 0.28, 0.92, 0.39, { c: [0.78, 0.18, 0.14] }); // 赤い前掛け
      g.s.gable(-0.72, -0.62, 0.72, 0.62, 1.35, 0.55, { c: [0.36, 0.34, 0.32], lay: L.KAWARA, tw: 1.5 }, 0.15);
      for (const sx of [-0.62, 0.62]) for (const sz of [-0.52, 0.52]) g.s.cyl(sx, 0.35, sz, 0.05, 1.0, 4, { c: [0.46, 0.34, 0.24] });
      g.s.clearXf();
    });
  }
}

export function inakaPost(city) {
  const R = rng(SALT_INAKA);
  city.pois = city.pois || [];
  const allUsed = city.usedRects = city.usedRects || [];
  const used = allUsed.filter(r => r.x0 <= -1980);
  const corrs = buildCorridorsInRect(city, -3650, -1950, 480, 2060);

  const signs = {
    shrine: makeSign(city, [['水瀬八幡社', 128, 44]], '#3a2818', '#f4e4bc', L.SG_SHRINE),
    hall: makeSign(city, [['宮前公民館', 110, 44], ['MIYAMAE HALL', 175, 22]], '#f4f1e6', '#244b32', L.SG_CITY),
    store: makeSign(city, [['みなせ商店', 102, 46], ['雑貨・たばこ・日用品', 172, 22]], '#fff3d6', '#9b2218', L.SG_SHOP1),
    bus1: makeSign(city, [['バス停  宮前', 96, 36], ['水瀬駅方面 1日6本', 172, 22]], '#ffffff', '#174f8a', L.SG_BUS),
    bus2: makeSign(city, [['バス停  役場前', 96, 34], ['水瀬駅方面 1日6本', 172, 22]], '#ffffff', '#174f8a', L.SG_BUS),
    deadEnd: makeSign(city, [['通り抜け不可', 102, 38], ['この先 行き止まり', 174, 24]], '#ffd400', '#181818', L.SG_KOJI),
    sake: makeSign(city, [['宮前酒店', 106, 48], ['地酒・たばこ', 174, 24]], '#f7f2e4', '#1d365c', L.SG_SHOP5),
    mill: makeSign(city, [['コイン精米所', 106, 36], ['24時間営業', 174, 24]], '#fff8dc', '#1f6c32', L.SG_FARMCOOP),
    police: makeSign(city, [['宮前駐在所', 104, 42], ['水瀬警察署', 174, 24]], '#ffffff', '#1d3d8f', L.SG_KOBAN),
    school: makeSign(city, [['水瀬市立', 84, 30], ['宮前分校', 154, 48]], '#f7f4ea', '#1e5b32', L.SG_SCHOOL),
    temple: makeSign(city, [['宮前山 長福寺', 128, 38]], '#3a2a1a', '#f3e2c0', L.SG_TEMPLE),
    pump: makeSign(city, [['河口排水機場', 104, 38], ['水瀬川河川事務所', 174, 22]], '#eef2f5', '#1b4772', L.SG_CITY)
  };

  // I1：用水路・集落内路地・西端行き止まり柵
  buildInakaInfra(city, signs, used, corrs);

  // I2：集落中心の目印
  buildShrine(city, signs.shrine, R, used);
  buildCommunityHall(city, signs.hall, used);
  buildMinaseStore(city, signs.store, used);
  buildBusShelter(city, -2730, 1195, -Math.PI * 0.5, signs.bus1, '宮前', used, corrs);
  buildBusShelter(city, -2900, 1179.5, Math.PI, signs.bus2, '役場前', used, corrs);
  buildVillageCenterExtras(city, signs, used, corrs);

  // I5（宮前分校・長福寺）と I4 の固定施設（宮前池・ビニールハウス群）を先に占有登録
  buildBranchSchool(city, signs.school, R, used, corrs);
  buildChofukuji(city, signs.temple, R, used);
  buildMiyamaePond(city, R, used);
  buildGreenhouseCluster(city, used);

  // I3：農家屋敷と木造の家並み（W1a/W1b/W1c/W2/W6 沿い）
  buildInakaHouses(city, used, corrs);

  // I4：集落周囲の水田・畑・茶・果樹園（farmV4 を矩形引数で適用）
  buildMiyamaeFarmland(city, used, corrs);

  for (const r of used) if (!allUsed.includes(r)) allUsed.push(r);

  // I6：河口平野の田園（x 2040..3320, z 1030..1980）＋農協の小屋＋河口排水機場
  buildEstuaryPlain(city, signs, allUsed);
}
