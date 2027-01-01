// Project PLATEAU（国土交通省）2023年度 中央区 CityGML LOD2 の建物面を描く本番用モジュール。出典: https://www.mlit.go.jp/plateau/
// 方式：色を「面種別（wall/roof/install）」ではなく「面法線 N」で決める（R0報告書 §5 の対策）。|N.y| < 0.5 なら壁色、それ以外は屋根色。
//   背景：コレド日本橋の斜めの陰影の境目は、ほぼ同一平面（法線差1.61°）の2面が種別色（壁0.80／屋根0.55）で違う色になっていたのが原因。
//   ground は描かない。install も同じ法線ルール（種別色は使わない）。法線の反転も法線ベース（|N.y|>=0.5 は N.y>0 に揃え、壁は反転しない）。
// 各面は Newell 法線で平面へ射影して耳切り三角形分割（凹ポリゴン対応）。当たり判定は足さない。
// データは引数で受ける（hako3 形式：[{polys:[{type,pts}], inst:[{type,pts}]}...]）。配線（ld_world.js 等）は R2。
export const WALL_NY = 0.5;
export const COL = { wall: [.80, .80, .79], roof: [.55, .55, .56] }; // draw_r0 と同値。決定ルールだけが法線ベース
export const colorForNormal = N => Math.abs(N[1]) < WALL_NY ? COL.wall : COL.roof;

// 耳切り（2D・ccw 正規化済み）。plateau_draw.js の triangulate と同じ方式
function triangulate(p) {
  const n = p.length / 2, idx = [...Array(n).keys()], out = [];
  const cr = (a, b, c) => (p[2 * b] - p[2 * a]) * (p[2 * c + 1] - p[2 * a + 1]) - (p[2 * b + 1] - p[2 * a + 1]) * (p[2 * c] - p[2 * a]);
  const inside = (a, b, c, q) => cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0;
  let guard = n * n + 10;
  while (idx.length > 3 && guard-- > 0) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
      if (cr(a, b, c) <= 1e-9) continue;
      if (idx.some(q => q !== a && q !== b && q !== c && inside(a, b, c, q) && !same(p, q, a, b, c))) continue;
      out.push([a, b, c]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  else for (let k = 1; k + 1 < idx.length; k++) out.push([idx[0], idx[k], idx[k + 1]]); // 失敗時はファン
  return out;
}
// 重複頂点（座標が三角形の頂点と一致）は内包判定から除く
const same = (p, q, ...vs) => vs.some(v => p[2 * v] === p[2 * q] && p[2 * v + 1] === p[2 * q + 1]);

// 面 pts（フラットな Float64Array：x,y,z の繰り返し。LDMEM-2）→ { tris:[[i0,i1,i2]...], N, ti } 。
// tris は頂点そのものではなく pts への添字の三つ組（ti と同一。UV を三角形化に追随させる用 R5I-3）。
// 三角形の巻きは Newell 法線の向き（quadN と同じ規則：(P1-P0)×(P2-P0)·N >= 0）。計算手順は従来と同一。
export function polyTris(pts) {
  const n = pts.length / 3; if (n < 3) return null;
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < n; i++) { const a = 3 * i, b = 3 * ((i + 1) % n); nx += (pts[a + 1] - pts[b + 1]) * (pts[a + 2] + pts[b + 2]); ny += (pts[a + 2] - pts[b + 2]) * (pts[a] + pts[b]); nz += (pts[a] - pts[b]) * (pts[a + 1] + pts[b + 1]); }
  const L = Math.hypot(nx, ny, nz); if (L < 1e-9) return null;
  let N = [nx / L, ny / L, nz / L];
  if (Math.abs(N[1]) >= WALL_NY && N[1] < 0) N = [-N[0], -N[1], -N[2]]; // 法線ベース：水平寄り（|N.y|>=0.5）の面は上向きに揃える。壁（|N.y|<0.5）は反転しない
  // 支配軸を落として 2D へ。ccw に揃える
  const ax = Math.abs(N[0]), ay = Math.abs(N[1]), az = Math.abs(N[2]);
  const proj = ay >= ax && ay >= az ? (o, f, i) => { f[2 * i] = pts[o]; f[2 * i + 1] = pts[o + 2]; } : ax >= az ? (o, f, i) => { f[2 * i] = pts[o + 1]; f[2 * i + 1] = pts[o + 2]; } : (o, f, i) => { f[2 * i] = pts[o]; f[2 * i + 1] = pts[o + 1]; };
  let order = [...Array(n).keys()], flat = new Float64Array(2 * n); // 2D 射影も double のまま（float32 にすると絶対座標の丸めで耳切りの判定が変わり三角形分割がずれる）
  const fill = () => { for (let i = 0; i < n; i++) proj(3 * order[i], flat, i); };
  fill();
  let a2 = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += flat[2 * i] * flat[2 * j + 1] - flat[2 * j] * flat[2 * i + 1]; }
  if (a2 < 0) { order = order.reverse(); fill(); }
  const tris = [], ti = [];
  for (const [a, b, c] of triangulate(flat)) {
    let i0 = order[a], i1 = order[b], i2 = order[c];
    const o0 = 3 * i0, o1 = 3 * i1, o2 = 3 * i2;
    const ux = pts[o1] - pts[o0], uy = pts[o1 + 1] - pts[o0 + 1], uz = pts[o1 + 2] - pts[o0 + 2], vx = pts[o2] - pts[o0], vy = pts[o2 + 1] - pts[o0 + 1], vz = pts[o2 + 2] - pts[o0 + 2];
    if ((uy * vz - uz * vy) * N[0] + (uz * vx - ux * vz) * N[1] + (ux * vy - uy * vx) * N[2] < 0) { const t = i1; i1 = i2; i2 = t; }
    tris.push([i0, i1, i2]); ti.push([i0, i1, i2]);
  }
  return { tris, N, ti };
}

