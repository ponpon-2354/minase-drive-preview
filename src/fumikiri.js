// 教習街（第1部）の踏切（K-k）。周期は 60秒固定で、状態はゲーム時刻 t の純関数（乱数・実時間なし）。
// 順序: 警報開始 → 遮断桿が下り切る → 列車通過 → 桿が上がる → 警報終了。
// このファイルは (1) 周期の純関数 fumikiriState / (2) 静的ジオメトリの組み立て installFumikiri /
// (3) 動的描画用の小メッシュ生成 buildFumikiriGeo を持つ。判定は kyoshu_judge.js が fumikiriState を読む。
import { L } from './textures.js?v=0.9.19';
import { GB } from './geo.js?v=0.9.19';

// ---- 周期（秒）。p = t mod 60 ----
export const FK = {
  PERIOD: 60,
  ALARM_ON: 10,        // 警報開始（赤色灯の点滅開始）
  DOWN0: 13, DOWN1: 16, // 桿が下り始め／下り切る（列車到着の4秒前に下り切る）
  TRAIN_ARR: 20,       // 列車の先頭が踏切に到着（警報開始から10秒後）
  SPEED: 15,           // 列車速度 m/s
  CAR_LEN: 20.5, CARS: 4, // 4両編成（全長82m）
  UP0: 29, UP1: 32,    // 桿が上がり始め／上がり切る＝警報終了（列車の最後尾が帯を抜けて約3.4秒後に上がり始める）
  FLASH: 0.5,          // 赤色灯の交互点滅の周期の半分（秒）
  X: 180, ZC: 240,     // 踏切の位置（線路は x=180 の NS 直線、道路は EW z=240）
  HALF: 3.5,           // 線路帯の半幅（帯 x=176.5〜183.5）
  Z_SOUTH: 430, Z_NORTH: 124, // 線路の南端・北端（車止め）
  STOP_GAP: 3,         // 停止線は線路帯の手前3m
  SHED_N: [126, 150], SHED_S: [406, 430], // 両端の車庫（列車の出入りを隠す）
};
FK.TRAIN_LEN = FK.CAR_LEN * FK.CARS;

const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;

// 時刻 t の踏切状態。arm: 0=上（縦）〜1=下（水平）。alarm: 警報中（警報開始〜桿が上がり切るまで）。
// train.dir: -1=南→北（z 減少）/ +1=北→南（z 増加）。周期ごとに交互（偶数周期＝南→北）。
export function fumikiriState(t) {
  const n = Math.floor(t / FK.PERIOD), p = t - n * FK.PERIOD;
  const alarm = p >= FK.ALARM_ON && p < FK.UP1;
  let arm = 0;
  if (p >= FK.DOWN0 && p < FK.DOWN1) arm = (p - FK.DOWN0) / (FK.DOWN1 - FK.DOWN0);
  else if (p >= FK.DOWN1 && p < FK.UP0) arm = 1;
  else if (p >= FK.UP0 && p < FK.UP1) arm = 1 - (p - FK.UP0) / (FK.UP1 - FK.UP0);
  const flip = alarm ? Math.floor((p - FK.ALARM_ON) / FK.FLASH) % 2 : -1; // 0: 赤A点灯 / 1: 赤B点灯
  const dir = n % 2 === 0 ? -1 : 1;
  const zFront = FK.ZC + dir * FK.SPEED * (p - FK.TRAIN_ARR); // 先頭の z（進行方向 dir に進む）
  return { n, p, alarm, arm: clamp01(arm), lampA: flip === 0, lampB: flip === 1, train: { dir, zFront } };
}
// 先頭 zFront から k 両目（0=先頭）の中心 z
export const carCenterZ = (st, k) => st.train.zFront - st.train.dir * (FK.CAR_LEN * (k + 0.5));
// 車庫に完全に入った車両は描かない（出入りの瞬間を隠す）。c は中心 z。
export function carVisible(c) { const h = FK.CAR_LEN / 2 + 0.2; return !(c + h <= FK.SHED_N[1] || c - h >= FK.SHED_S[0]); }
// 線路帯に自車前端が入っているか（z=240 の道路上で x が帯の中）
export const inBand = x => x > FK.X - FK.HALF && x < FK.X + FK.HALF;

// ---- 静的ジオメトリ ----
const STEEL = [0.55, 0.56, 0.6], WOOD = [0.32, 0.24, 0.18], BAL = [0.62, 0.6, 0.57], DECK = [0.7, 0.7, 0.68];
const YEL = [0.95, 0.78, 0.05], BLK = [0.08, 0.08, 0.08];
const edgeOf = (city, dir) => city.edges.find(e => {
  if (!(e.seg && e.seg.road.axis === 'ew' && e.seg.road.c === FK.ZC)) return false;
  if (e.d[0] !== dir) return false;
  const A = e.seg.A, B = e.seg.B; return FK.X >= Math.min(A.x, B.x) && FK.X <= Math.max(A.x, B.x);
});
// edge ローカル s（進行方向）に直す。x は世界座標
export const sOf = (e, x) => (x - e.x0) * e.d[0];

