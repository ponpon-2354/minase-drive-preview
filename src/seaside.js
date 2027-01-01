// 海辺の町「磯辺」（西半）・「港町」（東半）（計画 3.5 / C4）
// 海岸道路の陸側に、みなせ海浜公園・展望塔（20m）・磯辺海水浴場（海の家・駐車場・ライフセーバー塔）・民宿街・食堂・土産物店と、
// frontage 流儀の海辺の住宅並み（昭和60% 塩害のトタン屋根 / 新興40%：palette.js / parcels.js / skyline.js 準拠）を生成する。
import { L } from './textures.js?v=0.9.43';
import { rng } from './math.js?v=0.9.43';
import { txt } from './props.js?v=0.9.43';
import { pickWallRoof, pickApt, hasSolar, clusterPalette } from './palette.js?v=0.9.43';
import { parcelSeed } from './parcels.js?v=0.9.43';
import { maxFloors, floorHeight } from './skyline.js?v=0.9.43';
import { pickColor, pickFit } from './carmodels.js?v=0.9.43';
import { coastRoadZ } from './roads_coast.js?v=0.9.43';
import { coastGroundY } from './coast.js?v=0.9.43';

const SALT_SEASIDE = 0x3C03;

// 海沿い（z >= 1980）に関係する道路帯だけを AABB 付きで抽出し、frontage の判定を高速化（起動時間対策）
function buildCoastCorridors(city) {
  const out = [];
  for (const c of city.corridors || []) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of c.pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    if (z1 < 1970) continue;
    const pad = c.w + 4;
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

function makeSign(city, lines, bg, fg) {
  if (!city.newDyn) return L.SG_SHOP1;
  return city.newDyn((ctx, S) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = fg; ctx.lineWidth = 6; ctx.strokeRect(8, 8, S - 16, S - 16);
    lines.forEach(l => txt(ctx, l[0], S / 2, l[1], l[2], fg, 'center', 228));
  }) ?? L.SG_SHOP1;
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

// 敷地全体が道路帯・既存施設・海岸道路より海側へはみ出さないか確認（frontage 用：AABB 事前枝刈りで高速化）
function footOk(city, x, z, yaw, w, d, used, corrs) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cx = x + s * d * 0.5, cz = z + c * d * 0.5;
  const bb = aabbRot(cx, cz, yaw, w, d);
  if (bb.x0 < -508 || bb.x1 > 3270 || bb.z0 < 2012) return false;
  for (const r of used) if (bb.x1 > r.x0 - 0.5 && bb.x0 < r.x1 + 0.5 && bb.z1 > r.z0 - 0.5 && bb.z0 < r.z1 + 0.5) return false;
  const nu = Math.max(2, Math.ceil(w / 3.5)), nv = Math.max(2, Math.ceil(d / 3.5));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu - 0.5) * w, v = 0.6 + (j / nv) * (d - 0.6);
    const qx = x + c * u + s * v, qz = z - s * u + c * v;
    if (qz > coastRoadZ(qx) - 6.5) return false;
    if (!city.allowed(qx, qz)) return false;
    if (straightHit(city, qx, qz)) return false;
    if (fastCorridorHit(corrs, qx, qz, 1.0)) return false;
  }
  return true;
}

// v0.9.37 S5 配置台帳：回転建物の実矩形（placeRot の yaw は台帳の yaw と符号が逆）
const fpRect = (x, z, yaw, w, d) => ({ cx: x + Math.sin(yaw) * d * 0.5, cz: z + Math.cos(yaw) * d * 0.5, hw: w / 2, hd: d / 2, yaw: -yaw });
function fpHit(city, x, z, yaw, w, d) { return city.footprints.hit(fpRect(x, z, yaw, w, d)).length > 0; }
fpHit.rej = 0;

// 回転した建物の配置と当たり判定登録（districts.js の place と同流儀）
function placeRot(city, x, z, yaw, w, d, h, fn, kind = 'b') {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cx = x + s * d * 0.5, cz = z + c * d * 0.5;
  const bb = aabbRot(cx, cz, yaw, w, d);
  const ax = Math.abs(Math.sin(2 * yaw)) < 0.02;
  if (ax) city.addBox(bb.x0 + 0.6, bb.z0 + 0.6, bb.x1 - 0.6, bb.z1 - 0.6, kind);
  else {
    const W = w - 1.2, D = d - 1.2, nu = Math.max(1, Math.round(W / 3.5)), nv = Math.max(1, Math.round(D / 3.5));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      if (i > 0 && j > 0 && i < nu - 1 && j < nv - 1) continue;
      const u0 = -W * 0.5 + W * i / nu, u1 = -W * 0.5 + W * (i + 1) / nu;
      const v0 = 0.6 + D * j / nv, v1 = 0.6 + D * (j + 1) / nv;
      let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
      for (const [u, v] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) {
        const qx = x + c * u + s * v, qz = z - s * u + c * v;
        X0 = Math.min(X0, qx); X1 = Math.max(X1, qx); Z0 = Math.min(Z0, qz); Z1 = Math.max(Z1, qz);
      }
      const sh = Math.max(0, (Math.min(X1 - X0, Z1 - Z0) - Math.min(u1 - u0, v1 - v0)) * 0.25);
      city.addBox(X0 + sh, Z0 + sh, X1 - sh, Z1 - sh, kind);
    }
  }
  city.mm.blds.push({ ...bb, h });
  city.footprints.add(fpRect(x, z, yaw, w, d), { gen: 'seaside', kind, site: { ...bb } });
  city.add(cx, cz, g => {
    for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].setXf(x, 0, z, yaw);
    fn(g);
    for (const k of ['s', 'det', 'd1', 'd2', 'glow']) g[k].clearXf();
  });
  return bb;
}

