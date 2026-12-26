// BIN-1：PLATEAU 形データのバイナリ（PGB1）復号器＋エリア別遅延ローダー。
// 形式仕様は work-shots/city-rebuild/BIN_UNIT1_IMPL.md（変換器は同フォルダの plateau_bin.mjs）。
// 旧来は src/plateau_*.js（合計約432MB）を ld_world.js が静的 import していたため、起動前に全量の取得・解析が必要で
// v0.9.20 が読み込み画面で固まった（FREEZE_V0920_INVESTIGATION.md）。ここではエリア単位で必要なときだけ
// app/geo/<name>.bin を fetch して復号する。復号結果は元の JS データと等価な棟配列。
import { forgetPlateauCmds } from './plateau_draw_lod2.js?v=0.9.24';
const TYPE_NAME = ['ground', 'wall', 'roof', 'install', 'ceiling', 'closure', 'floor'];

export function decodePlateauGeo(buf) {
  const dv = new DataView(buf), td = new TextDecoder();
  let p = 0;
  const u8 = () => dv.getUint8(p++);
  const uvarint = () => { let v = 0, sh = 0; for (;;) { const b = dv.getUint8(p++); v += (b & 127) * 2 ** sh; if (!(b & 128)) return v; sh += 7; } };
  const svarint = () => { const v = uvarint(); return v % 2 === 0 ? v / 2 : -(v + 1) / 2; };
  const i32q = () => { const v = dv.getInt32(p, true); p += 4; return v / 100; };
  const str = () => { const n = dv.getUint16(p, true); p += 2; const s = td.decode(new Uint8Array(buf, p, n)); p += n; return s; };
  if (td.decode(new Uint8Array(buf, 0, 4)) !== 'PGB1') throw new Error('plateau geo: bad magic');
  p = 4;
  const kind = u8(), n = uvarint(), out = new Array(n);
  const points = () => {
    // LDMEM-2：頂点列は [x,y,z] 配列の入れ子ではなくフラットな Float64Array（x,y,z の繰り返し）で保持する。
    // 座標の復元経路（×100 整数化→/100）と値そのものは従来と完全同一（Float64Array は double をそのまま保持する）。
    // Float32Array にしない理由：float32 の丸めで、面積ゼロの退化面（従来は Newell 法線の長さ < 1e-9 で棄却）が
    // 誤って受理され、三角形数まで変わってしまうことを等価性検証で確認したため。保持コストは点ごとの配列オブジェクトが消える分だけ減る。
    const cnt = uvarint(), pts = new Float64Array(cnt * 3);
    let X = 0, Y = 0, Z = 0;
    for (let i = 0; i < cnt; i++) {
      if (i === 0) { X = Math.round(i32q() * 100); Y = Math.round(i32q() * 100); Z = Math.round(i32q() * 100); }
      else { X += svarint(); Y += svarint(); Z += svarint(); }
      pts[3 * i] = X / 100; pts[3 * i + 1] = Y / 100; pts[3 * i + 2] = Z / 100;
    }
    return pts;
  };
  const faceList = () => {
    const cnt = uvarint(), list = new Array(cnt);
    for (let i = 0; i < cnt; i++) {
      const tc = u8(), f = { type: tc === 255 ? str() : TYPE_NAME[tc], pts: points() };
      const nh = uvarint();
      if (nh) { const holes = new Array(nh); for (let j = 0; j < nh; j++) holes[j] = points(); f.holes = holes; }
      list[i] = f;
    }
    return list;
  };
  for (let i = 0; i < n; i++) {
    if (kind === 1) { // tatsumi
      const h = i32q(), c = u8(), cnt = uvarint(), parr = new Array(cnt);
      let prev = 0;
      for (let j = 0; j < cnt; j++) { const q = j < 2 ? Math.round(i32q() * 100) : prev + svarint(); parr[j] = q / 100; prev = q; }
      out[i] = { p: parr, h, c };
      continue;
    }
    let gmlId;
    if (u8() === 0) {
      let hex = ''; for (let j = 0; j < 16; j++) hex += dv.getUint8(p++).toString(16).padStart(2, '0');
      gmlId = 'bldg_' + hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    } else gmlId = str();
    const flags = u8();
    const b = { gmlId };
    if (flags & 1) b.r = uvarint();
    b.h = i32q(); b.s = i32q(); b.d = i32q(); b.baseY = i32q();
    b.lod = u8();
    b.polys = faceList();
    b.inst = faceList();
    if (flags & 2) b.legacy = u8();
    if (flags & 4) b.rebased = i32q();
    if (flags & 8) b.lod2_partial = u8() === 1;
    out[i] = b;
  }
  return out;
}