export const LOD2_STATS = { polys: 0, tris: 0, verts: 0, wall: 0, roof: 0 }; // 登録した面・三角形・頂点・色別の面数（検証用）
// R5I-3 外観（実測平均色＋近接テクスチャ）の検証用カウンタ。drawPlateauLod2 の呼び出しごとに 0 に戻る
export const APP_STATS = { appFaces: 0, texFaces: 0, avgOnlyFaces: 0, uvDropped: 0, lod1Faces: 0, lod2Bldgs: 0, lod1Bldgs: 0 };
//   appFaces＝外観の色を頂点色に使った面（LOD2 の avg あり面＋LOD1 の色あり面）／texFaces＝UV＋mat27＋プール層を付けた面
//   avgOnlyFaces＝LOD2 で avg だけを使った面（tex 無し・層未読込・UV 落ち）／uvDropped＝tex があり UV が使えず落とした面（長さ不一致・[0,1]外・非有限）
//   lod1Faces＝LOD1 棟で roof/wall 色を使った面

export const MAT_POOL = 27; // renderer.js の FS：頂点色↔プールテクスチャの距離フェード

// 外観の登録口。map: gmlId → appearance.json の要素。pool: plateau_texpool.js の TexPool（layerFor(key)→層|-1、sizeOf(key)→{w,h}|null）。
// 未登録（既定）では従来と完全同一の頂点列。
let APP = null, POOL = null;
export function setPlateauAppearance(map, pool) { APP = map || null; POOL = pool || null; }

const POOL_SIZE = 256;
const to01 = a => [a[0] / 255, a[1] / 255, a[2] / 255];
// 面 f（appearance の faces/inst の1要素）と polyTris 結果 r から面の描画仕様を決める。{col, uvs|null, mat, lay, kind}
// R5W-2：cmd 実行時点（チャンク構築時）に呼ぶ。npts＝面の頂点数、need＝要求記録（{keys:Set, pending:bool}）
function faceLook(f, r, npts, col, need) {
  if (!f || !f.avg) return { col, uvs: null, mat: 0, lay: 0, kind: 0 };
  const c = to01(f.avg);
  if (!f.tex) return { col: c, uvs: null, mat: 0, lay: 0, kind: 1 };
  const uv = f.uv;
  if (!uv || uv.length !== npts * 2 || !uv.every(Number.isFinite) || uv.some(v => v < -0.01 || v > 1.01)) { APP_STATS.uvDropped++; return { col: c, uvs: null, mat: 0, lay: 0, kind: 1 }; }
  need.keys.add(f.tex); // UV が使える tex 面だけがテクスチャキーを要求する
  const layer = POOL ? POOL.layerFor(f.tex) : -1, sz = layer >= 0 ? POOL.sizeOf(f.tex) : null;
  if (layer < 0 || !sz) { if (POOL) need.pending = true; return { col: c, uvs: null, mat: 0, lay: 0, kind: 1 }; }
  // 画像座標：x=u*W, y=(1-v)*H（appearance 平均色の算出と同じ向き）→ 256 層左上寄せの UV
  const kx = sz.w / POOL_SIZE, ky = sz.h / POOL_SIZE;
  const uvs = r.ti.map(t => t.map(i => [Math.min(1, Math.max(0, uv[2 * i])) * kx, (1 - Math.min(1, Math.max(0, uv[2 * i + 1]))) * ky]));
  return { col: c, uvs, mat: MAT_POOL, lay: layer, kind: 2 };
}

