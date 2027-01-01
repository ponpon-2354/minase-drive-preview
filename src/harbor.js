// 水瀬漁港（計画 3.5 / C3）：岸壁・防波堤（西・東）・灯台（夜間点滅）・漁船・魚市場・水産加工場・漁協・製氷工場
// 位置正本：bounds.js の HARBOR（x 1560〜1840, z 2700）。BW1/BW2 許可帯は未登録のため防波堤上は走行不可とし、岸壁縁には衝突壁を置く
import { L } from './textures.js?v=0.9.37';
import { rng } from './math.js?v=0.9.37';
import { HARBOR } from './bounds.js?v=0.9.37';
import { txt } from './props.js?v=0.9.37';
import { pickColor, pickFit } from './carmodels.js?v=0.9.37';
import { SEA_Y, HARBOR_QUAY_Z, HARBOR_X0, HARBOR_X1 } from './coast.js?v=0.9.37';

const SALT_HARBOR = 0x3C30;

function makeSign(city, lines, bg, fg) {
  if (!city.newDyn) return L.SG_FACTORY;
  return city.newDyn((ctx, S) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = fg; ctx.lineWidth = 6; ctx.strokeRect(8, 8, S - 16, S - 16);
    lines.forEach(l => txt(ctx, l[0], S / 2, l[1], l[2], fg, 'center', 228));
  }) ?? L.SG_FACTORY;
}

// 漁船（小型木造〜FRP漁船：船体・船首・操舵室・マスト・集魚灯・網）
function fishingBoat(g, x, z, yaw, len, beam, R) {
  const hullCols = [[0.92, 0.92, 0.90], [0.88, 0.90, 0.92], [0.95, 0.93, 0.88]];
  const stripeCols = [[0.14, 0.34, 0.62], [0.74, 0.20, 0.16], [0.16, 0.48, 0.34], [0.22, 0.28, 0.42]];
  const hc = hullCols[(R() * hullCols.length) | 0];
  const sc = stripeCols[(R() * stripeCols.length) | 0];
  const y0 = SEA_Y - 0.18, hH = 1.05, hw = beam * 0.5, hl = len * 0.5;

  g.s.setXf(x, y0, z, yaw);
  g.det.setXf(x, y0, z, yaw);
  // 船体本体＋カラー帯＋木製甲板
  g.s.box(-hw, 0, -hl, hw, hH, hl * 0.62, { c: hc });
  g.s.box(-hw - 0.03, hH * 0.62, -hl - 0.02, hw + 0.03, hH * 0.86, hl * 0.62, { c: sc });
  g.s.box(-hw + 0.18, hH - 0.12, -hl + 0.2, hw - 0.18, hH + 0.04, hl * 0.56, { c: [0.68, 0.58, 0.42] });
  // 船首（三角形の舳先）
  const bow = [0, hH + 0.22, hl + 1.1], bowB = [0, 0.05, hl + 0.4];
  const hnt = [0, hH * 0.5, hl * 0.5];
  g.s.tri([-hw, 0, hl * 0.62], [hw, 0, hl * 0.62], bowB, { c: hc }, [0, 0], [0, 0], [0, 0], hnt);
  g.s.tri([-hw, 0, hl * 0.62], bowB, bow, { c: hc }, [0, 0], [0, 0], [0, 0], hnt);
  g.s.tri([-hw, 0, hl * 0.62], bow, [-hw, hH, hl * 0.62], { c: hc }, [0, 0], [0, 0], [0, 0], hnt);
  g.s.tri([hw, 0, hl * 0.62], bow, bowB, { c: hc }, [0, 0], [0, 0], [0, 0], hnt);
  g.s.tri([hw, 0, hl * 0.62], [hw, hH, hl * 0.62], bow, { c: hc }, [0, 0], [0, 0], [0, 0], hnt);
  g.s.tri([-hw, hH, hl * 0.62], [hw, hH, hl * 0.62], bow, { c: [0.76, 0.72, 0.64] }, [0, 0], [0, 0], [0, 0], [0, 0, hl * 0.5]);
  // 操舵室（キャビン）＋窓＋屋根
  const cw = hw * 0.72, cz0 = -hl * 0.45, cz1 = hl * 0.15, ch = 1.65;
  g.s.box(-cw, hH, cz0, cw, hH + ch, cz1, { c: [0.95, 0.95, 0.93] });
  g.s.box(-cw - 0.02, hH + ch * 0.45, cz0 + 0.18, cw + 0.02, hH + ch * 0.85, cz1 + 0.02, { c: [0.16, 0.24, 0.30] });
  g.s.box(-cw - 0.15, hH + ch, cz0 - 0.2, cw + 0.15, hH + ch + 0.14, cz1 + 0.35, { c: sc });
  // マスト＋横棒＋集魚灯（夜点灯）
  const my = hH + ch + 0.14;
  g.det.cyl(0, my, cz0 + 0.6, 0.06, 2.8, 5, { c: [0.85, 0.85, 0.84] });
  g.det.beam([-hw * 0.9, my + 1.8, cz0 + 0.6], [hw * 0.9, my + 1.8, cz0 + 0.6], 0.04, { c: [0.85, 0.85, 0.84] });
  for (const lx of [-hw * 0.65, 0, hw * 0.65]) {
    g.det.cbox(lx, my + 1.65, cz0 + 0.6, 0.22, 0.22, 0.22, { c: [1.0, 0.96, 0.82], mat: 8 });
  }
  // 船尾の漁網・魚箱
  g.det.cbox(-hw * 0.35, hH + 0.32, -hl * 0.72, 0.85, 0.55, 0.95, { c: [0.22, 0.45, 0.72] });
  g.det.cbox(hw * 0.35, hH + 0.26, -hl * 0.75, 0.75, 0.42, 0.75, { c: [0.82, 0.72, 0.48] });
  g.s.clearXf();
  g.det.clearXf();
}

