// BIN-1：PLATEAU 形データのバイナリ（PGB1）復号器＋エリア別遅延ローダー。
// 形式仕様は work-shots/city-rebuild/BIN_UNIT1_IMPL.md（変換器は同フォルダの plateau_bin.mjs）。
// 旧来は src/plateau_*.js（合計約432MB）を ld_world.js が静的 import していたため、起動前に全量の取得・解析が必要で
// v0.9.20 が読み込み画面で固まった（FREEZE_V0920_INVESTIGATION.md）。ここではエリア単位で必要なときだけ
// app/geo/<name>.bin を fetch して復号する。復号結果は元の JS データと等価な棟配列。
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
    const cnt = uvarint(), pts = new Array(cnt);
    let X = 0, Y = 0, Z = 0;
    for (let i = 0; i < cnt; i++) {
      if (i === 0) { X = Math.round(i32q() * 100); Y = Math.round(i32q() * 100); Z = Math.round(i32q() * 100); }
      else { X += svarint(); Y += svarint(); Z += svarint(); }
      pts[i] = [X / 100, Y / 100, Z / 100];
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

// 描画の遅延実行：ready なら即、未 ready なら到着時に登録順で実行する。
// 実行の前後でチャンクの cmds 数を比べ、構築済み（m/pend あり）のチャンクに増分があれば dirty を立てる
// （後から建物が増えたチャンクを作り直すため。shuto_infill.js の既存方式と同じ考え方）。
export function drawPlateauArea(world, name, fn) {
  const run = data => {
    const W = world.W, before = new Map();
    for (const ch of W.chunks) before.set(ch, ch.cmds.length);
    fn(data);
    for (const ch of W.chunks) if ((ch.m || ch.pend) && ch.cmds.length !== (before.get(ch) ?? 0)) ch.dirty = true;
  };
  const data = plateauGeoData(name);
  if (data) run(data);
  else { const a = areaState(name); if (a.st === 'loading' || a.st === 'idle') a.queue.push(run); }
}

// テスト用
export const _geoTest = { AREAS, reset() { AREAS.clear(); } };