// R5W-2 チャンク単位の要求記録：ch → Map(cmd → {keys:Set<string>, pending:boolean})。cmd 実行のたびにその cmd の分を上書きする。
// 1チャンクに plateau cmd が複数（背骨＋枝、複数データセット）あり得るため cmd 単位で持ち、plateauChunkInfo が合成して返す。
const CHUNK_REC = new Map();
export function plateauChunkInfo(ch) {
  const m = CHUNK_REC.get(ch); if (!m) return null;
  const keys = new Set(), gids = new Set(); let pending = false;
  for (const r of m.values()) { for (const k of r.keys) keys.add(k); if (r.gids) for (const g of r.gids) gids.add(g); if (r.pending) pending = true; }
  return { keys, pending, gids };
}
// FLICKER-2：gmlId の集合を実際に含むチャンクだけを返す（外観マージ／破棄時の dirty をそのエリアの建物があるチャンクに絞る用）
export function plateauChunksWithGids(gids) {
  const out = []; const gs = gids instanceof Set ? gids : new Set(gids);
  for (const [ch, m] of CHUNK_REC) { let hit = false; for (const r of m.values()) { if (!r.gids) continue; for (const k of gs) if (r.gids.has(k)) { hit = true; break; } if (hit) break; } if (hit) out.push(ch); }
  return out;
}
// FLICKER-4：中心 (x,z) から r 以内のチャンクが要求するテクスチャキーの集合（プールの近傍キー保護用）
export function plateauKeysNear(x, z, r) {
  const out = new Set();
  for (const [ch, m] of CHUNK_REC) { if (Math.hypot(ch.x - x, ch.z - z) > r) continue; for (const rec of m.values()) for (const k of rec.keys) out.add(k); }
  return out;
}
export function plateauChunksNeeding(keys) {
  const out = []; const ks = keys instanceof Set ? keys : new Set(keys);
  for (const [ch, m] of CHUNK_REC) { let hit = false; for (const r of m.values()) { for (const k of ks) if (r.keys.has(k)) { hit = true; break; } if (hit) break; } if (hit) out.push(ch); }
  return out;
}
export function resetPlateauChunkInfo() { CHUNK_REC.clear(); }
// LDMEM-1：エリア破棄時に、そのエリアが登録した cmd の要求記録を消す（cmd への強参照を残さない）
export function forgetPlateauCmds(ch, cmdSet) {
  const m = CHUNK_REC.get(ch); if (!m) return;
  for (const c of cmdSet) m.delete(c);
  if (!m.size) CHUNK_REC.delete(ch);
}
export function plateauRecordedChunks() { return [...CHUNK_REC.keys()]; } // R5W-3：記録のある全 plateau チャンク（外観 map 差し替え時の全作り直し用）
// R5W-3：エリア別外観の遅延読み込みフック（循環 import 回避）。drawPlateauLod2 が opts.app を受けたら登録済み fn(app) を呼ぶ
let APP_ENSURER = null;
export function setPlateauAppEnsurer(fn) { APP_ENSURER = fn || null; }