// ---- 海辺の住宅ビルダー（昭和60%：塩害のトタン屋根 / 新興40%：palette.js 準拠） ----
function coastalHouse(g, R, city, cl, isShowa) {
  const eraKey = isShowa ? 'coast' : 'shinko';
  const w = isShowa ? 7.2 + R() * 2.2 : 8.4 + R() * 2.0;
  const d = isShowa ? 6.6 + R() * 2.0 : 7.4 + R() * 1.8;
  const floors = isShowa ? (R() < 0.72 ? 2 : 1) : (R() < 0.88 ? 2 : 1);
  const H = floors * (isShowa ? 2.75 : 2.85);
  const z0 = isShowa ? 1.8 + R() * 1.2 : 4.2 + R() * 1.0;
  const rt = isShowa ? (R() < 0.72 ? 'metal' : 'shed') : (R() < 0.30 ? 'flat' : R() < 0.58 ? 'shed' : 'slope');
  const wr = pickWallRoof(R, eraKey, rt, cl), wc = wr.wall, rc = wr.roof;

  g.s.box(-w * 0.5, 0, z0, w * 0.5, H, z0 + d, { c: wc, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 }, top: { lay: L.ROOF, tw: 6 } });
  if (rt === 'flat') {
    g.s.box(-w * 0.5 - 0.2, H, z0 - 0.2, w * 0.5 + 0.2, H + 0.32, z0 + d + 0.2, { c: rc });
  } else if (rt === 'shed') {
    g.s.quadN([-w * 0.5 - 0.3, H + 1.35, z0 - 0.35], [w * 0.5 + 0.3, H + 1.35, z0 - 0.35],
      [w * 0.5 + 0.3, H, z0 + d + 0.35], [-w * 0.5 - 0.3, H, z0 + d + 0.35], [0, 0.97, 0.22], { c: rc, lay: L.METAL });
  } else if (rt === 'metal') {
    g.s.gable(-w * 0.5, z0, w * 0.5, z0 + d, H, 1.55, { c: rc, lay: L.METAL, tw: 2, gc: wc }, 0.45);
  } else {
    g.s.gable(-w * 0.5, z0, w * 0.5, z0 + d, H, 1.75, { c: rc, lay: L.KAWARA, tw: 2, gc: wc }, 0.45);
    if (hasSolar(R, 'shinko')) {
      g.det.quadN([-w * 0.32, H + 0.55, z0 + d * 0.52], [w * 0.32, H + 0.55, z0 + d * 0.52],
        [w * 0.32, H + 1.45, z0 + d * 0.14], [-w * 0.32, H + 1.45, z0 + d * 0.14], [0, 0.92, 0.38], { c: [0.12, 0.16, 0.28] });
    }
  }
  // 玄関庇・下屋・ベランダ
  g.s.box(-w * 0.5 + 0.5, 2.45, z0 - 0.85, -w * 0.5 + 3.2, 2.62, z0, { c: isShowa ? rc : [0.85, 0.85, 0.83] });
  if (floors === 2 && R() < 0.55) {
    g.s.box(-w * 0.2, 2.75, z0 - 0.85, w * 0.42, 3.75, z0, { c: [0.84, 0.84, 0.82] });
  }
  // 土間・塀・室外機
  g.d1.flat(-w * 0.5 - 0.7, 0.2, w * 0.5 + 0.7, z0, 0.02, { c: isShowa ? [0.76, 0.74, 0.68] : [0.85, 0.85, 0.82], lay: L.SIDEWALK }, 3);
  if (isShowa) {
    g.det.box(-w * 0.5 - 0.8, 0, z0 + d + 0.8, w * 0.5 + 0.8, 1.3, z0 + d + 1.0, { c: [0.68, 0.68, 0.66] }); // ブロック塀
  } else {
    g.det.box(-w * 0.5 - 0.9, 0, z0 + d + 0.9, w * 0.5 + 0.9, 1.05, z0 + d + 1.15, { c: [0.42, 0.58, 0.36], lay: L.TREE });
  }
  g.det.cbox(w * 0.5 + 0.45, 0.35, z0 + d * 0.45, 0.72, 0.58, 0.32, { c: [0.88, 0.88, 0.86] });
  if (R() < 0.35) city.tree(g.det, w * 0.5 + 1.2, z0 + d + 0.5, R);
  return { H };
}

// 海辺の小アパート（2F・palette.js pickApt 準拠）
function coastalApt(g, R) {
  const ap = pickApt(R), fh = floorHeight(2.85, R), H = 2 * fh;
  g.s.box(-6.6, 0, 3.0, 6.6, H, 11.2, { c: ap.wall, mat: 3, side: { lay: L.APT, tw: 13.6, th: fh * 4 }, top: { lay: L.ROOF, tw: 6 } });
  g.s.box(-6.8, H, 2.8, 6.8, H + 0.32, 11.4, { c: ap.roof });
  g.s.box(-6.6, fh - 0.1, 2.0, 6.6, fh + 0.06, 3.0, { c: [0.84, 0.84, 0.82] });
  g.det.box(-6.6, fh + 0.06, 2.0, 6.6, fh + 1.0, 2.12, { c: ap.wall.map(v => v * 0.76) });
  g.det.beam([6.2, 0, 2.4], [6.2, fh, 0.6], 0.35, { c: [0.58, 0.60, 0.62] });
  return { H };
}

