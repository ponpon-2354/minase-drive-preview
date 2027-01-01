// 架空都市「水瀬市」：道路ネットワーク・信号・街区・建物・駐車場・チャンク管理
// v0.2：約4km四方（x,z = -2000〜2000）。中心市街地（1km四方）＋郊外・工業団地・ロードサイド・河川・田園・山間部
import { GB, hex } from './geo.js?v=0.9.43';
import { L, plateUV, PLATES } from './textures.js?v=0.9.43';
import { rng, clamp } from './math.js?v=0.9.43';
import { buildHull, bakeHull, pickModel, pickColor, MODELS, plateClass, pickPassenger, pickCommercial, isCommercial, pickFit } from './carmodels.js?v=0.9.43';
import { drawSchool, gymVents, CURVES, curvePts, inNewDistrict } from './districts.js?v=0.9.43';
import { registerRiverRoads } from './roads_river.js?v=0.9.43';
import { registerCoastRoads } from './roads_coast.js?v=0.9.43';
import { registerInakaRoads } from './roads_inaka.js?v=0.9.43';
import { inAllowedRects, inEastRiver } from './bounds.js?v=0.9.43';
import { buildWorld } from './world.js?v=0.9.43';
import { PAL_WALL, PAL_HOUSE, PAL_ROOF, pickWallRoof, pickApt } from './palette.js?v=0.9.43';
import { cutParcels, parcelSeed, PARCEL_SALT } from './parcels.js?v=0.9.43';
import { maxFloors, floorHeight, landmarkAt, officeLayout } from './skyline.js?v=0.9.43';
import { installProps, midCrosswalks, layoutSigns, layoutRoadPaint } from './props.js?v=0.9.43';
import { installFumikiri } from './fumikiri.js?v=0.9.43';
import { Footprints } from './footprint.js?v=0.9.43';

export const LINES = [-500, -375, -250, -125, 0, 125, 250, 375, 500];
export const XL = [-2000, -1500, -1000, -500, 0, 500, 1000, 1500, 2000];
const SPECS = {
  art: { kind: 'art', lanes: 2, lw: 3.25, sw: 3.5, lim: 50, sh: 0.5, rank: 5 },
  nat: { kind: 'nat', lanes: 3, lw: 3.5, sw: 3.5, lim: 60, sh: 0.75, rank: 6, med: 0.75 },
  byp: { kind: 'byp', lanes: 2, lw: 3.5, sw: 0, lim: 60, sh: 1.25, rank: 5 },
  ring: { kind: 'ring', lanes: 1, lw: 3.5, sw: 2.0, lim: 50, sh: 0.5, rank: 3 },
  shop: { kind: 'shop', lanes: 1, lw: 3.0, sw: 3.4, lim: 30, sh: 0.3, rank: 1.5, oneway: 1, fixedHw: 2.6 },
  minor: { kind: 'minor', lanes: 1, lw: 2.75, sw: 0, lim: 30, sh: 0.25, rank: 1 },
  out: { kind: 'out', lanes: 1, lw: 3.25, sw: 0, lim: 50, sh: 0.75, rank: 2 },
  mtn: { kind: 'mtn', lanes: 1, lw: 2.75, sw: 0, lim: 40, sh: 0.5, rank: 1 },
  // v0.5：旧路面電車通り（片側3車線＝直進2＋中央寄りは右折待ちにも使う）、学園通り（歩道が広い）、ニュータウンの道路と袋小路、旧街道
  art3: { kind: 'art', lanes: 3, lw: 3.0, sw: 3.5, lim: 50, sh: 0.5, rank: 5, three: 1 },
  gak: { kind: 'gak', lanes: 1, lw: 3.25, sw: 5.0, lim: 40, sh: 0.5, rank: 3 },
  nt: { kind: 'nt', lanes: 1, lw: 3.0, sw: 2.5, lim: 30, sh: 0.5, rank: 2 },
  ntc: { kind: 'ntc', lanes: 1, lw: 2.75, sw: 2.0, lim: 20, sh: 0.25, rank: 1 },
  kaido: { kind: 'kaido', lanes: 1, lw: 2.75, sw: 0, lim: 30, sh: 0.25, rank: 1.5 },
  // 市街地大改修（設計書 2章）：農道・堤防道・海岸道路。新地区の roads_*.js が使う
  nouson: { kind: 'nouson', lanes: 1, lw: 2.6, sw: 0, lim: 30, sh: 0.25, rank: 1 },
  dike: { kind: 'dike', lanes: 1, lw: 2.8, sw: 0, lim: 40, sh: 0.3, rank: 1.5 },
  coast: { kind: 'coast', lanes: 1, lw: 3.0, sw: 2.5, lim: 50, sh: 0.5, rank: 3 }
};
export function mkSpec(kind, axis, c) {
  const s = { ...SPECS[kind], axis, c };
  s.hw = s.fixedHw || (s.med || 0) + s.lanes * s.lw + s.sh; s.ext = s.hw + s.sw;
  return s;
}
function coreKind(axis, c) {
  if (axis === 'ew' && c === 0) return 'art3'; // 旧路面電車通り
  if ((axis === 'ns' && c === 0) || (axis === 'ew' && c === -375)) return 'art';
  if (Math.abs(c) === 500) return 'ring';
  if (axis === 'ns' && c === -250) return 'shop';
  return 'minor';
}
// 中心市街地の街区生成用（従来どおり）
export const RS = { ns: LINES.map(c => mkSpec(coreKind('ns', c), 'ns', c)), ew: LINES.map(c => mkSpec(coreKind('ew', c), 'ew', c)) };
// バイパス（x=1000）の高架：国道(z=0)を立体交差でまたぐ
export const BYP_X = 1000;
export function bypY(z) { const f = clamp((295 - Math.abs(z)) / 200, 0, 1); return 9 * f * f * (3 - 2 * f); } // 最大勾配 6.75%（7%以下）

// 街区の用途（中心市街地8x8）
const DMAP = ['RRABSOAR', 'RHHOOOAR', 'RHHOPOAR', 'RAKCODDD', 'RFEUQDDD', 'RRARRAMI', 'RRRRRANI', 'RRARRRII'];
const DNAME = { R: '住宅街', A: '住宅街（集合住宅）', B: '駅前地区', S: '駅前地区', O: '中心市街地・オフィス街', H: '水瀬銀座商店街', P: '中心市街地', C: '中心市街地（市役所）', K: '中心市街地', F: '住宅街', E: '文教地区', U: '商業地区', Q: '中心市街地（病院）', D: 'ロードサイド商業地区', M: '大型商業施設地区', N: '大型商業施設地区', I: '工業団地' };

export const CH = 250, CX0 = -4000, CZ0 = -2750, NCX = 32, NCZ = 23; // x −4000〜4000、z −2750〜3000（736チャンク。設計書 1.2）
const WHITE = [0.97, 0.97, 0.96], YEL = [0.95, 0.75, 0.15];
export { PAL_WALL, PAL_HOUSE, PAL_ROOF, WHITE, YEL };

// ポリライン情報（累積長・向き・頂点の左法線）
export function polyInfo(pts) {
  const cum = [0], dirs = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz) || 1e-6;
    cum.push(cum[i - 1] + l); dirs.push([dx / l, dz / l]);
  }
  const nrm = pts.map((_, i) => {
    const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(dirs.length - 1, i)];
    let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    const k = 1 / Math.max(0.5, x * b[0] + z * b[1]); // 角での幅を保つ
    return [z * k, -x * k];
  });
  return { cum, dirs, nrm, len: cum[cum.length - 1] };
}
function subPoly(pts, s0, s1) {
  const { cum } = polyInfo(pts), out = [];
  const at = s => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); const a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  out.push(at(s0));
  for (let i = 1; i < pts.length - 1; i++) if (cum[i] > s0 + 0.01 && cum[i] < s1 - 0.01) out.push(pts[i]);
  out.push(at(s1));
  return out;
}