// 消波ブロック（テトラポッド風の積み重ね）
function tetrapodCluster(gb, x, z, count, R) {
  const col = [0.64, 0.65, 0.63];
  for (let i = 0; i < count; i++) {
    const px = x + (R() - 0.5) * 7.0;
    const pz = z + (R() - 0.5) * 5.0;
    const py = SEA_Y + 0.25 + R() * 1.1;
    const yaw = R() * Math.PI * 2;
    gb.setXf(px, py, pz, yaw);
    gb.cbox(0, 0, 0, 1.5, 0.75, 0.75, { c: col });
    gb.cbox(0, 0, 0, 0.75, 0.75, 1.5, { c: col });
    gb.cbox(0, 0.52, 0, 0.68, 1.15, 0.68, { c: col });
    gb.clearXf();
  }
}

// 防波堤の1区間（コンクリート天端＋外洋側パラペット＋捨石基礎＋消波ブロック）
function buildBreakwaterSeg(city, a, b, seaSign, R) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(dx, dz);
  const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
  const hw = 4.2;
  const seed = (R() * 1e6) | 0;
  city.add(mx, mz, g => {
    const Rl = rng(seed);
    g.s.setXf(mx, 0, mz, yaw);
    // 水面下の基礎＋本体コンクリート天端（y = 1.4）
    g.s.box(-hw - 1.2, SEA_Y - 1.3, -len * 0.5 - 1.2, hw + 1.2, SEA_Y + 0.35, len * 0.5 + 1.2, { c: [0.58, 0.59, 0.57] });
    g.s.box(-hw, SEA_Y + 0.2, -len * 0.5 - 0.5, hw, 1.4, len * 0.5 + 0.5, { c: [0.76, 0.76, 0.74] });
    // 外洋側の胸壁（パラペット：高さ 2.5m）
    const px0 = seaSign > 0 ? hw - 1.2 : -hw;
    const px1 = seaSign > 0 ? hw : -hw + 1.2;
    g.s.box(px0, 1.4, -len * 0.5 - 0.4, px1, 2.5, len * 0.5 + 0.4, { c: [0.82, 0.82, 0.80] });
    g.s.clearXf();
    // 外洋側沿いのテトラポッド群
    const nx = dz / len * seaSign, nz = -dx / len * seaSign;
    for (let t = 8; t < len - 4; t += 15) {
      const tx = a[0] + dx * (t / len) + nx * (hw + 2.6);
      const tz = a[1] + dz * (t / len) + nz * (hw + 2.6);
      tetrapodCluster(g.det, tx, tz, 3, Rl);
    }
  });
}