// 民宿（2〜3F 木造・モルタル旅館風、看板・暖簾・玄関庇）
function buildMinshuku(city, x, z, yaw, signLay, name, R, used, corrs) {
  const w = 12.5, d = 14.5;
  if (!footOk(city, x, z, yaw, w, d, used, corrs)) return false;
  if (fpHit(city, x, z, yaw, w, d)) { fpHit.rej++; return false; }
  const fmax = maxFloors(x, z, 'minshuku');
  const fl = Math.min(fmax, R() < 0.45 ? 3 : 2);
  const fh = floorHeight(2.9, R), H = fl * fh;
  const wr = pickWallRoof(R, 'coast', 'metal');
  const bb = placeRot(city, x, z, yaw, w, d, H + 2.0, g => {
    g.d1.flat(-w * 0.5, 0, w * 0.5, 3.2, 0.02, { c: [0.82, 0.80, 0.76], lay: L.SIDEWALK }, 3);
    g.s.box(-w * 0.5 + 0.4, 0, 2.6, w * 0.5 - 0.4, H, d - 0.6, { c: wr.wall, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 }, top: { lay: L.ROOF, tw: 6 } });
    g.s.gable(-w * 0.5 + 0.4, 2.6, w * 0.5 - 0.4, d - 0.6, H, 1.9, { c: wr.roof, lay: L.METAL, tw: 2, gc: wr.wall }, 0.55);
    // 1F 玄関ポーチ＋木の格子＋暖簾
    g.s.box(-2.8, 2.55, 1.4, 2.8, 2.75, 2.6, { c: [0.42, 0.30, 0.20] });
    for (const dx of [-2.5, 2.5]) g.det.cyl(dx, 0, 1.6, 0.09, 2.55, 5, { c: [0.42, 0.30, 0.20] });
    for (let i = 0; i < 4; i++) {
      g.det.quadN([-1.5 + i * 0.76, 1.85, 2.48], [-0.82 + i * 0.76, 1.85, 2.48], [-0.82 + i * 0.76, 2.52, 2.48], [-1.5 + i * 0.76, 2.52, 2.48], [0, 0, -1], { c: [0.14, 0.26, 0.48] });
    }
    // 2F 以上の海向きバルコニー
    for (let f = 1; f < fl; f++) {
      const y = f * fh;
      g.s.box(-w * 0.5 + 0.6, y - 0.1, 1.7, w * 0.5 - 0.6, y + 0.06, 2.6, { c: [0.85, 0.84, 0.80] });
      g.det.box(-w * 0.5 + 0.6, y + 0.06, 1.7, w * 0.5 - 0.6, y + 1.0, 1.82, { c: [0.52, 0.42, 0.32] });
    }
    // 屋号看板（夜間発光）
    g.s.panel(3.8, 2.48, -3.8, 2.48, 3.0, 4.1, 0, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay });
    g.glow.flat(-5.5, -1, 5.5, 4, 0.06, { c: [1.0, 0.90, 0.70], mat: 5, lay: L.GLOW });
  });
  used.push(bb);
  city.pois.push({ t: 'hotel', x: (bb.x0 + bb.x1) * 0.5, z: (bb.z0 + bb.z1) * 0.5, name });
  return true;
}

// 海鮮食堂・土産物店（1〜2F、1F店舗ガラス＋暖簾＋庇＋看板）
function buildSeasideShop(city, x, z, yaw, signLay, name, isDiner, R, used, corrs) {
  const w = 11.0, d = 13.0;
  if (!footOk(city, x, z, yaw, w, d, used, corrs)) return false;
  if (fpHit(city, x, z, yaw, w, d)) { fpHit.rej++; return false; }
  const H = 3.2 + (R() < 0.65 ? 2.8 : 0);
  const wr = pickWallRoof(R, 'coast', 'metal');
  const bb = placeRot(city, x, z, yaw, w, d, H + 1.6, g => {
    g.d1.flat(-w * 0.5, 0, w * 0.5, 2.5, 0.02, { c: [0.80, 0.79, 0.75], lay: L.SIDEWALK }, 3);
    g.s.box(-w * 0.5 + 0.4, 0, 2.0, w * 0.5 - 0.4, H, d - 0.6, { c: wr.wall, mat: 3, side: { lay: L.HOUSE, tw: 7, th: 5.6 }, top: { lay: L.ROOF, tw: 6 } });
    g.s.gable(-w * 0.5 + 0.4, 2.0, w * 0.5 - 0.4, d - 0.6, H, 1.5, { c: wr.roof, lay: L.METAL, tw: 2, gc: wr.wall }, 0.45);
    g.s.box(-w * 0.5 + 0.8, 0, 1.94, w * 0.5 - 0.8, 2.65, 2.02, { c: [1, 1, 1], mat: 3, lay: L.SHOP });
    g.s.box(-w * 0.5 + 0.3, 2.65, 0.8, w * 0.5 - 0.3, 2.82, 2.0, { c: isDiner ? [0.16, 0.34, 0.56] : [0.68, 0.24, 0.18] }); // 庇
    g.s.panel(w * 0.44, 1.88, -w * 0.44, 1.88, 2.9, 3.8, 0, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay });
    for (let i = 0; i < 4; i++) {
      g.det.quadN([-1.8 + i * 0.9, 1.92, 1.82], [-1.0 + i * 0.9, 1.92, 1.82], [-1.0 + i * 0.9, 2.62, 1.82], [-1.8 + i * 0.9, 2.62, 1.82], [0, 0, -1],
        { c: isDiner ? [0.12, 0.24, 0.48] : [0.72, 0.18, 0.14] });
    }
    city.nobori(g.det, -w * 0.45, 0.8, 0);
    city.nobori(g.det, w * 0.45, 0.8, 0);
    g.glow.flat(-5.5, -1, 5.5, 4, 0.06, { c: [1.0, 0.92, 0.72], mat: 5, lay: L.GLOW });
  });
  used.push(bb);
  city.pois.push({ t: isDiner ? 'food' : 'shop', x: (bb.x0 + bb.x1) * 0.5, z: (bb.z0 + bb.z1) * 0.5, name });
  return true;
}

