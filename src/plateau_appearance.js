// R5W-3：PLATEAU 外観の本番配線。エリア別 appearance.bin（R5L-1 で JSON からバイナリ化）の遅延読み込み、単一 TexPool の所有、ready/evict 時のチャンク dirty 化。
// 再構築のトリガーは onReady／onEvict／エリアデータのマージの3つだけ（pending は使わない）。dirty は構築済み（ch.m あり）のチャンクだけに立てる。
// LDWAVE-1/3：dirty は発生源を問わず全て間引きキュー（queueTexDirty）を通す。即時に全件立てる経路は残していない
// （開始直後にマージ・プール初期化由来の dirty が一斉に swap 化し、再構築の波が LD 読み込みのピークに重なるのを防ぐ）。
import { TexPool } from './plateau_texpool.js?v=0.9.36';
import { setPlateauAppearance, setPlateauAppEnsurer, plateauChunksNeeding, plateauRecordedChunks, plateauChunksWithGids, plateauKeysNear } from './plateau_draw_lod2.js?v=0.9.36';
import { onPlateauAreaEvict, onPlateauAreaRevive } from './plateau_geo.js?v=0.9.36';

let POOL = null, INITED = false;
const MERGED = Object.create(null); // gmlId → 要素（全エリア統合。描画側が APP[gmlId] で引くので素のオブジェクト）
let mergedN = 0;
const AREA = new Map();     // エリア名 → 'loading'|'done'|'failed'|'evicted'（再試行しない。'evicted' は FLICKER-3 の墓標）
const AREA_KEYS = new Map(); // LDMEM-1：エリア名 → そのエリアが統合した gmlId 一覧（エリア単位の破棄用）
const KEY_AREAS = new Map(); // LDMEM-1：gmlId → そのキーを提供するエリア名の集合（複数エリアで共有されるキーを守る）
const PENDING_KEYS = new Set();
let flushQueued = false;

const later = fn => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16));
function flush() {
  flushQueued = false; if (!PENDING_KEYS.size) return;
  const keys = [...PENDING_KEYS]; PENDING_KEYS.clear();
  queueTexDirty(plateauChunksNeeding(keys)); // FLICKER-2：テクスチャ由来は間引きキューへ（即時・全件 dirty はしない）
}
function queueKey(key) { PENDING_KEYS.add(key); if (!flushQueued) { flushQueued = true; later(flush); } }

// FLICKER-2＋LDWAVE-1/3：全ての dirty の間引きキュー。テクスチャ ready／evict 由来に加え、プール初期化由来・
// エリアマージ由来・エリア破棄由来の dirty もここを通す（LDWAVE-1）。対象チャンクをキューに溜め、
// 1フレームに最大1件だけ、プレイヤーに近い順に dirty を立てる。チャンクごとにクールダウン（3秒）を置き（LDWAVE-3：
// マージ由来にも同じクールダウンが効くため、開始時に同一チャンクが短時間に何度も swap 化されない）、
// 走行中にイベントが連続発火しても近傍チャンクが常時作り直され続けないようにする。
// 差し替え方式（FLICKER-1）と合わせ、作り直しの間も旧メッシュが残るため点滅にはならない。
const DIRTY_Q = new Map();    // ch → dirty を立ててよい時刻（クールダウン込み）
const LAST_DIRTY = new Map(); // ch → テクスチャ由来 dirty を最後に立てた時刻
const DIRTY_COOLDOWN = 3000;
let dirtyPumpBusy = false, focusFn = null;
export function setPlateauDirtyFocus(fn) { focusFn = fn || null; } // main.js がプレイヤー位置の供給元を登録する
function queueTexDirty(chs) {
  const now = performance.now();
  for (const ch of chs) {
    if (!ch || !ch.m) continue;
    const t = Math.max(now, (LAST_DIRTY.get(ch) ?? -Infinity) + DIRTY_COOLDOWN);
    if (!DIRTY_Q.has(ch) || DIRTY_Q.get(ch) > t) DIRTY_Q.set(ch, t);
  }
  pumpTexDirty();
}
function pumpTexDirty() {
  if (dirtyPumpBusy || !DIRTY_Q.size) return;
  dirtyPumpBusy = true;
  later(() => {
    dirtyPumpBusy = false;
    const now = performance.now(), f = focusFn ? focusFn() : null;
    let best = null, bestD = Infinity, minT = Infinity;
    for (const [ch, t] of DIRTY_Q) {
      if (!ch.m) { DIRTY_Q.delete(ch); continue; }
      if (t < minT) minT = t;
      if (t > now) continue;
      const d = f ? Math.hypot(ch.x - f[0], ch.z - f[1]) : 0;
      if (d < bestD) { bestD = d; best = ch; }
    }
    if (best) { DIRTY_Q.delete(best); LAST_DIRTY.set(best, now); best.dirty = true; }
    if (!DIRTY_Q.size) return;
    if (best) pumpTexDirty(); // 残りは次フレームへ（1フレーム1件）
    else { dirtyPumpBusy = true; setTimeout(() => { dirtyPumpBusy = false; pumpTexDirty(); }, Math.max(16, minT - now)); } // 全件クールダウン待ち
  });
}