export class City {
  constructor(opts = {}) {
    const layout = this.layout = opts.layout || null;
    this.nodes = []; this.nmap = new Map(); this.edges = []; this.emap = new Map(); this.lots = []; this.aabbs = []; this.hash = new Map(); this.walls = []; this.whash = new Map();
    this.chunks = []; this.sigHeads = []; this.mm = { blds: [], lots: [], lanes: [], polys: [], water: [], green: [] };
    this.footprints = new Footprints(); this.dry = false; // 配置台帳／dry=true の間は addBox・add・mm.blds 登録を無効化
    this.stats = { buildings: 0, houses: 0, parked: 0, lotsAI: 0 };
    this.surfaces = []; this.tunnels = []; this.loops = []; this.driveways = []; this.dhash = new Map();
    for (let cz = 0; cz < NCZ; cz++) for (let cx = 0; cx < NCX; cx++) this.chunks.push({ cx, cz, x: CX0 + cx * CH + CH / 2, z: CZ0 + cz * CH + CH / 2, cmds: [], m: null });
    this.global = new GB(); this.globalDecal = new GB();
    this.buildNetwork(layout);
    if (layout) { this.flatStub(layout); this.finalizeNetwork(); this.buildRoads(); if (layout.crosswalks && layout.crosswalks.length) midCrosswalks(this, layout.crosswalks); if (layout.signs && layout.signs.length) layoutSigns(this, layout.signs); if (layout.roadPaint && layout.roadPaint.length) layoutRoadPaint(this, layout.roadPaint); if (layout.fumikiri) installFumikiri(this, layout.fumikiri); this.genKyoshuBlocks(layout); return; } // 特注街（教習モード）：平地・建物なし
    buildWorld(this, 'pre');   // 山道・地形（道路ジオメトリより先に必要）
    this.buildRoads();
    for (let bz = 0; bz < 8; bz++) for (let bx = 0; bx < 8; bx++) this.genBlock(bx, bz);
    buildWorld(this, 'post');  // 郊外・河川・鉄道など
  }
  // 特注街用：buildWorld が通常与えるもののうち他コードが参照する最小限（平地）
  flatStub(layout) {
    this.terrainY = (x, z) => 0; this.bridges = []; this.zoneName = (x, z) => layout.name;
    this.zoneClass = () => 'res'; this.inTunnelXZ = () => false; this.coveredXZ = () => false; this.mtnRoadAt = () => null;
    this.crosswalks = []; this.pois = [];
    this.mountains = new GB(); this.trainGeo = new GB(); this.farTerrain = new Map();
    for (let x = -480; x < 480; x += 240) for (let z = -480; z < 480; z += 240) this.global.flat(x, z, x + 240, z + 240, -0.05, { c: [1, 1, 1], lay: L.GRASS }, 20); // 地面は250m前後のタイルに分割（深度誤差対策・world.js と同じ）
  }
  // ---------- チャンク ----------
  chunkAt(x, z) {
    const cx = Math.max(0, Math.min(NCX - 1, Math.floor((x - CX0) / CH))), cz = Math.max(0, Math.min(NCZ - 1, Math.floor((z - CZ0) / CH)));
    return this.chunks[cz * NCX + cx];
  }
  add(x, z, fn) { if (this.dry) return; this.chunkAt(x, z).cmds.push(fn); }
  // 台帳への登録（軸平行の建物：yaw=0）。呼び出し側が `if (!this.dry) { this.mm.blds.push(b); this.regBld(...) }` の形で使う
  regBld(b, gen, kind) {
    this.footprints.add({ cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, hw: (b.x1 - b.x0) / 2, hd: (b.z1 - b.z0) / 2, yaw: 0 }, { gen, kind });
  }
  // 少しずつ組み立てる版：締め切り時刻（ms）まで生成し、終わったら GPU へ転送して true を返す
  buildChunkStep(ch, R, deadline) {
    if (ch.m) return true;
    if (ch.pend && ch.pend.i > ch.cmds.length) ch.pend = null; // FLICKER-1：cmds が減っていたら組み立て途中は破棄して最初から
    const P = ch.pend || (ch.pend = { g: { s: new GB(), det: new GB(), d1: new GB(), d2: new GB(), glow: new GB(), lines: new GB(), sh: new GB(), pud: new GB(), nc0: new GB(), nc1: new GB(), nc2: new GB() }, i: 0 });
    do { if (P.i < ch.cmds.length) ch.cmds[P.i++](P.g); } while (P.i < ch.cmds.length && performance.now() < deadline);
    if (P.i < ch.cmds.length) return false;
    this.uploadChunk(ch, R, P.g); ch.pend = null; return true;
  }
  // FLICKER-1：dirty チャンクの「作ってから差し替え」。旧メッシュ（ch.m）を描画し続けたまま新しいジオメトリを
  // ch.pend に組み立て、完成した時点で旧メッシュを解放して差し替える。差し替えの間にチャンクが消えることはない。
  buildSwapStep(ch, R, deadline) {
    if (!ch.m) return this.buildChunkStep(ch, R, deadline);
    if (ch.pend && ch.pend.i > ch.cmds.length) ch.pend = null; // cmds が減っていたら組み立て途中は破棄して最初から
    const P = ch.pend || (ch.pend = { g: { s: new GB(), det: new GB(), d1: new GB(), d2: new GB(), glow: new GB(), lines: new GB(), sh: new GB(), pud: new GB(), nc0: new GB(), nc1: new GB(), nc2: new GB() }, i: 0 });
    do { if (P.i < ch.cmds.length) ch.cmds[P.i++](P.g); } while (P.i < ch.cmds.length && performance.now() < deadline);
    if (P.i < ch.cmds.length) return false;
    const old = ch.m;
    this.uploadChunk(ch, R, P.g); ch.pend = null;
    if (old && old !== ch.m) for (const k in old) R.free(old[k]); // 差し替え完了後に旧メッシュを解放する
    return true;
  }
  buildChunk(ch, R) {
    if (ch.m) return;
    const g = { s: new GB(), det: new GB(), d1: new GB(), d2: new GB(), glow: new GB(), lines: new GB(), sh: new GB(), pud: new GB(), nc0: new GB(), nc1: new GB(), nc2: new GB() };
    for (const f of ch.cmds) f(g);
    ch.pend = null; this.uploadChunk(ch, R, g);
  }
  uploadChunk(ch, R, g) {
    ch.m = { s: R.mesh(g.s.build()), det: R.mesh(g.det.build()), d1: R.mesh(g.d1.build()), d2: R.mesh(g.d2.build()), glow: R.mesh(g.glow.build()), lines: R.mesh(g.lines.build(), R.gl.LINES), sh: R.mesh(g.sh.build()), pud: R.mesh(g.pud.build()), nc0: R.mesh(g.nc0.build()), nc1: R.mesh(g.nc1.build()), nc2: R.mesh(g.nc2.build()) };
    ch.tris = (g.s.count + g.det.count + g.d1.count + g.d2.count) / 3;
    ch.swap = false; // FLICKER-1：アップロード完了で差し替え要求は解消する
  }
  freeChunk(ch, R) { ch.swap = false; ch.again = false; if (!ch.m) return; for (const k in ch.m) R.free(ch.m[k]); ch.m = null; }
  // ---------- 衝突 ----------
  addBox(x0, z0, x1, z1, kind = 'b', y0 = -50, y1 = 1000) {
    const b = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), kind, y0, y1 };
    if (this.dry) return b;
    this.aabbs.push(b);
    for (let gx = Math.floor(b.x0 / 25); gx <= Math.floor(b.x1 / 25); gx++) for (let gz = Math.floor(b.z0 / 25); gz <= Math.floor(b.z1 / 25); gz++) {
      const k = gx * 10007 + gz; let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(b);
    }
    return b;
  }
  query(x, z, r) {
    const out = new Set();
    for (let gx = Math.floor((x - r) / 25); gx <= Math.floor((x + r) / 25); gx++) for (let gz = Math.floor((z - r) / 25); gz <= Math.floor((z + r) / 25); gz++) {
      const a = this.hash.get(gx * 10007 + gz); if (a) for (const b of a) out.add(b);
    }
    return out;
  }
  // 駐車場・車庫の出入口（歩道の切り下げ。街路樹・電柱などを置かない）
  addDriveway(r) {
    this.driveways.push(r);
    for (let gx = Math.floor(r.x0 / 25); gx <= Math.floor(r.x1 / 25); gx++) for (let gz = Math.floor(r.z0 / 25); gz <= Math.floor(r.z1 / 25); gz++) { const k = gx * 10007 + gz; let a = this.dhash.get(k); if (!a) this.dhash.set(k, a = []); a.push(r); }
    // 既に置いた柱類の当たり判定を取り除く
    const hit = b => b.kind === 'p' && b.x1 > r.x0 && b.x0 < r.x1 && b.z1 > r.z0 && b.z0 < r.z1;
    for (const b of this.query((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, Math.max(r.x1 - r.x0, r.z1 - r.z0))) if (hit(b)) {
      b.kind = 'x'; b.y1 = -100;
    }
  }
  inDrive(x, z, m = 0.6) {
    const a = this.dhash.get(Math.floor(x / 25) * 10007 + Math.floor(z / 25)); if (!a) return false;
    for (const r of a) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return true;
    return false;
  }
  // 線分の壁（ガードレール・高架の防護壁など）
  addWall(x0, z0, x1, z1, y0, y1) {
    const w = { x0, z0, x1, z1, y0, y1 };
    this.walls.push(w);
    for (let gx = Math.floor(Math.min(x0, x1) / 25); gx <= Math.floor(Math.max(x0, x1) / 25); gx++) for (let gz = Math.floor(Math.min(z0, z1) / 25); gz <= Math.floor(Math.max(z0, z1) / 25); gz++) {
      const k = gx * 10007 + gz; let a = this.whash.get(k); if (!a) this.whash.set(k, a = []); a.push(w);
    }
  }
  wallsNear(x, z, r) {
    const out = new Set();
    for (let gx = Math.floor((x - r) / 25); gx <= Math.floor((x + r) / 25); gx++) for (let gz = Math.floor((z - r) / 25); gz <= Math.floor((z + r) / 25); gz++) {
      const a = this.whash.get(gx * 10007 + gz); if (a) for (const b of a) out.add(b);
    }
    return out;
  }
  allowed(x, z) {
    if (!inAllowedRects(x, z)) return false; // 走行可能範囲（bounds.js：R0＋各翼。海側は汀線の手前まで）
    if (z > 530 && z < 600 && x <= 2040) { // 川（中央部・西）：橋の上だけ通行可
      for (const b of this.bridges) if (Math.abs(x - b.x) < b.hw) return true;
      return false;
    }
    if (x > 2040 && inEastRiver(x, z)) { // 東の川（下流・南流）：橋の上だけ通行可（b.x/b.hw 方式＋東西橋拡張対応）
      for (const b of this.bridges) {
        if (b.axis === 'ew') { if (Math.abs(z - b.z) < b.hw && x >= b.x0 - 5 && x <= b.x1 + 5) return true; }
        else if (Math.abs(x - b.x) < b.hw && (b.z0 == null || (z >= b.z0 - 5 && z <= b.z1 + 5))) return true;
      }
      return false;
    }
    return true;
  }
  // 地面の高さ（現在の高さ cy を考慮して高架と地上を区別）
  groundY(x, z, cy = 0) {
    let y = this.terrainY(x, z);
    const ms = this.mtnSurfY ? this.mtnSurfY(x, z) : null; // 峠道：描画した路面・路肩と同じ高さ
    const onLink = this.padLinkD && z < -1400 && this.padLinkD(x, z) < 5.2 && !(this.mtnRoadAt(x, z)); // 道の駅の進入路（本線の車線上は本線）
    if (onLink) { const ly = this.padQuadY ? this.padQuadY(x, z) : null; y = ly ?? ms ?? this.padLinkY(x, z); }
    else if (ms != null) y = ms;
    for (const s of this.surfaces) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) { const ys = s.y(x, z); if (cy > ys - 1.6 && ys > y) y = ys; }
    return y;
  }
  // 修正86：その地点の制限速度（km/h）。道路の車道上なら道路種別の制限値、生活道路は30、農道は40、道路外は null
  limitAt(x, z) {
    if (!this.ehash) { const H = this.ehash = new Map(); const put = (px, pz, v) => { const k = Math.floor(px / 40) * 7919 + Math.floor(pz / 40); let a = H.get(k); if (!a) H.set(k, a = new Set()); a.add(v); };
      for (const e of this.edges) for (let s = 0; s <= e.len; s += 10) { const p = this.edgePt(e, Math.min(s, e.len), 0); put(p[0], p[2], e); }
      for (const l of this.mm.lanes) if (l.kind === 'lane' || l.kind === 'farm') for (let t = l.a; t <= l.b; t += 10) put(l.axis === 'ns' ? l.c : t, l.axis === 'ns' ? t : l.c, l); }
    let best = null, bd = 1e9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = this.ehash.get((Math.floor(x / 40) + i) * 7919 + Math.floor(z / 40) + j); if (!a) continue;
      for (const o of a) {
        if (o.axis && o.c != null && !o.sp) { const ns = o.axis === 'ns', d = Math.abs((ns ? x : z) - o.c), t = ns ? z : x; if (t >= o.a - 1 && t <= o.b + 1 && d < o.w + 0.5 && d < bd) { bd = d; best = { lim: o.kind === 'farm' ? 40 : 30, kind: o.kind }; } continue; }
        const e = o; let d;
        if (e.straight) { const rx = x - e.x0, rz = z - e.z0, s = rx * e.d[0] + rz * e.d[1]; if (s < -2 || s > e.len + 2) continue; d = Math.abs(rx * e.d[1] - rz * e.d[0]); }
        else { d = 1e9; for (let k = 0; k < e.pts.length - 1; k++) { const a2 = e.pts[k], b2 = e.pts[k + 1], vx = b2[0] - a2[0], vz = b2[1] - a2[1], t = clamp(((x - a2[0]) * vx + (z - a2[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1); d = Math.min(d, Math.hypot(a2[0] + vx * t - x, a2[1] + vz * t - z)); } }
        if (d < e.sp.hw + 0.5 && d < bd) { bd = d; best = { lim: e.lim, kind: e.sp.kind }; }
      } }
    return best;
  }
  district(x, z) { return this.zoneName ? this.zoneName(x, z) : ''; }
  coreDistrict(x, z) {
    let bx = 0, bz = 0; while (bx < 7 && x > LINES[bx + 1]) bx++; while (bz < 7 && z > LINES[bz + 1]) bz++;
    return DNAME[DMAP[bz][bx]];
  }
  // ---------- 道路ネットワーク ----------
  buildNetwork(layout) {
    const roads = this.roads = [];
    const R = (axis, c, a, b, kind) => roads.push({ axis, c, a, b, sp: mkSpec(kind, axis, c) });
    if (layout) { for (const r of layout.roads) R(r.axis, r.c, r.a, r.b, r.kind); }
    else {
    for (const c of LINES) { R('ns', c, -500, 500, coreKind('ns', c)); R('ew', c, -500, 500, coreKind('ew', c)); }
    for (const x of XL) {
      R('ns', x, -1000, -500, x === 0 ? 'art' : Math.abs(x) === 500 ? 'ring' : x === BYP_X ? 'byp' : 'out');
      if (Math.abs(x) >= 1000) R('ns', x, -500, 500, x === BYP_X ? 'byp' : 'out');
      if (x === 500 || x === 1500) R('ns', x, 500, 1000, 'out'); // 北側は学園地区・ニュータウンの曲線道路に置き換え
      else R('ns', x, 500, 2000, x === BYP_X ? 'byp' : x === 0 ? 'art' : 'out');
    }
    R('ew', -1000, -2000, 2000, 'out');
    for (const z of [-500, 500]) { R('ew', z, -2000, -500, 'out'); R('ew', z, 500, 2000, 'out'); }
    R('ew', 0, -2000, -500, 'art'); R('ew', 0, 500, 2000, 'nat');
    for (const z of [1000, 1500, 2000]) if (z === 1500) R('ew', z, -2000, 0, 'out'); else R('ew', z, -2000, 2000, 'out');
    }
    const gradeSep = (ns, ew) => ns.c === BYP_X && ew.c === 0;
    // 交差点
    const node = (x, z) => {
      const k = x + ',' + z; let n = this.nmap.get(k);
      if (!n) { n = { id: this.nodes.length, x, z, ns: [], ew: [], out: [], inn: [], hx: 0, hz: 0, ctrl: 'none', off: 0 }; this.nodes.push(n); this.nmap.set(k, n); }
      return n;
    };
    for (const a of roads) if (a.axis === 'ns') for (const b of roads) if (b.axis === 'ew') {
      if (b.a <= a.c && a.c <= b.b && a.a <= b.c && b.c <= a.b && !gradeSep(a, b)) {
        const n = node(a.c, b.c);
        if (!n.ns.includes(a)) n.ns.push(a); if (!n.ew.includes(b)) n.ew.push(b);
      }
    }
    // 曲線道路：端点のノードをつくり（直線道路の途中なら、その道路を分割する）、ノードの道路リストに登録
    if (!layout) { registerRiverRoads(); registerCoastRoads(); registerInakaRoads(); }
    const curveSegs = [];
    for (const cd of (layout ? [] : CURVES)) {
      const sp = mkSpec(cd.kind, cd.axis, 0), road = { axis: cd.axis, c: 0, a: 0, b: 0, sp, curve: true, name: cd.name };
      const ends = [cd.pts[0], cd.pts[cd.pts.length - 1]].map(([x, z]) => {
        const n = node(x, z);
        for (const r of roads) if (r.axis === 'ns' ? (r.c === x && r.a < z && z < r.b && !n.ns.includes(r)) : (r.c === z && r.a < x && x < r.b && !n.ew.includes(r))) (r.axis === 'ns' ? n.ns : n.ew).push(r);
        (cd.axis === 'ns' ? n.ns : n.ew).push(road);
        return n;
      });
      curveSegs.push({ A: ends[0], B: ends[1], road, full: curvePts(cd.pts), curve: true, name: cd.name, dead: cd.dead });
    }
    for (const n of this.nodes) { n.hx = Math.max(0, ...n.ns.map(r => r.sp.ext)); n.hz = Math.max(0, ...n.ew.map(r => r.sp.ext)); if (!n.hx) n.hx = n.hz; if (!n.hz) n.hz = n.hx; }
    // 道路ごとに交差点を並べて区間をつくる
    this.segs = [];
    this.curveSegs = curveSegs;
    for (const r of roads) {
      const ns = this.nodes.filter(n => (r.axis === 'ns' ? n.x === r.c && n.ns.includes(r) : n.z === r.c && n.ew.includes(r)))
        .sort((p, q) => r.axis === 'ns' ? p.z - q.z : p.x - q.x);
      for (let i = 0; i < ns.length - 1; i++) this.segs.push({ A: ns[i], B: ns[i + 1], road: r });
    }
    for (const s of curveSegs) this.segs.push(s);
    this.corridors = curveSegs.map(s => ({ pts: s.full, w: s.road.sp.ext + 1.0, name: s.name }));
    // 交差点の制御（隣接数を先に数える）
    const nb = new Map(); for (const n of this.nodes) nb.set(n, new Set());
    for (const s of this.segs) { nb.get(s.A).add(s.B); nb.get(s.B).add(s.A); }
    this.extraNb = nb;
    this.finishNodes = () => {
      for (const n of this.nodes) {
        const deg = nb.get(n).size;
        const rNS = Math.max(0, ...n.ns.map(r => r.sp.rank), ...(n.mtnNS ? [1] : [])), rEW = Math.max(0, ...n.ew.map(r => r.sp.rank));
        if (deg <= 2) n.ctrl = 'none';
        else if (Math.max(rNS, rEW) >= 5) n.ctrl = 'signal';
        else n.ctrl = rNS < rEW ? 'stopNS' : rEW < rNS ? 'stopEW' : 'stopNS';
        n.off = ((Math.abs(n.x) / 125 * 7 + Math.abs(n.z) / 125 * 3) % 9) * 6;
      }
    };
    // 山道など追加区間を受け付けてから確定する
    this.pendingSegs = [];
  }
  finalizeNetwork() {
    for (const s of this.pendingSegs) { this.extraNb.get(s.A).add(s.B); this.extraNb.get(s.B).add(s.A); this.segs.push(s); }
    this.finishNodes();
    if (this.layout && this.layout.ctrlOverrides) for (const n of this.nodes) { const o = this.layout.ctrlOverrides[n.x + ',' + n.z]; if (o) n.ctrl = o; }
    for (const s of this.segs) {
      const { A, B, road } = s, sp = road.sp;
      const full = s.full || this.straightFull(A, B, road);
      const e1 = this.mkEdge(A, B, sp, road.axis, full, s);
      s.fwd = e1;
      if (!sp.oneway) { const e2 = this.mkEdge(B, A, sp, road.axis, full.slice().reverse(), s); e1.rev = e2.id; e2.rev = e1.id; }
    }
    if (this.layout && this.layout.limOverrides) for (const o of this.layout.limOverrides) for (const e of this.edges) {
      const A = this.nodes[e.from], B = this.nodes[e.to], r = e.seg.road;
      if (r.axis !== o.axis || r.c !== o.c) continue;
      const lo = o.axis === 'ns' ? Math.min(A.z, B.z) : Math.min(A.x, B.x), hi = o.axis === 'ns' ? Math.max(A.z, B.z) : Math.max(A.x, B.x);
      if (lo >= o.a && hi <= o.b) e.lim = o.lim;
    }
  }
  straightFull(A, B, road) {
    if (road.c !== BYP_X || road.axis !== 'ns' || (A.z > 400 || B.z < -400)) return [[A.x, A.z, 0], [B.x, B.z, 0]];
    const pts = []; const n = Math.ceil(Math.abs(B.z - A.z) / 10);
    for (let i = 0; i <= n; i++) { const z = A.z + (B.z - A.z) * i / n; pts.push([A.x, z, bypY(z)]); }
    return pts;
  }
  mkEdge(A, B, sp, axis, full, seg) {
    const fi = polyInfo(full);
    const ax0 = axis === 'ns' ? A.hz : A.hx, ax1 = axis === 'ns' ? B.hz : B.hx;
    const trimA = ax0 + (A.ctrl === 'signal' ? 5.0 : 1.2), trimB = ax1 + (B.ctrl === 'signal' ? 5.0 : 1.2);
    const pts = subPoly(full, trimA, fi.len - trimB);
    const pi = polyInfo(pts);
    const straight = pts.length === 2 && pts[0][2] === 0 && pts[1][2] === 0;
    const mustStop = B.ctrl === 'signal' ? 'signal' : (B.ctrl === 'stopNS' && axis === 'ns') || (B.ctrl === 'stopEW' && axis === 'ew') ? 'stop' : null;
    const e = {
      id: this.edges.length, from: A.id, to: B.id, d: pi.dirs[0], dEnd: pi.dirs[pi.dirs.length - 1], axis, sp, lanes: sp.lanes, lw: sp.lw, lim: sp.lim,
      base: sp.oneway ? -sp.lanes * sp.lw / 2 : (sp.med || 0), x0: pts[0][0], z0: pts[0][1], len: pi.len, pts, cum: pi.cum, dirs: pi.dirs, nrm: pi.nrm, straight,
      ctrl: mustStop, lots: [], seg, tunnel: seg.tunnel ? (seg.fwd ? seg.tunnel.map(([a, b]) => [fi.len - b - trimA, fi.len - a - trimA]) : seg.tunnel.map(([a, b]) => [a - trimA, b - trimA])) : null
    };
    const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
    e.dens = ({ art: 1.0, nat: 1.1, byp: 0.6, ring: 0.5, shop: 0.5, minor: 0.42, out: 0.3, mtn: 0.05, gak: 0.7, nt: 0.4, ntc: 0.12, kaido: 0.35, dike: 0.18, nouson: 0.1, coast: 0.35 }[sp.kind] ?? 0.3) * (Math.abs(cx) < 260 && Math.abs(cz) < 400 ? 1.3 : 1);
    if (!straight) { // カーブでの制限速度（横G 2.6m/s²）
      e.vc = pts.map((_, i) => {
        if (i === 0 || i === pts.length - 1) return 99;
        const a = pi.dirs[i - 1], b = pi.dirs[i], ang = Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1));
        const ds = (pi.cum[i + 1] - pi.cum[i - 1]) / 2, R = ang > 1e-4 ? ds / ang : 1e5;
        return Math.sqrt(2.6 * R);
      });
    }
    this.edges.push(e); this.emap.set(A.id + '-' + B.id, e); A.out.push(e.id); B.inn.push(e.id);
    return e;
  }
  nodeAt(x, z) { return this.nmap.get(x + ',' + z); }
  edgeXY(x0, z0, x1, z1) { const a = this.nodeAt(x0, z0), b = this.nodeAt(x1, z1); return a && b ? this.emap.get(a.id + '-' + b.id) : null; }
  segIdx(e, s) {
    const c = e.cum; if (s <= 0) return 0; if (s >= e.len) return c.length - 2;
    let lo = 0, hi = c.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m] <= s) lo = m; else hi = m - 1; }
    return lo;
  }
  // 車線中心座標（左側通行：進行方向の左側に車線、k=0が中央寄り）
  lanePos(e, k, s, lat = 0) {
    const off = e.base + (k + 0.5) * e.lw + lat;
    if (e.straight) return [e.x0 + e.d[0] * s + e.d[1] * off, e.z0 + e.d[1] * s - e.d[0] * off];
    const i = this.segIdx(e, s), t = clamp((s - e.cum[i]) / Math.max(1e-6, e.cum[i + 1] - e.cum[i]), 0, 1), a = e.pts[i], b = e.pts[i + 1], na = e.nrm[i], nb = e.nrm[i + 1];
    const nx = na[0] + (nb[0] - na[0]) * t, nz = na[1] + (nb[1] - na[1]) * t;
    return [a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off];
  }
  yAt(e, s) {
    if (e.straight) return 0;
    const i = this.segIdx(e, s), t = clamp((s - e.cum[i]) / Math.max(1e-6, e.cum[i + 1] - e.cum[i]), 0, 1);
    return e.pts[i][2] + (e.pts[i + 1][2] - e.pts[i][2]) * t;
  }
  headAt(e, s) {
    if (e.straight) return Math.atan2(e.d[0], e.d[1]);
    const i = this.segIdx(e, s), t = clamp((s - e.cum[i]) / Math.max(1e-6, e.cum[i + 1] - e.cum[i]), 0, 1);
    const a = e.dirs[Math.max(0, i - 1)], b = e.dirs[i], c = e.dirs[Math.min(e.dirs.length - 1, i + 1)];
    const p = t < 0.5 ? [a[0] + (b[0] - a[0]) * (t + 0.5), a[1] + (b[1] - a[1]) * (t + 0.5)] : [b[0] + (c[0] - b[0]) * (t - 0.5), b[1] + (c[1] - b[1]) * (t - 0.5)];
    return Math.atan2(p[0], p[1]);
  }
  vcAt(e, s) { if (!e.vc) return 99; return e.vc[Math.min(e.vc.length - 1, this.segIdx(e, s) + 1)]; }
  inTunnel(e, s) { if (!e.tunnel) return false; for (const [a, b] of e.tunnel) if (s > a && s < b) return true; return false; }
  // 信号：周期54秒 NS青22→黄3→全赤2→EW青22→黄3→全赤2
  sig(node, axis, T) {
    const p = ((T + node.off) % 54 + 54) % 54;
    if (axis === 'ns') return p < 22 ? 'g' : p < 25 ? 'y' : 'r';
    return p >= 27 && p < 49 ? 'g' : p >= 49 && p < 52 ? 'y' : 'r';
  }
  // 道路上の点（中心線から左へ o、高さつき）
  edgePt(e, s, o) {
    if (e.straight) return [e.x0 + e.d[0] * s + e.d[1] * o, 0, e.z0 + e.d[1] * s - e.d[0] * o];
    const p = this.lanePos({ ...e, base: 0, lw: 0 }, 0, s, o);
    return [p[0], this.yAt(e, s), p[1]];
  }
  // エッジに沿った帯（区画線・路面など）。曲線は頂点ごとに分割
  band(gb, e, s0, s1, o0, o1, o, dy = 0) {
    if (s1 <= s0) return;
    const cuts = [s0]; if (!e.straight) for (const c of e.cum) if (c > s0 + 0.01 && c < s1 - 0.01) cuts.push(c); cuts.push(s1);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a0 = this.edgePt(e, cuts[i], o0), a1 = this.edgePt(e, cuts[i + 1], o0), b1 = this.edgePt(e, cuts[i + 1], o1), b0 = this.edgePt(e, cuts[i], o1);
      for (const p of [a0, a1, b1, b0]) p[1] += dy;
      gb.quadN(a0, a1, b1, b0, [0, 1, 0], o);
    }
  }
  // ---------- 道路ジオメトリ ----------
  buildRoads() {
    const asph = { c: [1, 1, 1], mat: 7, lay: L.ASPHALT };
    for (const sg of this.segs) {
      const e = sg.fwd, sp = e.sp, A = this.nodes[e.from], B = this.nodes[e.to], axis = e.axis;
      const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      this.mm.lanes.push({ axis, c: axis === 'ns' ? A.x : A.z, a: axis === 'ns' ? Math.min(A.z, B.z) : Math.min(A.x, B.x), b: axis === 'ns' ? Math.max(A.z, B.z) : Math.max(A.x, B.x), w: sp.hw, kind: sp.kind, poly: sg.full ? sg.full : null });
      if (sg.full) continue; // 山道は world.js で描画
      const c = axis === 'ns' ? A.x : A.z, p0 = axis === 'ns' ? Math.min(A.z, B.z) : Math.min(A.x, B.x), p1 = axis === 'ns' ? Math.max(A.z, B.z) : Math.max(A.x, B.x);
      const nLo = (axis === 'ns' ? A.z < B.z : A.x < B.x) ? A : B, nHi = nLo === A ? B : A;
      const crossA = axis === 'ns' ? nLo.hz : nLo.hx, crossB = axis === 'ns' ? nHi.hz : nHi.hx;
      const elevated = !e.straight;
      // 区間をチャンク境界で分割して登録（長い道路も遠方で解放されるように）
      const step = 125;
      for (let q0 = p0; q0 < p1 - 0.01; q0 += step) {
        const q1 = Math.min(p1, q0 + step);
        const cx = axis === 'ns' ? c : (q0 + q1) / 2, cz = axis === 'ns' ? (q0 + q1) / 2 : c;
        this.add(cx, cz, g => {
          if (!elevated) {
            if (axis === 'ns') g.d1.flat(c - sp.hw, q0, c + sp.hw, q1, 0, asph, 8); else g.d1.flat(q0, c - sp.hw, q1, c + sp.hw, 0, asph, 8);
          } else {
            const s0 = q0 - p0, s1 = q1 - p0; // 北→南方向の距離（バイパスはNS）
            const ys = z => bypY(z);
            for (let z = q0; z < q1 - 0.01; z += 10) {
              const z2 = Math.min(q1, z + 10), y0 = ys(z), y1 = ys(z2);
              g.d1.quadN([c - sp.hw, y0, z], [c + sp.hw, y0, z], [c + sp.hw, y1, z2], [c - sp.hw, y1, z2], [0, 1, 0], { ...asph }, [[(c - sp.hw) / 8, z / 8], [(c + sp.hw) / 8, z / 8], [(c + sp.hw) / 8, z2 / 8], [(c - sp.hw) / 8, z2 / 8]]);
            }
            void s0; void s1;
          }
          if (sp.sw > 0 && !elevated) for (const s of [1, -1]) {
            const o0 = c + s * sp.hw, o1 = c + s * sp.ext;
            const a = Math.max(q0, p0 + crossA), b = Math.min(q1, p1 - crossB);
            if (b <= a) continue;
            const o = { c: [0.78, 0.77, 0.74], top: { lay: L.SIDEWALK, tw: 2 } };
            const lo = Math.min(o0, o1), hi = Math.max(o0, o1), mo = (lo + hi) / 2;
            // 出入口の部分は歩道を切り下げる
            const cuts = [];
            for (const r of this.driveways) {
              const inO = axis === 'ns' ? (r.x1 > lo && r.x0 < hi) : (r.z1 > lo && r.z0 < hi);
              if (!inO) continue;
              const ra = axis === 'ns' ? r.z0 : r.x0, rb = axis === 'ns' ? r.z1 : r.x1;
              if (rb > a && ra < b) cuts.push([Math.max(a, ra), Math.min(b, rb)]);
            }
            cuts.sort((u, v) => u[0] - v[0]);
            let cur = a;
            const piece = (u, v) => { if (v - u < 0.05) return; if (axis === 'ns') g.s.box(lo, 0, u, hi, 0.12, v, o); else g.s.box(u, 0, lo, v, 0.12, hi, o); };
            const ramp = (u, v) => { if (axis === 'ns') g.d1.flat(lo, u, hi, v, 0, { c: [0.85, 0.84, 0.8], lay: L.ROOF }, 4); else g.d1.flat(u, lo, v, hi, 0, { c: [0.85, 0.84, 0.8], lay: L.ROOF }, 4); };
            for (const [u, v] of cuts) { if (u > cur) piece(cur, u); ramp(Math.max(cur, u), v); cur = Math.max(cur, v); }
            piece(cur, b); void mo;
          }
        });
      }
    }
    // 交差点の歩道コーナー
    for (const n of this.nodes) {
      const swN = Math.max(...n.ns.map(r => r.sp.sw)), swE = Math.max(...n.ew.map(r => r.sp.sw));
      const hwN = Math.max(...n.ns.map(r => r.sp.hw)), hwE = Math.max(...n.ew.map(r => r.sp.hw));
      if (swN > 0 && swE > 0) this.add(n.x, n.z, g => {
        for (const sx of [1, -1]) for (const sz of [1, -1]) {
          const xa = n.x + sx * hwN, xb = n.x + sx * (hwN + swN), za = n.z + sz * hwE, zb = n.z + sz * (hwE + swE);
          g.s.box(Math.min(xa, xb), 0, Math.min(za, zb), Math.max(xa, xb), 0.12, Math.max(za, zb), { c: [0.78, 0.77, 0.74], top: { lay: L.SIDEWALK, tw: 2 } });
        }
      });
    }
    // 区画線・停止線・横断歩道・標識・街灯など（エッジ単位）
    for (const e of this.edges) {
      const A = this.nodes[e.from], B = this.nodes[e.to], sp = e.sp, fwd = e.seg.fwd === e;
      const ow = !!sp.oneway;
      const W = (gb, s0, s1, o0, o1, c) => this.band(gb, e, s0, s1, o0, o1, { c, mat: 0 });
      // チャンクごとに分けて登録
      for (let q0 = 0; q0 < e.len; q0 += 125) {
        const q1 = Math.min(e.len, q0 + 125), mid = this.edgePt(e, (q0 + q1) / 2, 0);
        const first = q0 === 0, last = q1 >= e.len;
        this.add(mid[0], mid[2], g => {
          const d2 = g.d2;
          // 中央線：日本の標準は白。黄色の実線は追越し禁止区間（交差点手前30m・橋の上）だけ。生活道路（minor）・堤防道（dike）・農道（nouson）は中央線なし
          if (fwd && !ow && sp.kind !== 'mtn' && sp.kind !== 'minor' && sp.kind !== 'ntc' && sp.kind !== 'kaido' && sp.kind !== 'dike' && sp.kind !== 'nouson' && !sp.med) {
            const yel = s => s < 30 || s > e.len - 30 || this.onBridge(e, s);
            const dashed = e.lanes === 1;
            for (let s = q0; s < q1; s += 5) {
              const s1 = Math.min(s + 5, q1), Y = yel(s) || yel(s1);
              if (dashed && !Y && Math.floor(s / 5) % 2 === 1) continue;
              W(d2, s, s1, -0.08, 0.08, Y ? YEL : WHITE);
            }
          }
          if (fwd && sp.med && first) this.medianProps(g, e);
          for (let k = 1; k < e.lanes; k++) {
            const o = e.base + k * e.lw;
            for (let s = q0; s < Math.min(q1, e.len - 30); s += 13) W(d2, s, Math.min(s + 6, q1, e.len - 30), o - 0.07, o + 0.07, WHITE);
            if (last) W(d2, Math.max(0, e.len - 30), e.len, o - 0.07, o + 0.07, WHITE);
          }
          if (sp.kind !== 'mtn') { W(d2, q0, q1, sp.hw - 0.35, sp.hw - 0.2, WHITE); if (ow) W(d2, q0, q1, -sp.hw + 0.2, -sp.hw + 0.35, WHITE); }
          if (last && e.ctrl) W(d2, e.len - 0.45, e.len, e.base, e.base + e.lanes * e.lw + 0.2, WHITE);
          const zebra = (s0, s1, oLo, oHi) => { for (let o = oLo + 0.3; o < oHi - 0.2; o += 0.9) W(d2, s0, s1, o, Math.min(o + 0.45, oHi), WHITE); };
          if (last && B.ctrl === 'signal') zebra(e.len + 0.5, e.len + 4.5, ow ? -sp.hw : 0, sp.hw);
          if (first && A.ctrl === 'signal') zebra(-4.5, -0.5, ow ? -sp.hw : 0, sp.hw);
          if (last && e.lanes >= 2 && e.len > 60 && e.straight) { // 右折レーン矢印
            const s = e.len - 18, o = e.base + 0.5 * e.lw, P = (a, b) => this.edgePt(e, a, b);
            W(d2, s - 3, s, o - 0.1, o + 0.1, WHITE);
            d2.quadN(P(s, o - 0.1), P(s + 0.4, o - 0.8), P(s + 0.9, o - 0.8), P(s + 0.3, o + 0.1), [0, 1, 0], { c: WHITE });
          }
        });
      }
      this.edgeProps(e, A, B);
      if (fwd && sp.med) { const a = this.edgePt(e, 0, 0), b = this.edgePt(e, e.len, 0), hm = sp.med; this.addBox(Math.min(a[0], b[0]) - (e.axis === 'ns' ? hm : 0), Math.min(a[2], b[2]) - (e.axis === 'ew' ? hm : 0), Math.max(a[0], b[0]) + (e.axis === 'ns' ? hm : 0), Math.max(a[2], b[2]) + (e.axis === 'ew' ? hm : 0), 'w', -50, 0.6); }
    }
    // 信号機
    for (const n of this.nodes) {
      if (n.ctrl === 'signal') {
        for (const eid of n.inn) {
          const e = this.edges[eid], sp = e.sp;
          if (!e.straight && e.len < 1) continue;
          const d = e.dEnd, left = [d[1], -d[0]];
          const ext = e.axis === 'ns' ? n.hz : n.hx;
          const px = n.x + d[0] * (ext + 1.2) + left[0] * (sp.hw + 0.8), pz = n.z + d[1] * (ext + 1.2) + left[1] * (sp.hw + 0.8);
          const arm = Math.max(2.5, sp.hw * 0.75);
          const hx = px - left[0] * arm, hz = pz - left[1] * arm;
          const yaw = Math.atan2(d[0], d[1]);
          this.sigHeads.push({ node: n, axis: e.axis, x: hx, y: 5.3, z: hz, yaw });
          this.add(n.x, n.z, g => {
            g.s.cyl(px, 0, pz, 0.13, 6.2, 8, { c: [0.55, 0.56, 0.55] });
            g.s.beam([px, 5.75, pz], [hx - left[0] * 0.7, 5.75, hz - left[1] * 0.7], 0.06, { c: [0.55, 0.56, 0.55] });
            g.s.setXf(hx, 5.3, hz, yaw);
            g.s.cbox(0, 0, 0, 1.3, 0.46, 0.32, { c: [0.45, 0.47, 0.46] });
            for (const x of [-0.42, 0, 0.42]) g.s.cbox(x, 0.2, -0.22, 0.36, 0.05, 0.14, { c: [0.4, 0.42, 0.41] });
            g.s.clearXf();
            g.s.cbox(px, 3.0, pz, 0.32, 0.6, 0.25, { c: [0.45, 0.47, 0.46] });
          });
          this.addBox(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 'p');
        }
      } else if (n.ctrl === 'stopNS' || n.ctrl === 'stopEW') {
        const R = rng(n.id * 13), sx = R() < 0.5 ? 1 : -1, sz = R() < 0.5 ? 1 : -1;
        const mx = n.x + sx * (n.hx + 0.8), mz = n.z + sz * (n.hz + 0.8);
        this.addBox(mx - 0.1, mz - 0.1, mx + 0.1, mz + 0.1, 'p');
        this.mirrors = (this.mirrors || 0) + 1;
        this.add(n.x, n.z, g => this.curveMirror(g.det, mx, mz, Math.atan2(-sx, -sz), 0, R() < 0.4));
      }
    }
  }
  onBridge(e, s) {
    const p = this.edgePt(e, s, 0);
    if (p[0] <= 2040) return p[2] > 524 && p[2] < 606;
    return (this.bridges || []).some(b => b.east && Math.abs(p[0] - b.x) < b.hw + 2 && p[2] >= b.z0 - 5 && p[2] <= b.z1 + 5);
  }
  // 国道の中央分離帯（植栽つきの縁石）
  medianProps(g, e) {
    const hm = e.sp.med;
    g.s.quadN(this.edgePt(e, 0, -hm), this.edgePt(e, e.len, -hm), this.edgePt(e, e.len, hm), this.edgePt(e, 0, hm), [0, 1, 0], { c: [0.75, 0.74, 0.7] });
    const a = this.edgePt(e, 0, 0), b = this.edgePt(e, e.len, 0), x0 = Math.min(a[0], b[0]) - (e.axis === 'ns' ? hm : 0), x1 = Math.max(a[0], b[0]) + (e.axis === 'ns' ? hm : 0), z0 = Math.min(a[2], b[2]) - (e.axis === 'ew' ? hm : 0), z1 = Math.max(a[2], b[2]) + (e.axis === 'ew' ? hm : 0);
    g.s.box(x0, 0, z0, x1, 0.2, z1, { c: [0.72, 0.72, 0.7], top: { lay: L.GRASS, tw: 3 } });
    for (let s = 4; s < e.len - 2; s += 6) { const p = this.edgePt(e, s, 0); g.s.cbox(p[0], 0.5, p[2], 1.0, 0.6, 1.0, { c: [0.45, 0.62, 0.35], lay: L.TREE }); }
  }
  // 修正93-2：樹種（0=けやき型の丸い樹冠、1=いちょう型の円錐、2=さくら型の低く横に広い樹冠）と大きさにばらつき。
  // 街路樹の樹冠の下端は3m以上（追走カメラ（高さ約2.2m）や運転席の視界を樹冠がふさがない）。夜は暗く見える色味
  tree(gb, x, z, R, sp = null) {
    const kind = sp == null ? (R() < 0.6 ? 0 : R() < 0.75 ? 1 : 2) : sp % 3, s = 0.75 + R() * 0.55, dk = 0.78;
    const th = kind === 0 ? Math.max(3.1, 3.4 * s) : kind === 1 ? Math.max(3.0, 3.0 * s) : Math.max(2.4, 2.3 * s);
    gb.cyl(x, 0, z, (kind === 2 ? 0.17 : 0.14) * s, th + 0.4, 6, { c: kind === 2 ? [0.32, 0.24, 0.22] : [0.36, 0.28, 0.2] }, false);
    const c = kind === 1 ? [(0.62 + R() * 0.12) * dk, (0.78 + R() * 0.12) * dk, (0.38 + R() * 0.08) * dk] : kind === 2 ? [(0.6 + R() * 0.1) * dk, (0.8 + R() * 0.1) * dk, (0.5 + R() * 0.08) * dk] : [(0.48 + R() * 0.14) * dk, (0.66 + R() * 0.14) * dk, (0.4 + R() * 0.1) * dk];
    const o = { c, lay: L.TREE }, N = 6, rot = R() * Math.PI;
    if (kind === 1) { // 円錐
      const r = 1.5 * s, h = 5.2 * s, y0 = th, cen = [x, y0 + h * 0.35, z];
      for (let k = 0; k < N; k++) { const a0 = rot + k / N * Math.PI * 2, a1 = rot + (k + 1) / N * Math.PI * 2, p0 = [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r];
        gb.tri(p0, p1, [x, y0 + h, z], o, [0, 1], [1, 1], [0.5, 0], cen); gb.tri(p0, p1, [x, y0 - 0.3, z], o, [0, 0], [1, 0], [0.5, 1], cen); }
      return;
    }
    // 丸い樹冠（緯度2段の回転体）
    const rx = (kind === 2 ? 2.7 : 2.2) * s, ry = (kind === 2 ? 1.6 : 2.4) * s, cy = th + ry * 0.85, cen = [x, cy, z];
    const ring = (t, k) => { const ph = (t - 0.5) * Math.PI, rr = Math.cos(ph) * rx * (0.9 + 0.1 * Math.sin(k * 2.3 + rot)), a = rot + k / N * Math.PI * 2; return [x + Math.cos(a) * rr, cy + Math.sin(ph) * ry, z + Math.sin(a) * rr]; };
    const rows = [0.18, 0.5, 0.82], bot = [x, cy - ry, z], top = [x, cy + ry, z];
    for (let k = 0; k < N; k++) {
      const k1 = k + 1;
      gb.tri(ring(rows[0], k), ring(rows[0], k1), bot, o, [0, 0], [1, 0], [0.5, 1], cen);
      for (let r = 0; r < rows.length - 1; r++) { const a0 = ring(rows[r], k), a1 = ring(rows[r], k1), b1 = ring(rows[r + 1], k1), b0 = ring(rows[r + 1], k); gb.tri(a0, a1, b1, o, [0, 1], [1, 1], [1, 0], cen); gb.tri(a0, b1, b0, o, [0, 1], [1, 0], [0, 0], cen); }
      gb.tri(ring(rows[2], k), ring(rows[2], k1), top, o, [0, 1], [1, 1], [0.5, 0], cen);
    }
  }
  // ---------- 街区 ----------
  blockRect(bx, bz) {
    return { x0: LINES[bx] + RS.ns[bx].ext, x1: LINES[bx + 1] - RS.ns[bx + 1].ext, z0: LINES[bz] + RS.ew[bz].ext, z1: LINES[bz + 1] - RS.ew[bz + 1].ext };
  }
  // 街区内の座標系：u=道路沿い, w=道路から奥へ
  frame(r, side) {
    if (side === 's') return { F: r.x1 - r.x0, D: r.z1 - r.z0, W: (u, w) => [r.x0 + u, r.z1 - w], inv: [0, -1], side };
    if (side === 'n') return { F: r.x1 - r.x0, D: r.z1 - r.z0, W: (u, w) => [r.x1 - u, r.z0 + w], inv: [0, 1], side };
    if (side === 'e') return { F: r.z1 - r.z0, D: r.x1 - r.x0, W: (u, w) => [r.x1 - w, r.z1 - u], inv: [-1, 0], side };
    return { F: r.z1 - r.z0, D: r.x1 - r.x0, W: (u, w) => [r.x0 + w, r.z0 + u], inv: [1, 0], side };
  }
  frect(f, u0, u1, w0, w1) {
    const a = f.W(u0, w0), b = f.W(u1, w1);
    return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) };
  }
  genBlock(bx, bz) {
    const t = DMAP[bz][bx], r = this.blockRect(bx, bz), R = rng(bx * 131 + bz * 977 + 5);
    const B = { ...r, bx, bz, R, t };
    const resGround = 'RAF'.includes(t);
    this.add((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, g => g.s.flat(r.x0 - 0.01, r.z0 - 0.01, r.x1 + 0.01, r.z1 + 0.01, -0.003, { c: resGround ? [0.8, 0.78, 0.7] : [0.85, 0.85, 0.83], lay: resGround ? L.FIELD : L.ROOF, mat: 0 }, resGround ? 6 : 10));
    const sideOf = () => { // 主要道路に面する側
      if (RS.ew[bz + 1].kind === 'art') return 's'; if (RS.ew[bz].kind === 'art') return 'n';
      if (RS.ns[bx].kind === 'art') return 'w'; if (RS.ns[bx + 1].kind === 'art') return 'e'; return 's';
    };
    switch (t) {
      case 'R': this.genRes(B); break;
      case 'A': this.genApt(B); break;
      case 'O': this.genOffice(B); break;
      case 'H': this.genShotengai(B, bx === 1 ? 'e' : 'w'); break;
      case 'S': this.genStation(B); break;
      case 'B': this.genBus(B); break;
      case 'D': this.genRoadside(B, bz === 3 ? 's' : 'n'); break;
      default: this.genFacility(B, t, sideOf());
    }
  }
  // 教習街の街区生成（layout.blocks 宣言ベース）
  genKyoshuBlocks(layout) {
    if (!layout.blocks) return;
    const ax = a => { const m = new Map(); for (const r of this.roads) if (r.axis === a && !r.curve && !m.has(r.c)) m.set(r.c, r.sp); return [...m].sort((p, q) => p[0] - q[0]); };
    const nsR = ax('ns'), ewR = ax('ew');
    const rect = (i, j) => ({ x0: nsR[i][0] + nsR[i][1].ext, x1: nsR[i + 1][0] - nsR[i + 1][1].ext, z0: ewR[j][0] + ewR[j][1].ext, z1: ewR[j + 1][0] - ewR[j + 1][1].ext });
    const resv = [];
    for (const bc of (layout.blindCorners || [])) {
      const { x, z, size: S, inset: I } = bc;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const ix = sx < 0 ? nsR.findIndex(r => r[0] === x) - 1 : nsR.findIndex(r => r[0] === x), jz = sz < 0 ? ewR.findIndex(r => r[0] === z) - 1 : ewR.findIndex(r => r[0] === z);
        if (ix < 0 || jz < 0 || ix > nsR.length - 2 || jz > ewR.length - 2) continue;
        const r = rect(ix, jz), cx = sx < 0 ? r.x1 : r.x0, cz = sz < 0 ? r.z1 : r.z0;
        const ax0 = cx + sx * I, az0 = cz + sz * I, ax1 = ax0 + sx * S, az1 = az0 + sz * S;
        resv.push({ x0: Math.min(ax0, ax1), x1: Math.max(ax0, ax1), z0: Math.min(az0, az1), z1: Math.max(az0, az1), h: bc.h });
      }
    }
    const hit = pr => resv.some(q => pr.x0 < q.x1 + 1.5 && pr.x1 > q.x0 - 1.5 && pr.z0 < q.z1 + 1.5 && pr.z1 > q.z0 - 1.5);
    const fkB = layout.fumikiri ? { x0: layout.fumikiri.x - layout.fumikiri.halfWidth - 3, x1: layout.fumikiri.x + layout.fumikiri.halfWidth + 3, z0: layout.fumikiri.zNorth - 2, z1: layout.fumikiri.zSouth + 2 } : null; // 踏切の線路帯（K-k）：建物を置かない
    const inFk = pr => fkB && pr.x0 < fkB.x1 && pr.x1 > fkB.x0 && pr.z0 < fkB.z1 && pr.z1 > fkB.z0;
    const check = pr => hit(pr) || inFk(pr) ? 'skip' : 'ok';
    let nb = 0;
    for (let i = 0; i < nsR.length - 1; i++) for (let j = 0; j < ewR.length - 1; j++) {
      const t = layout.blocks[i + ',' + j]; if (!t) continue;
      const r = rect(i, j), R = rng(i * 131 + j * 977 + 5), B = { ...r, bx: i, bz: j, R, t };
      const resG = t === 'res';
      this.add((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, g => g.s.flat(r.x0 - 0.01, r.z0 - 0.01, r.x1 + 0.01, r.z1 + 0.01, -0.003, { c: resG ? [0.8, 0.78, 0.7] : [0.85, 0.85, 0.83], lay: resG ? L.FIELD : L.ROOF, mat: 0 }, resG ? 6 : 10));
      if (t === 'res') {
        this.fillParcels({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z0 + 26 }, 'n', R, { check, endRoad: [true, true] });
        this.fillParcels({ x0: r.x0, x1: r.x1, z0: r.z1 - 26, z1: r.z1 }, 's', R, { check, endRoad: [true, true] });
        this.fillParcels({ x0: r.x0, x1: r.x0 + 26, z0: r.z0 + 26, z1: r.z1 - 26 }, 'w', R, { check });
        this.fillParcels({ x0: r.x1 - 26, x1: r.x1, z0: r.z0 + 26, z1: r.z1 - 26 }, 'e', R, { check });
        if ((layout.parkBlocks || []).includes(i + ',' + j)) this.kidsPark({ x0: r.x0 + 32, x1: r.x1 - 32, z0: r.z0 + 32, z1: r.z1 - 32 }, 'n', R);
      } else if (t === 'apt') this.genApt(B);
      else if (t === 'office') this.genOffice(B);
      else if (t === 'shop') { B.rd = mkSpec('art', 'ns', 0); this.genShotengai(B, 'e'); }
      else if (t === 'school') this.genFacility(B, 'E', 'n');
      nb++;
    }
    this.stats.keBlocks = nb;
    const R2 = rng(4242);
    for (const q of resv) {
      const col = PAL_WALL[Math.floor(R2() * PAL_WALL.length)], cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, h = q.h;
      this.addBox(q.x0, q.z0, q.x1, q.z1);
      if (!this.dry) { const rb = { x0: q.x0, z0: q.z0, x1: q.x1, z1: q.z1, h }; this.mm.blds.push(rb); this.regBld(rb, 'genKyoshuBlocks', 'resv'); }
      this.add(cx, cz, g => {
        g.s.box(q.x0, 0, q.z0, q.x1, h, q.z1, { c: col, mat: 3, side: { lay: L.APT, tw: 7, th: 5.6 }, top: { lay: L.ROOF, tw: 6 } });
        g.s.box(q.x0 - 0.2, h, q.z0 - 0.2, q.x1 + 0.2, h + 0.3, q.z1 + 0.2, { c: [0.7, 0.7, 0.68], mat: 3, top: { lay: L.ROOF, tw: 6 } });
      });
    }
    this.stats.keCorners = resv.length;
  }
  // 住宅街：街区内に生活道路（幅4m）を2本通し、戸建て中心に配置
  genRes(B) {
    const W = B.x1 - B.x0, la = B.x0 + W / 3, lb = B.x0 + W * 2 / 3;
    for (const lx of [la, lb]) {
      this.add(lx, (B.z0 + B.z1) / 2, g => g.d1.flat(lx - 2, B.z0 - RS.ew[B.bz].ext + RS.ew[B.bz].hw, lx + 2, B.z1 + RS.ew[B.bz + 1].ext - RS.ew[B.bz + 1].hw, 0, { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, 8));
      this.mm.lanes.push({ axis: 'ns', c: lx, a: B.z0, b: B.z1, w: 2, kind: 'lane' });
    }
    const strips = [[B.x0, la - 2], [la + 2, lb - 2], [lb + 2, B.x1]];
    for (const [sx0, sx1] of strips) {
      const mid = (sx0 + sx1) / 2;
      this.fillParcels({ x0: sx0, x1: mid, z0: B.z0, z1: B.z1 }, 'w', B.R, { endRoad: [true, true] });
      this.fillParcels({ x0: mid, x1: sx1, z0: B.z0, z1: B.z1 }, 'e', B.R, { endRoad: [true, true] });
    }
  }
  // 路地（v0.9.37 S8・基盤のみ／未接続）：矩形 rect の短辺の中心線に幅 w(=4m)の舗装を通す。axis は路地の走る向き（'ns'|'ew'）。
  // 登録は mm.lanes（kind:'lane'）のみ。corridors へは載せない（corridorDist/corridorHit/limitAt の全走査対象を増やさない。footClear は mm.lanes を見るので路地に家は建たない）
  interiorAlley(rect, axis, w = 4.0) {
    const ns = axis === 'ns', c = ns ? (rect.x0 + rect.x1) / 2 : (rect.z0 + rect.z1) / 2, a = ns ? rect.z0 : rect.x0, b = ns ? rect.z1 : rect.x1, h = w / 2, asph = { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT };
    for (let t = a; t < b; t += 100) { const t1 = Math.min(b, t + 100), m = ns ? [c, (t + t1) / 2] : [(t + t1) / 2, c]; this.add(m[0], m[1], g => g.d1.flat(ns ? c - h : t, ns ? t : c - h, ns ? c + h : t1, ns ? t1 : c + h, 0, asph, 8)); }
    const lane = { axis, c, a, b, w: h, kind: 'lane' };
    if (!this.dry) this.mm.lanes.push(lane);
    return lane;
  }
  // 帯状の領域を間口方向に区画割りして住宅等を配置
  // opt.seedAt=[x,z]：区画割りの種を矩形の左上でなく指定座標で固定／opt.check が 'alley' を返した区画は dry 実行（乱数は引くが登録・描画しない）
  fillParcels(r, side, R, opt = {}) {
    const f = this.frame(r, side), dry0 = this.dry, sd = opt.seedAt || [r.x0, r.z0];
    // 間口がばらつき、同じ分譲（クラスタ）では揃う敷地割り（parcels.js）。帯が短い・pw指定時は従来の等分
    const cut = !opt.pw && f.F >= 20 ? cutParcels(f.F, { R: rng(parcelSeed(PARCEL_SALT, Math.round(sd[0]), Math.round(sd[1]))), housesOnly: !!opt.housesOnly, corner: false }) : null;
    const list = cut ? cut.parcels : (() => { const n = Math.max(1, Math.round(f.F / (opt.pw || 12.5))), pw = f.F / n; return Array.from({ length: n }, (_, k) => ({ u0: k * pw, u1: (k + 1) * pw, kind: null, cl: -1 })); })();
    for (const P of list) {
      this.dry = dry0;
      const pr = this.frect(f, P.u0, P.u1, 0, f.D), cl = cut ? cut.clusters[P.cl] : null;
      const ck = opt.check ? opt.check(pr) : this.corridorHit(pr) ? 'green' : 'ok'; if (ck === 'skip') continue;
      if (ck === 'alley') this.dry = true; // 路地に置き換える区画：乱数だけ引いて登録・描画しない
      if (ck === 'green') { this.greenStrip(pr); continue; } // 曲線道路（旧街道など）の通り道は緑地帯
      const x = R();
      const end = opt.endRoad ? [!!opt.endRoad[0] && P.u0 <= 0.01, !!opt.endRoad[1] && P.u1 >= f.F - 0.01] : null; // 端の区画で、その端が道路に面するか（角の余裕 3.0m：v0.9.37 S7）
      if (P.kind === 'apt') { this.apartment(pr, side, R, end); continue; }
      if (P.kind === 'park') { this.tsukiParking(pr, side, R); continue; }
      if (cut ? x < 0.9 || opt.housesOnly : x < 0.7 || opt.housesOnly) this.house(pr, side, R, cl, end);
      else if (!cut && x < 0.82) this.apartment(pr, side, R, end);
      else if (!cut && x < 0.89) this.tsukiParking(pr, side, R);
      else if (x < 0.94 && (this.siteN || 0) < 6 && R() < 0.25) { if (!this.dry) this.siteN = (this.siteN || 0) + 1; this.siteWork(pr, side, R); } // 建築中・解体中（市内6か所まで）
      else { const y = R(); if (y < 0.5) this.house(pr, side, R, cl, end); else if (y < 0.68) this.kidsPark(pr, side, R); else if (y < 0.86) this.homeGarden(pr, side, R); else if (y < 0.96 || (this.stats.halls || 0) >= 14) this.tsukiParking(pr, side, R); else this.hall(pr, side, R, end); } // 空き地は残さない
    }
    this.dry = dry0;
  }
  // 端の余裕：端が道路に面する区画は 1.0→3.0m。幅 5m を割る場合は 1.0 側へ戻して建物を残す
  endMargins(F, end, minW) {
    let m0 = end && end[0] ? 3.0 : 1.0, m1 = end && end[1] ? 3.0 : 1.0;
    const over = minW - (F - m0 - m1);
    if (over > 0) { const ex0 = m0 - 1, ex1 = m1 - 1, tot = ex0 + ex1; if (tot > 0) { const c = Math.min(over, tot); m0 -= c * ex0 / tot; m1 -= c * ex1 / tot; } }
    return [m0, m1];
  }
  house(pr, side, R, cl = null, end = null) {
    const f = this.frame(pr, side), D = Math.min(f.D, 20), set = D > 14 ? 5.4 : 3.0, setOld = D > 14 ? 5.4 : 2.2; // 浅い区画のセットバックは 2.2→3.0（v0.9.37 S6）。乱数消費は旧値（setOld）で判定して保つ
    const depth = Math.min(9.5, D - set - 1), depthOld = Math.min(9.5, D - setOld - 1), w0 = set, w1 = set + depth, [m0, m1] = this.endMargins(f.F, end, 5), u0 = m0, u1 = f.F - m1, uO0 = 1.0, uO1 = f.F - 1.0; // 乱数判定は旧余白（uO）で行い、区画割りを保つ
    if (depthOld < 4 || uO1 - uO0 < 5) { if (!this.dry) this.shrubPatch({ cx: (pr.x0 + pr.x1) / 2, cz: (pr.z0 + pr.z1) / 2, hw: (pr.x1 - pr.x0) / 2, hd: (pr.z1 - pr.z0) / 2, yaw: 0 }, 'house-narrow'); return; }
    const b = this.frect(f, u0, u1, w0, w1), bOld = this.frect(f, uO0, uO1, setOld, setOld + depthOld);
    if (this.railBlock(this.frect(f, 0, f.F, 0, f.D))) return;
    const floors = R() < 0.82 ? 2 : 1, H = floors * 2.8;
    const vacant = R() < 0.05;
    const rr = R(), roofT = rr < 0.14 ? 'flat' : rr < 0.32 ? 'metal' : rr < 0.42 ? 'shed' : 'gable';
    pickWallRoof(R, cl ? cl.eraKey : 'shinko', roofT === 'gable' ? 'slope' : roofT, cl); // 旧配色抽選の乱数消費を保存
    const rc = roofT === 'gable' ? [0.32, 0.33, 0.35] : [0.38, 0.42, 0.45];
    const annex = (bOld.x1 - bOld.x0 > 8.5 && (bOld.z1 - bOld.z0 > 6) && R() < 0.3) ? (R() < 0.5 ? 1 : 0) : -1; // 平面バリエーション：本体＋下屋/離れ（-1なし）
    const bm = annex < 0 ? b : this.frect(f, annex ? u0 : u0 + 3.6, annex ? u1 - 3.6 : u1, w0, w1), ab = annex < 0 ? null : this.frect(f, annex ? u1 - 3.6 : u0, annex ? u1 : u0 + 3.6, w0 + 0.6, w1 - 1.8);
    const carM0 = !vacant && set > 4 && R() < (this.carRate ?? 0.6) ? pickFit(R, 'res', set - 1.0, 2.0) : null, car = !!carM0, carM = carM0, carC = car ? pickColor(carM, R) : null; // 住宅の車庫：乗用車・軽トラ・軽バンだけ、敷地の奥行きに収まる車だけ
    const dirIn = f.inv, wallSplit = f.F * 0.5;
    const carP = f.W(f.F * 0.5, carM0 ? Math.max(set / 2, carM0.L / 2 + 0.5) : set / 2), carYaw = Math.atan2(dirIn[0], dirIn[1]) + (R() < 0.5 ? Math.PI : 0); // 半数はバック駐車
    const carport = car && R() < 0.35, ac = R() < 0.85, laundry = !vacant && floors === 2 && R() < 0.35, lpg = R() < 0.4, kero = R() < 0.3, bikeN = vacant ? 0 : R() < 0.45 ? 1 + (R() * 2 | 0) : 0;
    const fenceT = R() < 0.6 ? 0 : R() < 0.5 ? 1 : 2; // 0=ブロック塀 1=生垣 2=アルミフェンス
    const side2 = f.W(f.F - 0.6, w0 + depth * 0.6), side3 = f.W(0.5, w0 + depth * 0.4), back = f.W(f.F * 0.5, w1 + 0.4);
    const wasDry = this.dry, rh = this.roadHit(b, 0.3), vEnd = !!(end && ((end[0] && u0 < 3.0) || (end[1] && f.F - u1 < 3.0))), veto = depth < 4 || rh || vEnd; if (veto) this.dry = true; // 道路帯にかかる・浅すぎる・角の余裕 3m を確保できない敷地は登録と描画だけ抑止（乱数は引き終え済み）
    if (!this.dry && vacant) this.stats.vacant = (this.stats.vacant || 0) + 1;
    this.addBox(b.x0, b.z0, b.x1, b.z1);
    if (car && !this.dry) { this.addCarBox(carP[0], carP[1], carYaw, carM); this.addDriveway(this.frect(f, f.F * 0.5 - 1.8, f.F * 0.5 + 1.8, -4.3, 0.2)); }
    if (!this.dry) this.stats.houses++; b.h = H + 1.5; if (!this.dry) { this.mm.blds.push(b); this.regBld(b, 'house', 'house'); }
    const wallA = f.W(0.2, 0.25), wallB = f.W(wallSplit - 1.8, 0.4), wallC = f.W(wallSplit + 1.8, 0.25), wallD = f.W(f.F - 0.2, 0.4);
    const hasWall = R() < 0.7;
    if (hasWall) { this.addBox(wallA[0], wallA[1], wallB[0], wallB[1], 'w'); this.addBox(wallC[0], wallC[1], wallD[0], wallD[1], 'w'); }
    this.add((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, g => {
      // 道路から見た間口 u、奥行 w。下屋を除く主屋の幅で開口を納める。
      const left = u0 + (annex === 0 ? 3.6 : 0), right = u1 - (annex === 1 ? 3.6 : 0);
      const width = right - left, mid = (w0 + w1) / 2, mesh = g.s;
      const P = (u, w, y) => { const [x, z] = f.W(u, w); return [x, y, z]; };
      const front = [-dirIn[0], 0, -dirIn[1]], across = [-dirIn[1], 0, dirIn[0]];
      const wood = [0.44, 0.32, 0.24], light = [1.08, 1.06, 1.01];
      const siding = (color) => ({ c: color.map(v => v * (vacant ? 0.76 : 1)), lay: L.METAL });
      const wall = siding(floors === 1 ? wood : light), trim = { c: [0.25, 0.23, 0.21] };
      // 既存の筋目を横張りに転用。基礎上端だけに一筋を通し、水切りを示す。
      const shell = (l, r, a, b, h, finish, join = -1) => {
        const edge = (u, w, v, z, n) => {
          const len = Math.hypot(v - u, z - w);
          const strip = (y, top, mat, uv) => mesh.quadN(P(u,w,y), P(v,z,y), P(v,z,top), P(u,w,top), n, mat, uv);
          strip(0, 0.34, siding([0.75, 0.74, 0.71]), [[0.044,0],[0.044,len],[0.009,len],[0.009,0]]);
          strip(0.34, h, finish, [[0,0],[0,len/3],[ (h-0.34)/3.6,len/3],[(h-0.34)/3.6,0]]);
        };
        edge(l,a,r,a,front);
        edge(r,b,l,b,front.map(x => -x));
        if (join !== 0) edge(l,b,l,a,across.map(x => -x));
        if (join !== 1) edge(r,a,r,b,across);
      };
      shell(left, right, w0, w1, H, wall);
      if (ab) {
        shell(annex ? right : u0, annex ? u1 : left, w0 + 0.6, w1 - 1.8, 2.7, siding(wood), 1 - annex);
        mesh.box(ab.x0 - 0.15, 2.7, ab.z0 - 0.15, ab.x1 + 0.15, 2.95, ab.z1 + 0.15, { c: rc });
      }
      const flat = roofT === 'flat', shed = roofT === 'shed', metal = roofT === 'metal';
      const e = shed ? 0 : flat ? 0.2 : 0.4, x = left - e, z = right + e, a = w0 - e, rear = w1 + e;
      const peak = H + (flat ? 0.3 : shed ? 1.4 : metal ? 1.5 : 2);
      const roof = { c: rc, lay: metal || shed ? L.METAL : L.KAWARA };
      const hint = P((left + right) / 2, mid, H + (peak - H) / 3);
      const face = (p,q,r,mat = roof) => {
        const uv = t => mat === wall ? [(t[1]-0.34)/3.6, (t[0]+t[2])/3] : [t[0]/2, t[2]/2];
        mesh.tri(p,q,r,mat,uv(p),uv(q),uv(r),hint);
      };
      const A = P(x,a,H), B = P(z,a,H), C = P(z,rear,shed ? peak : H), D = P(x,rear,shed ? peak : H);
      if (flat) {
        mesh.box(bm.x0 - e, H, bm.z0 - e, bm.x1 + e, peak, bm.z1 + e, { c: [0.7, 0.7, 0.68] });
      } else if (shed) {
        const lowL = P(x,rear,H), lowR = P(z,rear,H);
        face(A,B,C); face(A,C,D);
        face(A,D,lowL,wall); face(B,C,lowR,wall);
        mesh.quadN(lowL,lowR,C,D,front.map(t => -t),wall,
          [[H,0],[H,width],[peak,width],[peak,0]].map(([y,u]) => [(y-0.34)/3.6,u/3]));
      } else {
        // 総二階の勾配屋根は四隅から棟端までの共有辺を隅棟にする。
        const hip = floors === 2;
        const inset = hip ? Math.min((z-x)*0.4, (rear-a)/2) : 0;
        const Lp = P(x+inset,mid,peak), Rp = P(z-inset,mid,peak);
        face(A,B,Rp); face(A,Rp,Lp); face(D,C,Rp); face(D,Rp,Lp);
        mesh.quadN(A,B,C,D,[0,-1,0],trim);
        if (hip) { face(A,D,Lp); face(B,C,Rp); }
        else {
          for (const [u,v] of [[left,x], [right,z]]) {
            face(P(u,a,H),P(u,rear,H),P(u,mid,peak),{ c: wall.c.map(t => t*0.7) });
            for (const w of [a,rear]) mesh.tri(P(v,w,H), P(v,mid,peak), P(v,mid,peak-0.22), trim, undefined, undefined, undefined, hint);
          }
        }
      }
      // HOUSE の上半分から引違いの召合せだけを残す。脇窓・高窓は一枚ガラス。
      const pane = (l,r,y,t,wide,back = false, plane = w0) => {
        const w = back ? w1 + 0.018 : plane - 0.018, end = wide ? 97 : 60;
        mesh.quadN(P(l,w,y),P(r,w,y),P(r,w,t),P(l,w,t),back ? front.map(v => -v) : front,
          { lay: vacant ? L.HOUSE_DARK : L.HOUSE, mat: vacant ? 0 : 3 },
          [[31,60],[end,60],[end,31],[31,31]].map(([u,v]) => [u/256,v/256]));
      };
      // 狭小間口では玄関を下屋へ移し、主屋正面を居間に充てる。
      const entryOnWing = !!ab && width < 3.5;
      const entryW = w0 + (entryOnWing ? 0.6 : 0);
      const door = entryOnWing ? (annex ? right : u0) + 1.4 : left + Math.min(width*0.24, 1.9), jamb = door - 0.64;
      const living = right - 0.36, start = Math.max(door + 1.12, living - (floors === 1 ? 3.4 : 2.6));
      pane(door+0.55,door+0.88,0.85,2.27,false,false,entryW);
      pane(entryOnWing ? left+0.16 : start,living,0.37,2.27,true);
      pane(left+0.28,left+1.18,1.78,2.26,false,true);
      if (floors === 2) pane(Math.max(left+0.25,living-1.82),living,3.74,5.02,true);
      const lip = entryW - Math.max(0.03,e);
      mesh.quadN(P(door-0.46,entryW-0.012,0.14),P(door+0.46,entryW-0.012,0.14),
        P(door+0.46,entryW-0.012,2.28),P(door-0.46,entryW-0.012,2.28),front,siding([0.31, 0.21, 0.15]));
      mesh.quadN(P(jamb,entryW,2.32),P(door+1,entryW,2.32),P(door+1,lip,2.32),P(jamb,lip,2.32),[0,-1,0],trim);
      mesh.quadN(P(jamb,entryW,0),P(jamb,lip,0),P(jamb,lip,2.32),P(jamb,entryW,2.32),across,trim);
      // 室外機・プロパンガス・灯油タンク・物干し・自転車・カーポート
      if (ac) g.det.cbox(side2[0], 0.35, side2[1], 0.8, 0.6, 0.8, { c: [0.88, 0.88, 0.85] });
      if (lpg) for (const k of [0, 1]) { const p = f.W(0.45, w0 + 1 + k * 0.45); g.det.cyl(p[0] - dirIn[1] * 0.2, 0, p[1] + dirIn[0] * 0.2, 0.19, 1.3, 6, { c: [0.85, 0.85, 0.82] }); }
      if (kero) g.det.cbox(back[0], 0.6, back[1], 0.9, 1.2, 0.6, { c: [0.55, 0.6, 0.55] });
      if (laundry) { const a = f.W(f.F * 0.5, w0 - 0.7), c2 = f.W(f.F - 2, w0 - 0.7); g.det.quadN([a[0], 3.1, a[1]], [c2[0], 3.1, c2[1]], [c2[0], 3.8, c2[1]], [a[0], 3.8, a[1]], [-dirIn[0], 0, -dirIn[1]], { c: [1, 1, 1], lay: L.LAUNDRY, mat: 17 }); }
      for (let k = 0; k < bikeN; k++) { const p = f.W(f.F * 0.18 + k * 0.6, w0 - 1.2); this.bike(g.det, p[0], p[1], Math.atan2(dirIn[0], dirIn[1]), k + (b.x0 | 0)); }
      if (carport) { const c0 = f.W(f.F * 0.5 - 1.6, 0.6), c1 = f.W(f.F * 0.5 + 1.6, set - 0.2); for (const p of [c0, c1, f.W(f.F * 0.5 - 1.6, set - 0.2), f.W(f.F * 0.5 + 1.6, 0.6)]) g.det.cyl(p[0], 0, p[1], 0.05, 2.3, 4, { c: [0.75, 0.75, 0.72] }); g.det.box(Math.min(c0[0], c1[0]), 2.3, Math.min(c0[1], c1[1]), Math.max(c0[0], c1[0]), 2.38, Math.max(c0[1], c1[1]), { c: [0.6, 0.66, 0.68] }); }
      if (hasWall) { // 塀：ブロック塀／生垣／アルミフェンス
        const fo = fenceT === 0 ? { c: [0.72, 0.72, 0.7] } : fenceT === 1 ? { c: [0.42, 0.6, 0.35], lay: L.TREE } : { c: [0.55, 0.5, 0.42] }, fh = fenceT === 1 ? 1.4 : fenceT === 2 ? 1.0 : 1.2;
        g.s.box(Math.min(wallA[0], wallB[0]), 0, Math.min(wallA[1], wallB[1]), Math.max(wallA[0], wallB[0]), fh, Math.max(wallA[1], wallB[1]), fo);
        g.s.box(Math.min(wallC[0], wallD[0]), 0, Math.min(wallC[1], wallD[1]), Math.max(wallC[0], wallD[0]), fh, Math.max(wallC[1], wallD[1]), fo);
      }
      if (car) this.bakeCar(g.det, carM, carC, carP[0], carP[1], carYaw);
      if (R && floors === 2 && (b.x1 - b.x0) > 7) { // ベランダ
        const v0 = f.W(f.F * 0.45, w0 - 0.9), v1 = f.W(f.F - 1.6, w0);
        g.s.box(Math.min(v0[0], v1[0]), 2.8, Math.min(v0[1], v1[1]), Math.max(v0[0], v1[0]), 3.8, Math.max(v0[1], v1[1]), { c: [0.85, 0.85, 0.83] });
      }
    });
    this.dry = wasDry;
    if (veto && !wasDry) this.shrubPatch({ cx: (pr.x0 + pr.x1) / 2, cz: (pr.z0 + pr.z1) / 2, hw: (pr.x1 - pr.x0) / 2, hd: (pr.z1 - pr.z0) / 2, yaw: 0 }, rh ? 'house-roadHit' : vEnd ? 'house-endMargin' : 'house-shallow'); // S12：建物を置けなかった区画は低木で埋める（建物ではない）
  }
  // 矩形 b が直線道路の帯（ext+m、端は半円）・曲線道路の帯（corridors、lane除く）にかかるか
  roadHit(b, m = 0.3) {
    for (const r of this.roads) {
      if (r.curve) continue;
      const ns = r.axis === 'ns', e = r.sp.ext + m;
      const across = ns ? Math.max(b.x0 - r.c, r.c - b.x1, 0) : Math.max(b.z0 - r.c, r.c - b.z1, 0);
      if (across >= e) continue;
      const along = ns ? Math.max(r.a - b.z1, b.z0 - r.b, 0) : Math.max(r.a - b.x1, b.x0 - r.b, 0);
      if (Math.hypot(across, along) < e) return true;
    }
    for (const c of this.corridors || []) {
      if (c.lane) continue;
      const e = c.w - 1.0 + m; // corridors の w は ext+1.0
      for (let i = 0; i < c.pts.length - 1; i++) {
        const a = c.pts[i], q = c.pts[i + 1];
        if (Math.max(a[0], q[0]) + e < b.x0 || Math.min(a[0], q[0]) - e > b.x1 || Math.max(a[1], q[1]) + e < b.z0 || Math.min(a[1], q[1]) - e > b.z1) continue;
        for (let k = 0; k <= 4; k++) { // 区間（約5m）を5点で見て、矩形までの距離を測る
          const px = a[0] + (q[0] - a[0]) * k / 4, pz = a[1] + (q[1] - a[1]) * k / 4;
          if (Math.hypot(Math.max(b.x0 - px, px - b.x1, 0), Math.max(b.z0 - pz, pz - b.z1, 0)) < e) return true;
        }
      }
    }
    return false;
  }
  // 道路側は居間と階段、反対側は共用廊下。右端の通路で両面を結ぶ。
  drawApartments(g, f, a, b, front, back, floors, fh, tall) {
    const H = floors * fh, width = b - a;
    const core = b - Math.min(width * 0.43, tall ? 3.6 : 4.9);
    // 奥行のある住棟は広めの間取り。低層は一階段あたり浅い棟で5戸、深い棟で6戸まで。
    const deep = back-front > 12;
    const units = Math.min(tall ? Infinity : deep ? 6 : 5, Math.max(1, Math.round((core - a) / (deep ? 6.4 : 5.4))));
    const bay = (core - a) / units, lip = front - (tall ? 1.25 : 1);
    const P = (u,w,y) => { const [x,z] = f.W(u,w); return [x,y,z]; };
    const n = [-f.inv[0],0,-f.inv[1]], rear = [-n[0],0,-n[2]], up = [0,1,0];
    const side = [n[2],0,-n[0]];
    const wall = { c: [0.88,0.81,0.69] }, edge = { c: [0.69,0.71,0.72] };
    const steel = { c: [0.32,0.38,0.41] }, guard = { c: tall ? [0.54,0.64,0.67] : [0.45,0.51,0.52] };
    const face = (l,r,w,y,t,material,normal = n,uv) =>
      g.s.quadN(P(l,w,y),P(r,w,y),P(r,w,t),P(l,w,t),normal,material,uv);
    const deck = (l,r,w,d,y,material) =>
      g.s.quadN(P(l,w,y),P(r,w,y),P(r,d,y),P(l,d,y),up,material);
    // HOUSE の上半分。引戸には召合せ、高窓と踊り場には単板部分を使う。
    const glass = (l,r,w,y,t,wide = false,normal = n) =>
      face(l,r,w,y,t,{ lay: L.HOUSE, mat: 3 },normal,
        [[31,60],[wide ? 97 : 60,60],[wide ? 97 : 60,31],[31,31]].map(([x,z]) => [x/256,z/256]));
    const rect = this.frect(f,a,b,front,back);
    g.s.box(rect.x0,0,rect.z0,rect.x1,H,rect.z1,{ ...wall, noTop: !tall, top: { lay: L.ROOF, tw: 6 } });
    if (tall) {
      // パラペットの外面と天端を一周させ、階段室だけを笠木より高くする。
      for (const w of [front,back]) {
        const d = w === front ? 0.24 : -0.24;
        face(a,b,w,H,H+0.48,wall,d > 0 ? n : rear);
        face(a+0.24,b-0.24,w+d,H,H+0.48,edge,d > 0 ? rear : n);
        deck(a,b,w,w+d,H+0.48,steel);
      }
      for (const u of [a,b]) {
        const d = u === a ? 0.24 : -0.24;
        g.s.quadN(P(u,front,H),P(u,back,H),P(u,back,H+0.48),P(u,front,H+0.48),
          u === a ? side.map(v => -v) : side,wall);
        g.s.quadN(P(u+d,front+0.24,H),P(u+d,back-0.24,H),P(u+d,back-0.24,H+0.48),P(u+d,front+0.24,H+0.48),
          u === a ? side : side.map(v => -v),edge);
        deck(u,u+d,front+0.24,back-0.24,H+0.48,steel);
      }
      const tower = this.frect(f,core,b-0.035,front-0.55,front+Math.min(5,back-front));
      g.s.box(tower.x0,0,tower.z0,tower.x1,H+2.15,tower.z1,{ c: [0.74,0.68,0.59], top: { lay: L.ROOF, tw: 4 } });
    } else {
      const mid = (front+back)/2, rise = Math.min(1.25,(back-front)*0.105);
      for (const w of [front,back]) {
        const slope = rise / Math.abs(mid-w), dir = w === front ? n : rear;
        g.s.quadN(P(a,w,H),P(b,w,H),P(b,mid,H+rise),P(a,mid,H+rise),
          [dir[0]*slope,1,dir[2]*slope],steel);
        face(a,b,w + (w === front ? -0.02 : 0.02),H-0.16,H,steel,dir);
      }
      for (const u of [a,b]) g.s.tri(P(u,front,H),P(u,back,H),P(u,mid,H+rise),wall,
        undefined,undefined,undefined,P((a+b)/2,mid,H));
    }
    const door = (core+b)/2, half = Math.min(1.15,(b-core)*0.4);
    glass(door-half,door+half,front-(tall ? 0.58 : 0.03),0.04,2.38,true);
    // 低層の庇は二階踊り場の先端に取り付ける。
    const canopy = front-(tall ? 2.15 : 1.25), head = tall ? 2.67 : fh+0.05;
    deck(core,b,canopy,tall ? front-0.55 : lip,head,steel);
    face(core,b,canopy,head-0.24,head,{ c: [0.94,0.73,0.41] });
    for (let k = 0; k < floors; k++) {
      const y = k*fh;
      for (let j = 0; j < units; j++) {
        const u = a+j*bay, center = u+bay*(j%2 ? 0.58 : 0.42);
        const h = Math.min(1.62,bay*0.32);
        glass(center-h,center+h,front-0.025,y+0.18,y+2.23,true);
        glass(u+bay*0.18,u+bay*0.46,back+0.025,y+1.58,y+2.19,false,rear);
        if (tall) face(u+bay*0.62,u+bay*0.62+Math.min(0.94,bay*0.28),back+0.03,y+0.06,y+2.13,steel,rear);
        if (k && j) g.det.quadN(P(u,front,y+0.16),P(u,lip,y+0.16),
          P(u,lip,y+2.2),P(u,front,y+2.2),side,wall);
        if (k && tall) {
          const q = f.W(u+bay*(j%2 ? 0.12 : 0.88),front-0.48);
          g.det.cbox(q[0],y+0.36,q[1],0.68,0.56,0.68,edge);
        }
      }
      if (!k) continue;
      for (const [w,d,r,normal] of [[lip,front,core,n],[back+0.88,back,b,rear]]) {
        deck(a,r,w,d,y+0.05,edge);
        face(a,r,w,y-0.14,y+0.05,edge,normal);
        face(a,r,w,y+0.05,y+1.1,guard,normal);
      }
      if (tall) {
        glass(door-0.44,door+0.44,front-0.58,y-0.36,y+1.64);
      } else {
        // 階ごとに折り返す外階段。斜路の側桁と手すりを踊り場に接続。
        const landing = Math.min(0.82,(b-core)*0.21);
        const l = k%2 ? core+landing : b-landing, r = k%2 ? b : core;
        const stop = r+Math.sign(l-r)*landing;
        const low = y-fh+0.05, high = y+0.05;
        g.s.quadN(P(l,front,low),P(l,lip,low),P(stop,lip,high),P(stop,front,high),up,edge);
        for (const h of [0,0.98]) g.s.quadN(P(l,lip,low+h-0.12),P(stop,lip,high+h-0.12),
          P(stop,lip,high+h),P(l,lip,low+h),n,steel);
        deck(stop,r,lip,front,high,edge);
        face(stop,r,lip,high,high+1.02,guard);
      }
    }
  }
  apartment(pr, side, R, end = null) {
    const f = this.frame(pr, side), D = Math.min(f.D, 22);
    const w0 = 6, w1 = Math.min(D - 1, 16), [m0, m1] = this.endMargins(f.F, end, 4);
    const b = this.frect(f, m0, f.F - m1, w0, w1), bOld = this.frect(f, 1, f.F - 1, w0, w1);
    if (bOld.x1 - bOld.x0 < 4 || bOld.z1 - bOld.z0 < 4 || this.railBlock(this.frect(f, 0, f.F, 0, f.D))) return;
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const fmax = maxFloors(cx, cz, 'apt');
    const floors = Math.min(fmax, 2 + (R() < 0.4 ? 1 : 0)), fh = floorHeight(2.9, R), H = floors * fh;
    pickApt(R); // 旧配色・階段型の抽選位置を保持
    if (f.F - 2 >= 10) R();
    const wasDry = this.dry, rhA = this.roadHit(b, 0.3); if (rhA) this.dry = true; // 道路帯にかかるなら登録・描画だけ抑止（抽選は回す）
    this.addBox(b.x0, b.z0, b.x1, b.z1); if (!this.dry) this.stats.buildings++; b.h = H; if (!this.dry) { this.mm.blds.push(b); this.regBld(b, 'apartment', 'apartment'); }
    const cars = [];
    for (let k = 0; k < Math.floor((f.F - 2) / 2.6); k++) if (R() < 0.6) { const m = pickFit(R, 'res', 4.7, 2.2); if (m) cars.push([f.W(1.5 + k * 2.6, 0.6 + m.L / 2), m, pickColor(m, R)]); } // アパートの駐車場：乗用車・軽だけ
    const yaw = Math.atan2(f.inv[0], f.inv[1]);
    if (!this.dry) for (const [p, m] of cars) this.addCarBox(p[0], p[1], yaw, m);
    this.add(cx, cz, g => {
      this.drawApartments(g, f, m0, f.F - m1, w0, w1, floors, fh, false);
      const lr = this.frect(f, 0.5, f.F - 0.5, 0, 5.4);
      g.d1.flat(lr.x0, lr.z0, lr.x1, lr.z1, 0, { c: [0.9, 0.9, 0.9], mat: 7, lay: L.ASPHALT }, 8);
      for (const [p, m, cc] of cars) this.bakeCar(g.det, m, cc, p[0], p[1], yaw);
    });
    this.dry = wasDry;
    if (rhA && !wasDry) this.shrubPatch({ cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, hw: (b.x1 - b.x0) / 2, hd: (b.z1 - b.z0) / 2, yaw: 0 }, 'apartment-roadHit');
  }
  tsukiParking(pr, side, R) {
    const f = this.frame(pr, side);
    const lr = this.frect(f, 0.5, f.F - 0.5, 0, Math.min(f.D, 18));
    this.staticLot(f, lr, R, L.SG_TSUKI, 0.6);
  }
  smallShop(pr, side, R) {
    const f = this.frame(pr, side);
    const signs = [L.SG_SHOP1, L.SG_SHOP2, L.SG_SHOP3, L.SG_SHOP4, L.SG_SHOP5, L.SG_SHOP6, L.SG_SHOP7, L.SG_RAMEN];
    const closed = R() < 0.3; this.stats.shutters = (this.stats.shutters || 0) + (closed ? 1 : 0);
    this.building(f, 1, f.F - 1, 3.0, Math.min(f.D - 1, 12), { floors: 1, fh: 2.9, lay: L.HOUSE, tw: 7, th: 5.8, glay: closed ? L.SHUTTER : L.SHOP, fh0: 3.4, col: PAL_HOUSE[R() * 10 | 0], sign: closed ? L.SG_KASHI : signs[R() * signs.length | 0], R });
    if (!closed && R() < 0.5) { const p = f.W(0.7, 0.8); this.add(p[0], p[1], g => this.nobori(g.det, p[0], p[1], Math.atan2(f.inv[0], f.inv[1]))); }
    if (!closed && R() < 0.35) { const p = f.W(f.F - 1.4, 1.0); this.addBox(p[0] - 0.5, p[1] - 0.5, p[0] + 0.5, p[1] + 0.5, 'p'); this.stats.vending = (this.stats.vending || 0) + 1; this.add(p[0], p[1], g => this.vending(g, p[0], p[1], Math.atan2(-f.inv[0], -f.inv[1]), (p[0] * 3 + p[1]) & 3)); }
  }
  // 汎用建物（frame座標で配置、正面は道路側）
  // 駅前専用。道路に沿う x と奥行 z で外周をたどり、開口の折返しも同じ辺で張る。
  drawStationBuilding(g, f, u0, u1, w0, w1, o, H, tank) {
    const W = u1 - u0, D = w1 - w0, M = W / 2, h = o.fh0, dept = o.stationUse === 'dept';
    const point = (x, y, z) => {
      const [a, b] = f.W(u0 + x, w0 + z);
      return [a, y, b];
    };
    const silver = { c: [0.87, 0.9, 0.92], lay: L.METAL };
    const stone = { c: [1.36, 1.27, 1.13], lay: L.ROOF }; // 既存の粒状面と横目地
    const trim = { c: dept ? [0.44, 0.35, 0.26] : [0.34, 0.4, 0.45] };
    const shade = { c: [0.19, 0.23, 0.26] }, glass = { c: [0.34, 0.49, 0.57] };
    const ribbon = { c: [0.94, 0.97, 1], mat: 3, lay: L.OFFICE2 };
    const wall = (x, z, X, Z, low, high, mat) => {
      const a = point(x, low, z), b = point(X, low, Z), len = Math.hypot(X - x, Z - z);
      const n = [(a[2] - b[2]) / len, 0, (b[0] - a[0]) / len];
      const u = mat === ribbon ? Math.max(1, Math.round(len / 1.65)) / 8 : len / 9;
      const v = mat === ribbon ? o.floors / 4 : (high - low) / 3.2;
      g.s.quadN(a, b, point(X, high, Z), point(x, high, z), n, mat,
        mat.mat === 16 ? undefined : [[0, v], [u, v], [u, 0], [0, 0]]);
    };
    const front = (x, X, low, high, mat, z = 0) => wall(x, z, X, z, low, high, mat);
    const slab = (x, X, z, Z, y, mat, ny = 1) => g.s.quadN(point(x, y, z), point(X, y, z),
      point(X, y, Z), point(x, y, Z), [0, ny, 0], mat);
    const perimeter = (x, X, z, Z, low, high, mat) => {
      front(x, X, low, high, mat, z);
      wall(X, z, X, Z, low, high, mat);
      wall(X, Z, x, Z, low, high, mat);
      wall(x, Z, x, z, low, high, mat);
    };
    const edge = dept ? stone : silver, core = Math.min(7, W * 0.23);
    const half = dept ? 6 : 2.4, left = M - half, right = M + half;
    const reveal = dept ? 0.65 : 0.48, head = h - 0.45;
    if (dept) {
      // 売場を囲う石壁。両端の見切りと上部の蛇腹、両角まで回るショーウインドー。
      perimeter(0, W, 0, D, h, H - 0.6, stone);
      perimeter(0, W, 0, D, H - 0.6, H, trim);
      wall(W, D, 0, D, 0, h, stone);
      for (const side of [-1, 1]) {
        const x = side < 0 ? 0 : W, a = side < 0 ? 0 : right, b = side < 0 ? left : W;
        const flank = (z, Z, y, Y, mat) => wall(x, side < 0 ? Z : z, x, side < 0 ? z : Z, y, Y, mat);
        flank(9, D, 0, h, stone);
        flank(0, 9, 0, 0.55, trim);
        flank(0, 9, 0.55, head, glass);
        flank(0, 9, head, h, trim);
        front(a, b, 0, 0.55, trim);
        front(a, b, 0.55, head, glass);
        for (const t of [0.21, 0.52, 0.83]) {
          const pier = a + (b - a) * t;
          front(pier - 0.42, pier + 0.42, 0, head, stone, -0.04);
          front(pier - 0.045, pier + 0.045, h, H - 0.6, trim, -0.04);
        }
      }
    } else {
      // 片側コアと外周柱で連窓を切る。奥のサービス帯には窓を回さない。
      front(0, core, 0, H, silver);
      front(core, core + 0.32, 0, H, trim);
      front(core + 0.32, left, 0, head, glass);
      front(right, W - 0.8, 0, head, glass);
      front(W - 0.8, W, 0, H, silver);
      const pier = W * 0.69;
      front(core + 0.32, pier, h, H, ribbon);
      front(pier, pier + 0.65, h, H, silver);
      front(pier + 0.65, W - 0.8, h, H, ribbon);
      wall(0, D, 0, 0, 0, H, silver);
      wall(W, 0, W, D, 0, h, trim);
      wall(W, 0, W, 0.8, h, H, silver);
      wall(W, 0.8, W, D - 5, h, H, ribbon);
      wall(W, D - 5, W, D, h, H, silver);
      wall(W, D, core, D, 0, h, trim);
      wall(W, D, core, D, h, H, ribbon);
      wall(core, D, 0, D, 0, H, silver);
    }
    // 風除室の袖・天井・敷居と欄間。百貨店は三連の入口、事務所は両開き。
    front(dept ? 0 : core + 0.32, dept ? W : W - 0.8, head, h, trim);
    wall(left, 0, left, reveal, 0, head, edge);
    wall(right, reveal, right, 0, 0, head, edge);
    slab(left, right, 0, reveal, head, shade, -1);
    slab(left, right, 0, reveal, 0.025, edge);
    front(left, right, 0, 2.55, shade, reveal);
    front(left, right, 2.55, head, glass, reveal);
    for (const t of (dept ? [-4, -2, 0, 2, 4] : [-1.35, 0, 1.35]))
      front(M + t - 0.055, M + t + 0.055, 0, 2.55, edge, reveal - 0.04);
    front(left, right, 2.5, 2.62, edge, reveal - 0.04);
    if (H > 9) {
      const span = dept ? 10 : 4;
      slab(M - span, M + span, -3, 0, head, trim, -1);
      slab(M - span, M + span, -3, 0, head + 0.24, edge);
      front(M - span, M + span, head, head + 0.24, edge, -3);
      wall(M - span, 0, M - span, -3, head, head + 0.24, edge);
      wall(M + span, -3, M + span, 0, head, head + 0.24, edge);
    }
    slab(0, W, 0, D, H, { c: [0.54, 0.56, 0.56] });
    perimeter(0, W, 0, D, H, H + 0.8, edge);
    const ad = o.roofSign != null && H > 10, width = Math.min(W * 0.608, 14);
    if (dept) {
      // 広告の下を通る石の台輪と背面の支持フィン。
      perimeter(M - 9, M + 9, 1.55, 2.6, H, H + 1.2, trim);
      slab(M - 9, M + 9, 1.55, 2.6, H + 1.2, stone);
      for (const x of [M - 6, M, M + 6]) wall(x, 1.55, x, 2.6, H + 1.2, H + 1 + width / 4, trim);
    } else {
      const top = H + (tank ? 3.5 : H > 8 ? 1.65 : 0.8);
      perimeter(1, core + 2, 2, D * 0.55, H, top, silver);
      slab(1, core + 2, 2, D * 0.55, top, shade);
      front(1, core + 2, top - 0.24, top, trim, 1.96);
      if (ad) front(M - width / 2, M + width / 2, H, H + 1, trim, 1.55);
    }
    const sign = lay => ({ c: [1, 1, 1], mat: 16, lay });
    if (dept) front(left, right, h + 0.25, h + 3.25, sign(o.sign), -0.06);
    if (ad) front(M - width / 2, M + width / 2, H + 1, H + 1 + width / 4, sign(o.roofSign), 1.5);
  }
  // 銀座と区画U専用。通りから見て右が +x、店内が +z。
  drawStore(s, f, u0, u1, w0, w1, o, H) {
    const W = u1 - u0, D = w1 - w0, M = W / 2, large = o.supermarket;
    const point = (x, y, z) => {
      const [a, b] = f.W(u0 + x, w0 + z);
      return [a, y, b];
    };
    const metal = { c: o.col, lay: L.METAL }, plaster = { c: o.col };
    const trim = { c: large ? [0.73, 0.76, 0.76] : [0.39, 0.31, 0.25] };
    const dark = { c: [0.19, 0.21, 0.22] }, glass = { c: [0.28, 0.41, 0.46] };
    const display = { c: [0.93, 0.93, 0.89], mat: 3, lay: L.SHOP };
    const sign = { c: [1, 1, 1], mat: 16, lay: o.sign };
    const wall = (x, z, X, Z, lo, hi, mat, uv) => {
      const a = point(x, lo, z), b = point(X, lo, Z), len = Math.hypot(X - x, Z - z);
      const n = [(a[2] - b[2]) / len, 0, (b[0] - a[0]) / len];
      if (mat === metal) uv = [[0, 1], [len / 10, 1], [len / 10, 0], [0, 0]];
      s.quadN(a, b, point(X, hi, Z), point(x, hi, z), n, mat, uv);
    };
    const front = (x, X, lo, hi, mat, z = 0, uv) => wall(x, z, X, z, lo, hi, mat, uv);
    const slab = (x, X, z, Z, y, mat, ny = 1) => s.quadN(point(x, y, z), point(X, y, z),
      point(X, y, Z), point(x, y, Z), [0, ny, 0], mat);
    const shell = large ? metal : plaster;
    wall(0, D, 0, 0, 0, H, shell);
    wall(W, 0, W, D, 0, H, shell);
    wall(W, D, 0, D, 0, H, shell);
    slab(0, W, 0, D, H, large ? metal : { c: [0.85, 0.82, 0.76], lay: L.ROOF });

    // 引戸の召し合わせと無目。開口の奥まで床を張り、正面壁は通さない。
    const l = large ? M - 3.6 : 0.24, r = large ? M + 3.6 : Math.min(3.24, W * 0.48);
    const depth = large ? 2.5 : 0.52, head = large ? 3.3 : 2.55, mid = (l + r) / 2;
    wall(l, 0, l, depth, 0, head, trim);
    wall(r, depth, r, 0, 0, head, trim);
    slab(l, r, 0, depth, head, dark, -1);
    slab(l, r, 0, depth, 0.025, { c: [0.57, 0.55, 0.51] });
    front(l, r, 0, head, glass, depth);
    front(mid - 0.04, mid + 0.04, 0, head, trim, depth - 0.025);
    front(l, r, head - 0.44, head - 0.34, dark, depth - 0.05);
    if (large) {
      // 保管壁の間に展示窓と風除室。外扉は左右に開いた状態。
      front(0, l - 6, 0, H, metal);
      front(r + 6, W, 0, H, metal);
      front(l - 6, r + 6, head, H, plaster);
      for (const x of [l - 6, r]) {
        front(x, x + 6, 0, head, trim);
        front(x + 0.33, x + 5.67, 0.48, head - 0.15, display, -0.04);
      }
      for (const x of [l, r - 1.65]) {
        front(x, x + 1.65, 0, head, { c: [0.43, 0.59, 0.64] });
        front(x + 0.78, x + 0.87, 0, head, trim, -0.04);
      }
      front(l, r, 2.65, head, dark, -0.08);
      slab(l, r, -0.9, 0, head, dark, -1);
      slab(l, r, -0.9, 0, head + 0.21, trim);
      front(l, r, head, head + 0.21, trim, -0.9);
      wall(l, 0, l, -0.9, head, head + 0.21, trim);
      wall(r, -0.9, r, 0, head, head + 0.21, trim);
      front(l, r, 3.74, 5.54, sign, -0.07);
      front(0, W, H - 0.32, H + 0.48, trim, -0.05);
      wall(0, D, 0, -0.05, H, H + 0.48, trim);
      wall(W, -0.05, W, D, H, H + 0.48, trim);
      return;
    }

    // 戸境の柱と腰壁。閉店時も引戸は陳列面から独立。
    front(0, l, 0, 3.6, trim);
    front(r, W, 0, 3.6, trim);
    front(l, r, head, 3.6, trim);
    front(r + 0.16, W - 0.24, 0.31, head, o.glay === L.SHUTTER ? { lay: L.SHUTTER } : display, -0.035);
    front(0, W, 3.6, H, plaster);
    front(l, r, 3.78, 3.78 + (r - l) / 4, sign, -0.07);
    // HOUSE の一室だけを切り出し、看板の上は欄間分の壁を残す。
    for (let k = 0; k < o.floors; k++) {
      const y = 4.72 + k * o.fh, x = k ? l : W * 0.51;
      front(x, x + Math.min(3.8, W * 0.44), y, y + 1.45, { c: o.col, lay: L.HOUSE, mat: 3 },
        -0.03, [[0.08, 0.4], [0.42, 0.4], [0.42, 0.08], [0.08, 0.08]]);
    }
    slab(0, W, -0.26, 0, H, trim);
    front(0, W, H - 0.16, H, trim, -0.26);
    slab(0, W, -0.26, 0, H - 0.16, dark, -1);
    // 連続庇の下に巻取りケース、傾斜布、前垂れ、三角の袖。
    const a = 0.2, b = W - a, cloth = { c: o.awning };
    front(a, b, 3.06, 3.25, trim, -0.19);
    slab(a, b, -0.19, 0, 3.06, dark, -1);
    slab(a, b, -0.19, 0, 3.25, trim);
    const len = Math.hypot(1.24, 0.5);
    s.quadN(point(a, 3.12, -0.19), point(b, 3.12, -0.19), point(b, 2.62, -1.43), point(a, 2.62, -1.43),
      [-f.inv[0] * 0.5 / len, 1.24 / len, -f.inv[1] * 0.5 / len], cloth);
    front(a, b, 2.44, 2.62, cloth, -1.43);
    for (const x of [a, b]) s.tri(point(x, 3.12, -0.19), point(x, 2.62, -1.43),
      point(x, 2.62, -0.19), cloth, undefined, undefined, undefined, point(M, 2.8, -0.6));
  }
  // 店舗の棚やポスターを含まないガラス部分だけを使い、方立の間隔を室幅に合わせる。
  civicGlass(s, a, b, y, h, n, bays, c) {
    const u = bays / 4;
    s.quadN([a[0], y, a[1]], [b[0], y, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], n,
      { c, mat: 3, lay: L.SHOP }, [[0, .56], [u, .56], [u, .405], [0, .405]]);
  }
  drawHall(s, f, l, r, w, large = false) {
    const W = r - l, n = [-f.inv[0], 0, -f.inv[1]];
    const front = (a, b, y, h, bays, tint) => this.civicGlass(s, f.W(a, w - .025), f.W(b, w - .025), y, h, n, bays, tint);
    const m = large ? l + W / 2 : l + W * .24, e = Math.min(large ? 2.6 : 1.1, W * .17);
    front(m - e, m + e, .04, large ? 2.8 : 2.42, large ? 4 : 2, [.36, .48, .51]);
    const room = (a, b) => front(a, b, .65, large ? 3 : 2.65, Math.max(2, Math.round((b - a) / 1.55)), [.59, .77, .79]);
    room(m + e + W * .08, r - W * .07);
    if (large) {
      room(l + W * .07, m - e - W * .08);
      return; // 宮前は独立柱付きの既存下屋を使用
    }
    // 切妻の出300mm内で下屋を片流れにし、木の鼻隠しと袖を付ける。
    const a = m - e * 1.3, b = m + e * 1.3;
    const p = (x, y, d) => { const [X, Z] = f.W(x, w - d); return [X, y, Z]; };
    const wood = { c: [.52, .36, .24] };
    s.quadN(p(a, 2.8, 0), p(b, 2.8, 0), p(b, 2.7, .3), p(a, 2.7, .3),
      [n[0] / Math.sqrt(10), 3 / Math.sqrt(10), n[2] / Math.sqrt(10)], { c: [.24, .32, .33] });
    s.quadN(p(a, 2.7, .3), p(b, 2.7, .3), p(b, 2.5, .3), p(a, 2.5, .3), n, wood);
    s.quadN(p(a, 2.5, 0), p(b, 2.5, 0), p(b, 2.5, .3), p(a, 2.5, .3), [0, -1, 0], wood);
    for (const x of [a, b]) s.quadN(p(x, 0, .26), p(x + .11, 0, .26), p(x + .11, 2.5, .26), p(x, 2.5, .26), n, wood);
  }
  drawCivic(s, f, l, r, w, back, o, H) {
    const med = o.civic === 'hospital', m = (l + r) / 2, W = f.W;
    const n = [-f.inv[0], 0, -f.inv[1]], t = [n[2], 0, -n[0]];
    const p = (x, y, d) => { const [X, Z] = W(x, d); return [X, y, Z]; };
    const wall = (a, b, y, h, normal, opt, u = 1, v = 1) =>
      s.quadN(p(a[0], y, a[1]), p(b[0], y, b[1]), p(b[0], h, b[1]), p(a[0], h, a[1]),
        normal, opt, [[0, v], [u, v], [u, 0], [0, 0]]);
    const face = (a, b, y, h, d, opt) => wall([a, d], [b, d], y, h, n, opt, (b - a) / 3, (h - y) / 3);
    const glass = (a, b, y, h, d, tint) => this.civicGlass(s, W(a, d), W(b, d), y, h, n, Math.round((b - a) / 1.65), tint);
    const stone = { lay: L.SIDEWALK, c: [1.25, 1.24, 1.2] }, white = { lay: L.SIDEWALK, c: [1.44, 1.53, 1.64] };
    const trim = { c: med ? [.12, .46, .49] : [.23, .29, .29] }, base = med ? white : stone;
    const roof = this.frect(f, l, r, w, back);
    s.flat(roof.x0, roof.z0, roof.x1, roof.z1, H, { lay: L.ROOF, c: o.col }, 8);
    const bandEdge = { c: o.col };
    // 屋上外縁の立ち上がり。ヘリポート円周には触れない。
    for (const k of [-1, 1]) {
      const x = k < 0 ? l : r, d = k < 0 ? back : w;
      for (const dir of [-1, 1]) {
        wall([x, w], [x, back], H, H + .8, t.map(v => k * dir * v), bandEdge);
        wall([l, d], [r, d], H, H + .8, n.map(v => k * dir * v), bandEdge);
      }
    }
    // 病棟は救急側に設備コア、庁舎は中央に吹抜けと縦動線。窓台を階ごとに共有。
    const A = med ? l + 12 : m - 8, B = med ? m - 5 : m + 8;
    const wings = med ? [[A, B], [B + 10, r - 2]] : [[l + 2, A], [B, r - 2]];
    const core = med ? white : stone;
    face(l, wings[0][0], 4.5, H, w, core);
    face(wings[0][1], wings[1][0], 4.5, H, w, core);
    face(r - 2, r, 4.5, H, w, core);
    const band = med ? white : { c: [.83, .81, .74] };
    for (const [a, b] of wings) {
      let bottom = 4.5;
      for (let i = 0; i < o.floors; i++) {
        const y = 4.5 + i * o.fh + (med ? .95 : .78), h = y + (med ? 1.52 : 2.08);
        face(a, b, bottom, y, w, band);
        glass(a, b, y, h, w, med ? [.52, .67, .75] : [.35, .53, .59]);
        bottom = h;
      }
      face(a, b, bottom, H, w, band);
    }
    // 背面と側面は病室・執務室の区間だけ既存の腰窓材を割り付ける。
    const rooms = { c: med ? [1, 1, 1] : [.91, .89, .82], lay: L.OFFICE, mat: 3 };
    wall([l, back], [r, back], 0, 4.5, n.map(x => -x), base, (r - l) / 3, 1.5);
    wall([l, back], [r, back], 4.5, H, n.map(x => -x), rooms, (r - l) / 18, o.floors / 4);
    for (const x of [l, r]) {
      const normal = x === l ? t.map(v => -v) : t, end = med && x === l ? 50 : back - 6;
      if (med && x === l) {
        // 救急扉と枠は外壁と同一面に納める。
        wall([x, w], [x, 54.5], 0, 4.5, normal, base, (54.5 - w) / 3, 1.5);
        wall([x, 54.5], [x, 61.5], 4, 4.5, normal, base, 7 / 3, .5 / 3);
        wall([x, 61.5], [x, back], 0, 4.5, normal, base, (back - 61.5) / 3, 1.5);
      } else wall([x, w], [x, back], 0, 4.5, normal, base, (back - w) / 3, 1.5);
      wall([x, w], [x, end], 4.5, H, normal, rooms, (end - w) / 18, o.floors / 4);
      wall([x, end], [x, back], 4.5, H, normal, core, (back - end) / 3, (H - 4.5) / 3);
    }
    const edge = med ? 7 : 6;
    for (const [a, b] of [[l, m - edge], [m + edge, r]]) {
      face(a, b, 0, .42, w, base);
      glass(a, b, .42, 3.85, w, [.69, .86, .88]);
      face(a, b, 3.85, 4.5, w, trim);
    }
    glass(m - edge, m + edge, 0, 4.5, w, [.29, .44, .49]);
    glass(m - 3, m + 3, 0, 2.85, w - .035, [.73, .86, .88]);
    face(m - 3, m + 3, 2.85, 3.12, w - .04, trim);
    if (med) {
      // 側面の救急車寄せにのみ朱色の門型枠。庇・サインと屋上はhospitalPostが担当。
      const side = t.map(v => -v), red = { c: [.79, .1, .08] };
      this.civicGlass(s, W(l, 55), W(l, 61), 0, 3.35, side, 4, [.38, .48, .52]);
      for (const z of [54.5, 61]) wall([l, z], [l, z + .5], 0, 3.35, side, red);
      wall([l, 54.5], [l, 61.5], 3.35, 4, side, red);
    } else {
      const slab = (a, b, d, e, y, dir, opt) =>
        s.quadN(p(a, y, d), p(b, y, d), p(b, y, e), p(a, y, e), [0, dir, 0], opt);
      for (const x of [m - 6, m + 5]) {
        face(x, x + 1, 0, 3.8, w - 3, stone);
        for (const j of [0, 1]) wall([x + j, w - 3], [x + j, w], 0, 3.8, j ? t : t.map(v => -v), stone, 1, 1.3);
      }
      slab(m - 6, m + 6, w - 3, w, 3.8, -1, trim);
      slab(m - 6, m + 6, w - 3, w, 4.5, 1, stone);
      face(m - 6, m + 6, 3.8, 4.5, w - 3, stone);
      for (const k of [-1, 1]) {
        const x = m + k * 6;
        wall([x, w - 3], [x, w], 3.8, 4.5, t.map(v => k * v), stone);
      }
      glass(m - 4, m + 4, 7.5, H - 1, w - .04, [.42, .59, .62]);
      const screen = { lay: L.METAL, c: [.66, .69, .66] };
      for (const k of [-1, 1]) {
        const x = m + k * 11, d = w + 15 - k * 4;
        wall([x, w + 11], [x, w + 19], H, H + .9, t.map(v => k * v), screen, 3);
        wall([m - 11, d], [m + 11, d], H, H + .9, n.map(v => k * v), screen, 8);
      }
    }
  }
  // 工業団地の主棟。正面を基準に屋根断面を奥へ通し、両妻を閉じる。
  drawIndustrial(s, f, u0, u1, w0, w1, H, o, b, n) {
    const dock = o.roof === 'gable', bays = dock ? 8 : 4, width = u1 - u0;
    const pitch = (width - 6) / bays, mid = (u0 + u1) / 2;
    const steel = { c: [.24, .32, .38] }, glass = { c: [.32, .56, .65], mat: 3 };
    const base = dock ? 1.2 : .85;
    s.box(b.x0, 0, b.z0, b.x1, base, b.z1, { ...steel, noTop: true });
    s.box(b.x0, base, b.z0, b.x1, H, b.z1, { c: o.col, side: { lay: L.METAL, tw: 6, th: H }, noTop: true });
    const front = (a, end, lo, hi, off, style) =>
      s.panel(...f.W(a, w0), ...f.W(end, w0), lo, hi, off, n, style);
    front(u0, u1, H - .38, H, .055, steel);
    for (let k = 0; k <= bays; k++) {
      const u = u0 + 3 + k * pitch;
      front(u - .24, u + .24, base, H - .38, .035, { c: [.46, .53, .57] });
      if (!dock && k < bays) {
        front(u + 2, u + pitch - 2, 7, 8.53, .045, steel);
        this.civicGlass(s, f.W(u + 2.2, w0 - .09), f.W(u + pitch - 2.2, w0 - .09), 7.17, 8.39, n, 12, [.67, .85, .9]);
      }
    }
    if (dock) {
      // 待機場寄りの配車事務室だけに連窓を設ける。
      front(u1 - 10, u1 - 3.8, 7.05, 9.25, .05, steel);
      this.civicGlass(s, f.W(u1 - 9.8, w0 - .1), f.W(u1 - 4, w0 - .1), 7.25, 9.05, n, 4, [.7, .83, .9]);
    }
    front(mid - 3.2, mid + 3.2, o.signY + .25, o.signY + 1.85, .12, { c: [1, 1, 1], mat: 16, lay: o.sign });
    const point = (u, y, w) => { const [x, z] = f.W(u, w); return [x, y, z]; };
    const metal = { c: [.61, .67, .71], lay: L.METAL };
    const slope = (a, y, end, top, style) => {
      const dx = end - a, dy = top - y, len = Math.hypot(dx, dy);
      const normal = [f.inv[1] * dy / len, dx / len, -f.inv[0] * dy / len];
      const repeats = (w1 - w0) / 5;
      s.quadN(point(a, y, w0), point(a, y, w1), point(end, top, w1), point(end, top, w0),
        normal, style, [[0, 1], [repeats, 1], [repeats, 0], [0, 0]]);
    };
    const count = dock ? 1 : bays * 3, span = width / count;
    for (let i = 0; i < count; i++) {
      const a = u0 + i * span, end = a + span, peak = dock ? mid : end - .75;
      const top = H + (dock ? span * .035 : 3);
      if (!dock) {
        // 採光面の妻側見付け。上端を斜面の内側に収める。
        s.quadN(point(end - 1.15, H, w0 - .04), point(end, H, w0 - .04),
          point(peak, top, w0 - .04), point(peak - .4, top - .14, w0 - .04), n, steel);
      }
      slope(a, H, peak, top, metal);
      slope(peak, top, end, H, dock ? metal : glass);
      for (const w of [w0, w1]) {
        s.tri(point(a, H, w), point(end, H, w), point(peak, top, w),
          { c: [.64, .71, .75] }, [0, 0], [1, 0], [1, 1], point(peak, H, (w0 + w1) / 2));
        if (dock) {
          const outward = w === w0 ? n : n.map(v => -v), edge = w + (w === w0 ? -.08 : .08);
          for (const u of [a, end]) s.quadN(point(u, H, edge), point(peak, top, edge),
            point(peak, top - .42, edge), point(u, H - .42, edge), outward, steel);
        }
      }
    }
  }
  // 客室の間口を約3.1mで割り切り、階段室の両脇で外壁を折り返す。
  hotelFloors(g, b, base, H) {
    const { x0, x1, z0, z1 } = b, lobby = base + 3.6;
    const tile = { c: [0.91, 0.88, 0.81] }, bronze = { c: [0.38, 0.32, 0.27] };
    for (const [x, z, dx, dz, len] of [
      [x0,z1,1,0,x1-x0], [x1,z0,-1,0,x1-x0], [x0,z0,0,1,z1-z0], [x1,z1,0,-1,z1-z0]
    ]) {
      const n = [-dz, 0, dx], at = (u, d) => [x + dx*u + dz*d, z + dz*u - dx*d];
      const face = (a, b, d, y, h, mat, u = 1, v = 1) =>
        g.panel(...at(a,d), ...at(b,d), y, h, 0, n, mat, [[0,v],[u,v],[u,0],[0,0]]);
      face(0,len,0,base,lobby-0.38,{ c:[0.93,0.83,0.7], mat:3, lay:L.OFFICE2 },len/16,0.25);
      face(0,len,0,lobby-0.38,lobby,bronze);
      const cuts = dx ? [1.2,26,32,len-1.2] : [1.2,13.6,19,len-1.2];
      // 笠木は外周と内周を一続きにし、隅の重複面を省く。
      face(0,len,0,H,H+0.8,tile);
      g.panel(...at(0.25,0.25),...at(len-0.25,0.25),H,H+0.8,0,[dz,0,-dx],tile);
      const cap = (u,d) => { const [X,Z]=at(u,d); return [X,H+0.8,Z]; };
      g.quadN(cap(0,0),cap(len,0),cap(len-0.25,0.25),cap(0.25,0.25),[0,1,0],tile);
      face(0,cuts[0],0,lobby,H,tile);
      face(cuts.at(-1),len,0,lobby,H,tile);
      for (let i=0; i<cuts.length-1; i++) {
        const a=cuts[i], end=cuts[i+1];
        if (i%2) {
          face(a,end,0,lobby,H,{ c:[0.56,0.52,0.47] });
          face(a+0.5,a+1.5,-0.03,lobby,H,{ c:[0.64,0.7,0.74], mat:3, lay:L.OFFICE2 },0.125,3);
          continue;
        }
        const d = i===2 ? 0.85 : 0.42;
        face(a,end,d,lobby,H,{ c:[1,1,1], mat:3, lay:L.HOTEL },Math.round((end-a)/3.1)/8,3);
        for (const u of [a,end]) {
          const sign = u===a ? 1 : -1;
          g.panel(...at(u,0),...at(u,d),lobby,H,0,[dx*sign,0,dz*sign],tile);
        }
        const point = (u,y,r) => { const [X,Z]=at(u,r); return [X,y,Z]; };
        for (const y of [lobby,H]) g.quadN(point(a,y,0),point(end,y,0),point(end,y,d),point(a,y,d),[0,y===H?-1:1,0],bronze);
      }
    }
    g.flat(x0,z0,x1,z1,H,{ c:[0.76,0.76,0.73], lay:L.ROOF },8);
  }

  building(f, u0, u1, w0, w1, o) {
    const b = this.frect(f, u0, u1, w0, w1), R = o.R;
    if (b.x1 - b.x0 < 2 || b.z1 - b.z0 < 2 || this.railBlock(b)) return null;
    const fh0 = o.fh0 ?? o.fh, H = fh0 + o.floors * o.fh;
    const wasDry = this.dry, rhB = this.roadHit(b, 0.3); if (rhB) this.dry = true;
    this.addBox(b.x0, b.z0, b.x1, b.z1); if (!this.dry) this.stats.buildings++; b.h = H; if (!this.dry) { this.mm.blds.push(b); this.regBld(b, 'building', 'building'); }
    const n = [-f.inv[0], 0, -f.inv[1]];
    const items = [];
    if (o.roofItems !== false && H > 8) for (let k = 0; k < 3 + (R() * 4 | 0); k++) items.push([b.x0 + 1.5 + R() * (b.x1 - b.x0 - 3), b.z0 + 1.5 + R() * (b.z1 - b.z0 - 3), 0.8 + R() * 1.5, 0.6 + R() * 1.2, R() < 0.25]);
    const sa = f.W(u0 + (u1 - u0) * 0.12, w0), sb = f.W(u1 - (u1 - u0) * 0.12, w0);
    const signW = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]), signH = Math.min(signW / 4, o.signH || 1.6);
    const sc = f.W((u0 + u1) / 2, w0), tng = [(sb[0] - sa[0]) / signW, (sb[1] - sa[1]) / signW];
    this.add((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, g => {
      if (o.industrial) return this.drawIndustrial(g.s, f, u0, u1, w0, w1, H, o, b, n);
      if (o.civic === 'hall') {
        g.s.box(b.x0, 0, b.z0, b.x1, H, b.z1, { c: o.col });
        g.s.gable(b.x0, b.z0, b.x1, b.z1, H, o.rise, { c: [.32, .42, .42], lay: L.METAL, tw: 3, gc: o.col }, .3);
        this.drawHall(g.s, f, u0, u1, w0);
        return;
      }
      if (o.civic) {
        // 旧庁舎の給水塔抽選も同じ位置で消費。屋上は設備囲いに集約。
        if (o.civic === 'city') rng((b.x0 * 7 + b.z0 * 3) | 0)();
        this.drawCivic(g.s, f, u0, u1, w0, w1, o, H);
        const nameplate = (width, y, offset, lay) => g.s.panel(sc[0] - tng[0] * width / 2, sc[1] - tng[1] * width / 2,
          sc[0] + tng[0] * width / 2, sc[1] + tng[1] * width / 2, y, y + width / 4, offset, n, { mat: 16, lay });
        nameplate(signH * 4, o.signY + .25, .06, o.sign);
        if (o.roofSign != null) nameplate(14, H + 1, -1.5, o.roofSign);
        return;
      }
      if (o.school) {
        // 屋上設備の抽選は上で従来どおり消費。描画は文教地区だけ差し替える。
        drawSchool(g.s, b, H, o.floors, n[2], o.sign);
        return;
      }
      if (o.gym) gymVents(g.s, b, H);
      if (o.stationUse) {
        const R2 = rng((b.x0 * 7 + b.z0 * 3) | 0);
        this.drawStationBuilding(g, f, u0, u1, w0, w1, o, H, H > 20 && R2() < 0.5);
        return;
      }
      if (o.awning || o.supermarket) {
        this.drawStore(g.s, f, u0, u1, w0, w1, o, H);
        return;
      }
      if (fh0 === 0 && (o.lay === L.MANSION || (o.lay === L.APT && o.residential))) {
        if (o.lay === L.MANSION) {
          const R2 = rng((b.x0 * 7 + b.z0 * 3) | 0);
          for (let k = 1; k < o.floors; k++) R2(); // 旧手すり抽選
        }
        this.drawApartments(g, f, u0, u1, w0, w1, o.floors, o.fh, o.lay === L.MANSION);
        return;
      }
      if (fh0 > 0 && o.glay != null) g.s.box(b.x0, 0, b.z0, b.x1, fh0, b.z1, { c: o.gcol || [1, 1, 1], mat: 3, side: { lay: o.glay, tw: o.gtw || 6, th: fh0 }, noTop: true });
      if (o.porteCochere) this.hotelFloors(g.s, b, fh0, H);
      else if (o.stationHall) {
        const { x0, x1, z0, z1 } = b, m = (x0+x1)/2;
        const metal = { c:[0.73,0.76,0.77] }, dark = { c:[0.21,0.29,0.34] };
        g.s.box(x0,fh0,z0,x1,H,z1,{ ...metal, top:{ lay:L.ROOF, tw:8 } });
        const front = (a,b,y,h,d,mat,u=1,v=1) =>
          g.s.panel(a,z1,b,z1,y,h,d,n,mat,[[0,v],[u,v],[u,0],[0,0]]);
        const glass = { c:[0.82,0.98,1], mat:3, lay:L.OFFICE2 };
        for (const [a,end] of [[x0+1,m-15],[m+15,x1-8]]) {
          front(a,end,6.8,10.4,0.04,glass,(end-a)/16,0.25);
          front(a,end,6.55,6.8,0.13,dark);
        }
        // 改札6列を包む吹抜け。外側は折返し階段の斜桁、東端は昇降路。
        front(m-14,m+14,0,12.5,0.09,glass,1.75,0.25);
        for (const x of [m-14,m-7.2,m+7.2,m+14]) g.s.box(x-0.16,0,z1,x+0.16,13.7,z1+0.46,dark);
        for (const side of [-1,1]) {
          const a=m+side*7.2, end=m+side*14;
          g.s.quadN([a,5,z1+0.19],[end,9.6,z1+0.19],[end,10.4,z1+0.19],[a,5.8,z1+0.19],n,metal);
        }
        front(m-7.2,m+7.2,0,4.3,0.14,dark);
        front(m-14,m+14,12.4,13.7,0.49,dark);
        g.s.box(x1-7,0,z1-5,x1-1,16.1,z1+0.45,dark);
        front(x1-6,x1-3,0,15.6,0.48,glass,0.25,1);
      } else g.s.box(b.x0, o.glay != null ? fh0 : 0, b.z0, b.x1, H, b.z1, { c: o.col, mat: 3, side: { lay: o.lay, tw: o.tw, th: o.th }, top: { lay: L.ROOF, tw: 8 } });
      if (o.roof === 'gable') g.s.gable(b.x0, b.z0, b.x1, b.z1, H, o.rise || 2, { c: o.rcol || [0.5, 0.52, 0.55], lay: L.METAL, tw: 3, gc: o.col }, 0.3);
      else if (o.roof === 'saw') {
        const tooth = 8;
        for (let x = b.x0; x < b.x1 - 0.1; x += tooth) {
          const x2 = Math.min(b.x1, x + tooth);
          g.s.quadN([x, H, b.z0], [x, H, b.z1], [x2, H + 3, b.z1], [x2, H + 3, b.z0], [-0.35, 0.94, 0], { c: [0.6, 0.62, 0.64], lay: L.METAL });
          g.s.quadN([x2, H, b.z0], [x2, H, b.z1], [x2, H + 3, b.z1], [x2, H + 3, b.z0], [1, 0, 0], { c: [0.5, 0.65, 0.75], mat: 3, lay: L.OFFICE2 });
        }
      } else if (H > 6 && !o.porteCochere) { // パラペット
        g.s.box(b.x0, H, b.z0, b.x1, H + 0.8, b.z0 + 0.25, { c: o.col }); g.s.box(b.x0, H, b.z1 - 0.25, b.x1, H + 0.8, b.z1, { c: o.col });
        g.s.box(b.x0, H, b.z0, b.x0 + 0.25, H + 0.8, b.z1, { c: o.col }); g.s.box(b.x1 - 0.25, H, b.z0, b.x1, H + 0.8, b.z1, { c: o.col });
      }
      if (o.porteCochere) {
        // 空調機を囲む開放天端の目隠し。既存機器の外端から離す。
        const xs = items.map(q=>q[0]), zs = items.map(q=>q[1]);
        const l=Math.min(...xs)-1.25, r=Math.max(...xs)+1.25, a=Math.min(...zs)-1.25, e=Math.max(...zs)+1.25;
        for (const sign of [-1,1]) {
          const screen = { c:[0.58,0.6,0.58], lay:L.METAL };
          for (const x of [l,r]) g.s.panel(x,a,x,e,H,H+2.5,0,[sign,0,0],screen);
          for (const z of [a,e]) g.s.panel(l,z,r,z,H,H+2.5,0,[0,0,sign],screen);
        }
      }
      for (const [x, z, sx, sz, tank] of items) {
        if (tank) { g.s.cyl(x, H, z, 0.9, 0.5, 6, { c: [0.5, 0.5, 0.5] }); g.s.cyl(x, H + 0.5, z, 1.0, 1.6, 8, { c: [0.85, 0.85, 0.82] }); }
        else g.s.box(x - sx / 2, H, z - sz / 2, x + sx / 2, H + 0.9, z + sz / 2, { c: [0.78, 0.79, 0.8] });
      }
      if (o.sign != null) {
        const y0 = Math.max(0.4, (o.signY ?? fh0) + 0.25), w = Math.min(signW, signH * 4), h = w / 4;
        g.s.panel(sc[0] - tng[0] * w / 2, sc[1] - tng[1] * w / 2, sc[0] + tng[0] * w / 2, sc[1] + tng[1] * w / 2, y0, y0 + h, 0.06, n, { c: [1, 1, 1], mat: 16, lay: o.sign });
      }
      if (o.roofSign != null && H > 10) {
        const w = Math.min(signW * 0.8, 14), h = w / 4;
        g.s.panel(sc[0] - tng[0] * w / 2, sc[1] - tng[1] * w / 2, sc[0] + tng[0] * w / 2, sc[1] + tng[1] * w / 2, H + 1, H + 1 + h, -1.5, n, { c: [1, 1, 1], mat: 16, lay: o.roofSign });
      }
      // 修正93-3：1階がガラス面でない長い建物には、通りに面した出入口（扉・庇・照明）を付ける。外壁の色に合わせた帯で階の区切りを見せる
      if (o.glay == null && (u1 - u0) > 12 && H > 5) { const dW = Math.min(3.2, (u1 - u0) * 0.2), dc = f.W((u0 + u1) / 2, w0 - 0.03), dt = tng;
        g.s.quadN([dc[0] - dt[0] * dW / 2, 0, dc[1] - dt[1] * dW / 2], [dc[0] + dt[0] * dW / 2, 0, dc[1] + dt[1] * dW / 2], [dc[0] + dt[0] * dW / 2, 2.6, dc[1] + dt[1] * dW / 2], [dc[0] - dt[0] * dW / 2, 2.6, dc[1] - dt[1] * dW / 2], n, { c: [0.3, 0.36, 0.42], mat: 3, lay: L.SHOP });
        const ca = f.W((u0 + u1) / 2 - dW / 2 - 0.4, w0), cb = f.W((u0 + u1) / 2 + dW / 2 + 0.4, w0 - 1.4); g.s.box(Math.min(ca[0], cb[0]), 2.8, Math.min(ca[1], cb[1]), Math.max(ca[0], cb[0]), 3.0, Math.max(ca[1], cb[1]), { c: [0.4, 0.42, 0.45] });
        if (o.floors > 1) { const cc = (o.col || [0.8, 0.8, 0.8]).map(v => v * 0.82); g.s.box(b.x0 - 0.05, fh0 + o.fh - 0.15, b.z0 - 0.05, b.x1 + 0.05, fh0 + o.fh + 0.05, b.z1 + 0.05, { c: cc }); } }
      // 用途別の外観：オフィス＝入口のキャノピーと屋上の看板塔・給水塔
      const R2 = rng((b.x0 * 7 + b.z0 * 3) | 0);
      if (!o.stationHall && (o.lay === L.OFFICE || o.lay === L.OFFICE2) && H > 9) {
        const en = this.frect(f, (u0 + u1) / 2 - 4, (u0 + u1) / 2 + 4, w0 - 3, w0);
        g.s.box(en.x0, 3.6, en.z0, en.x1, 3.85, en.z1, { c: [0.7, 0.74, 0.78] });
        for (const u of [(u0 + u1) / 2 - 3.6, (u0 + u1) / 2 + 3.6]) { const q = f.W(u, w0 - 2.8); g.det.cyl(q[0], 0, q[1], 0.12, 3.6, 6, { c: [0.75, 0.76, 0.78] }); }
        if (H > 20 && R2() < 0.5) { const q = f.W((u0 + u1) / 2, (w0 + w1) / 2); g.s.cyl(q[0], H, q[1], 1.6, 3.5, 10, { c: [0.82, 0.82, 0.8] }); }
      } else if (o.porteCochere) { // ホテルの車寄せ（大庇・柱・舗装）
        const um = (u0 + u1) / 2, hw = Math.min(7, (u1 - u0) * 0.25);
        const dr = this.frect(f, um - hw - 2, um + hw + 2, Math.max(0, w0 - 5), w0);
        const en = this.frect(f, um - hw, um + hw, Math.max(0.4, w0 - 4.4), w0);
        g.d1.flat(dr.x0, dr.z0, dr.x1, dr.z1, 0.01, { c: [0.86, 0.86, 0.84], mat: 7, lay: L.ASPHALT }, 6);
        g.s.box(en.x0, 4.0, en.z0, en.x1, 4.35, en.z1, { c: [0.72, 0.7, 0.66] });
        for (const u of [um - hw + 0.5, um + hw - 0.5]) { const q = f.W(u, Math.max(0.7, w0 - 4.1)); g.det.cyl(q[0], 0, q[1], 0.18, 4.0, 6, { c: [0.8, 0.78, 0.74] }); }
      }
      if (o.public) { for (let k = 0; k < 3; k++) { const q = f.W(u0 + 3 + k * 2.2, w0 - 4); g.det.cyl(q[0], 0, q[1], 0.05, 8, 4, { c: [0.85, 0.85, 0.85] }); g.det.cbox(q[0] + 0.6, 7.4, q[1], 1.2, 0.8, 0.02, { c: [[0.95, 0.95, 0.95], [0.2, 0.4, 0.75], [0.85, 0.25, 0.25]][k] }); } const q = f.W(u1 - 4, w0 - 3); g.det.panel(q[0] - 1, q[1], q[0] + 1, q[1], 0.8, 2.0, 0.03, n, { c: [1, 1, 1], lay: L.POSTER }); }
    });
    this.dry = wasDry;
    if (rhB && !wasDry) this.shrubPatch({ cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, hw: (b.x1 - b.x0) / 2, hd: (b.z1 - b.z0) / 2, yaw: 0 }, 'building-roadHit');
    return b;
  }
  // 駐車場（静的に駐車車両を焼き込む。aiEdgeがあればNPCが利用できる）
  lot(f, u0, u1, w0, w1, R, opt = {}) {
    const lr = this.frect(f, u0, u1, w0, w1);
    if (this.railBlock(lr)) return null;
    const depth = w1 - w0, rows = Math.max(1, Math.floor((depth - 6) / 11) + (depth >= 12 ? 0 : 0));
    const entU = opt.entU ?? (u0 + u1) / 2;
    const slots = [];
    const yaw = Math.atan2(f.inv[0], f.inv[1]);
    for (let r = 0; r < rows; r++) {
      const band = w0 + 6 + r * 11;
      if (band + 5 > w1 + 0.01) break;
      for (let u = u0 + 1.4; u + 1.3 < u1; u += 2.6) {
        if (Math.abs(u - entU) < 2.6) continue;
        const p = f.W(u, band + 2.5);
        slots.push({ x: p[0], z: p[1], yaw, u, row: r, band, occ: null });
      }
    }
    this.addDriveway(this.frect(f, entU - 4.5, entU + 4.5, w0 - 4.3, w0 + 0.2));
    const L0 = { id: this.lots.length, f, slots, entU, w0, aisle: r => w0 + 3 + r * 11, rect: lr, edge: null, sE: 0, kind: opt.kind || (opt.sign === L.SG_CONBINI ? 'conv' : (opt.fill ?? 0.35) >= 0.5 ? 'big' : 'shop') };
    // 静的駐車
    const baked = [];
    // 静的駐車：日本の駐車場らしく 65〜75% は後ろ向き（バック駐車）
    // 用途別の車種：店舗・駅・公共は乗用車のみ、工場の従業員駐車場は乗用車と軽。いずれも枠（2.6m×5m）に収まる車だけ。店舗の車は閉店後に段階的に消える
    const lk = L0.kind, shopLot = lk === 'big' || lk === 'shop' || lk === 'conv';
    for (const s of slots) if (R() < (opt.fill ?? 0.35)) { s.occ = 'static'; const m = pickFit(R, lk === 'staff' ? 'res' : 'pass', 4.95, 2.3), yy = R() < 0.7 ? s.yaw + Math.PI : s.yaw, nb = shopLot && !(lk === 'conv' && R() < 0.3) ? (R() * 3 | 0) : null; if (!m) { s.occ = null; continue; } baked.push([s, m, pickColor(m, R), yy, nb]); this.addCarBox(s.x, s.z, yy, m, nb); this.stats.parkCom = (this.stats.parkCom || 0) + (isCommercial(m) ? 1 : 0); this.stats.parkPass = (this.stats.parkPass || 0) + (isCommercial(m) ? 0 : 1); this.stats.backIn = (this.stats.backIn || 0) + (yy !== s.yaw ? 1 : 0); }
    this.stats.parked += baked.length;
    this.mm.lots.push(lr);
    this.add((lr.x0 + lr.x1) / 2, (lr.z0 + lr.z1) / 2, g => {
      g.d1.flat(lr.x0, lr.z0, lr.x1, lr.z1, 0, { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, 8);
      for (const s of slots) {
        for (const du of [-1.3, 1.3]) {
          const a = f.W(s.u + du - 0.06, s.band), b = f.W(s.u + du + 0.06, s.band + 5);
          g.d2.flat(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), 0, { c: WHITE });
        }
        const cs = f.W(s.u, s.band + 4.6); g.s.cbox(cs[0], 0.07, cs[1], f.side === 'n' || f.side === 's' ? 1.4 : 0.2, 0.14, f.side === 'n' || f.side === 's' ? 0.2 : 1.4, { c: [0.7, 0.7, 0.68] });
      }
      for (const [s, m, c, yy, nb] of baked) this.bakeCar(nb == null ? g.det : g['nc' + nb], m, c, s.x, s.z, yy);
      if (opt.sign != null) { const p = f.W(u0 + 1, w0 + 0.5); this.poleSign(g.det, p[0], p[1], f, opt.sign, opt.signH || 4.5); }
    });
    // NPC用：対応する道路エッジ（駐車場が進行方向の左側になる向き）
    if ((opt.ai || opt.bx != null) && w0 < 3) {
      const d = [-f.inv[1], f.inv[0]], ep = f.W(entU, 0);
      let best = null, bo = 1e9, bs = 0;
      for (const e of this.edges) {
        if (!e.straight || e.d[0] * d[0] + e.d[1] * d[1] < 0.99) continue;
        const rx = ep[0] - e.x0, rz = ep[1] - e.z0, sE = rx * e.d[0] + rz * e.d[1], o = rx * e.d[1] - rz * e.d[0];
        if (sE < 14 || sE > e.len - 22 || o < 0 || o > e.sp.ext + 3) continue;
        if (o < bo) { bo = o; best = e; bs = sE; }
      }
      if (best && slots.some(s => !s.occ)) { L0.edge = best; L0.sE = bs; L0.sw = bo - best.sp.hw; best.lots.push(L0); this.stats.lotsAI++; }
    }
    this.lots.push(L0);
    return L0;
  }
  staticLot(f, lr, R, sign, fill) {
    if (this.railBlock(lr)) return;
    this.addDriveway(this.frect(f, f.F / 2 - 3.5, f.F / 2 + 3.5, -4.3, 0.2));
    const cars = [], yaw = Math.atan2(f.inv[0], f.inv[1]);
    const n = Math.floor((f.F - 1) / 2.6);
    for (let k = 0; k < n; k++) if (R() < fill) { const m = pickFit(R, 'res', 4.95, 2.3); if (!m) continue; const p = f.W(1.8 + k * 2.6, Math.min(f.D, 18) - 3), yy = R() < 0.8 ? yaw + Math.PI : yaw; cars.push([p, m, pickColor(m, R), yy]); this.addCarBox(p[0], p[1], yy, m); }
    this.stats.parked += cars.length; this.mm.lots.push(lr);
    this.add((lr.x0 + lr.x1) / 2, (lr.z0 + lr.z1) / 2, g => {
      g.d1.flat(lr.x0, lr.z0, lr.x1, lr.z1, 0, { c: [0.85, 0.85, 0.85], mat: 7, lay: L.ASPHALT }, 8);
      for (let k = 0; k <= n; k++) { const a = f.W(0.5 + k * 2.6 - 0.05, Math.min(f.D, 18) - 5.5), b = f.W(0.5 + k * 2.6 + 0.05, Math.min(f.D, 18) - 0.5); g.d2.flat(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), 0, { c: WHITE }); }
      for (const [p, m, c, yy] of cars) this.bakeCar(g.det, m, c, p[0], p[1], yy);
      if (sign != null) { const p = f.W(0.6, 0.4); this.poleSign(g.det, p[0], p[1], f, sign, 2.6); }
    });
  }
  corridorHit(r) {
    for (const c of this.corridors || []) for (let i = 0; i < c.pts.length - 1; i++) {
      const a = c.pts[i], b = c.pts[i + 1];
      if (Math.max(a[0], b[0]) + c.w < r.x0 || Math.min(a[0], b[0]) - c.w > r.x1 || Math.max(a[1], b[1]) + c.w < r.z0 || Math.min(a[1], b[1]) - c.w > r.z1) continue;
      const cx = clamp((a[0] + b[0]) / 2, r.x0, r.x1), cz = clamp((a[1] + b[1]) / 2, r.z0, r.z1);
      for (const [px, pz] of [[cx, cz], [r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1], [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]]) {
        const vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1);
        if (Math.hypot(a[0] + vx * t - px, a[1] + vz * t - pz) < (c.lane ? c.w - 0.4 : c.w + 2)) return true;
      }
    }
    return false;
  }
  // v0.9.37 S12 穴埋め：棄却・置換で建物が置けなかった区画へ低木（高さ0.9m）を点在させる。建物ではない：mm.blds・配置台帳・当たり判定へは登録せず、乱数 R も使わない（自前の rng）。
  // 角地でも見通しを妨げない低木のみ。道路帯（余裕0.6m）・既存建物にかかる点は置かない。rect は {cx,cz,hw,hd,yaw}（footprint と同じ約束）。route は件数集計用
  shrubPatch(rect, route) {
    if (this.dry) return 0;
    const c = Math.cos(rect.yaw || 0), s = Math.sin(rect.yaw || 0), Rn = rng((rect.cx * 13 + rect.cz * 7) | 0), pts = [];
    for (let u = -rect.hw + 1.0; u <= rect.hw - 1.0 + 1e-6; u += 2.4) for (let v = -rect.hd + 1.0; v <= rect.hd - 1.0 + 1e-6; v += 2.4) {
      const x = rect.cx + c * u - s * v, z = rect.cz + s * u + c * v, q = { x0: x - 0.8, z0: z - 0.8, x1: x + 0.8, z1: z + 0.8 };
      if (this.roadHit(q, 0.6) || this.footprints.hit({ cx: x, cz: z, hw: 0.8, hd: 0.8, yaw: 0 }).length || this.corridorHit(q)) continue;
      pts.push([x, z, 0.85 + Rn() * 0.3, 0.7 + Rn() * 0.3]);
    }
    if (!pts.length) return 0;
    this.add(rect.cx, rect.cz, g => { for (const [x, z, w, h] of pts) g.det.cbox(x, h / 2, z, w, h, w, { c: [0.3 + (w - 0.85) * 0.3, 0.5, 0.27], lay: L.TREE }); });
    const fr = this.fillerRects || (this.fillerRects = []); for (const [x, z] of pts) fr.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 1.4, z1: z + 1.4, k: 'g' });
    const st = this.stats.filler || (this.stats.filler = {}); st[route] = (st[route] || 0) + 1;
    return pts.length;
  }
  greenStrip(pr) { // 植栽帯（芝・低木・高木）。広いところは木を植えて緑地らしくする
    const w = pr.x1 - pr.x0, d = pr.z1 - pr.z0, R = rng((pr.x0 * 13 + pr.z0 * 7) | 0), trees = [];
    // 木は道路（曲線道路は歩道の外側＋1.5m、生活道路は端から1.5m）にかからない位置だけに植える
    const clear = (x, z) => !this.corridors.some(c => { for (let i = 0; i < c.pts.length - 1; i++) { const a = c.pts[i], b = c.pts[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1))); if (Math.hypot(a[0] + vx * t - x, a[1] + vz * t - z) < (c.lane ? 4 : c.w + 1.5)) return true; } return false; });
    if (w > 5 && d > 5) for (let x = pr.x0 + 3; x < pr.x1 - 2; x += 7) for (let z = pr.z0 + 3; z < pr.z1 - 2; z += 7) if (R() < 0.55) { const tx = x + (R() - 0.5) * 2, tz = z + (R() - 0.5) * 2, sh = R() < 0.4; if (clear(tx, tz)) trees.push([tx, tz, sh]); }
    for (const [x, z, sh] of trees) if (!sh) this.addBox(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 'p');
    this.add((pr.x0 + pr.x1) / 2, (pr.z0 + pr.z1) / 2, g => { g.s.flat(pr.x0, pr.z0, pr.x1, pr.z1, -0.003, { c: [0.6, 0.72, 0.45], lay: L.GRASS }, 6); // 路面（y=0）より下に敷く：道路に重なっても草が上に出ない
      for (const [x, z, sh] of trees) if (sh) g.det.cbox(x, 0.45, z, 1.6, 0.9, 1.6, { c: [0.35, 0.55, 0.3], lay: L.TREE }); else this.tree(g.det, x, z, rng((x * 31 + z) | 0)); });
  }
  // 児童遊園（小さな公園：すべり台・ブランコ・ベンチ・植栽）
  kidsPark(pr, side, R) {
    const f = this.frame(pr, side), b = this.frect(f, 0.5, f.F - 0.5, 0.5, f.D - 0.5), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    this.stats.kidsParks = (this.stats.kidsParks || 0) + 1; this.mm.green.push(b);
    const sl = f.W(f.F * 0.3, f.D * 0.5), sw = f.W(f.F * 0.7, f.D * 0.55), bn = f.W(f.F * 0.5, f.D - 2);
    this.addBox(sl[0] - 1, sl[1] - 1, sl[0] + 1, sl[1] + 1, 'p'); this.addBox(sw[0] - 1, sw[1] - 0.5, sw[0] + 1, sw[1] + 0.5, 'p');
    this.add(cx, cz, g => {
      g.d1.flat(b.x0, b.z0, b.x1, b.z1, 0.02, { c: [0.85, 0.78, 0.62], lay: L.FIELD }, 4);
      g.det.box(b.x0, 0, b.z0, b.x1, 0.9, b.z0 + 0.08, { c: [0.3, 0.5, 0.35] });
      g.det.box(sl[0] - 0.4, 0, sl[1] - 0.4, sl[0] + 0.4, 2.0, sl[1] + 0.4, { c: [0.9, 0.35, 0.2] }); g.det.quadN([sl[0] - 0.4, 2.0, sl[1] + 0.4], [sl[0] + 0.4, 2.0, sl[1] + 0.4], [sl[0] + 0.4, 0.1, sl[1] + 3.5], [sl[0] - 0.4, 0.1, sl[1] + 3.5], [0, 0.85, 0.5], { c: [0.95, 0.8, 0.2] });
      for (const dx of [-1, 1]) g.det.beam([sw[0] + dx, 0, sw[1]], [sw[0] + dx, 2.3, sw[1]], 0.05, { c: [0.2, 0.45, 0.8] }); g.det.beam([sw[0] - 1, 2.3, sw[1]], [sw[0] + 1, 2.3, sw[1]], 0.05, { c: [0.2, 0.45, 0.8] }); g.det.box(sw[0] - 0.3, 0.45, sw[1] - 0.15, sw[0] + 0.3, 0.5, sw[1] + 0.15, { c: [0.7, 0.2, 0.2] });
      g.det.box(bn[0] - 0.9, 0.4, bn[1] - 0.25, bn[0] + 0.9, 0.48, bn[1] + 0.25, { c: [0.6, 0.42, 0.28] });
      for (let k = 0; k < 3; k++) this.tree(g.det, b.x0 + 2 + k * (b.x1 - b.x0 - 4) / 2, b.z1 - 1.5, R);
    });
  }
  // 家庭菜園（畝と支柱・小さな物置）
  homeGarden(pr, side, R) {
    const f = this.frame(pr, side), b = this.frect(f, 0.8, f.F - 0.8, 1, f.D - 1), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, sh = f.W(f.F - 2, f.D - 2.5);
    this.stats.gardens = (this.stats.gardens || 0) + 1; this.addBox(sh[0] - 1, sh[1] - 1, sh[0] + 1, sh[1] + 1);
    this.add(cx, cz, g => {
      g.d1.flat(b.x0, b.z0, b.x1, b.z1, 0.02, { c: [0.9, 0.85, 0.7], lay: L.CROP }, 3);
      for (let k = 0; k < 6; k++) { const p = f.W(1.5 + k * (f.F - 3) / 6, f.D * 0.45); g.det.beam([p[0], 0, p[1]], [p[0], 1.2, p[1]], 0.02, { c: [0.6, 0.5, 0.35] }); }
      g.det.cbox(sh[0], 1.0, sh[1], 1.8, 2.0, 1.6, { c: [0.75, 0.78, 0.74] });
      g.det.box(b.x0, 0, b.z0, b.x1, 1.0, b.z0 + 0.06, { c: [0.55, 0.55, 0.5] });
    });
  }
  // 集会所（地区の小さな公共施設：掲示板と旗竿）
  hall(pr, side, R, end) {
    const f = this.frame(pr, side), [m0, m1] = this.endMargins(f.F, end, 5); // 端が道路に面するときは角の余裕（S10）
    const b = this.building(f, m0, f.F - m1, 3, Math.min(f.D - 1, 12), { civic: 'hall', floors: 1, fh: 3.4, fh0: 0, col: [0.88, 0.86, 0.8], roof: 'gable', rise: 1.6, R, roofItems: false });
    if (!b) return;
    this.stats.halls = (this.stats.halls || 0) + 1;
    const p = f.W(1.2, 1.5), q = f.W(f.F - 1.5, 1.2);
    this.addBox(p[0] - 0.6, p[1] - 0.2, p[0] + 0.6, p[1] + 0.2, 'p');
    this.add(p[0], p[1], g => { g.det.cyl(q[0], 0, q[1], 0.04, 6, 4, { c: [0.8, 0.8, 0.8] }); g.det.panel(p[0] - 0.6, p[1], p[0] + 0.6, p[1], 0.8, 1.8, 0.03, [-f.inv[0], 0, -f.inv[1]], { c: [1, 1, 1], lay: L.POSTER }); this.signPole(g.det, p[0] + 0.9, p[1], f.inv, L.SG_GOMI ?? L.POSTER, 0.8, 0.4, 1.5, 0); });
  }
  // 建築中の家（足場と養生シート）／解体中（がれきと仮囲い）
  siteWork(pr, side, R) {
    const f = this.frame(pr, side), b = this.frect(f, 1.5, f.F - 1.5, 4, Math.min(f.D - 1, 13)), build = R() < 0.6;
    if (b.x1 - b.x0 < 5 || b.z1 - b.z0 < 4 || this.railBlock(b)) return;
    this.addBox(b.x0, b.z0, b.x1, b.z1); this.stats[build ? 'building' + 'Site' : 'demolish'] = (this.stats[build ? 'buildingSite' : 'demolish'] || 0) + 1;
    const sg = f.W(1, 1.0);
    this.add((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, g => {
      if (build) {
        g.s.box(b.x0, 0, b.z0, b.x1, 0.4, b.z1, { c: [0.75, 0.75, 0.72] });
        for (let x = b.x0; x <= b.x1 + 0.01; x += (b.x1 - b.x0) / 3) for (const z of [b.z0, b.z1]) g.det.cyl(x, 0.4, z, 0.06, 5.6, 4, { c: [0.75, 0.62, 0.45] });
        for (const y of [2.9, 5.6]) g.det.box(b.x0, y, b.z0, b.x1, y + 0.15, b.z1, { c: [0.72, 0.6, 0.45] });
        g.s.gable(b.x0, b.z0, b.x1, b.z1, 5.75, 1.8, { c: [0.7, 0.58, 0.42], lay: L.METAL, tw: 2 });
        g.det.box(b.x0 - 0.8, 0, b.z0 - 0.8, b.x1 + 0.8, 6.2, b.z0 - 0.7, { c: [0.85, 0.88, 0.9] }); // 養生シート
        g.det.box(b.x0 - 0.8, 0, b.z1 + 0.7, b.x1 + 0.8, 6.2, b.z1 + 0.8, { c: [0.85, 0.88, 0.9] });
      } else {
        g.d1.flat(b.x0, b.z0, b.x1, b.z1, 0.03, { c: [0.6, 0.55, 0.48], lay: L.FIELD }, 3);
        for (let k = 0; k < 9; k++) { const x = b.x0 + R() * (b.x1 - b.x0), z = b.z0 + R() * (b.z1 - b.z0); g.det.cbox(x, 0.3, z, 1 + R() * 1.6, 0.6 + R() * 0.8, 1 + R() * 1.4, { c: [0.55 + R() * 0.2, 0.5, 0.45] }); }
        g.det.box(b.x0 - 0.5, 0, b.z0 - 0.6, b.x1 + 0.5, 2.0, b.z0 - 0.5, { c: [0.85, 0.85, 0.8] }); // 仮囲い
      }
    });
    this.add(sg[0], sg[1], g => this.signPole(g.det, sg[0], sg[1], f.inv, L.SG_KOJI, 1.4, 0.35, 0.9, 0));
  }
  // ガソリンスタンド（キャノピー・計量機・事務所・ポール看板）
  gasStation(f, u0, u1, R, sign) {
      const c0 = f.W(u0 + 6, 5), c1 = f.W(u1 - 6, 17);
      const cr = { x0: Math.min(c0[0], c1[0]), x1: Math.max(c0[0], c1[0]), z0: Math.min(c0[1], c1[1]), z1: Math.max(c0[1], c1[1]) };
      const lr = this.frect(f, u0 + 1, u1 - 1, 0, 24);
      this.mm.lots.push(lr);
      this.add((cr.x0 + cr.x1) / 2, (cr.z0 + cr.z1) / 2, g => {
        g.d1.flat(lr.x0, lr.z0, lr.x1, lr.z1, 0, { c: [0.9, 0.9, 0.88], mat: 7, lay: L.ASPHALT }, 8);
        g.s.box(cr.x0, 5.2, cr.z0, cr.x1, 6.2, cr.z1, { c: [0.95, 0.95, 0.95], mat: 8 });
        for (const t of [0.25, 0.75]) for (const q of [0.3, 0.7]) { const p = [cr.x0 + (cr.x1 - cr.x0) * t, cr.z0 + (cr.z1 - cr.z0) * q]; g.s.cbox(p[0], 2.6, p[1], 0.4, 5.2, 0.4, { c: [0.9, 0.9, 0.9] }); g.s.cbox(p[0] + 0.8, 0.8, p[1], 0.7, 1.6, 0.5, { c: [0.1, 0.35, 0.75] }); }
        const n = [-f.inv[0], 0, -f.inv[1]], a = f.W(u0 + 7, 5), b = f.W(u1 - 7, 5);
        g.s.panel(a[0], a[1], b[0], b[1], 5.25, 6.15, 0.05, n, { c: [1, 1, 1], mat: 16, lay: sign });
        g.glow.flat(cr.x0, cr.z0, cr.x1, cr.z1, 0.07, { c: [0.9, 0.9, 1.0], mat: 5, lay: L.GLOW });
      });
      for (const t of [0.25, 0.75]) for (const q of [0.3, 0.7]) { const p = [cr.x0 + (cr.x1 - cr.x0) * t, cr.z0 + (cr.z1 - cr.z0) * q]; this.addBox(p[0] - 0.3, p[1] - 0.3, p[0] + 1.2, p[1] + 0.3, 'p'); }
      this.building(f, u0 + 6, u1 - 6, 26, 36, { floors: 1, fh: 3.6, lay: L.SHOP, tw: 6, th: 3.6, col: [0.92, 0.92, 0.92], R, roofItems: false });
      const pp = f.W(u0 + 1.5, 1.2); this.add(pp[0], pp[1], g => this.poleSign(g.det, pp[0], pp[1], f, sign, 6.5));
    this.stats.gas = (this.stats.gas || 0) + 1;
  }
  poleSign(gb, x, z, f, lay, h) {
    gb.cyl(x, 0, z, 0.12, h, 6, { c: [0.6, 0.6, 0.6] });
    const t = [-f.inv[1], f.inv[0]], w = h > 4 ? 3.2 : 2.0, hh = w / 4;
    for (const s of [1, -1]) {
      const n = [t[0] * s, 0, t[1] * s];
      const a = [x - f.inv[0] * w / 2 * s, z - f.inv[1] * w / 2 * s], b = [x + f.inv[0] * w / 2 * s, z + f.inv[1] * w / 2 * s];
      gb.panel(a[0], a[1], b[0], b[1], h, h + hh, 0.13, n, { c: [1, 1, 1], mat: 16, lay }); // 修正97-1：枠の箱（厚さ0.2m）より外に出す（0.06では箱の中に埋もれて無地の板に見えていた）
    }
    gb.box(x - 0.1 - Math.abs(f.inv[0]) * w / 2, h - 0.05, z - 0.1 - Math.abs(f.inv[1]) * w / 2, x + 0.1 + Math.abs(f.inv[0]) * w / 2, h + hh + 0.05, z + 0.1 + Math.abs(f.inv[1]) * w / 2, { c: [0.3, 0.3, 0.3], noTop: false });
    this.addBox(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 'p');
  }
  railBlock(b) { return b.z0 < -438 && b.z1 > -452; }
  addCarBox(x, z, yaw, m, nb = null) { // nb：閉店後に消える駐車車両の段階（0〜2）。消えている間は当たり判定もなし
    const c = Math.abs(Math.cos(yaw)) > 0.5, hl = m.L / 2, hw = m.W / 2;
    const b = this.addBox(x - (c ? hw : hl), z - (c ? hl : hw), x + (c ? hw : hl), z + (c ? hl : hw), 'c');
    if (nb != null) b.nb = nb;
    (this.parkedLog || (this.parkedLog = [])).push({ x, z, yaw, m }); // 修正84/85の点検用
  }
  // 店舗の駐車車両が見えている時刻か（段階ごとに 21:00/21:40/22:20 に帰り、7:30/8:30/9:30 に来る）
  shopCarsOn(nb, hour) { return hour >= 7.5 + nb && hour < 21 + nb * 0.67; }
  bakeCar(gb, m, c, x, z, yaw, y = 0) {
    const cls = plateClass(m), i = (Math.abs(x * 13.7 + z * 7.3) | 0) % (8 * (PLATES[cls] || 1)), t0 = performance.now();
    gb.setXf(x, y, z, yaw); bakeHull(m, gb, c.rgb, plateUV(cls, i)); gb.clearXf(); // stage-perf：車種ごとの LOD2 雛形を写す（buildHull 直接と同じ頂点配列）
    const st = this.stats || (this.stats = {}); st.bakes = (st.bakes || 0) + 1; st.bakeMs = (st.bakeMs || 0) + performance.now() - t0; // 計測のみ（駐車車両の焼き込み回数と時間）
  }

  genApt(B) {
    const R = B.R, mx = (B.x0 + B.x1) / 2;
    for (const [r, side] of [[{ x0: B.x0, x1: mx, z0: B.z0, z1: B.z1 }, 'w'], [{ x0: mx, x1: B.x1, z0: B.z0, z1: B.z1 }, 'e']]) {
      const f = this.frame(r, side), half = f.F / 2;
      for (let k = 0; k < 2; k++) {
        const a0 = k * half + (k === 0 ? 6.0 : 4), a1 = (k + 1) * half - (k === 1 ? 6.0 : 4); // ブロック端（道路側）の余白は 4→6m（v0.9.37 S7）。内側（半分の境）は現行
        if (R() < 0.7) {
          const br = this.frect(f, a0, a1, 16, f.D - 3);
          const fmax = maxFloors((br.x0 + br.x1) / 2, (br.z0 + br.z1) / 2, 'mansion');
          if (fmax <= 0) {
            const ap = pickApt(R), af = Math.min(maxFloors((br.x0 + br.x1) / 2, (br.z0 + br.z1) / 2, 'apt'), 2 + (R() < 0.5 ? 1 : 0));
            this.building(f, a0, a1, 16, f.D - 3, { residential: true, floors: af, fh: floorHeight(2.9, R), fh0: 0, lay: L.APT, tw: 13.6, th: 11.6, col: ap.wall, R });
          } else {
            const lo = Math.max(3, Math.min(5, fmax - 2));
            const floors = lo + (R() * (fmax - lo + 1) | 0);
            this.building(f, a0, a1, 16, f.D - 3, { floors, fh: floorHeight(2.95, R), fh0: 0, lay: L.MANSION, tw: 13.6, th: 11.8, col: PAL_WALL[R() * PAL_WALL.length | 0], R });
          }
          this.lot(f, k * half + 2, (k + 1) * half - 2, 0, 13, R, { fill: 0.55 });
        } else {
          this.fillParcels(this.frect(f, k * half, (k + 1) * half, 0, f.D), side, R, { endRoad: [k === 0, k === 1] });
        }
      }
    }
  }
  genOffice(B) {
    const R = B.R, W = B.x1 - B.x0, D = B.z1 - B.z0;
    // 一般オフィスの屋上看板（ホテル・銀行・百貨店は抽選から除外し、計画 5.6 の固定街区のみに配置）
    const signs = [L.SG_OFFICE_A, L.SG_OFFICE_B, null, null];
    const gsigns = [L.SG_CONBINI2, L.SG_RAMEN, L.SG_SHOP3, L.SG_SHOP5, L.SG_SHOP4, L.SG_BURGER, null];
    const cw = W / 3, cd = D / 3;
    const lm = !this.layout ? landmarkAt((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2) : null;
    const slots = officeLayout(B.bx, B.bz, lm ? lm.id : null);
    const coinCands = [];
    for (let i = 0; i < slots.length; i++) if (!slots[i].tower && !slots[i].landmark) coinCands.push(i);
    const coin = coinCands.length && R() < 0.6 ? coinCands[R() * coinCands.length | 0] : -1;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const r = { x0: B.x0 + s.c0 * cw, x1: B.x0 + s.c1 * cw, z0: B.z0 + s.a0 * cd, z1: B.z0 + s.a1 * cd };
      const f = this.frame(r, s.side);
      if (i === coin) { this.lot(f, 1, f.F - 1, 0, Math.min(f.D, 17), R, { fill: 0.5, sign: L.SG_COINP, signH: 3 }); continue; }
      const scx = (r.x0 + r.x1) / 2, scz = (r.z0 + r.z1) / 2;
      const isMid = s.a0 === 1 && s.a1 === 2;
      if (s.landmark === 'dept') { // 百貨店：駅西隣（x -125..0, z -375..-250）、8F・屋上＆正面に百貨店看板
        this.building(f, 1.5, f.F - 1.5, 1.0, f.D - 4, { stationUse: 'dept', floors: 7, fh: floorHeight(3.6, R), fh0: 4.2, lay: L.OFFICE2, tw: 14, th: 14.4, glay: L.SHOP, col: PAL_WALL[1], gcol: [0.92, 0.9, 0.86], sign: L.SG_DEPT, signH: 3.0, roofSign: L.SG_DEPT, signY: 4.2, R });
        continue;
      }
      if (s.landmark === 'hotel') { // ホテル：駅東隣（x 125..250, z -375..-250）、14F（市内最高）・HOTELテクスチャ・車寄せ
        this.building(f, 1.5, f.F - 1.5, 5.0, f.D - 2, { floors: 13, fh: 3.6, fh0: 4.2, lay: L.HOTEL, tw: 14, th: 14.4, glay: L.SHOP, col: PAL_WALL[0], gcol: [0.9, 0.9, 0.9], sign: L.SG_HOTEL, signH: 2.6, roofSign: L.SG_HOTEL, signY: 4.2, porteCochere: true, R });
        continue;
      }
      const fmax = maxFloors(scx, scz, 'office');
      const cap = lm && lm.id === 'hotel' ? Math.min(9, fmax) : lm && lm.id === 'dept' ? Math.min(6, fmax) : fmax;
      let totalF;
      if (s.tower) totalF = Math.max(3, cap - (R() * 2 | 0));
      else { const hi = Math.max(2, cap - 2), lo = Math.max(2, Math.floor(hi * 0.5)); totalF = lo + (R() * (hi - lo + 1) | 0); }
      const kind = R(), sg = lm && lm.noOtherSigns ? null : signs[R() * signs.length | 0];
      const gsg = lm && lm.noOtherSigns ? null : gsigns[R() * gsigns.length | 0];
      const lay = kind < 0.5 ? L.OFFICE : L.OFFICE2;
      this.building(f, 1.5, f.F - 1.5, 1.0, f.D - (isMid ? 1 : 6), { stationUse: this.layout ? null : 'office', floors: Math.max(1, totalF - 1), fh: floorHeight(3.6, R), fh0: 4.0, lay, tw: 14, th: 14.4, glay: L.SHOP, col: PAL_WALL[R() * PAL_WALL.length | 0], gcol: [0.9, 0.9, 0.9], sign: gsg, roofSign: sg, signY: 4.0, R });
    }
    // 中央：中庭・植栽
    const r = { x0: B.x0 + cw, x1: B.x0 + 2 * cw, z0: B.z0 + cd, z1: B.z0 + 2 * cd };
    this.add((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, g => { for (let k = 0; k < 4; k++) this.tree(g.det, r.x0 + 6 + k * (cw - 12) / 3, (r.z0 + r.z1) / 2, rng(k + B.bx)); });
  }
  genShotengai(B, side) {
    const R = B.R, f = this.frame(B, side);
    const signs = [L.SG_SHOP1, L.SG_SHOP2, L.SG_SHOP3, L.SG_SHOP4, L.SG_SHOP5, L.SG_SHOP6, L.SG_SHOP7, L.SG_RAMEN, L.SG_CONBINI2, L.SG_DRUG];
    let u = 1;
    while (u < f.F - 6) {
      const w = 6 + R() * 4, floors = 1 + (R() * 3 | 0);
      this.building(f, u, Math.min(u + w, f.F - 1), 0.3, 12, { floors, fh: 2.9, fh0: 3.6, lay: R() < 0.5 ? L.APT : L.HOUSE, tw: R() < 0.5 ? 13.6 : 7, th: 11.6, glay: R() < 0.8 ? L.SHOP : L.SHUTTER, col: PAL_HOUSE[R() * 10 | 0], sign: signs[R() * signs.length | 0], signY: 3.7, awning: [0.75, 0.2, 0.2], R, roofItems: false });
      u += w + 0.4;
    }
    // アーケード風の連続庇と柱
    const rd = B.rd || RS.ns[side === 'e' ? B.bx + 1 : B.bx];
    const a = f.W(0, -rd.sw + 0.2), b = f.W(f.F, 0);
    this.add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, g => {
      g.s.box(Math.min(a[0], b[0]), 3.3, Math.min(a[1], b[1]), Math.max(a[0], b[0]), 3.45, Math.max(a[1], b[1]), { c: [0.85, 0.85, 0.8] });
      for (let k = 2; k < f.F; k += 6) { const p = f.W(k, -rd.sw + 0.35); g.s.cyl(p[0], 0, p[1], 0.08, 3.3, 6, { c: [0.6, 0.6, 0.6] }); }
    });
    for (let k = 2; k < f.F; k += 6) { const p = f.W(k, -rd.sw + 0.35); this.addBox(p[0] - 0.1, p[1] - 0.1, p[0] + 0.1, p[1] + 0.1, 'p'); }
    // 商店街ゲート（道路をまたぐ看板）
    if (side === 'w') for (const gz of [B.z0 + 4, B.z1 - 4]) {
      const x = LINES[B.bx], hw = rd.ext + 0.3;
      this.add(x, gz, g => {
        for (const s of [-1, 1]) g.s.cbox(x + s * hw, 3.2, gz, 0.4, 6.4, 0.4, { c: [0.7, 0.15, 0.15] });
        g.s.cbox(x, 6.6, gz, hw * 2 + 0.6, 1.4, 0.3, { c: [0.7, 0.15, 0.15] });
        for (const s of [1, -1]) g.s.panel(x - s * 4.4, gz, x + s * 4.4, gz, 5.95, 7.25, 0.16, [0, 0, s], { c: [1, 1, 1], mat: 16, lay: L.SG_SHOTEN });
      });
      for (const s of [-1, 1]) this.addBox(x + s * hw - 0.2, gz - 0.2, x + s * hw + 0.2, gz + 0.2, 'p');
    }
    // 裏側は住宅
    const back = this.frect(f, 0, f.F, 14, f.D);
    const bs = side === 'e' ? 'w' : 'e';
    this.fillParcels(back, bs, R);
  }
  genStation(B) {
    const R = B.R, f = this.frame(B, 's');
    // 高架駅舎（1階コンコース）
    this.building(f, 8, f.F - 8, 34, 52, { stationHall: true, floors: 1, fh: 8.4, fh0: 4.2, glay: L.SHOP, gcol: [0.85, 0.92, 1], lay: L.OFFICE2, tw: 16, th: 4.2, col: [0.86, 0.86, 0.84], R, roofItems: false });
    // v0.5 駅舎を「駅」と分かる造りに：屋上の大きな駅名看板（夜も光る）、ガラスの正面、出入口の大屋根と柱、改札口、駅前広場の舗装・照明・ベンチ、
    // タクシー／バス乗り場の路面表示、ホームへの跨線橋
    { const sA = f.W(f.F / 2 - 14, 34), sB = f.W(f.F / 2 + 14, 34), n = [-f.inv[0], 0, -f.inv[1]], H = 12.6;
      const cp = this.frect(f, f.F / 2 - 12, f.F / 2 + 12, 27, 34), gates = [], seats = [];
      for (let k = 0; k < 6; k++) gates.push(f.W(f.F / 2 - 6 + k * 2.4, 32.6));
      for (let k = 0; k < 4; k++) seats.push(f.W(f.F / 2 - 28 + (k % 2) * 56 + (k > 1 ? 4 : 0), 30));
      const roadTxt = (s, x, z, yaw, w) => this.add(x, z, g => { g.d2.setXf(x, 0, z, yaw); g.d2.quadN([-w / 2, 0.02, -1.2], [w / 2, 0.02, -1.2], [w / 2, 0.02, 1.2], [-w / 2, 0.02, 1.2], [0, 1, 0], { c: [1, 1, 1], lay: s, mat: 17 }, [[1, 1], [0, 1], [0, 0], [1, 0]]); g.d2.clearXf(); });
      this.add((sA[0] + sB[0]) / 2, (sA[1] + sB[1]) / 2, g => {
        g.s.panel(sA[0], sA[1], sB[0], sB[1], H + 0.4, H + 7.4, 0.1, n, { c: [1, 1, 1], mat: 16, lay: L.SG_STATION }); // 屋上の駅名看板（幅28m）
        const { x0, x1, z0, z1 } = cp;
        const top = { c:[0.77,0.81,0.84], lay:L.METAL }, soffit = { c:[0.19,0.25,0.3] };
        g.s.quadN([x0,6,z0],[x1,6,z0],[x1,5.76,z1],[x0,5.76,z1],[0,1,-0.034],top);
        g.s.quadN([x0,5.4,z0],[x1,5.4,z0],[x1,5.64,z1],[x0,5.64,z1],[0,-1,0.034],soffit);
        for (const x of [x0,x1]) g.s.quadN([x,5.4,z0],[x,6,z0],[x,5.76,z1],[x,5.64,z1],[x===x0?-1:1,0,0],top);
        g.s.panel(x0,z1,x1,z1,5.64,5.76,0,n,top); // 出入口の大屋根
        for (const u of [f.F / 2 - 11, f.F / 2 - 4, f.F / 2 + 4, f.F / 2 + 11]) { const q = f.W(u, 27.6); g.s.cyl(q[0], 0, q[1], 0.3, 5.64, 8, { c: [0.85, 0.86, 0.88] }); }
        for (const q of gates) { g.det.cbox(q[0], 0.55, q[1], 0.35, 1.1, 1.6, { c: [0.75, 0.78, 0.8] }); g.det.cbox(q[0], 1.12, q[1] + 0.0, 0.3, 0.04, 0.3, { c: [0.2, 0.6, 0.95], mat: 18 }); } // 自動改札機
        const pl = this.frect(f, 8, f.F - 8, 26, 34); g.d1.flat(pl.x0, pl.z0, pl.x1, pl.z1, 0.02, { c: [0.92, 0.88, 0.82], lay: L.SIDEWALK }, 2); // 駅前広場の舗装
        for (const q of seats) g.det.cbox(q[0], 0.45, q[1], 2.0, 0.1, 0.5, { c: [0.6, 0.42, 0.28] });
        for (let u = 12; u < f.F - 8; u += 16) { const q = f.W(u, 29); g.det.cyl(q[0], 0, q[1], 0.09, 6, 6, { c: [0.3, 0.32, 0.35] }); g.det.cbox(q[0], 6.1, q[1], 0.5, 0.2, 0.5, { c: [1, 0.95, 0.85], mat: 8 }); g.glow.flat(q[0] - 10, q[1] - 10, q[0] + 10, q[1] + 10, 0.06, { c: [1, 0.95, 0.85], mat: 5, lay: L.GLOW }); }
        g.glow.flat(cp.x0 - 6, cp.z0 - 6, cp.x1 + 6, cp.z1 + 6, 0.07, { c: [1, 0.97, 0.9], mat: 5, lay: L.GLOW });
        // 跨線橋（駅舎の屋上の連絡口 → ガラス張りの通路で線路をまたぎ → 各ホームへ階段・エレベーター、南口へ下りる塔）
        { const X0 = 108, X1 = 114, ZN = -433.5, ZS = -455, FY = 14.6, RY = 17.6, glass = { c: [0.85, 0.9, 0.95], mat: 3, side: { lay: L.OFFICE2, tw: 4, th: 3 } };
          g.s.box(106, 12.6, -437.5, 116, RY + 0.2, -430.5, { c: [0.45, 0.5, 0.54], side: { lay: L.METAL, tw: 4, th: 5.4 } }); // 屋上の連絡口（階段室）
          g.s.box(X0, FY - 0.45, ZS, X1, FY, -437.5, { c: [0.7, 0.72, 0.74] }); // 床版
          for (const x of [X0, X1 - 0.12]) g.s.box(x, FY, ZS, x + 0.12, RY, -437.5, glass); // ガラスの側壁
          g.s.box(X0 - 0.4, RY, ZS - 0.4, X1 + 0.4, RY + 0.25, -437.1, { c: [0.55, 0.58, 0.6] }); // 屋根（張り出し）
          for (let z = ZS + 1; z < -438; z += 3) g.det.box(X0 + 0.15, RY - 0.12, z, X1 - 0.15, RY - 0.05, z + 0.4, { c: [1, 0.97, 0.9], mat: 8 }); // 天井の照明
          for (let z = ZS + 2; z < -437; z += 6) for (const x of [X0 - 0.3, X1 + 0.3]) g.s.box(x - 0.05, FY - 0.45, z, x + 0.05, RY, z + 0.1, { c: [0.6, 0.62, 0.64] }); // 方立
          // 各ホームへの階段（相対式ホーム z=-441.85 / -448.15、ホーム面 9.25m）とエレベーター
          for (const pz of [-441.85, -448.15]) {
            const n = 10, dx = 1.0, dy = (FY - 0.45 - 9.25) / n;
            for (let k = 0; k < n; k++) g.s.box(X1 + k * dx, 9.25, pz - 0.55, X1 + (k + 1) * dx, FY - 0.45 - k * dy, pz + 0.55, { c: [0.72, 0.72, 0.7] });
            g.s.box(X1, FY - 0.45, pz - 0.62, X1 + n * dx, FY - 0.35, pz - 0.55, { c: [0.6, 0.62, 0.64] }); g.s.box(X1, FY - 0.45, pz + 0.55, X1 + n * dx, FY - 0.35, pz + 0.62, { c: [0.6, 0.62, 0.64] });
            g.s.box(X0 - 0.2, 9.25, pz - 0.5, X0 + 1.4, FY + 2.6, pz + 0.5, glass); // エレベーター（ガラス張り）
          }
          // 南口：地上まで下りる階段塔
          g.s.box(X0 - 1, 0, ZS - 4, X1 + 1, RY + 0.2, ZS, { c: [0.84, 0.84, 0.82], mat: 3, side: { lay: L.OFFICE2, tw: 5, th: 5.8 } });
          g.s.box(X0 - 1.5, 2.6, ZS - 6, X1 + 1.5, 2.85, ZS - 4, { c: [0.55, 0.58, 0.6] }); // 南口の庇
          g.glow.flat(X0 - 4, ZS - 10, X1 + 4, ZS - 3, 0.06, { c: [1, 0.97, 0.9], mat: 5, lay: L.GLOW });
        }
      });
      this.addBox(107, -459, 115, -455);
      for (const q of gates) this.addBox(q[0] - 0.2, q[1] - 0.8, q[0] + 0.2, q[1] + 0.8, 'p');
      this.stationLabel = f.W(f.F / 2, 40);
      (this.pedAreas = this.pedAreas || []).push({ ...this.frect(f, 8, f.F - 8, 27, 33), w: 2.2, name: 'station' }, { ...this.frect(f, 4, f.F / 2 - 17, 3, 26), w: 1.0, name: 'station2' }, { ...this.frect(f, f.F / 2 + 17, f.F - 4, 3, 26), w: 1.0, name: 'station3' });
      this.stationRoadText = { f, roadTxt };
    }
    // 駅前ロータリー（時計回り）
    const cu = f.F / 2, cw = 17, c = f.W(cu, cw), RO = 15, RI = 6;
    const dr = this.frect(f, cu - 12, cu + 12, -4, 6);
    this.mm.lots.push(dr, this.frect(f, cu - RO, cu + RO, cw - RO, cw + RO));
    this.add(c[0], c[1], g => {
      g.d1.flat(dr.x0, dr.z0, dr.x1, dr.z1, 0, { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, 8);
      for (let k = 0; k < 32; k++) {
        const a0 = k / 32 * Math.PI * 2, a1 = (k + 1) / 32 * Math.PI * 2;
        g.d1.tri([c[0], 0, c[1]], [c[0] + Math.cos(a0) * RO, 0, c[1] + Math.sin(a0) * RO], [c[0] + Math.cos(a1) * RO, 0, c[1] + Math.sin(a1) * RO], { c: [0.95, 0.95, 0.95], mat: 7, lay: L.ASPHALT }, [c[0] / 8, c[1] / 8], [(c[0] + Math.cos(a0) * RO) / 8, (c[1] + Math.sin(a0) * RO) / 8], [(c[0] + Math.cos(a1) * RO) / 8, (c[1] + Math.sin(a1) * RO) / 8], [c[0], -1, c[1]]);
        // 外周の白線
        const p = (a, r) => [c[0] + Math.cos(a) * r, 0, c[1] + Math.sin(a) * r];
        if (k % 2 === 0) g.d2.quadN(p(a0, RO - 0.5), p(a1, RO - 0.5), p(a1, RO - 0.35), p(a0, RO - 0.35), [0, 1, 0], { c: WHITE });
      }
      g.s.cyl(c[0], 0, c[1], RI, 0.25, 24, { c: [0.75, 0.74, 0.7] });
      g.s.cyl(c[0], 0.25, c[1], RI - 0.4, 0.02, 24, { c: [0.45, 0.65, 0.35], lay: L.GRASS });
      g.s.cyl(c[0], 0, c[1], 0.15, 5.5, 8, { c: [0.3, 0.3, 0.3] }); // 時計塔
      g.s.cbox(c[0], 5.9, c[1], 0.9, 0.9, 0.9, { c: [0.95, 0.95, 0.92] });
      for (let k = 0; k < 4; k++) this.tree(g.det, c[0] + Math.cos(k * 1.57 + 0.6) * 3.6, c[1] + Math.sin(k * 1.57 + 0.6) * 3.6, rng(k + 3));
      // タクシー乗り場の標識・上屋
      const t = f.W(cu - 4, cw + RO + 1.5), t2 = f.W(cu + 8, cw + RO + 3);
      this.poleSign(g.det, t[0], t[1], f, L.SG_TAXI, 2.6);
      g.s.box(Math.min(t[0], t2[0]), 3.0, Math.min(t[1], t2[1]), Math.max(t[0], t2[0]) + 4, 3.2, Math.max(t[1], t2[1]), { c: [0.55, 0.6, 0.62] });
    });
    this.addBox(c[0] - RI + 0.6, c[1] - RI + 0.6, c[0] + RI - 0.6, c[1] + RI - 0.6, 'w', -50, 0.6);
    // 周回経路（地図上で時計回り：北→東→南→西）
    const pts = []; const rr = 10.5;
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; pts.push([c[0] + Math.sin(a) * rr, c[1] - Math.cos(a) * rr]); }
    const taxi = MODELS.find(m => m.name === 'クラウン'), ha = MODELS.find(m => m.name === 'ハイエース');
    this.loops.push({ pts, stops: [0], cars: [{ m: taxi, rgb: [0.85, 0.7, 0.2] }, { m: taxi, rgb: [0.1, 0.1, 0.12] }, { m: ha, rgb: [0.95, 0.95, 0.95] }] });
    this.staticLot(this.frame(this.frect(f, 0, f.F, 72, f.D), 's'), this.frect(f, 4, f.F - 4, 72, f.D - 2), R, L.SG_COINP, 0.5);
  }
  genBus(B) {
    const R = B.R, f = this.frame(B, 's');
    const lr = this.frect(f, 4, f.F - 30, 0, 40);
    this.add((lr.x0 + lr.x1) / 2, (lr.z0 + lr.z1) / 2, g => {
      g.d1.flat(lr.x0, lr.z0, lr.x1, lr.z1, 0, { c: [0.9, 0.9, 0.9], mat: 7, lay: L.ASPHALT }, 8);
      for (let k = 0; k < 4; k++) { // バス乗り場の上屋
        const p0 = f.W(10 + k * 20, 14), p1 = f.W(22 + k * 20, 17);
        g.s.box(Math.min(p0[0], p1[0]), 3.2, Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), 3.4, Math.max(p0[1], p1[1]), { c: [0.4, 0.55, 0.5] });
        for (const t of [0.15, 0.85]) { const q = f.W(10 + k * 20 + t * 12, 15.5); g.s.cyl(q[0], 0, q[1], 0.08, 3.2, 6, { c: [0.6, 0.6, 0.6] }); }
        // バス（静的）
        const bp = f.W(16 + k * 20, 8.5);
        this.bus(g.s, bp[0], bp[1], Math.PI / 2 * (f.side === 's' ? 1 : 1), k);
      }
    });
    for (let k = 0; k < 4; k++) { const bp = f.W(16 + k * 20, 8.5); this.addBox(bp[0] - 5.5, bp[1] - 1.3, bp[0] + 5.5, bp[1] + 1.3, 'c'); }
    this.building(f, f.F - 28, f.F - 3, 2, 22, { floors: 2, fh: 3.5, fh0: 3.8, lay: L.OFFICE2, tw: 16, th: 14, glay: L.SHOP, col: [0.85, 0.88, 0.86], sign: L.SG_BUS, R });
    this.fillParcels(this.frect(f, 0, f.F, 46, f.D), 's', R);
  }
  bus(gb, x, z, yaw, k) {
    gb.setXf(x, 0, z, yaw);
    const c = k % 2 ? [0.15, 0.55, 0.35] : [0.85, 0.85, 0.82];
    gb.box(-1.25, 0.35, -5.4, 1.25, 3.0, 5.4, { c, side: { lay: L.TRAINWIN, tw: 3.5, th: 3.0 } });
    gb.box(-1.24, 1.2, 5.38, 1.24, 2.8, 5.42, { c: [0.15, 0.18, 0.22] });
    for (const zz of [-3.6, 3.6]) for (const s of [1, -1]) gb.cylX(s * 1.1, 0.48, zz, 0.48, 0.3, 8, { c: [0.08, 0.08, 0.08] });
    gb.clearXf();
  }
  // 沿道商業：道路側に駐車場、その奥に店舗
  genRoadside(B, side) {
    const R = B.R, f = this.frame(B, side);
    const sets = { '5,3': ['CONBINI', 'DRUG', 'FAMIRES'], '6,3': ['GAS', 'BURGER', 'DEALER'], '7,3': ['PACHI', 'RAMEN', 'CONBINI2'], '5,4': ['DENKI', 'CONBINI'], '6,4': ['HOMEC'], '7,4': ['SUPER', 'DRUG'] };
    const list = sets[B.bx + ',' + B.bz] || ['CONBINI'];
    const seg = f.F / list.length;
    list.forEach((k, i) => {
      const u0 = i * seg, u1 = (i + 1) * seg, big = ['DENKI', 'HOMEC', 'SUPER', 'PACHI'].includes(k);
      const ld = big ? 34 : 22, bd = big ? 32 : 16;
      const sign = L['SG_' + k];
      if (k === 'GAS') { this.gasStation(f, u0, u1, R, sign); return; }
      this.lot(f, u0 + 1, u1 - 1, 0, ld, R, { fill: k === 'DEALER' ? 0.9 : 0.25, bx: B.bx, bz: B.bz, sign: k === 'DEALER' ? null : sign, signH: 6 });
      this.building(f, u0 + 3, u1 - 3, ld + 1, ld + 1 + bd, { floors: 1, fh: big ? 7 : 4.2, fh0: 0, lay: big ? L.METAL : L.SHOP, tw: 6, th: big ? 7 : 4.2, glay: big ? L.SHOP : null, col: big ? [0.88, 0.88, 0.86] : [0.95, 0.95, 0.95], sign, signY: big ? 4.4 : 2.9, signH: big ? 3.2 : 1.6, R, roofItems: big });
    });
    const used = 34 + 33 + 4;
    if (f.D - used > 18) this.fillParcels(this.frect(f, 0, f.F, used, f.D), side === 's' ? 'n' : 's', R);
  }
  genFacility(B, t, side) {
    const R = B.R, f = this.frame(B, side);
    const P = { R, roofItems: true };
    if (t === 'C') { // 市役所
      this.building(f, 14, f.F - 14, 40, 70, { ...P, civic: 'city', floors: 6, fh: 3.8, fh0: 4.5, col: [0.82, 0.8, 0.74], sign: L.SG_CITY, signY: 4.6, signH: 2.2 });
      this.lot(f, 4, f.F - 4, 0, 34, R, { fill: 0.4, bx: B.bx, bz: B.bz, sign: L.PARK_P });
      this.fillParcels(this.frect(f, 0, f.F, 74, f.D), side === 's' ? 'n' : 's', R, { housesOnly: false });
    } else if (t === 'P') { // 郵便局・銀行
      this.building(f, 2, 30, 18, 38, { ...P, floors: 1, fh: 3.6, fh0: 4, lay: L.OFFICE2, tw: 16, th: 14.4, glay: L.SHOP, col: [0.92, 0.9, 0.86], sign: L.SG_POST, signY: 4.1 });
      this.lot(f, 2, 30, 0, 16, R, { fill: 0.3 });
      this.building(f, 34, 60, 2, 30, { ...P, floors: 3, fh: 3.6, fh0: 4.2, lay: L.OFFICE, tw: 14, th: 14.4, glay: L.SHOP, col: [0.75, 0.78, 0.76], sign: L.SG_BANK, roofSign: L.SG_BANK, signY: 4.3 });
      this.building(f, 64, f.F - 2, 2, 40, { ...P, floors: 7, fh: 3.6, fh0: 4.2, lay: L.OFFICE, tw: 14, th: 14.4, glay: L.SHOP, col: [0.86, 0.86, 0.86], sign: L.SG_CONBINI2, roofSign: L.SG_OFFICE_B, signY: 4.3 });
      this.genOfficeBack(f, R, 44);
    } else if (t === 'K') { // 警察署
      this.building(f, 10, 60, 18, 44, { ...P, floors: 4, fh: 3.6, fh0: 4, lay: L.OFFICE, tw: 14, th: 14.4, glay: L.SHOP, col: [0.85, 0.85, 0.82], sign: L.SG_POLICE, signY: 4.1 });
      this.lot(f, 10, 60, 0, 16, R, { fill: 0.5 });
      this.building(f, 66, f.F - 4, 4, 36, { ...P, floors: 6, fh: 2.95, fh0: 0, lay: L.MANSION, tw: 13.6, th: 11.8, col: PAL_WALL[3] });
      this.fillParcels(this.frect(f, 0, f.F, 50, f.D), side === 's' ? 'n' : 's', R);
    } else if (t === 'F') { // 消防署
      const b = this.building(f, 8, 44, 10, 30, { ...P, floors: 2, fh: 3.4, fh0: 5, lay: L.OFFICE2, tw: 16, th: 13.6, glay: L.SHUTTER, gtw: 4, gcol: [0.85, 0.2, 0.2], col: [0.9, 0.9, 0.88], sign: L.SG_FIRE, signY: 5.2 });
      if (b) { const tx = b.x1 - 3, tz = (b.z0 + b.z1) / 2; this.add(tx, tz, g => g.s.box(tx - 1.5, 0, tz - 1.5, tx + 1.5, 22, tz + 1.5, { c: [0.85, 0.2, 0.2] })); }
      const fr = this.frect(f, 8, 44, 0, 10); this.add((fr.x0 + fr.x1) / 2, (fr.z0 + fr.z1) / 2, g => g.d1.flat(fr.x0, fr.z0, fr.x1, fr.z1, 0, { c: [0.9, 0.9, 0.9], mat: 7, lay: L.ASPHALT }, 8));
      this.fillParcels(this.frect(f, 50, f.F, 0, f.D / 2), side, R);
      this.fillParcels(this.frect(f, 0, f.F, f.D / 2, f.D), side === 's' ? 'n' : 's', R);
    } else if (t === 'E') { // 学校
      const fr = this.frect(f, 6, f.F - 6, 4, 60);
      this.mm.lots.push(fr);
      this.add((fr.x0 + fr.x1) / 2, (fr.z0 + fr.z1) / 2, g => {
        g.d1.flat(fr.x0, fr.z0, fr.x1, fr.z1, 0, { c: [1, 1, 1], lay: L.FIELD }, 4);
        // 外周フェンス
        g.s.box(fr.x0, 0, fr.z0, fr.x1, 1.8, fr.z0 + 0.06, { c: [0.3, 0.5, 0.35] }); g.s.box(fr.x0, 0, fr.z1 - 0.06, fr.x1, 1.8, fr.z1, { c: [0.3, 0.5, 0.35] });
        g.s.box(fr.x0, 0, fr.z0, fr.x0 + 0.06, 1.8, fr.z1, { c: [0.3, 0.5, 0.35] }); g.s.box(fr.x1 - 0.06, 0, fr.z0, fr.x1, 1.8, fr.z1, { c: [0.3, 0.5, 0.35] });
        for (let k = 0; k < 8; k++) this.tree(g.det, fr.x0 + 4 + k * (fr.x1 - fr.x0 - 8) / 7, fr.z0 + 2, rng(k * 3));
      });
      this.addBox(fr.x0, fr.z0, fr.x1, fr.z0 + 0.1, 'w'); this.addBox(fr.x0, fr.z1 - 0.1, fr.x1, fr.z1, 'w');
      this.addBox(fr.x0, fr.z0, fr.x0 + 0.1, fr.z1, 'w'); this.addBox(fr.x1 - 0.1, fr.z0, fr.x1, fr.z1, 'w');
      const central = B.t === 'E'; // 郊外と教習用の共用経路は旧仕様
      this.building(f, 6, f.F - 30, 66, 80, { ...P, school: central, floors: 4, fh: 3.6, fh0: 0, lay: central ? L.WHITE : L.OFFICE2, tw: 16, th: 14.4, col: [0.92, 0.9, 0.84], sign: L.SG_SCHOOL, signY: 10, signH: 2 });
      this.building(f, f.F - 26, f.F - 4, 64, 90, { ...P, gym: central, floors: 1, fh: 8, fh0: 0, lay: L.METAL, tw: 6, th: 8, col: [0.8, 0.85, 0.9], roof: 'gable', rise: 3, rcol: [0.35, 0.45, 0.6], roofItems: false });
    } else if (t === 'U') { // スーパー＋ドラッグストア
      this.lot(f, 2, 62, 0, 30, R, { fill: 0.3, bx: B.bx, bz: B.bz, sign: L.SG_SUPER, signH: 6, entU: 32 });
      this.building(f, 4, 60, 31, 62, { ...P, floors: 1, fh: 6, fh0: 0, lay: L.METAL, tw: 6, th: 6, glay: null, col: [0.95, 0.93, 0.88], supermarket: true, sign: L.SG_SUPER, signY: 3.6, signH: 2.5 });
      this.lot(f, 66, f.F - 2, 0, 22, R, { fill: 0.3, sign: L.SG_DRUG, signH: 5 });
      this.building(f, 68, f.F - 4, 23, 42, { ...P, floors: 1, fh: 4.5, fh0: 0, lay: L.SHOP, tw: 6, th: 4.5, col: [0.95, 0.95, 0.95], sign: L.SG_DRUG, signY: 2.9 });
      this.fillParcels(this.frect(f, 0, f.F, 66, f.D), side === 's' ? 'n' : 's', R);
    } else if (t === 'Q') { // 病院
      this.building(f, 30, f.F - 6, 24, 70, { ...P, civic: 'hospital', roofItems: false, floors: 7, fh: 3.5, fh0: 4.5, col: [0.95, 0.95, 0.94], sign: L.SG_HOSP, signY: 4.6, roofSign: L.SG_HOSP, signH: 2.2 });
      this.lot(f, 2, f.F - 2, 0, 16, R, { fill: 0.45, bx: B.bx, bz: B.bz, sign: L.PARK_P, entU: 14 });
      this.lot(f, 2, 18, 24, 70, R, { fill: 0.6 });
      this.hospital = { f, H: 4.5 + 7 * 3.5 }; // 玄関の大庇・救急入口・救急車・屋上ヘリポートは districtsPost で追加
      this.fillParcels(this.frect(f, 0, f.F, 76, f.D), side === 'w' ? 'e' : 'w', R);
    } else if (t === 'M') { // 大型ショッピングセンター
      this.lot(f, 2, f.F - 2, 0, 50, R, { fill: 0.3, bx: B.bx, bz: B.bz, sign: L.SG_MALL, signH: 8 });
      this.building(f, 6, f.F - 6, 52, f.D - 3, { ...P, floors: 3, fh: 4.5, fh0: 0, lay: L.METAL, tw: 6, th: 13.5, col: [0.93, 0.92, 0.9], sign: L.SG_MALL, signY: 8, signH: 3.5 });
    } else if (t === 'N') { // ホームセンター・家電量販店
      this.lot(f, 2, 56, 0, 40, R, { fill: 0.25, bx: B.bx, bz: B.bz, sign: L.SG_HOMEC, signH: 7 });
      this.building(f, 4, 54, 42, f.D - 4, { ...P, floors: 1, fh: 8, fh0: 0, lay: L.METAL, tw: 6, th: 8, col: [0.9, 0.9, 0.88], sign: L.SG_HOMEC, signY: 4.5, signH: 3 });
      this.lot(f, 60, f.F - 2, 0, 34, R, { fill: 0.25, sign: L.SG_DENKI, signH: 7 });
      this.building(f, 62, f.F - 4, 36, f.D - 4, { ...P, floors: 2, fh: 4.5, fh0: 0, lay: L.METAL, tw: 6, th: 9, col: [0.92, 0.92, 0.92], sign: L.SG_DENKI, signY: 5, signH: 3 });
    } else if (t === 'I') { // 工業団地
      for (let k = 0; k < 2; k++) {
        const r = { x0: B.x0, x1: B.x1, z0: B.z0 + k * (B.z1 - B.z0) / 2, z1: B.z0 + (k + 1) * (B.z1 - B.z0) / 2 };
        const ff = this.frame(r, k ? 's' : 'n');
        if (R() < 0.5) this.building(ff, 4, ff.F * 0.6, 14, ff.D - 4, { ...P, floors: 1, fh: 7, fh0: 0, lay: L.METAL, tw: 6, th: 7, col: [0.85, 0.87, 0.86], roof: 'saw', sign: L.SG_FACTORY, signY: 4, roofItems: false });
        else this.building(ff, 4, ff.F * 0.6, 14, ff.D - 4, { ...P, floors: 1, fh: 9, fh0: 0, lay: L.METAL, tw: 6, th: 9, col: [0.78, 0.8, 0.82], roof: 'gable', rise: 1.5, sign: L.SG_SOKO, signY: 6, roofItems: false });
        this.lot(ff, ff.F * 0.62, ff.F - 2, 0, ff.D - 4, R, { fill: 0.5 });
        const tr = this.frect(ff, 4, ff.F * 0.6, 0, 12);
        this.add((tr.x0 + tr.x1) / 2, (tr.z0 + tr.z1) / 2, g => g.d1.flat(tr.x0, tr.z0, tr.x1, tr.z1, 0, { c: [0.85, 0.85, 0.85], mat: 7, lay: L.ASPHALT }, 8));
      }
    }
  }
  genOfficeBack(f, R, w0) {
    const n = 3, pw = f.F / n;
    for (let k = 0; k < n; k++) {
      const br = this.frect(f, k * pw + 2, (k + 1) * pw - 2, w0, f.D - 6);
      const fmax = maxFloors((br.x0 + br.x1) / 2, (br.z0 + br.z1) / 2, 'office');
      const floors = Math.min(fmax, 3 + (R() * 5 | 0));
      this.building(f, k * pw + 2, (k + 1) * pw - 2, w0, f.D - 6, { R, floors, fh: floorHeight(3.6, R), fh0: 0, lay: R() < 0.5 ? L.OFFICE : L.APT, tw: 14, th: 14.4, col: PAL_WALL[R() * PAL_WALL.length | 0] });
    }
  }
  // ---------- 郊外・河川・山・鉄道 ----------
}
installProps(City);