// 灯台（東防波堤先端 (1740, 2745)、白、高さ 14m、夜は点滅）
function buildLighthouse(city, x, z) {
  const yBase = 1.4, H = 14.0;
  city.mm.blds.push({ x0: x - 3.5, x1: x + 3.5, z0: z - 3.5, z1: z + 3.5, h: yBase + H });
  city.addBox(x - 3.0, z - 3.0, x + 3.0, z + 3.0);
  city.add(x, z, g => {
    // コンクリート基壇
    g.s.cyl(x, SEA_Y - 1.0, z, 4.6, yBase - SEA_Y + 1.2, 12, { c: [0.74, 0.74, 0.72] });
    // 白い塔身（下段・上段＋赤いアクセント帯）
    g.s.cyl(x, yBase, z, 2.35, 6.2, 12, { c: [0.95, 0.95, 0.93] });
    g.s.cyl(x, yBase + 6.2, z, 2.05, 5.2, 12, { c: [0.95, 0.95, 0.93] });
    g.s.cyl(x, yBase + 9.2, z, 2.12, 1.0, 12, { c: [0.80, 0.18, 0.14] });
    // 入口ドア
    g.det.cbox(x, yBase + 1.1, z - 2.35, 0.95, 2.1, 0.18, { c: [0.22, 0.30, 0.42] });
    // 展望ギャラリー（張り出し＋手すり）
    const yGal = yBase + 11.4;
    g.s.cyl(x, yGal, z, 2.65, 0.35, 12, { c: [0.86, 0.86, 0.84] });
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      g.det.cyl(x + Math.cos(a) * 2.5, yGal + 0.35, z + Math.sin(a) * 2.5, 0.04, 1.0, 4, { c: [0.35, 0.38, 0.40] });
    }
    // 灯室（ガラス＋夜間常時ほのかに光る芯。強い点滅光は city.beacons で main.js が毎フレーム描画）
    const yLan = yGal + 0.35;
    g.s.cyl(x, yLan, z, 1.45, 1.65, 10, { c: [0.72, 0.78, 0.84] });
    g.s.cyl(x, yLan + 0.25, z, 1.05, 1.15, 10, { c: [0.65, 0.60, 0.38], mat: 8 });
    // ドーム屋根＋避雷針
    g.s.cyl(x, yLan + 1.65, z, 1.68, 0.35, 10, { c: [0.82, 0.20, 0.16] });
    g.s.cyl(x, yLan + 2.0, z, 1.05, 0.45, 10, { c: [0.82, 0.20, 0.16] });
    g.det.cyl(x, yLan + 2.45, z, 0.04, 1.3, 4, { c: [0.55, 0.56, 0.58] });
    // 夜間の控えめな光輪（常時点灯ベース）
    g.glow.flat(x - 10, z - 10, x + 10, z + 10, yBase + 0.2, { c: [1.0, 0.94, 0.65], mat: 5, lay: L.GLOW });
  });

  // 夜間点滅ビーコンを登録（周期 3.0 秒・点灯 0.85 秒の閃光白灯＋西防波堤先端の赤灯）
  city.beacons = city.beacons || [];
  city.beacons.push({ x, y: yBase + 12.6, z, period: 3.0, on: 0.85, phase: 0.0, col: [1.0, 0.96, 0.68], r: 1.45 });
  city.pois.push({ t: 'view', x, z, name: '水瀬灯台' });
}