export function initPlateauAppearance(renderer) {
  if (INITED) return; INITED = true;
  try {
    const pool = new TexPool(renderer, 'app/');
    pool.onReady = key => queueKey(key);
    pool.onEvict = key => queueKey(key);
    pool.init().then(() => { POOL = pool; if (mergedN) { setPlateauAppearance(MERGED, POOL); queueTexDirty(plateauRecordedChunks()); } }).catch(e => console.warn('plateau texpool init failed', e)); // LDWAVE-1：プール初期化由来も間引きキューへ（従来は記録済み全チャンクへ即時）
    // FLICKER-4：2秒ごとに、プレイヤー近傍（900m）のチャンクが使うテクスチャキーをプールの保護集合へ渡す
    setInterval(() => { if (POOL && focusFn) { const f = focusFn(); if (f) POOL.protectedKeys = plateauKeysNear(f[0], f[1], 900); } }, 2000);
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
    queueTexDirty(plateauChunksWithGids(new Set(keys))); // FLICKER-2：作り直すのは、このエリアの建物を実際に含むチャンクだけ（従来は全 plateau チャンク）。LDWAVE-1/3：即時ではなく間引きキュー＋クールダウン経由
  }).catch(e => { AREA.set(area, 'failed'); console.warn('plateau appearance load failed', area, e); });
}
setPlateauAppEnsurer(ensurePlateauArea);

// LDMEM-1：形データ側でエリアが破棄されたら、外観側の保持もエリア単位で手放す。
// 他エリアも提供しているキーは残し、このエリアだけのキーを MERGED から消す（MERGED は描画側の APP と同一参照なので即反映される）。
// FLICKER-3：AREA には墓標（'evicted'）を残し、登録の再実行だけでは再 fetch・再統合しない。
// 再統合は形側の復帰フック（プレイヤーが実在建物へ再接近したとき／建物が初めて配置された登録のとき）経由に限る。
export function evictPlateauAppearanceArea(area) {
  const keys = AREA_KEYS.get(area);
  AREA.set(area, 'evicted'); AREA_KEYS.delete(area);
  if (!keys) return;
  const removedGids = [];
  for (const k of keys) {
    const s = KEY_AREAS.get(k); if (s) { s.delete(area); if (s.size) continue; KEY_AREAS.delete(k); }
    if (k in MERGED) { delete MERGED[k]; mergedN--; removedGids.push(k); }
  }
  // FLICKER-2：破棄時の作り直しは、このエリアの建物を実際に含んでいたチャンクだけに限る（近傍の無関係なチャンクには触れない）
  if (removedGids.length) { setPlateauAppearance(MERGED, POOL); queueTexDirty(plateauChunksWithGids(new Set(removedGids))); } // LDWAVE-1：破棄由来も間引きキューへ
}
onPlateauAreaEvict(evictPlateauAppearanceArea);

// FLICKER-3：形データの復帰に合わせて墓標を解除し、外観を再 fetch・再統合する。
export function revivePlateauAppearanceArea(area) {
  if (AREA.get(area) !== 'evicted') return;
  AREA.delete(area);
  ensurePlateauArea(area);
}
onPlateauAreaRevive(revivePlateauAppearanceArea);

// テスト用
export const _test = { flush, PENDING_KEYS, MERGED, AREA, AREA_KEYS, KEY_AREAS, evictPlateauAppearanceArea, revivePlateauAppearanceArea, DIRTY_Q, LAST_DIRTY, get POOL() { return POOL; }, reset() { POOL = null; INITED = false; for (const k in MERGED) delete MERGED[k]; mergedN = 0; AREA.clear(); AREA_KEYS.clear(); KEY_AREAS.clear(); PENDING_KEYS.clear(); flushQueued = false; DIRTY_Q.clear(); LAST_DIRTY.clear(); dirtyPumpBusy = false; } };