// ---- みなせ海浜公園＋展望塔（高さ 20m、計画 3.5：x 140..320, z 2280..2410） ----
function buildSeasidePark(city, parkSign, R, used) {
  const x0 = 140, x1 = 320, z0 = 2280, z1 = 2410;
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  const tx = 235, tz = 2350; // 展望塔中心
  used.push({ x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: z1 + 8 });
  city.mm.green.push({ x0, x1, z0, z1 });

  // 芝生広場・園路・遊具・東屋・植栽
  const trees = [];
  for (let k = 0; k < 22; k++) {
    const px = x0 + 10 + R() * (x1 - x0 - 20);
    const pz = z0 + 10 + R() * (z1 - z0 - 20);
    if (Math.hypot(px - tx, pz - tz) < 18) continue;
    trees.push([px, pz, (R() * 1e6) | 0]);
  }
  city.add(cx, cz, g => {
    g.d1.flat(x0, z0, x1, z1, 0.02, { c: [0.84, 0.96, 0.76], lay: L.GRASS }, 10);
    // 園路（十字の散策路＋展望塔広場）
    g.d1.flat(tx - 13, tz - 13, tx + 13, tz + 13, 0.035, { c: [0.86, 0.84, 0.78], lay: L.SIDEWALK }, 3);
    g.d1.flat(tx - 3, tz + 13, tx + 3, z1, 0.035, { c: [0.86, 0.84, 0.78], lay: L.SIDEWALK }, 3);
    g.d1.flat(x0 + 14, tz - 2.5, x1 - 14, tz + 2.5, 0.035, { c: [0.86, 0.84, 0.78], lay: L.SIDEWALK }, 3);
    // 東屋（x 180, z 2320）
    const gx = 180, gz = 2320;
    for (const dx of [-2.4, 2.4]) for (const dz of [-2.4, 2.4]) g.s.cyl(gx + dx, 0, gz + dz, 0.14, 2.9, 6, { c: [0.46, 0.34, 0.24] });
    g.s.gable(gx - 2.8, gz - 2.8, gx + 2.8, gz + 2.8, 2.9, 1.4, { c: [0.24, 0.38, 0.44], lay: L.METAL, tw: 2 });
    g.det.box(gx - 1.6, 0.42, gz - 0.5, gx + 1.6, 0.52, gz + 0.5, { c: [0.58, 0.42, 0.28] });
    // 遊具（すべり台・ブランコ・砂場）
    g.det.box(282, 0, 2325, 284, 2.3, 2327, { c: [0.90, 0.32, 0.20] });
    g.det.quadN([283, 2.3, 2327], [285, 2.3, 2327], [285, 0.1, 2334], [283, 0.1, 2334], [0, 0.95, 0.3], { c: [0.95, 0.76, 0.18] });
    for (const sx of [292, 298]) g.det.beam([sx, 0, 2328], [sx, 2.7, 2328], 0.06, { c: [0.20, 0.46, 0.78] });
    g.det.beam([292, 2.7, 2328], [298, 2.7, 2328], 0.06, { c: [0.20, 0.46, 0.78] });
    g.d1.flat(280, 2345, 295, 2358, 0.04, { c: [0.90, 0.84, 0.68], lay: L.FIELD });
    // ベンチと公園看板
    for (const bx of [215, 255]) g.det.box(bx - 1.1, 0.42, z1 - 8, bx + 1.1, 0.50, z1 - 7.4, { c: [0.60, 0.44, 0.28] });
    g.det.cyl(tx - 6, 0, z1 - 3, 0.08, 2.6, 6, { c: [0.46, 0.48, 0.50] });
    g.det.cyl(tx - 2.6, 0, z1 - 3, 0.08, 2.6, 6, { c: [0.46, 0.48, 0.50] });
    g.s.panel(tx - 6, z1 - 3.05, tx - 2.6, z1 - 3.05, 1.2, 2.5, 0.04, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: parkSign });
    for (const [px, pz, sd] of trees) city.tree(g.det, px, pz, rng(sd));
  });
  city.addBox(177, 2317, 183, 2323);

  // 展望塔（高さ 20m：白いコア柱＋螺旋階段の枠＋ガラス展望室＋尖塔）
  city.addBox(tx - 4.2, tz - 4.2, tx + 4.2, tz + 4.2);
  city.mm.blds.push({ x0: tx - 5.5, x1: tx + 5.5, z0: tz - 5.5, z1: tz + 5.5, h: 20 });
  city.add(tx, tz, g => {
    // 1F エントランス基壇
    g.s.cyl(tx, 0, tz, 4.8, 3.2, 12, { c: [0.88, 0.88, 0.86] });
    // 主塔シャフト（高さ 16.5m）＋外周の4本柱
    g.s.cyl(tx, 3.2, tz, 2.2, 13.3, 12, { c: [0.92, 0.93, 0.92] });
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5 + Math.PI * 0.25;
      g.s.cyl(tx + Math.cos(a) * 3.1, 3.2, tz + Math.sin(a) * 3.1, 0.28, 13.4, 6, { c: [0.32, 0.52, 0.70] });
    }
    // 階段踊り場リング（3段）
    for (const ry of [6.5, 10.0, 13.5]) g.det.cyl(tx, ry, tz, 3.35, 0.22, 12, { c: [0.80, 0.82, 0.84] });
    // 展望デッキ（y = 16.5..20.0：全周ガラス張り＋夜間発光）
    g.s.cyl(tx, 16.5, tz, 5.8, 0.45, 16, { c: [0.86, 0.88, 0.90] });
    g.s.cyl(tx, 16.95, tz, 5.2, 2.55, 16, { c: [0.55, 0.76, 0.88], mat: 3, lay: L.OFFICE });
    g.s.cyl(tx, 19.5, tz, 6.0, 0.55, 16, { c: [0.24, 0.42, 0.62] });
    // 展望室の夜間室内光＋避雷針
    g.det.cyl(tx, 17.6, tz, 4.4, 0.5, 12, { c: [1.0, 0.94, 0.76], mat: 8 });
    g.det.cyl(tx, 20.05, tz, 0.08, 3.4, 6, { c: [0.76, 0.78, 0.80] });
    g.glow.flat(tx - 12, tz - 12, tx + 12, tz + 12, 0.08, { c: [0.95, 0.92, 0.78], mat: 5, lay: L.GLOW });
  });
  city.pois.push({ t: 'park', x: cx, z: cz, name: 'みなせ海浜公園' }, { t: 'view', x: tx, z: tz, name: 'みなせ展望塔' });
}

