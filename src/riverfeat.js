// 水瀬川下流の景観・施設（R3：みなせ中州・河川敷少年野球場・下流堤防の桜並木・水瀬展望台・水門）
// 設計書：CITY_EXPANSION_PLAN.md 3.3
import { L } from './textures.js?v=0.9.36';
import { rng } from './math.js?v=0.9.36';
import { EAST_BRIDGE_X } from './bounds.js?v=0.9.36';
import { cherry } from './extras.js?v=0.9.36';

// 低い柳の木（中州用）
function willow(gb, x, y, z, R) {
  const s = 0.75 + R() * 0.45;
  gb.cyl(x, y, z, 0.14 * s, 2.2 * s, 5, { c: [0.36, 0.3, 0.24] }, false);
  const c = [0.46 + R() * 0.08, 0.64 + R() * 0.08, 0.36];
  gb.cbox(x, y + 2.7 * s, z, 3.2 * s, 1.5 * s, 3.2 * s, { c, lay: L.TREE });
  gb.cbox(x + 0.6 * s, y + 1.9 * s, z - 0.5 * s, 2.2 * s, 1.6 * s, 2.2 * s, { c, lay: L.TREE });
}

// 芦（中州の縁の草むら）
function reedClump(gb, x, y, z, R) {
  const h = 1.1 + R() * 0.7, w = 0.65 + R() * 0.35;
  const c = [0.58 + R() * 0.1, 0.62 + R() * 0.08, 0.34];
  gb.tri([x - w, y, z], [x + w, y, z], [x + (R() - 0.5) * 0.3, y + h, z + 0.1], { c }, [0, 0], [0, 0], [0, 0], null);
  gb.tri([x, y, z - w], [x, y, z + w], [x + 0.1, y + h, z + (R() - 0.5) * 0.3], { c }, [0, 0], [0, 0], [0, 0], null);
}

// みなせ中州（x 2640..3020、長さ約380m、幅約44m。水中に浮かぶ砂州＋芦原＋柳）
function buildNakasu(city, { riverProfileEW }) {
  const x0 = 2640, x1 = 3020, N = 16, yW = -1.9, yTop = -1.15;
  const R = rng(0x2B02 + 101);
  const st = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = x0 + (x1 - x0) * t;
    const p = riverProfileEW(x);
    const shape = Math.sin(t * Math.PI);
    const hw = 22 * Math.pow(shape, 0.75); // 両端が細く尖る紡錘形
    const hwSand = hw + 3.5 * Math.pow(shape, 0.5);
    st.push({ x, cz: p.cz - 2, hw, hwSand });
  }
  // 中州本体（遠景からも見えるよう city.global へ。軽量：16セグメント）
  const G = city.global;
  const sandO = { c: [0.76, 0.72, 0.56], lay: L.FIELD };
  const topO = { c: [0.56, 0.68, 0.38], lay: L.GRASS };
  for (let i = 0; i < N; i++) {
    const a = st[i], b = st[i + 1];
    // 砂州の縁（水面から盛り上がる）
    G.quadN([a.x, yW, a.cz - a.hwSand], [b.x, yW, b.cz - b.hwSand], [b.x, yTop, b.cz - b.hw], [a.x, yTop, a.cz - a.hw], [0, 1, -0.25], sandO);
    G.quadN([a.x, yTop, a.cz + a.hw], [b.x, yTop, b.cz + b.hw], [b.x, yW, b.cz + b.hwSand], [a.x, yW, a.cz + a.hwSand], [0, 1, 0.25], sandO);
    // 頂面（草地）
    G.quadN([a.x, yTop, a.cz - a.hw], [b.x, yTop, b.cz - b.hw], [b.x, yTop, b.cz + b.hw], [a.x, yTop, a.cz + a.hw], [0, 1, 0], topO,
      [[a.x / 16, (a.cz - a.hw) / 16], [b.x / 16, (b.cz - b.hw) / 16], [b.x / 16, (b.cz + b.hw) / 16], [a.x / 16, (a.cz + a.hw) / 16]]);
  }
  // 柳と芦（チャンク細部レイヤーへ）
  const willows = [], reeds = [];
  for (let i = 2; i <= N - 2; i++) {
    const s = st[i];
    if (s.hw > 10 && R() < 0.85) willows.push([s.x + (R() - 0.5) * 14, s.cz + (R() - 0.5) * s.hw * 1.1, R() * 1e6 | 0]);
    for (let k = 0; k < 5; k++) {
      const sg = k % 2 ? 1 : -1;
      reeds.push([s.x + (R() - 0.5) * 22, s.cz + sg * (s.hw * (0.65 + R() * 0.35)), R() * 1e6 | 0]);
    }
  }
  for (const [x, z, seed] of willows) city.add(x, z, g => willow(g.det, x, yTop, z, rng(seed)));
  for (const [x, z, seed] of reeds) city.add(x, z, g => reedClump(g.det, x, yTop, z, rng(seed)));
}