// ===== 開発用の監査（修正94・98）：README と納品報告の数値はこの出力から取る =====
// 接地監査：全道路（直線・曲線・峠）と生活道路・農道を step m 間隔、車線中心と両端でサンプリングし、
// 物理の接地高さ groundY と、実際に描画される路面ポリゴンの高さとの差を集計する。
// 使い方（?dev=1）：コンソールで G.auditGround()（既定5m間隔。数十秒かかる）
export function auditGround(city, step = 5, opt = {}) {
  const LN = {}; for (const k in L) LN[L[k]] = k;
  const cache = new Map();
  const tri = (G, out, tag) => { const a = G.a; for (let i = 0; i < a.length; i += 39) { if (a[i + 4] < 0.5) continue; const P = [0, 1, 2].map(k => [a[i + k * 13], a[i + k * 13 + 1], a[i + k * 13 + 2]]); const x0 = Math.min(P[0][0], P[1][0], P[2][0]), x1 = Math.max(P[0][0], P[1][0], P[2][0]), z0 = Math.min(P[0][2], P[1][2], P[2][2]), z1 = Math.max(P[0][2], P[1][2], P[2][2]); if (tag === 'global' && (x1 - x0 > 400 || z1 - z0 > 400)) continue; const t = { P, lay: a[i + 12] }; for (let gx = Math.floor(x0 / 4); gx <= Math.floor(x1 / 4); gx++) for (let gz = Math.floor(z0 / 4); gz <= Math.floor(z1 / 4); gz++) { const k = gx + ',' + gz; let l = out.get(k); if (!l) out.set(k, l = []); l.push(t); } } };
  const grid = ch => { let g = cache.get(ch); if (g) return g; const gb = { s: new GB(), det: new GB(), d1: new GB(), d2: new GB(), glow: new GB(), lines: new GB(), sh: new GB(), pud: new GB(), nc0: new GB(), nc1: new GB(), nc2: new GB() }; for (const f of ch.cmds) f(gb); g = new Map(); for (const ln of ['s', 'd1', 'd2']) tri(gb[ln], g, ln); cache.set(ch, g); return g; };
  const glob = new Map(); for (const G of [city.global, city.globalDecal]) if (G) tri(G, glob, 'global');
  const hAt = (t, x, z) => { const [a, b, d] = t.P, v0x = b[0] - a[0], v0z = b[2] - a[2], v1x = d[0] - a[0], v1z = d[2] - a[2], v2x = x - a[0], v2z = z - a[2], den = v0x * v1z - v1x * v0z; if (Math.abs(den) < 1e-9) return null; const u = (v2x * v1z - v1x * v2z) / den, v = (v0x * v2z - v2x * v0z) / den; if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) return null; return a[1] + u * (b[1] - a[1]) + v * (d[1] - a[1]); };
  const rendered = (x, z, lo, hi) => { const k = Math.floor(x / 4) + ',' + Math.floor(z / 4), cand = [...(glob.get(k) || [])], seen = new Set(); for (const dx of [-250, 0, 250]) for (const dz of [-250, 0, 250]) { const ch = city.chunkAt(x + dx, z + dz); if (!ch || seen.has(ch)) continue; seen.add(ch); cand.push(...(grid(ch).get(k) || [])); } let best = null, bl = null; for (const t of cand) { const y = hAt(t, x, z); if (y == null || y < lo || y > hi) continue; if (best == null || y > best) { best = y; bl = t; } } return best == null ? null : { y: best, lay: LN[bl.lay] || String(bl.lay) }; };
  const res = {}, worst = [];
  const add = (kind, x, z, gy) => { const r = res[kind] || (res[kind] = { n: 0, max: 0, over: 0, noSurf: 0, grassTop: 0, worst: null }); r.n++; const q = rendered(x, z, gy - 3, gy + 1.2); if (!q) { r.noSurf++; return; } if (/GRASS|ROCK|PADDY/.test(q.lay) || (/FIELD/.test(q.lay) && kind !== 'lane:farm')) r.grassTop++; const d = Math.abs(gy - q.y); if (d > 0.05) { r.over++; if (worst.length < 30) worst.push([kind, +x.toFixed(2), +z.toFixed(2), +(gy - q.y).toFixed(3)]); } if (d > r.max) { r.max = d; r.worst = [+x.toFixed(2), +z.toFixed(2), +(gy - q.y).toFixed(3), q.lay]; } };
  for (const e of city.edges) {
    const kind = e.sp.kind + (e.straight ? '' : '(曲線)');
    for (let s = 1; s < e.len - 1; s += step) for (let k = 0; k < e.lanes; k++) for (const lat of [0, -(e.lw / 2 - 0.35), e.lw / 2 - 0.35]) { const p = city.lanePos(e, k, s, lat); add(kind, p[0], p[1], city.groundY(p[0], p[1], city.yAt(e, s) + 0.5)); }
  }
  for (const l of city.mm.lanes) { if (l.kind !== 'lane' && l.kind !== 'farm') continue; const kind = 'lane:' + l.kind; for (let t = l.a + 1; t < l.b - 1; t += step) for (const o of [0, -(l.w - 0.4), l.w - 0.4]) { const x = l.axis === 'ns' ? l.c + o : t, z = l.axis === 'ns' ? t : l.c + o; add(kind, x, z, city.groundY(x, z, 0.5)); } }
  let n = 0, max = 0; for (const r of Object.values(res)) { n += r.n; max = Math.max(max, r.max); }
  return { step, points: n, maxDiff: +max.toFixed(3), byKind: res, over5cm: worst };
}
// 当たり判定監査：全道路・生活道路・農道の車線上（車の左右の端の位置）に建物の当たり判定が残っていないか
export function auditLaneBlock(city, step = 2) {
  let n = 0; const hit = [];
  const chk = (kind, x, z, y) => { n++; for (const b of city.query(x, z, 2)) if (b.kind === 'b' && b.y0 < y + 1 && b.y1 > y + 0.4 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { if (hit.length < 30) hit.push([kind, +x.toFixed(1), +z.toFixed(1)]); return; } };
  for (const e of city.edges) for (let s = 3; s < e.len - 3; s += step) for (const o of [-0.8, 0.8]) for (let k = 0; k < e.lanes; k++) { const p = city.lanePos(e, k, s, o); chk(e.sp.kind, p[0], p[1], city.yAt(e, s)); }
  for (const l of city.mm.lanes) { if ((l.kind !== 'lane' && l.kind !== 'farm') || l.poly) continue; for (let t = l.a + 3; t < l.b - 3; t += step) for (const o of [-1.2, 1.2]) chk('lane:' + l.kind, l.axis === 'ns' ? l.c + o : t, l.axis === 'ns' ? t : l.c + o, 0); }
  return { points: n, blocked: hit.length, examples: hit };
}