// ---- 磯辺海水浴場（海の家 4 軒・ライフセーバー塔・シャワー小屋・駐車場・展望駐車場） ----
function buildIsobeBeach(city, signs, R, used) {
  // 海の家 4 軒（x 420, 560, 700, 880, z 2484：砂浜の傾斜に接地）
  const huts = [
    [420, 2484, '海の家 いそべ', [0.20, 0.44, 0.68]],
    [560, 2484, '海の家 しおかぜ', [0.74, 0.24, 0.20]],
    [700, 2484, '海の家 なぎさ', [0.20, 0.50, 0.36]],
    [880, 2484, '海の家 かもめ', [0.22, 0.38, 0.62]]
  ];
  for (let i = 0; i < huts.length; i++) {
    const [hx, hz, name, accent] = huts[i];
    const hy = coastGroundY(hx, hz) - 0.05;
    const hw = 6.2, hd = 3.6;
    city.addBox(hx - hw, hz - hd, hx + hw, hz + hd);
    city.mm.blds.push({ x0: hx - hw, x1: hx + hw, z0: hz - hd, z1: hz + hd, h: 3.6 });
    city.add(hx, hz, g => {
      // 木造平屋＋トタン片流れ屋根
      g.s.box(hx - hw, hy, hz - hd, hx + hw, hy + 3.0, hz + hd, { c: [0.84, 0.78, 0.66], side: { lay: L.HOUSE, tw: 6, th: 3.0 } });
      g.s.quadN([hx - hw - 0.6, hy + 3.5, hz - hd - 0.6], [hx + hw + 0.6, hy + 3.5, hz - hd - 0.6],
        [hx + hw + 0.6, hy + 2.9, hz + hd + 1.8], [hx - hw - 0.6, hy + 2.9, hz + hd + 1.8], [0, 0.98, 0.18], { c: accent, lay: L.METAL });
      // 海側の縁台テラス＋柱＋のれん＋ベンチ
      g.s.box(hx - hw, hy, hz + hd, hx + hw, hy + 0.28, hz + hd + 2.6, { c: [0.64, 0.50, 0.34] });
      for (const px of [hx - hw + 0.4, hx, hx + hw - 0.4]) g.det.cyl(px, hy + 0.28, hz + hd + 1.7, 0.08, 2.65, 5, { c: [0.50, 0.38, 0.26] });
      for (let k = 0; k < 5; k++) {
        const nx0 = hx - 4.4 + k * 1.8;
        g.det.quadN([nx0, hy + 1.9, hz + hd + 1.65], [nx0 + 1.4, hy + 1.9, hz + hd + 1.65],
          [nx0 + 1.4, hy + 2.85, hz + hd + 1.65], [nx0, hy + 2.85, hz + hd + 1.65], [0, 0, 1], { c: accent });
      }
      // 看板（陸側 CR 向き）
      g.s.panel(hx - 4.0, hz - hd - 0.08, hx + 4.0, hz - hd - 0.08, hy + 2.1, hy + 3.3, 0.05, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signs.hut[i % signs.hut.length] }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
      // 砂浜のカラフルなビーチパラソル 3 本
      for (let p = 0; p < 3; p++) {
        const px = hx - 5.0 + p * 5.0, pz = hz + hd + 9.0 + (p % 2) * 3.5;
        const py = coastGroundY(px, pz) - 0.05;
        const pc = [[0.92, 0.24, 0.20], [0.18, 0.54, 0.88], [0.95, 0.78, 0.14]][(i + p) % 3];
        g.det.cyl(px, py, pz, 0.04, 2.2, 5, { c: [0.85, 0.85, 0.82] });
        for (let s = 0; s < 6; s++) {
          const a0 = s / 6 * Math.PI * 2, a1 = (s + 1) / 6 * Math.PI * 2, pr = 1.45;
          g.det.tri([px + Math.cos(a0) * pr, py + 1.95, pz + Math.sin(a0) * pr], [px + Math.cos(a1) * pr, py + 1.95, pz + Math.sin(a1) * pr],
            [px, py + 2.45, pz], { c: s % 2 ? pc : [0.96, 0.96, 0.95] }, [0, 0], [0, 0], [0, 0], [px, py + 1.5, pz]);
        }
      }
      g.glow.flat(hx - 8, hz - 4, hx + 8, hz + 8, hy + 0.1, { c: [1.0, 0.90, 0.68], mat: 5, lay: L.GLOW });
    });
    city.pois.push({ t: 'shop', x: hx, z: hz, name });
  }

  // シャワー小屋（2棟）＋ライフセーバー塔（中浜 (630, 2565)）
  for (const sx of [500, 790]) {
    const sz = 2483, sy = coastGroundY(sx, sz) - 0.05;
    city.addBox(sx - 3.2, sz - 2.0, sx + 3.2, sz + 2.0);
    city.add(sx, sz, g => {
      g.s.box(sx - 3.0, sy, sz - 1.8, sx + 3.0, sy + 2.6, sz + 1.8, { c: [0.88, 0.90, 0.90] });
      g.s.box(sx - 3.3, sy + 2.6, sz - 2.1, sx + 3.3, sy + 2.85, sz + 2.1, { c: [0.24, 0.44, 0.62] });
    });
  }
  {
    const lx = 630, lz = 2565, ly = coastGroundY(lx, lz) - 0.05;
    city.addBox(lx - 1.6, lz - 1.6, lx + 1.6, lz + 1.6);
    city.add(lx, lz, g => {
      for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) g.s.cyl(lx + dx, ly, lz + dz, 0.10, 3.2, 5, { c: [0.92, 0.92, 0.90] });
      g.s.box(lx - 1.5, ly + 3.2, lz - 1.5, lx + 1.5, ly + 5.2, lz + 1.5, { c: [0.96, 0.96, 0.95] });
      g.s.box(lx - 1.7, ly + 5.2, lz - 1.7, lx + 1.7, ly + 5.55, lz + 1.7, { c: [0.86, 0.20, 0.16] });
    });
  }

  // 海水浴場駐車場（CR2b 北側：x 665..865, z 2394..2434）＋展望駐車場（見晴らし通り西：x 535..596, z 2396..2436）
  const buildLot = (x0, z0, x1, z1, signLay, carCount) => {
    used.push({ x0: x0 - 3, x1: x1 + 3, z0: z0 - 3, z1: z1 + 6 });
    city.mm.lots.push({ x0, x1, z0, z1 });
    city.add((x0 + x1) * 0.5, (z0 + z1) * 0.5, g => {
      g.d1.flat(x0, z0, x1, z1, 0.015, { c: [0.92, 0.92, 0.92], mat: 7, lay: L.ASPHALT }, 8);
      for (let x = x0 + 6; x < x1 - 4; x += 3.2) {
        g.d2.flat(x - 0.05, z0 + 3, x + 0.05, z0 + 9, 0.025, { c: [0.95, 0.95, 0.93] });
      }
      g.det.cyl(x0 + 4, 0, z1 - 2, 0.08, 3.0, 6, { c: [0.55, 0.56, 0.58] });
      g.s.panel(x0 + 2.5, z1 - 2.05, x0 + 5.5, z1 - 2.05, 1.8, 3.0, 0.05, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });
      city.vending(g, x1 - 4, z0 + 2.5, 0, 1);
      g.det.box(x1 - 12, 0.42, z1 - 3, x1 - 8, 0.50, z1 - 2.4, { c: [0.58, 0.42, 0.28] });
    });
    for (let k = 0; k < carCount; k++) {
      const m = pickFit(R, 'pass', 4.9, 2.1);
      if (!m) continue;
      const cx = x0 + 7.6 + k * 6.4, cz = z0 + 6.0;
      if (cx > x1 - 10) break;
      city.addCarBox(cx, cz, 0, m);
      city.add(cx, cz, g => city.bakeCar(g.det, m, pickColor(m, R), cx, cz, 0));
    }
  };
  buildLot(665, 2394, 865, 2434, signs.beachP, 12);
  buildLot(535, 2396, 596, 2436, signs.viewP, 5);
  city.pois.push({ t: 'park', x: 630, z: 2520, name: '磯辺海水浴場' }, { t: 'view', x: 565, z: 2425, name: 'みなせの海 展望駐車場' });
}