// 河川敷少年野球場（北高水敷：中心 (2800, 474)、約 58m 角、高水敷高さ y=-1.08）
function buildBaseballField(city, { riverProfileEW, riverCrossSection }) {
  const cx = 2800, p = riverProfileEW(cx), cs = riverCrossSection(p.hw, p.twN, -1.9);
  const cz = p.cz - (cs.d1 + cs.d2) * 0.5; // 北高水敷のちょうど中央（約 475）
  const y = cs.yT + 0.02;
  const hw = 28, hd = 26;
  const hx = cx - 18, hz = cz + 14; // ホームベース（南西隅）
  const base = 18; // 塁間（少年野球サイズ）
  city.add(cx, cz, g => {
    // 外野芝生＋内野の土
    g.d1.flat(cx - hw, cz - hd, cx + hw, cz + hd, y, { c: [0.58, 0.78, 0.44], lay: L.GRASS }, 10);
    g.d1.flat(hx - 4, hz - base - 6, hx + base + 6, hz + 4, y + 0.015, { c: [0.78, 0.64, 0.46], lay: L.FIELD }, 6);
    // マウンド
    g.s.cyl(hx + base * 0.5, y, hz - base * 0.5, 2.2, 0.16, 10, { c: [0.74, 0.59, 0.42], lay: L.FIELD });
    // ファウルラインとベースライン（白線）
    const W = { c: [0.95, 0.95, 0.93] };
    g.d2.flat(hx, hz - 0.12, hx + 44, hz + 0.12, y + 0.03, W); // 一塁側ファウルライン
    g.d2.flat(hx - 0.12, hz - 40, hx + 0.12, hz, y + 0.03, W); // 三塁側ファウルライン
    g.d2.flat(hx + base - 0.1, hz - base, hx + base + 0.1, hz, y + 0.03, W);
    g.d2.flat(hx, hz - base - 0.1, hx + base, hz - base + 0.1, y + 0.03, W);
    // 4つのベース（白）
    for (const [bx, bz] of [[hx, hz], [hx + base, hz], [hx + base, hz - base], [hx, hz - base]]) {
      g.d2.flat(bx - 0.4, bz - 0.4, bx + 0.4, bz + 0.4, y + 0.04, W);
    }
    // バックネット（ホーム後方：支柱＋枠＋フェンス面）
    const postO = { c: [0.35, 0.42, 0.38] }, meshO = { c: [0.22, 0.32, 0.26] };
    const netPts = [[hx - 4, hz + 3.5], [hx - 3.5, hz - 4], [hx + 4, hz + 3.5]];
    for (const [px, pz] of netPts) g.det.cyl(px, y, pz, 0.08, 4.8, 6, postO);
    g.det.beam([hx - 4, y + 4.8, hz + 3.5], [hx - 3.5, y + 4.8, hz - 4], 0.06, postO);
    g.det.beam([hx - 4, y + 4.8, hz + 3.5], [hx + 4, y + 4.8, hz + 3.5], 0.06, postO);
    g.det.quadN([hx - 4, y + 0.2, hz + 3.5], [hx - 3.5, y + 0.2, hz - 4], [hx - 3.5, y + 4.6, hz - 4], [hx - 4, y + 4.6, hz + 3.5], [1, 0, 0], meshO);
    g.det.quadN([hx - 4, y + 0.2, hz + 3.5], [hx + 4, y + 0.2, hz + 3.5], [hx + 4, y + 4.6, hz + 3.5], [hx - 4, y + 4.6, hz + 3.5], [0, 0, -1], meshO);
    // ベンチ（一塁側・三塁側ダグアウト）
    for (const [bx, bz, dx, dz] of [[hx + 8, hz + 4.5, 5.0, 1.4], [hx - 5.5, hz - 12, 1.4, 5.0]]) {
      g.s.box(bx, y, bz, bx + dx, y + 2.3, bz + dz, { c: [0.55, 0.58, 0.6] });
      g.s.box(bx - 0.2, y + 2.3, bz - 0.2, bx + dx + 0.2, y + 2.48, bz + dz + 0.2, { c: [0.35, 0.48, 0.56] });
    }
  });
  (city.pois = city.pois || []).push({ t: 'park', x: cx, z: cz, name: '河川敷少年野球場' });
}