// 背骨の景観チャンクへ登録（ld_world.js の W.add／chunkAt 方式。buildTown と同じ）
// opts.branch=true（枝路線用）：背骨グリッド外へ出る建物でも clamp で誤チャンクに入らないよう、w.branchChunkAt でチャンクを引き ch.cmds.push(cmd) で登録する
// （旧 drawPlateauTatsumi と同じ方式）。opts 無し（背骨）の挙動は従来のまま。
// R5W-2：外観（平均色・UV・層）は登録時でなく cmd 実行時（チャンク構築時）に解決する。登録時は幾何（polyTris）と統計だけ。
//   item は { r, col(法線ベースの従来色), gmlId, li(0=polys/1=inst), pi(面 index), npts(頂点数), pts(面の Float64Array) } を持ち、APP/POOL は実行時点のものを参照する。
//   APP_STATS は実行時点の集計（検証用カウンタ。cmd 実行のたびに加算され、drawPlateauLod2 の呼び出しでのみ 0 に戻る）。
export function drawPlateauLod2(w, buildings, opts) {
  const branch = !!(opts && opts.branch);
  if (opts && opts.app && APP_ENSURER) APP_ENSURER(opts.app);
  const groups = new Map();
  for (const k in LOD2_STATS) LOD2_STATS[k] = 0;
  for (const k in APP_STATS) APP_STATS[k] = 0;
  for (const b of buildings) {
    const lists = [b.polys || [], b.inst || []];
    for (let li = 0; li < 2; li++) {
      const list = lists[li];
      for (let pi = 0; pi < list.length; pi++) {
        const p = list[pi];
        if (p.type === 'ground') continue;
        const r = polyTris(p.pts); if (!r) continue;
        const col = colorForNormal(r.N);
        const P = p.pts, np = P.length / 3;
        let cx = 0, cz = 0; for (let i = 0; i < P.length; i += 3) { cx += P[i]; cz += P[i + 2]; } cx /= np; cz /= np;
        const ch = branch ? w.branchChunkAt(cx, cz) : w.chunkAt(cx, cz); let g = groups.get(ch); if (!g) groups.set(ch, g = { x: cx, z: cz, items: [] });
        g.items.push({ r, col, gmlId: b.gmlId, li, npts: np, pi, pts: P });
        LOD2_STATS.polys++; LOD2_STATS.tris += r.tris.length; LOD2_STATS.verts += r.tris.length * 3; LOD2_STATS[col === COL.wall ? 'wall' : 'roof']++;
      }
    }
  }
  for (const [ch, g] of groups) {
    const gids = new Set(); for (const it of g.items) if (it.gmlId) gids.add(it.gmlId); // FLICKER-2：この cmd が含む棟の gmlId（dirty の範囲絞り用）
    const cmd = gb => {
      const need = { keys: new Set(), pending: false, gids }, seen = new Set(); // seen：棟ごとの LOD 集計を cmd 内で1回だけ数える
      for (const it of g.items) {
        const { r, col } = it;
        const ap = APP && it.gmlId ? APP[it.gmlId] : null;
        const l2 = ap && ap.lod === 2 && ap.faces ? ap : null, l1 = ap && ap.lod === 1 && (ap.roof || ap.wall) ? ap : null;
        if (APP && it.gmlId && !ap) need.pending = true; // 外観データ自体がまだ無い棟（後から map が差し替わる想定）
        if (ap && !seen.has(it.gmlId)) { seen.add(it.gmlId); if (l2) APP_STATS.lod2Bldgs++; else if (l1) APP_STATS.lod1Bldgs++; }
        let look = null;
        if (l2) { const f = (it.li ? l2.inst || [] : l2.faces)[it.pi]; look = faceLook(f, r, it.npts, col, need); if (look.kind) { APP_STATS.appFaces++; if (look.kind === 2) APP_STATS.texFaces++; else APP_STATS.avgOnlyFaces++; } }
        else if (l1) { const c = col === COL.roof ? l1.roof : l1.wall; if (c) { look = { col: to01(c), uvs: null, mat: 0, lay: 0 }; APP_STATS.appFaces++; APP_STATS.lod1Faces++; } }
        if (!look) { for (const t of r.tris) for (const vi of t) gb.s.vert(it.pts.subarray(3 * vi, 3 * vi + 3), r.N, col, [0, 0], 0, 0); continue; }
        // 写真のない LOD1 の高い四角壁だけ、足元の遮蔽を既存頂点色で表す。
        if (l1 && col === COL.wall && !it.li && it.npts === 4) {
          const p = it.pts, lo = Math.min(p[1], p[4], p[7], p[10]), hi = Math.max(p[1], p[4], p[7], p[10]);
          if (hi - lo >= 9) {
            const base = look.col.map(v => v * 0.86);
            for (const tri of r.tris) for (const vi of tri) {
              const pos = p.subarray(3 * vi, 3 * vi + 3);
              gb.s.vert(pos, r.N, pos[1] <= lo + 0.1 ? base : look.col, [0, 0], 0, 0);
            }
            continue;
          }
        }
        for (let k = 0; k < r.tris.length; k++) { const t = r.tris[k]; for (let j = 0; j < 3; j++) gb.s.vert(it.pts.subarray(3 * t[j], 3 * t[j] + 3), r.N, look.col, look.uvs ? look.uvs[k][j] : [0, 0], look.mat, look.lay); }
      }
      let m = CHUNK_REC.get(ch); if (!m) CHUNK_REC.set(ch, m = new Map());
      m.set(cmd, need);
    };
    cmd.plateau = true;
    if (branch) ch.cmds.push(cmd); else w.W.add(g.x, g.z, cmd);
  }
}