// ---- 民宿街・食堂・土産物店（CR2c・CR3 北側：x 1035..1370） ----
function buildMinshukuDistrict(city, signs, R, used, corrs) {
  const edges = city.edges.filter(e => e.seg && e.seg.curve && e.seg.fwd === e && (e.seg.name === '海岸道路（磯辺）' || e.seg.name === '海岸道路（港町）'));
  const inns = ['民宿 しおさい', '民宿 かもめ荘', '民宿 磯風', '民宿 港屋', '民宿 みなせ', '民宿 なぎさ', '民宿 はまゆう', '民宿 あけぼの'];
  const diners = ['海鮮食堂 みなせ', 'お食事処 磯辺', '浜焼き 港亭'];
  const souvs = ['みなせ海産物土産', '磯辺みやげ処'];
  let innK = 0, dinK = 0, souvK = 0;

  for (const e of edges) {
    // x 1020..1365 に掛かる CR 区間の北側（side = +1）へ民宿・食堂・土産物店を並べる
    for (let s = 14; s < e.len - 14; s += 14.5) {
      const p = city.edgePt(e, s, e.sp.ext + 2.2);
      if (p[0] < 1025 || p[0] > 1365) continue;
      const hd = city.headAt(e, s), yaw = hd + Math.PI * 0.5;
      if (dinK < diners.length && (innK % 3 === 1)) {
        if (buildSeasideShop(city, p[0], p[2], yaw, signs.diners[dinK % signs.diners.length], diners[dinK], true, R, used, corrs)) dinK++;
      } else if (souvK < souvs.length && innK >= 5) {
        if (buildSeasideShop(city, p[0], p[2], yaw, signs.souv, souvs[souvK], false, R, used, corrs)) souvK++;
      } else if (innK < inns.length) {
        if (buildMinshuku(city, p[0], p[2], yaw, signs.inns[innK % signs.inns.length], inns[innK], R, used, corrs)) innK++;
      }
    }
  }
  // 2列目（民宿街の裏通り側 z 2320..2365）にも残りの民宿・食堂を配置して確実に揃える
  const fallback = [[1070, 2350], [1100, 2350], [1135, 2350], [1255, 2345], [1290, 2345], [1325, 2345]];
  for (const [fx, fz] of fallback) {
    if (innK < inns.length) {
      if (buildMinshuku(city, fx, fz, Math.PI, signs.inns[innK % signs.inns.length], inns[innK], R, used, corrs)) innK++;
    } else if (dinK < diners.length) {
      if (buildSeasideShop(city, fx, fz, Math.PI, signs.diners[dinK % signs.diners.length], diners[dinK], true, R, used, corrs)) dinK++;
    }
  }
  city.stats.seasideInns = innK;
  city.stats.seasideDiners = dinK;
}