// 下流堤防の桜並木・水瀬展望台（NL2 東端）・水門（計画 3.3）
function buildLeveeExtras(city, { leveeZ }) {
  // 桜並木：北堤防（NL1/NL2 が堤防天端に乗る x 2320..3210 の北側）と南堤防（SD1b/SD2a の南側）
  for (let x = 2320; x <= 3210; x += 22) {
    if (Math.abs(x - EAST_BRIDGE_X) < 28) continue;
    const zn = leveeZ(-1, x) - 5.2;
    const Rn = rng(x * 13 + 7);
    city.addBox(x - 0.3, zn - 0.3, x + 0.3, zn + 0.3, 'p');
    city.add(x, zn, g => cherry(g.det, x, zn, Rn, 0.95));
    if (x >= 2480 && x <= 3140) {
      const zs = leveeZ(1, x) + 5.2;
      const Rs = rng(x * 17 + 11);
      city.addBox(x - 0.3, zs - 0.3, x + 0.3, zs + 0.3, 'p');
      city.add(x, zs, g => cherry(g.det, x, zs, Rs, 0.95));
    }
  }
  // 水瀬展望台（NL2 行き止まり 3260, leveeZ(-1,3260)-9 のすぐ南東・川を見下ろす位置）
  const vx = 3272, vz = leveeZ(-1, 3260) - 4;
  city.add(vx, vz, g => {
    g.d1.flat(vx - 4, vz - 3, vx + 4, vz + 3, 0.02, { c: [0.82, 0.8, 0.74], lay: L.SIDEWALK }, 2);
    g.s.box(vx - 1.2, 0.4, vz - 0.3, vx + 1.2, 0.48, vz + 0.3, { c: [0.58, 0.42, 0.28] });
    for (const dx of [-1.0, 1.0]) g.s.box(vx + dx - 0.08, 0, vz - 0.25, vx + dx + 0.08, 0.4, vz + 0.25, { c: [0.38, 0.38, 0.38] });
    g.det.cyl(vx + 2.4, 0, vz + 1.5, 0.05, 1.5, 6, { c: [0.45, 0.45, 0.45] });
    g.det.cbox(vx + 2.4, 1.4, vz + 1.5, 1.2, 0.6, 0.08, { c: [0.88, 0.86, 0.8] });
  });
  (city.pois = city.pois || []).push({ t: 'view', x: vx, z: vz, name: '水瀬展望台' });
  // 水門・排水樋管（南堤防の川側斜面にコンクリートのゲート）
  for (const sx of [2420, 3000]) {
    const sz = leveeZ(1, sx) - 5.5;
    city.add(sx, sz, g => {
      g.s.box(sx - 2.2, -1.2, sz - 1.2, sx + 2.2, 1.8, sz + 1.2, { c: [0.68, 0.68, 0.66] });
      g.s.box(sx - 1.2, -1.1, sz - 1.25, sx + 1.2, 0.9, sz - 1.15, { c: [0.22, 0.36, 0.46] });
      g.det.cbox(sx, 2.2, sz, 1.0, 0.7, 0.7, { c: [0.35, 0.42, 0.48] });
    });
  }
}

export function buildRiverFeatures(city, helpers) {
  buildNakasu(city, helpers);
  buildBaseballField(city, helpers);
  buildLeveeExtras(city, helpers);
}
