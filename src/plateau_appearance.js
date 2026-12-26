// R5W-3：PLATEAU 外観の本番配線。エリア別 appearance.bin（R5L-1 で JSON からバイナリ化）の遅延読み込み、単一 TexPool の所有、ready/evict 時のチャンク dirty 化。
// 再構築のトリガーは onReady／onEvict／エリアデータのマージの3つだけ（pending は使わない）。dirty は構築済み（ch.m あり）のチャンクだけに立てる。
import { TexPool } from './plateau_texpool.js?v=0.9.23';
import { setPlateauAppearance, setPlateauAppEnsurer, plateauChunksNeeding, plateauRecordedChunks } from './plateau_draw_lod2.js?v=0.9.23';
import { onPlateauAreaEvict } from './plateau_geo.js?v=0.9.23';

let POOL = null, INITED = false;
const MERGED = Object.create(null); // gmlId → 要素（全エリア統合。描画側が APP[gmlId] で引くので素のオブジェクト）
let mergedN = 0;
const AREA = new Map();     // エリア名 → 'loading'|'done'|'failed'（再試行しない）
const AREA_KEYS = new Map(); // LDMEM-1：エリア名 → そのエリアが統合した gmlId 一覧（エリア単位の破棄用）
const KEY_AREAS = new Map(); // LDMEM-1：gmlId → そのキーを提供するエリア名の集合（複数エリアで共有されるキーを守る）
const PENDING_KEYS = new Set();
let flushQueued = false;

const later = fn => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16));
function markDirty(chs) { for (const ch of chs) if (ch && ch.m) ch.dirty = true; } // 構築途中（ch.pend のみ）は触らない
function flush() {
  flushQueued = false; if (!PENDING_KEYS.size) return;
  const keys = [...PENDING_KEYS]; PENDING_KEYS.clear();
  markDirty(plateauChunksNeeding(keys));
}
function queueKey(key) { PENDING_KEYS.add(key); if (!flushQueued) { flushQueued = true; later(flush); } }

export function initPlateauAppearance(renderer) {
  if (INITED) return; INITED = true;
  try {
    const pool = new TexPool(renderer, 'app/');
    pool.onReady = key => queueKey(key);
    pool.onEvict = key => queueKey(key);
    pool.init().then(() => { POOL = pool; if (mergedN) { setPlateauAppearance(MERGED, POOL); markDirty(plateauRecordedChunks()); } }).catch(e => console.warn('plateau texpool init failed', e));
  } catch (e) { console.warn('plateau appearance init failed', e); }
}