export function installFumikiri(city, def = {}) {
  const X = FK.X, ZC = FK.ZC, H = FK.HALF;
  const eE = edgeOf(city, 1), eW = edgeOf(city, -1);
  const hw = (eE && eE.sp.hw) || 3;
  const zr0 = ZC - hw - 0.2, zr1 = ZC + hw + 0.2; // 道路（デッキ）の範囲
  const fk = city.fumikiri = { def, state: fumikiriState, hw, gates: [], heads: [], eE, eW, geo: null };
  // 線路・バラスト・枕木・レール（20m ごとの小片に分けてチャンクへ）
  const zs = [FK.Z_NORTH, zr0, zr1, FK.Z_SOUTH];
  const spans = [[zs[0], zs[1]], [zs[2], zs[3]]];
  for (const [a, b] of spans) for (let z0 = a; z0 < b; z0 += 20) {
    const z1 = Math.min(b, z0 + 20), zm = (z0 + z1) / 2;
    city.add(X, zm, g => {
      g.s.box(X - H, 0, z0, X + H, 0.22, z1, { c: BAL, lay: L.ROCK, side: { lay: L.ROCK, tw: 3, th: 3 }, top: { lay: L.ROCK, tw: 3 } });
      for (let z = Math.ceil(z0 / 0.7) * 0.7; z < z1; z += 0.7) g.s.box(X - 1.5, 0.22, z - 0.11, X + 1.5, 0.3, z + 0.11, { c: WOOD, noSide: false });
      for (const rx of [-0.7, 0.7]) g.s.box(X + rx - 0.04, 0.3, z0, X + rx + 0.04, 0.46, z1, { c: STEEL });
    });
  }
  // 道路との交差部：路面と同じ高さのデッキ（板）＋レールの頭だけ（y 一致）
  city.add(X, ZC, g => {
    g.d2.flat(X - H, zr0, X + H, zr1, 0, { c: DECK, mat: 0, lay: L.SIDEWALK }, 3);
    for (const rx of [-0.7, 0.7]) g.d2.flat(X + rx - 0.05, zr0, X + rx + 0.05, zr1, 0.002, { c: STEEL, mat: 0 });
    for (const rx of [-0.45, 0.45]) g.d2.flat(X + rx - 0.0, zr0, X + rx + 0.0, zr1, 0.002, { c: STEEL, mat: 0 });
  });
  // 停止線（線路帯の手前3m）：進行方向ごとにレーン幅いっぱい
  for (const e of [eE, eW]) if (e) {
    const sL = e === eE ? sOf(e, X - H - FK.STOP_GAP) : sOf(e, X + H + FK.STOP_GAP), m = city.edgePt(e, sL, e.base + e.lw / 2);
    city.add(m[0], m[2], g => city.band(g.d2, e, sL - 0.2, sL + 0.2, e.base + 0.1, e.base + e.lanes * e.lw, { c: [0.95, 0.95, 0.93], mat: 0 }));
  }
  // 警報機・遮断機：各進入側（西・東）× 道路の左右（北・南）
  const off = hw + 0.9;
  for (const [sx, face] of [[-1, -1], [1, 1]]) { // sx: 線路帯の西(-1)/東(+1)、face: 灯が向く側（接近してくる方向）
    const px = X + sx * (H - 0.0 + 1.2);          // 帯のすぐ外側 x=175.3 / 184.7
    for (const sz of [-1, 1]) {                    // 北(-1)/南(+1)
      const pz = ZC + sz * off;
      fk.heads.push({ x: px, z: pz, face, y: 3.3 });
      city.addBox(px - 0.15, pz - 0.15, px + 0.15, pz + 0.15, 'p');
      city.add(px, pz, g => {
        g.s.box(px - 0.09, 0, pz - 0.09, px + 0.09, 3.3, pz + 0.09, { c: YEL });
        for (let y = 0.4; y < 3.2; y += 0.8) g.s.box(px - 0.095, y, pz - 0.095, px + 0.095, y + 0.4, pz + 0.095, { c: BLK });
        g.s.box(px - 0.4, 3.35, pz - 0.05, px + 0.4, 3.5, pz + 0.05, { c: BLK, noSide: false });
        g.s.box(px - 0.12, 0, pz - 0.12, px + 0.12, 0.25, pz + 0.12, { c: [0.5, 0.5, 0.5] });
      });
      // 遮断機は進入方向の左側（路側）にあるもののみ：西側(東向き進入)は北、東側(西向き進入)は南
      if ((sx < 0 && sz < 0) || (sx > 0 && sz > 0)) {
        fk.gates.push({ x: px + sx * 0.0, z: pz - sz * 0.0, len: off + 0.1, sz, sx });
        city.add(px, pz, g => g.s.box(px - 0.3, 0, pz - 0.3 + 0.0, px + 0.3, 1.0, pz + 0.3, { c: [0.85, 0.85, 0.85] }));
      }
    }
  }
  // 車庫（両端。列車の出入りを隠す。前面は線路側に開口）
  for (const [z0, z1, open] of [[...FK.SHED_N, 'S'], [...FK.SHED_S, 'N']]) {
    const w = 5.2, cl = [0.55, 0.57, 0.6], dk = [0.1, 0.1, 0.12];
    city.addBox(X - w, z0, X + w, z1, 'b');
    city.mm.blds.push({ x0: X - w, z0, x1: X + w, z1, h: 5.2 });
    city.add(X, (z0 + z1) / 2, g => {
      const t = 0.3, h = 5.2;
      g.s.box(X - w, 0, z0, X - w + t, h, z1, { c: cl, side: { lay: L.METAL, tw: 4, th: 4 } });
      g.s.box(X + w - t, 0, z0, X + w, h, z1, { c: cl, side: { lay: L.METAL, tw: 4, th: 4 } });
      g.s.box(X - w, h - 0.4, z0, X + w, h, z1, { c: [0.45, 0.47, 0.5], side: { lay: L.METAL, tw: 4, th: 4 }, top: { lay: L.ROOF, tw: 6 } });
      const bz0 = open === 'S' ? z0 : z1 - t, bz1 = open === 'S' ? z0 + t : z1;
      g.s.box(X - w + t, 0, bz0, X + w - t, h - 0.4, bz1, { c: dk });
      // 開口側の枠
      const fz = open === 'S' ? z1 : z0;
      g.s.box(X - w, h - 0.8, fz - 0.15, X + w, h - 0.4, fz + 0.15, { c: [0.3, 0.3, 0.32] });
    });
  }
  // 車止め（北端・南端はそれぞれ車庫の奥）— 形状は車庫の奥壁で兼ねる
  city.stats.fumikiri = 1;
  return fk;
}