// ---- エリア別ローダー ----
// 状態：idle → loading → ready / failed（失敗したエリアは再試行しない。建物なしで継続する）
const AREAS = new Map(); // name → { st, data, queue: [fn] }
function areaState(name) { let a = AREAS.get(name); if (!a) AREAS.set(name, a = { st: 'idle', data: null, queue: [] }); return a; }

export function plateauGeoData(name) {
  const a = areaState(name);
  if (a.st === 'ready') return a.data;
  if (a.st === 'idle') {
    a.st = 'loading';
    fetch('app/geo/' + name + '.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(buf => {
      a.data = decodePlateauGeo(buf); a.st = 'ready';
      const q = a.queue; a.queue = [];
      for (const fn of q) fn(a.data);
    }).catch(err => { a.st = 'failed'; a.queue = []; console.warn('plateau geo load failed', name, err); });
  }
  return null;
}

// ---- LDMEM-1：遠いエリアの復号データの破棄と復帰 ----
// 登録の記録：drawPlateauArea の呼び出し（world×fn）を覚え、実行時に増えた cmd と、その cmd を受けたチャンクの中心座標を捕捉する。
// 破棄：全ての登録の最近傍が EVICT_R より遠いエリアについて、cmd をチャンクから取り除き（構築済みチャンクは dirty）、
//   復号データを手放して AREAS を idle に戻し、破棄フック（外観データの破棄など）を呼ぶ。
// 復帰：登録の最近傍が REVIVE_R 未満になったら、保存した (world, fn) で drawPlateauArea を再実行する（再 fetch・再復号）。
// 閾値の根拠：登録・構築の半径は最大で約1,600m＋α（ld_world regEnsure/regPump）。EVICT_R=3,500 はその2倍超で、
//   表示中の街並み（描画距離 1,000m 級）を巻き込まない。ヒステリシス（3,500 / 2,000）で境界での破棄⇔復帰の往復を防ぐ。
const EVICT_R = 3500, REVIVE_R = 2000;
const REGS = new Map(); // name → Set<reg>、reg = { world, fn, ran, active, added: Map<ch, cmd[]>, spots: [[x,z]...] }
const EVICT_HOOKS = [];
export function onPlateauAreaEvict(fn) { EVICT_HOOKS.push(fn); }
// FLICKER-3：復帰フック（外観側の墓標解除など）。破棄→再統合の往復を抑止するため、再統合はこのフック経由に限る。
const REVIVE_HOOKS = [];
export function onPlateauAreaRevive(fn) { REVIVE_HOOKS.push(fn); }
function fireReviveHooks(name) { for (const fn of REVIVE_HOOKS) { try { fn(name); } catch (e) { console.warn('plateau revive hook failed', name, e); } } }
export function resetPlateauGeoRegs() { REGS.clear(); }
function regFor(world, name, fn) {
  let set = REGS.get(name); if (!set) REGS.set(name, set = new Set());
  for (const r of set) if (r.world === world && r.fn === fn) return r;
  const r = { world, fn, ran: false, active: false, added: new Map(), spots: [] };
  set.add(r); return r;
}
function regMinDist(reg, x, z) {
  let d = Infinity;
  for (const s of reg.spots) { const dd = Math.hypot(s[0] - x, s[1] - z); if (dd < d) d = dd; }
  return d;
}
function evictArea(name, set) {
  for (const reg of set) for (const ch of reg.added.keys()) if (ch.pend) return false; // 構築途中チャンクがあるエリアは次回へ見送る
  for (const reg of set) {
    for (const [ch, cmds] of reg.added) {
      if (!cmds.length) continue;
      const drop = new Set(cmds);
      ch.cmds = ch.cmds.filter(c => !drop.has(c));
      forgetPlateauCmds(ch, drop);
      if (ch.m) ch.dirty = true;
    }
    reg.added.clear(); reg.active = false; // spots は復帰判定用に残す
  }
  const a = AREAS.get(name); if (a) { a.data = null; a.st = 'idle'; a.queue = []; }
  for (const fn of EVICT_HOOKS) { try { fn(name); } catch (e) { console.warn('plateau evict hook failed', name, e); } }
  return true;
}
// 走行中は longdrive から周期的に呼ぶ。破棄と復帰の判定だけを行い、描画中のエリア（登録半径内）は触らない。
export function plateauGeoPump(x, z) {
  for (const [name, set] of REGS) {
    if (!set.size) continue;
    // FLICKER-3：距離は実在建物の位置（spots）だけで測る。建物を1つも含まない空の窓登録は距離判定から除外する。
    // 従来は「有効な登録の最近傍」で測っており、建物のある登録が非アクティブで空登録だけがアクティブなエリアでは
    // 最近傍が Infinity になって、プレイヤーの近傍のエリアまで破棄され、再統合との往復振動が起きていた。
    // 破棄は「実在建物の最近傍が EVICT_R より遠い」場合に限る。建物が1つも配置されていないエリアは見た目に影響しないため
    // 従来どおり破棄する（外観の再統合は墓標で抑止されるので往復は起きない）。
    let anyActive = false, anyInactive = false, dBldg = Infinity, hasSpots = false;
    for (const reg of set) {
      if (!reg.ran) continue;
      if (reg.active) anyActive = true; else anyInactive = true;
      if (reg.spots.length) { hasSpots = true; const d = regMinDist(reg, x, z); if (d < dBldg) dBldg = d; }
    }
    const a = AREAS.get(name);
    if (anyActive && a && a.st === 'ready' && (!hasSpots || dBldg > EVICT_R)) { evictArea(name, set); continue; }
    if (anyInactive && hasSpots && dBldg < REVIVE_R && (!a || a.st !== 'loading')) {
      fireReviveHooks(name);
      for (const reg of [...set]) if (reg.ran && !reg.active) drawPlateauArea(reg.world, name, reg.fn);
    }
  }
}