// R5L-1：PAB1 バイナリの復号。形式は work-shots/city-rebuild/r5l_bin.py（変換器）と対。復号結果は元の appearance.json と等価なオブジェクト。
const FLAG_NAMES = ['high_variance', 'too_small', 'vegetation_suspect', 'few_px'];
function decodeAppearance(buf) {
  const dv = new DataView(buf), td = new TextDecoder();
  let p = 0;
  const u8 = () => dv.getUint8(p++);
  const u16 = () => { const v = dv.getUint16(p, true); p += 2; return v; };
  const i16 = () => { const v = dv.getInt16(p, true); p += 2; return v; };
  const u32 = () => { const v = dv.getUint32(p, true); p += 4; return v; };
  const str = () => { const n = u16(); const s = td.decode(new Uint8Array(buf, p, n)); p += n; return s; };
  if (td.decode(new Uint8Array(buf, 0, 4)) !== 'PAB1') throw new Error('appearance.bin: bad magic');
  p = 4;
  const n = u32(), dict = [];
  for (let i = 0, nd = u32(); i < nd; i++) dict.push(str());
  const out = {};
  for (let e = 0; e < n; e++) {
    let gid;
    if (u8() === 0) {
      let hex = ''; for (let i = 0; i < 16; i++) hex += dv.getUint8(p++).toString(16).padStart(2, '0');
      gid = 'bldg_' + hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    } else gid = str();
    if (u8() === 1) {
      const bits = u8(), nullb = u8(), keys = ['roof', 'wall', 'aer'], vals = {};
      for (let i = 0; i < 3; i++) { if (bits & (16 << i)) vals[keys[i]] = [u8(), u8(), u8()]; else if (nullb & (1 << i)) vals[keys[i]] = null; }
      const o = { lod: 1 };
      if ('roof' in vals) o.roof = vals.roof;
      if ('wall' in vals) o.wall = vals.wall;
      o.flags = FLAG_NAMES.filter((_, i) => bits & (1 << i));
      if ('aer' in vals) o.aer = vals.aer;
      out[gid] = o;
    } else {
      const o = { lod: 2, faces: [], inst: [] };
      for (const lst of ['faces', 'inst']) {
        for (let i = 0, cnt = u32(); i < cnt; i++) {
          const fb = u8(), f = { avg: null, tex: null };
          if (fb & 1) f.avg = [u8(), u8(), u8()];
          if (fb & 2) f.tex = dict[u32()];
          if (fb & 4) { const c = u16(), uv = new Array(c); for (let j = 0; j < c; j++) uv[j] = i16() / 10000; f.uv = uv; } // LDMEM-2 判断：UV は面ごとの小配列で、型付き配列化すると面ごとのバッファオブジェクト分だけ保持が増えた（実測 +184MB）ため通常配列のまま据え置く
          o[lst].push(f);
        }
      }
      out[gid] = o;
    }
  }
  return out;
}

export function ensurePlateauArea(area) {
  if (!area || AREA.has(area)) return;
  AREA.set(area, 'loading');
  fetch('app/' + area + '/appearance.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(buf => {
    const j = decodeAppearance(buf);
    const keys = Object.keys(j);
    AREA_KEYS.set(area, keys); // LDMEM-1：エリア→キーの索引（再統合時は上書き）
    for (const k of keys) {
      let s = KEY_AREAS.get(k); if (!s) KEY_AREAS.set(k, s = new Set());
      s.add(area);
      if (!(k in MERGED)) mergedN++;
      MERGED[k] = j[k];
    }
    AREA.set(area, 'done');
    setPlateauAppearance(MERGED, POOL);
    markDirty(plateauRecordedChunks()); // 外観データが増えたので構築済みの全 plateau チャンクを作り直す
  }).catch(e => { AREA.set(area, 'failed'); console.warn('plateau appearance load failed', area, e); });
}
setPlateauAppEnsurer(ensurePlateauArea);

// LDMEM-1：形データ側でエリアが破棄されたら、外観側の保持もエリア単位で手放す。
// 他エリアも提供しているキーは残し、このエリアだけのキーを MERGED から消す（MERGED は描画側の APP と同一参照なので即反映される）。
// AREA からは名前を消すので、再接近時は ensurePlateauArea が再 fetch・再統合する。
export function evictPlateauAppearanceArea(area) {
  const keys = AREA_KEYS.get(area);
  AREA.delete(area); AREA_KEYS.delete(area);
  if (!keys) return;
  let removed = 0;
  for (const k of keys) {
    const s = KEY_AREAS.get(k); if (s) { s.delete(area); if (s.size) continue; KEY_AREAS.delete(k); }
    if (k in MERGED) { delete MERGED[k]; mergedN--; removed++; }
  }
  if (removed) { setPlateauAppearance(MERGED, POOL); markDirty(plateauRecordedChunks()); }
}
onPlateauAreaEvict(evictPlateauAppearanceArea);

// テスト用
export const _test = { flush, PENDING_KEYS, MERGED, AREA, AREA_KEYS, KEY_AREAS, evictPlateauAppearanceArea, get POOL() { return POOL; }, reset() { POOL = null; INITED = false; for (const k in MERGED) delete MERGED[k]; mergedN = 0; AREA.clear(); AREA_KEYS.clear(); KEY_AREAS.clear(); PENDING_KEYS.clear(); flushQueued = false; } };