// ---- 海辺の住宅 frontage（CR 陸側＋S0〜S7 両側＋磯辺・港町の住宅街路） ----
function buildSeasideHouses(city, used, corrs) {
  const edges = city.edges.filter(e => e.seg && e.seg.curve && e.seg.fwd === e);
  const coastNames = new Set([
    '海岸道路（西）', '海岸道路（磯辺）', '海岸道路（港町）', '海岸道路（東）',
    '西の浜道', '海浜公園通り', '北山通り（海沿い）', '見晴らし通り（海沿い）',
    '磯辺東通り', 'もみじ台通り（海沿い）', '港町東通り'
  ]);

  let count = 0;
  const runFrontage = (e, side, s0, s1) => {
    const mid = city.edgePt(e, e.len * 0.5, 0);
    const R = rng(parcelSeed(SALT_SEASIDE, Math.round(mid[0]), Math.round(mid[2])) ^ (side > 0 ? 0x55 : 0xAA));
    let clLeft = 0, isShowa = true, cl = null;
    for (let s = s0; s < s1;) {
      if (clLeft <= 0) {
        // 計画 3.5 / 5.1：海辺の町は昭和 60%（塩害のトタン屋根）・新興 40%、4〜6 軒ごとに分譲クラスタ
        isShowa = R() < 0.60;
        cl = clusterPalette(R, isShowa ? 'coast' : 'shinko');
        clLeft = 4 + ((R() * 3) | 0);
      }
      clLeft--;
      const isApt = R() < 0.08;
      const w = isApt ? 15.0 : isShowa ? (8.5 + R() * 2.5) : (10.0 + R() * 2.2);
      const d = isApt ? 13.0 : isShowa ? 12.0 : 14.5;
      const sm = s + w * 0.5;
      if (sm > s1) break;
      const p = city.edgePt(e, sm, side * (e.sp.ext + 1.8));
      // 港町以東（x > 2180）は防潮林・河口平野の田園に譲る
      if (p[0] > 2180 || p[0] < -505) { s += w + 1.8; continue; }
      const hd = city.headAt(e, sm), yaw = hd + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      if (footOk(city, p[0], p[2], yaw, w, d, used, corrs) && !(fpHit(city, p[0], p[2], yaw, w, d) && ++fpHit.rej)) {
        const seed = (R() * 1e6) | 0;
        const localShowa = isShowa, localCl = cl;
        const bb = placeRot(city, p[0], p[2], yaw, w, d, isApt ? 6.5 : 6.0, g => {
          const Rh = rng(seed);
          if (isApt) coastalApt(g, Rh);
          else coastalHouse(g, Rh, city, localCl, localShowa);
        });
        used.push(bb);
        count++;
        // 約半数の住宅に駐車車両（乗用車・軽トラ）
        if (!isApt && R() < 0.45) {
          const m = pickFit(R, 'res', 4.6, 2.0);
          if (m) {
            const ox = p[0] + Math.sin(yaw) * 2.4, oz = p[2] + Math.cos(yaw) * 2.4;
            if (!fastCorridorHit(corrs, ox, oz, 0.8)) {
              const c = pickColor(m, R), cyaw = yaw + (R() < 0.5 ? Math.PI : 0);
              city.addCarBox(ox, oz, cyaw, m);
              city.add(ox, oz, g => city.bakeCar(g.det, m, c, ox, oz, cyaw));
            }
          }
        }
      }
      s += w + 1.8;
    }
  };

  // 磯辺・港町の海辺の住宅街路（z 2080〜2320 の東西生活路地：先に占有登録して frontage と干渉しないようにする）
  const lanes = [
    { x0: -472, x1: -2, z: 2150 },    // 磯辺西（S0〜S1 を接続）
    { x0: 12, x1: 338, z: 2145 },     // 海浜公園北（S1〜S2 を接続）
    { x0: 354, x1: 624, z: 2180 },    // 磯辺中央西（S2〜S3 を接続）
    { x0: 636, x1: 988, z: 2180 },    // 磯辺中央東（S3〜S4 を接続）
    { x0: 998, x1: 1206, z: 2170 },   // 民宿街北（S4〜S5 を接続）
    { x0: 1218, x1: 2004, z: 2170 },  // 港町北（S5〜S7 を接続）
    { x0: 1475, x1: 2004, z: 2290 }   // 港町南（漁港北側〜S7）
  ];
  for (const ln of lanes) used.push({ x0: ln.x0, x1: ln.x1, z0: ln.z - 2.6, z1: ln.z + 2.6 });

  for (const e of edges) {
    if (!coastNames.has(e.seg.name)) continue;
    if (e.sp.kind === 'coast') {
      // 海岸道路は陸側（北側：side = +1）のみ住宅を並べる（海側は防潮堤と海の眺望）
      runFrontage(e, 1, 14, e.len - 14);
    } else {
      // 南北接続道路（S0〜S7）は両側
      runFrontage(e, 1, 16, e.len - 16);
      runFrontage(e, -1, 16, e.len - 16);
    }
  }

  for (const ln of lanes) {
    const R = rng(parcelSeed(SALT_SEASIDE + 9, ln.x0, ln.z));
    // 細い生活道路（幅 4.4m）
    city.mm.lanes.push({ axis: 'ew', c: ln.z, a: ln.x0, b: ln.x1, w: 2.2, kind: 'lane' });
    city.add((ln.x0 + ln.x1) * 0.5, ln.z, g => {
      g.d1.flat(ln.x0, ln.z - 2.2, ln.x1, ln.z + 2.2, 0.002, { c: [0.92, 0.92, 0.92], mat: 7, lay: L.ASPHALT }, 8);
    });
    for (const sgn of [-1, 1]) {
      const yaw = sgn > 0 ? 0 : Math.PI;
      let clLeft = 0, isShowa = true, cl = null;
      for (let x = ln.x0 + 8; x < ln.x1 - 10;) {
        if (clLeft <= 0) {
          isShowa = R() < 0.65;
          cl = clusterPalette(R, isShowa ? 'coast' : 'shinko');
          clLeft = 4 + ((R() * 3) | 0);
        }
        clLeft--;
        const w = isShowa ? (8.6 + R() * 2.0) : (10.0 + R() * 1.8), d = 12.0;
        const px = x + w * 0.5, pz = ln.z + sgn * 3.0;
        if (footOk(city, px, pz, yaw, w, d, used, corrs) && !(fpHit(city, px, pz, yaw, w, d) && ++fpHit.rej)) {
          const seed = (R() * 1e6) | 0, localShowa = isShowa, localCl = cl;
          const bb = placeRot(city, px, pz, yaw, w, d, 6.0, g => coastalHouse(g, rng(seed), city, localCl, localShowa));
          used.push(bb);
          count++;
        }
        x += w + 2.0;
      }
    }
  }
  city.stats.seasideHouses = count; city.stats.seasideFpRej = fpHit.rej;
}