// ---- 動的描画用の小メッシュ（原点基準）。main.js が R.mesh(…) して毎フレーム trs で置く ----
export function buildFumikiriGeo() {
  // 遮断桿：原点を支点に +x 方向へ len。黄黒の縞
  const arm = len => {
    const g = new GB(), seg = 0.6;
    for (let x = 0, i = 0; x < len; x += seg, i++) g.box(x, -0.06, -0.06, Math.min(len, x + seg), 0.06, 0.06, { c: i % 2 ? BLK : [0.95, 0.12, 0.1] });
    return g;
  };
  // 警報灯（原点は柱の頭。灯は -x 面向き。反対向きは yaw=π で回して使う）
  const head = new GB();
  head.box(-0.1, -0.3, -0.5, 0.0, 0.3, 0.5, { c: BLK });
  head.box(-0.16, -0.18, -0.42, -0.1, 0.18, -0.08, { c: [0.95, 0.1, 0.08], mat: 12 }); // 赤A（uSig.x）
  head.box(-0.16, -0.18, 0.08, -0.1, 0.18, 0.42, { c: [0.95, 0.1, 0.08], mat: 13 });   // 赤B（uSig.y）
  // 車両（4両共通。長手は x）
  const car = new GB(), Lc = FK.CAR_LEN, y0 = 0.5;
  car.box(-Lc / 2, y0 + 0.5, -1.45, Lc / 2, y0 + 3.9, 1.45, { c: [1, 1, 1], side: { lay: L.TRAINWIN, tw: 5, th: 3.4 } });
  car.box(-Lc / 2 + 0.05, y0 + 3.9, -1.2, Lc / 2 - 0.05, y0 + 4.1, 1.2, { c: [0.6, 0.6, 0.62] });
  car.box(-Lc / 2, y0 + 0.5, -1.47, Lc / 2, y0 + 0.9, 1.47, { c: [0.1, 0.55, 0.38] });
  for (const bx of [-6.5, 6.5]) car.box(bx - 1.3, y0 - 0.1, -1.1, bx + 1.3, y0 + 0.5, 1.1, { c: [0.2, 0.2, 0.22] });
  return { arm: arm(4.0), head, car };
}