// 描画の遅延実行：ready なら即、未 ready なら到着時に登録順で実行する。
// 実行の前後でチャンクの cmds 数を比べ、構築済み（m/pend あり）のチャンクに増分があれば dirty を立てる
// （後から建物が増えたチャンクを作り直すため。shuto_infill.js の既存方式と同じ考え方）。
// LDMEM-1：実行は登録として記録され、増えた cmd とチャンク中心を捕捉する（破棄・復帰のため）。
export function drawPlateauArea(world, name, fn) {
  const reg = regFor(world, name, fn);
  const run = data => {
    const hadSpots = reg.spots.length > 0;
    const W = world.W, before = new Map();
    for (const ch of W.chunks) before.set(ch, ch.cmds.length);
    fn(data);
    reg.ran = true; reg.active = true; reg.added.clear(); reg.spots = [];
    for (const ch of W.chunks) {
      const b0 = before.get(ch) ?? 0;
      if ((ch.m || ch.pend) && ch.cmds.length !== b0) ch.dirty = true;
      if (ch.cmds.length > b0) { reg.added.set(ch, ch.cmds.slice(b0)); reg.spots.push([ch.x, ch.z]); }
    }
    // FLICKER-3：この登録で初めて建物が配置されたら、外観側の墓標を解除して再統合させる
    // （登録の実行はプレイヤー近傍でしか起きないので、遠方エリアの無駄な再統合にはならない）。
    if (!hadSpots && reg.spots.length) fireReviveHooks(name);
  };
  const data = plateauGeoData(name);
  if (data) run(data);
  else { const a = areaState(name); if (a.st === 'loading' || a.st === 'idle') a.queue.push(run); }
}

// テスト用
export const _geoTest = { AREAS, REGS, reset() { AREAS.clear(); REGS.clear(); } };
