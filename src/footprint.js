// 配置台帳：回転矩形（OBB）の登録と重なり判定。32m セルの空間ハッシュ＋SAT（4軸）。
// rect: {cx, cz, hw, hd, yaw}（yaw=0 で軸平行。hw=x 方向、hd=z 方向の半長）
const EPS = 1e-9;

function corners(r) {
  const c = Math.cos(r.yaw || 0), s = Math.sin(r.yaw || 0);
  const ax = [c, s], az = [-s, c]; // ローカル x 軸・z 軸
  const out = [];
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    out.push([r.cx + ax[0] * u * r.hw + az[0] * v * r.hd, r.cz + ax[1] * u * r.hw + az[1] * v * r.hd]);
  }
  return out;
}

function aabbOf(P) {
  let x0 = 1e18, z0 = 1e18, x1 = -1e18, z1 = -1e18;
  for (const [x, z] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return { x0, z0, x1, z1 };
}

// 分離軸での最小の重なり深さ（<=0 なら離れている／接するだけ）
function satDepth(P1, P2) {
  let best = 1e18;
  for (const P of [P1, P2]) for (let i = 0; i < 2; i++) { // 矩形は直交2軸で足りる（4辺＝2方向）
    const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    let mn1 = 1e18, mx1 = -1e18, mn2 = 1e18, mx2 = -1e18;
    for (const p of P1) { const v = p[0] * nx + p[1] * nz; if (v < mn1) mn1 = v; if (v > mx1) mx1 = v; }
    for (const p of P2) { const v = p[0] * nx + p[1] * nz; if (v < mn2) mn2 = v; if (v > mx2) mx2 = v; }
    const d = Math.min(mx1, mx2) - Math.max(mn1, mn2);
    if (d < best) best = d;
  }
  return best;
}

function ptSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}

// 離れた凸多角形同士の最短距離（頂点→辺の総当たり）
function polyDist(P1, P2) {
  let d = 1e18;
  for (const p of P1) for (let i = 0; i < 4; i++) d = Math.min(d, ptSeg(p[0], p[1], P2[i], P2[(i + 1) % 4]));
  for (const p of P2) for (let i = 0; i < 4; i++) d = Math.min(d, ptSeg(p[0], p[1], P1[i], P1[(i + 1) % 4]));
  return d;
}

export class Footprints {
  constructor(cell = 32) {
    this.cell = cell; this.list = []; this.hash = new Map();
    this._grp = null; this._grpSeq = 0;
  }
  beginGroup(name) { this._grp = name != null ? name : 'g' + (++this._grpSeq); return this._grp; }
  endGroup() { this._grp = null; }

  _cells(bb, f) {
    const C = this.cell;
    for (let gx = Math.floor(bb.x0 / C); gx <= Math.floor(bb.x1 / C); gx++)
      for (let gz = Math.floor(bb.z0 / C); gz <= Math.floor(bb.z1 / C); gz++) f(gx * 100003 + gz);
  }

  // → id（list のインデックス）。opt: {grp, kind, site, gen}
  add(rect, opt = {}) {
    const poly = corners(rect), bb = aabbOf(poly), id = this.list.length;
    const grp = opt.grp != null ? opt.grp : this._grp;
    this.list.push({ id, rect: { ...rect }, poly, bb, grp, kind: opt.kind, site: opt.site, gen: opt.gen });
    this._cells(bb, k => { let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(id); });
    return id;
  }

  _near(bb, f) {
    const seen = new Set();
    this._cells(bb, k => { const a = this.hash.get(k); if (a) for (const id of a) if (!seen.has(id)) { seen.add(id); f(this.list[id]); } });
  }

  // 重なった登録の配列。margin は rect を全周 margin だけ広げて判定（接するだけは hit にしない）
  hit(rect, { margin = 0, ignoreGrp = null } = {}) {
    const ig = ignoreGrp != null ? ignoreGrp : this._grp;
    const q = margin ? { ...rect, hw: rect.hw + margin, hd: rect.hd + margin } : rect;
    const P = corners(q), bb = aabbOf(P), res = [];
    this._near(bb, e => {
      if (ig != null && e.grp === ig) return;
      if (e.bb.x1 <= bb.x0 || e.bb.x0 >= bb.x1 || e.bb.z1 <= bb.z0 || e.bb.z0 >= bb.z1) return;
      if (satDepth(P, e.poly) > EPS) res.push(e);
    });
    return res;
  }

  // 最近接の登録までの距離（重なっていれば 0、maxDist 内に無ければ Infinity）
  clearance(rect, { maxDist = 64, ignoreGrp = null } = {}) {
    const ig = ignoreGrp != null ? ignoreGrp : this._grp;
    const P = corners(rect), b = aabbOf(P);
    const bb = { x0: b.x0 - maxDist, z0: b.z0 - maxDist, x1: b.x1 + maxDist, z1: b.z1 + maxDist };
    let best = Infinity;
    this._near(bb, e => {
      if (ig != null && e.grp === ig) return;
      const d = satDepth(P, e.poly) > EPS ? 0 : polyDist(P, e.poly);
      if (d < best) best = d;
    });
    return best <= maxDist ? best : Infinity;
  }
}