export function seasidePost(city) {
  const R = rng(SALT_SEASIDE);
  city.pois = city.pois || [];
  const allUsed = city.usedRects = city.usedRects || [];
  // 海沿い（z >= 1980）に重なる占有矩形だけをローカルに保持して高速判定
  const used = allUsed.filter(r => r.z1 >= 1980);
  const corrs = buildCoastCorridors(city);

  const signs = {
    park: makeSign(city, [['みなせ海浜公園', 100, 34], ['SEASIDE PARK', 170, 22]], '#f4f2e8', '#1d6b3a'),
    hut: [
      makeSign(city, [['海の家 いそべ', 100, 36], ['かき氷・焼そば', 172, 24]], '#ffffff', '#1b5fa8'),
      makeSign(city, [['海の家 しおかぜ', 100, 34], ['浮き輪・休憩', 172, 24]], '#fff4d6', '#c03020')
    ],
    beachP: makeSign(city, [['磯辺海水浴場', 92, 36], ['駐車場 P', 170, 42]], '#1854a2', '#ffffff'),
    viewP: makeSign(city, [['みなせの海', 96, 42], ['展望駐車場', 170, 32]], '#f4f2e8', '#184b7a'),
    inns: [
      makeSign(city, [['民宿 しおさい', 104, 36], ['活魚料理・宿泊', 172, 24]], '#f7f1e0', '#1d3c6e'),
      makeSign(city, [['民宿 かもめ荘', 104, 36], ['海辺の宿', 172, 26]], '#1c3e66', '#ffe9b0'),
      makeSign(city, [['民宿 磯風', 104, 42], ['地魚のお宿', 172, 26]], '#f4efe2', '#6b3e1f'),
      makeSign(city, [['民宿 港屋', 104, 42], ['漁師の宿', 172, 26]], '#24486b', '#ffffff')
    ],
    diners: [
      makeSign(city, [['海鮮食堂 みなせ', 102, 34], ['地魚定食・刺身', 172, 24]], '#183e6e', '#ffffff'),
      makeSign(city, [['お食事処 磯辺', 102, 36], ['海鮮丼・天ぷら', 172, 24]], '#f8f0dc', '#8a2418'),
      makeSign(city, [['浜焼き 港亭', 102, 38], ['焼魚・貝焼き', 172, 24]], '#8a2018', '#ffe490')
    ],
    souv: makeSign(city, [['みなせ海産物土産', 102, 32], ['干物・わかめ', 172, 24]], '#fff4dc', '#1b5088')
  };

  buildSeasidePark(city, signs.park, R, used);
  buildIsobeBeach(city, signs, R, used);
  buildMinshukuDistrict(city, signs, R, used, corrs);
  buildSeasideHouses(city, used, corrs);
  for (const r of used) if (!allUsed.includes(r)) allUsed.push(r);
}