// 魚市場（荷さばき所：大屋根・シャッター・荷役ドック・魚箱・冷凍トラック・フォークリフト）
function buildFishMarket(city, signLay, R) {
  const x0 = 1618, x1 = 1756, z0 = 2414, z1 = 2462, H = 6.2;
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  city.addBox(x0, z0, x1, z1);
  city.mm.blds.push({ x0, x1, z0, z1, h: H + 2.8 });
  city.add(cx, cz, g => {
    // 本体倉庫（金属サイディング＋切妻大屋根）
    g.s.box(x0, 0, z0, x1, H, z1, { c: [0.88, 0.90, 0.91], side: { lay: L.METAL, tw: 6, th: 6.2 }, top: { lay: L.ROOF, tw: 8 } });
    g.s.gable(x0, z0, x1, z1, H, 2.8, { c: [0.28, 0.42, 0.54], lay: L.METAL, tw: 3, gc: [0.84, 0.86, 0.88] }, 1.2);
    // 海側・陸側の荷さばき大庇＋シャッター列
    g.s.box(x0 - 1.5, 4.4, z1, x1 + 1.5, 4.75, z1 + 5.5, { c: [0.44, 0.52, 0.58] });
    g.s.box(x0 - 1.5, 4.4, z0 - 4.0, x1 + 1.5, 4.75, z0, { c: [0.44, 0.52, 0.58] });
    for (let x = x0 + 6; x < x1 - 8; x += 14) {
      g.det.box(x, 0, z1 - 0.08, x + 9.5, 3.9, z1 + 0.08, { c: [0.70, 0.73, 0.76], lay: L.SHUTTER });
      g.det.box(x, 0, z0 - 0.08, x + 9.5, 3.9, z0 + 0.08, { c: [0.70, 0.73, 0.76], lay: L.SHUTTER });
      // 庇の支柱と夜間作業灯
      g.det.cyl(x, 0, z1 + 5.0, 0.12, 4.4, 6, { c: [0.55, 0.58, 0.60] });
      g.det.cbox(x + 4.7, 4.3, z1 + 3.0, 0.9, 0.14, 0.35, { c: [1.0, 0.96, 0.86], mat: 8 });
      g.glow.flat(x - 3, z1 - 1, x + 12, z1 + 11, 0.06, { c: [1.0, 0.95, 0.82], mat: 5, lay: L.GLOW });
    }
    // 看板（陸側 CR3 向き・海側岸壁向きの両面）
    g.s.panel(x0 + 36, z0 - 0.08, x0 + 96, z0 - 0.08, 4.7, 6.2, 0.06, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
    g.s.panel(x0 + 36, z1 + 0.08, x0 + 96, z1 + 0.08, 4.7, 6.2, 0.06, [0, 0, 1], { c: [1, 1, 1], mat: 16, lay: signLay });
    // 発泡スチロール箱・木箱の山（岸壁側荷さばき帯）
    for (let k = 0; k < 14; k++) {
      const bx = x0 + 10 + k * 9.0, bz = z1 + 8.5 + (k % 3) * 1.8;
      const whiteBox = k % 2 === 0;
      const col = whiteBox ? [0.94, 0.95, 0.96] : [0.22, 0.46, 0.76];
      g.det.cbox(bx, 0.28, bz, 1.3, 0.52, 0.9, { c: col });
      g.det.cbox(bx + 0.1, 0.78, bz, 1.25, 0.48, 0.88, { c: whiteBox ? [0.92, 0.94, 0.96] : [0.76, 0.62, 0.40] });
      if (k % 3 === 0) g.det.cbox(bx + 1.4, 0.26, bz + 0.3, 1.1, 0.50, 0.85, { c: [0.95, 0.95, 0.96] });
    }
  });

  // 荷さばき前の冷蔵トラック・軽トラ数台
  for (let k = 0; k < 4; k++) {
    const tx = 1586 + k * 48 + (k > 1 ? 40 : 0);
    const tz = k % 2 === 0 ? 2478 : 2442;
    const yaw = k % 2 === 0 ? Math.PI * 0.5 : 0;
    const m = pickFit(R, 'com', 8.0, 2.5);
    if (!m) continue;
    const c = pickColor(m, R);
    city.addCarBox(tx, tz, yaw, m);
    city.add(tx, tz, g => city.bakeCar(g.det, m, c, tx, tz, yaw));
  }
  // 岸壁で動くフォークリフト 1 台
  (city.forklifts = city.forklifts || []).push({ x: 1690, z: 2483, ax: 1, az: 0, amp: 14, ph: 0.7, yaw: Math.PI * 0.5 });
  city.pois.push({ t: 'shop', x: cx, z: cz, name: '水瀬漁港 魚市場' });
}

// 水産加工場（倉庫型＋室外機列＋任意で干物棚）
function buildProcessingPlant(city, x0, z0, x1, z1, H, signLay, opts, R) {
  const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
  city.addBox(x0, z0, x1, z1);
  city.mm.blds.push({ x0, x1, z0, z1, h: H + 1.8 });
  city.add(cx, cz, g => {
    g.s.box(x0, 0, z0, x1, H, z1, { c: opts.wall, side: { lay: L.METAL, tw: 6, th: H }, top: { lay: L.ROOF, tw: 6 } });
    g.s.gable(x0, z0, x1, z1, H, 1.8, { c: opts.roof, lay: L.METAL, tw: 3, gc: opts.wall }, 0.6);
    // シャッター・庇
    const sw = Math.min(18, (x1 - x0) * 0.35);
    g.det.box(cx - sw * 0.5, 0, z0 - 0.06, cx + sw * 0.5, 3.6, z0 + 0.06, { c: [0.68, 0.70, 0.72], lay: L.SHUTTER });
    g.s.box(cx - sw * 0.55, 3.8, z0 - 2.6, cx + sw * 0.55, 4.05, z0, { c: [0.48, 0.52, 0.56] });
    // 看板
    if (signLay != null) {
      const bw = Math.min(26, (x1 - x0) * 0.5);
      g.s.panel(cx - bw * 0.5, z0 - 0.08, cx + bw * 0.5, z0 - 0.08, H - 1.6, H - 0.2, 0.06, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: signLay }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
    }
    // 冷凍機の室外機列（建物側面）
    for (let z = z0 + 6; z < z1 - 6; z += 5.5) {
      g.det.cbox(x1 + 0.9, 0.85, z, 1.3, 1.5, 2.2, { c: [0.80, 0.82, 0.83] });
      g.det.cbox(x1 + 1.56, 0.95, z, 0.06, 0.9, 0.9, { c: [0.22, 0.24, 0.26] });
    }
    // 干物の網棚（計画 3.5 ☆）
    if (opts.drying) {
      for (let k = 0; k < 4; k++) {
        const dx0 = x0 + 6 + k * 14, dz0 = z1 + 5;
        for (const px of [dx0, dx0 + 8]) for (const pz of [dz0, dz0 + 3]) {
          g.det.cyl(px, 0, pz, 0.05, 1.05, 4, { c: [0.48, 0.36, 0.24] });
        }
        g.det.box(dx0, 0.98, dz0, dx0 + 8, 1.06, dz0 + 3, { c: [0.32, 0.44, 0.58] });
      }
    }
  });
  // 配送トラック
  const m = pickFit(R, 'com', 6.8, 2.3);
  if (m && opts.truckPos) {
    const [tx, tz, yaw] = opts.truckPos;
    city.addCarBox(tx, tz, yaw, m);
    city.add(tx, tz, g => city.bakeCar(g.det, m, pickColor(m, R), tx, tz, yaw));
  }
}

export function harborPost(city) {
  const R = rng(SALT_HARBOR);
  city.pois = city.pois || [];
  city.usedRects = city.usedRects || [];
  // 漁港用地と港内水域を占有登録（seaside.js の住宅が重ならないように）
  city.usedRects.push(
    { x0: 1455, x1: 1958, z0: 2394, z1: 2765 },
    { x0: 1372, x1: 1448, z0: 2328, z1: 2396 }
  );

  // ---- 1. 漁港用地コンクリート舗装（z 2396..2498）＋岸壁・係船柱・衝突壁 ----
  const ax0 = 1460, ax1 = 1950, az0 = 2398, az1 = HARBOR_QUAY_Z;
  city.mm.lots.push({ x0: ax0, x1: ax1, z0: az0, z1: az1 });
  // 岸壁の衝突壁（港内水域 z > 2498 へ落ちない・防波堤付け根へ抜けないようにする）
  city.addWall(HARBOR_X0, HARBOR_QUAY_Z - 0.4, HARBOR_X1, HARBOR_QUAY_Z - 0.4, -2, 2.2);
  city.addWall(HARBOR_X0 + 0.4, HARBOR_QUAY_Z, HARBOR_X0 + 0.4, 2655, -2, 2.2);
  city.addWall(HARBOR_X1 - 0.4, HARBOR_QUAY_Z, HARBOR_X1 - 0.4, 2655, -2, 2.2);
  // 東西防波堤付け根の立入防止柵（BW 未登録のため防波堤上は走行不可）
  city.addWall(HARBOR_X0 - 6, 2648, HARBOR_X0 + 6, 2648, -2, 2.2);
  city.addWall(HARBOR_X1 - 6, 2648, HARBOR_X1 + 6, 2648, -2, 2.2);

  // 漁港コンクリート舗装（チャンクに分割して配置。道路路面 y=0 よりわずかに下げて干渉回避）
  for (let x = ax0; x < ax1; x += 120) {
    const xb = Math.min(ax1, x + 120);
    city.add((x + xb) * 0.5, (az0 + az1) * 0.5, g => {
      g.s.flat(x, az0, xb, az1, -0.006, { c: [0.80, 0.80, 0.78], lay: L.ROOF }, 10);
    });
  }

  // 主岸壁（z = 2498, 長さ 284m）＋係船柱・車止め・防舷材
  for (let x = HARBOR_X0; x < HARBOR_X1; x += 71) {
    const xb = Math.min(HARBOR_X1, x + 71), xm = (x + xb) * 0.5;
    city.add(xm, HARBOR_QUAY_Z, g => {
      g.s.box(x, SEA_Y - 1.2, HARBOR_QUAY_Z - 1.6, xb, 0.05, HARBOR_QUAY_Z + 0.6, { c: [0.68, 0.68, 0.66] });
      g.s.box(x, 0.05, HARBOR_QUAY_Z - 0.55, xb, 0.28, HARBOR_QUAY_Z + 0.45, { c: [0.86, 0.82, 0.24] }); // 黄色の車止め縁石
      for (let bx = x + 9; bx < xb - 4; bx += 18) {
        g.det.cyl(bx, 0.28, HARBOR_QUAY_Z - 0.05, 0.22, 0.45, 8, { c: [0.22, 0.24, 0.26] }); // 係船柱（ボラード）
        g.det.cyl(bx, 0.68, HARBOR_QUAY_Z - 0.05, 0.30, 0.12, 8, { c: [0.22, 0.24, 0.26] });
        g.det.box(bx - 0.35, SEA_Y + 0.1, HARBOR_QUAY_Z + 0.55, bx + 0.35, 0.0, HARBOR_QUAY_Z + 0.9, { c: [0.16, 0.16, 0.18] }); // ゴム防舷材
      }
      // 岸壁の夜間照明ポール
      g.det.cyl(xm, 0.05, HARBOR_QUAY_Z - 1.2, 0.10, 7.5, 6, { c: [0.60, 0.62, 0.64] });
      g.det.cbox(xm, 7.55, HARBOR_QUAY_Z - 0.7, 0.75, 0.2, 0.4, { c: [1.0, 0.96, 0.86], mat: 8 });
      g.glow.flat(xm - 10, HARBOR_QUAY_Z - 10, xm + 10, HARBOR_QUAY_Z + 4, 0.06, { c: [1.0, 0.94, 0.82], mat: 5, lay: L.GLOW });
    });
  }

  // 西側・東側の護岸突堤（z = 2498..2655、砂浜と港内水域の仕切り）
  for (const [qx, sgn] of [[HARBOR_X0, -1], [HARBOR_X1, 1]]) {
    for (let z = HARBOR_QUAY_Z; z < 2655; z += 52) {
      const zb = Math.min(2655, z + 52);
      city.add(qx, (z + zb) * 0.5, g => {
        g.s.box(qx - 2.6, SEA_Y - 1.2, z, qx + 2.6, 0.55, zb, { c: [0.72, 0.72, 0.70] });
        g.s.box(qx + sgn * 1.4 - 0.5, 0.55, z, qx + sgn * 1.4 + 0.5, 1.25, zb, { c: [0.78, 0.78, 0.76] });
      });
    }
    // 突堤入口の車止めゲート（防波堤は立入不可の目印）
    city.add(qx, 2648, g => {
      g.det.box(qx - 2.4, 0.55, 2647.8, qx + 2.4, 1.35, 2648.2, { c: [0.92, 0.74, 0.14] });
    });
  }

  // ---- 2. 防波堤（西・東の 2 本：港口幅 40m）＋灯台 ----
  // 西：(1558,2650)→(1650,2730)→(1700,2740)、東：(1842,2650)→(1760,2730)→(1740,2740)
  buildBreakwaterSeg(city, [HARBOR_X0, 2650], [1650, 2730], -1, R);
  buildBreakwaterSeg(city, [1650, 2730], [1700, 2740], -1, R);
  buildBreakwaterSeg(city, [HARBOR_X1, 2650], [1760, 2730], 1, R);
  buildBreakwaterSeg(city, [1760, 2730], [1740, 2740], 1, R);

  // 西防波堤先端の赤灯標（港口の対になる航路標識）
  city.add(1700, 2740, g => {
    g.s.cyl(1700, 1.4, 2740, 0.75, 5.2, 8, { c: [0.84, 0.20, 0.16] });
    g.s.cyl(1700, 6.6, 2740, 0.50, 0.85, 8, { c: [0.95, 0.22, 0.16], mat: 8 });
  });
  city.beacons = city.beacons || [];
  city.beacons.push({ x: 1700, y: 7.1, z: 2740, period: 3.0, on: 0.7, phase: 1.5, col: [1.0, 0.22, 0.16], r: 0.85 });

  // 東防波堤先端の白灯台（高さ 14m、夜点滅）
  buildLighthouse(city, 1740, 2745);

  // ---- 3. 漁船 10 隻（主岸壁沿い 8 隻＋西突堤沿い 2 隻） ----
  const boats = [
    [1584, 2507, Math.PI * 0.5, 11.5, 3.2],
    [1614, 2508, Math.PI * 0.48, 12.2, 3.4],
    [1648, 2507, -Math.PI * 0.5, 10.6, 3.0],
    [1682, 2509, Math.PI * 0.5, 13.0, 3.5],
    [1718, 2507, -Math.PI * 0.48, 11.2, 3.1],
    [1752, 2508, Math.PI * 0.5, 12.6, 3.4],
    [1786, 2507, -Math.PI * 0.5, 10.8, 3.0],
    [1818, 2508, Math.PI * 0.5, 11.8, 3.2],
    [1569, 2548, 0.04, 11.0, 3.1],
    [1569, 2588, Math.PI - 0.05, 12.0, 3.3]
  ];
  for (const [bx, bz, yaw, len, beam] of boats) {
    const seed = (R() * 1e6) | 0;
    city.add(bx, bz, g => fishingBoat(g, bx, bz, yaw, len, beam, rng(seed)));
  }

  // ---- 4. 魚市場・水産加工場（3棟）・漁協事務所・製氷工場 ----
  const sgMarket = makeSign(city, [['水瀬漁港', 84, 42], ['魚 市 場', 168, 56]], '#133a6b', '#ffffff');
  const sgProc1 = makeSign(city, [['みなせ水産加工', 102, 36], ['MINASE SEAFOOD', 170, 22]], '#ffffff', '#1b4f8c');
  const sgProc2 = makeSign(city, [['港町冷凍水産', 104, 38], ['製氷・冷凍', 170, 26]], '#1f4e78', '#ffe88a');
  const sgCoop = makeSign(city, [['水瀬漁業協同組合', 110, 32], ['JF みなせ', 172, 28]], '#f4f2ea', '#12467a');

  buildFishMarket(city, sgMarket, R);

  // 水産加工場 3 棟（計画 3.5）
  buildProcessingPlant(city, 1470, 2416, 1554, 2476, 7.2, sgProc1, {
    wall: [0.86, 0.88, 0.89], roof: [0.24, 0.36, 0.48], truckPos: [1512, 2486, Math.PI * 0.5]
  }, R);
  buildProcessingPlant(city, 1862, 2414, 1945, 2466, 6.8, sgProc2, {
    wall: [0.84, 0.85, 0.82], roof: [0.46, 0.27, 0.22], drying: true, truckPos: [1906, 2406, 0]
  }, R);
  buildProcessingPlant(city, 1380, 2336, 1440, 2384, 6.2, sgProc1, {
    wall: [0.82, 0.84, 0.82], roof: [0.26, 0.40, 0.34], truckPos: [1410, 2392, Math.PI * 0.5]
  }, R);

  // 漁協事務所（2階建て：x 1566..1606, z 2408..2426）
  {
    const x0 = 1566, x1 = 1606, z0 = 2408, z1 = 2426, H = 6.6;
    city.addBox(x0, z0, x1, z1);
    city.mm.blds.push({ x0, x1, z0, z1, h: H });
    city.add((x0 + x1) * 0.5, (z0 + z1) * 0.5, g => {
      g.s.box(x0, 0, z0, x1, H, z1, { c: [0.90, 0.89, 0.85], mat: 3, side: { lay: L.OFFICE2, tw: 10, th: 6.6 }, top: { lay: L.ROOF, tw: 6 } });
      g.s.box(x0 - 0.25, H, z0 - 0.25, x1 + 0.25, H + 0.35, z1 + 0.25, { c: [0.55, 0.56, 0.55] });
      g.s.panel(x0 + 8, z0 - 0.08, x1 - 8, z0 - 0.08, 4.6, 6.2, 0.06, [0, 0, -1], { c: [1, 1, 1], mat: 16, lay: sgCoop }, [[1, 1], [0, 1], [0, 0], [1, 0]]);
    });
  }

  // 製氷工場（x 1860..1904, z 2476..2495：煙突・冷却塔つきの箱）
  {
    const x0 = 1860, x1 = 1904, z0 = 2476, z1 = 2495, H = 8.8;
    city.addBox(x0, z0, x1, z1);
    city.mm.blds.push({ x0, x1, z0, z1, h: H + 3 });
    city.add((x0 + x1) * 0.5, (z0 + z1) * 0.5, g => {
      g.s.box(x0, 0, z0, x1, H, z1, { c: [0.80, 0.85, 0.88], side: { lay: L.METAL, tw: 6, th: 8.8 }, top: { lay: L.ROOF, tw: 6 } });
      g.det.cyl(x0 + 8, H, z0 + 6, 0.55, 5.2, 8, { c: [0.68, 0.70, 0.72] }); // 煙突
      g.det.cbox(x1 - 10, H + 1.4, (z0 + z1) * 0.5, 5.0, 2.8, 4.2, { c: [0.72, 0.76, 0.78] }); // 冷却塔
    });
  }

  city.pois.push({ t: 'port', x: (HARBOR.x0 + HARBOR.x1) * 0.5, z: HARBOR_QUAY_Z - 12, name: '水瀬漁港' });
  city.stats.harborBoats = boats.length;
}
