// PLATEAU 外観の近接テクスチャプール（R5I-3）。renderer.js の uTexPool（256×256 の TEXTURE_2D_ARRAY）へ、texpack の画像を LRU で載せる。
// 使い方：const pool = new TexPool(renderer, baseUrl); await pool.init(); setPlateauAppearance(map, pool);
//   baseUrl は texpack.json と画像ファイル群のあるフォルダ。layerFor(key)＝読み込み済みなら層番号、未読込なら -1 を返し読み込みを開始する。
// 画像：左上寄せで元のアスペクト比のまま 256 層へ描き、右端列・下端行は画像の端ピクセルを引き伸ばして埋める（シェーダーは不透明前提。
//   LINEAR 補間が画像の外の黒/透明を拾わない）。UV 変換は描画側（plateau_draw_lod2.js）が s=u*w/256, t=(1-v)*h/256 で行う。
// ミップ無し（MIN_FILTER=LINEAR）：層差し替えのたびの generateMipmap は重く、近接（600m 以内）専用なので割り切る。
export class TexPool {
  constructor(renderer, baseUrl, opts = {}) {
    this.r = renderer; this.base = baseUrl.replace(/\/?$/, '/'); this.manifest = null;
    this.cap = Math.min(opts.layers || 1024, renderer ? renderer.poolLayers : 1024); // FLICKER-4：層数を 1,024 に戻す（GPU確保 256MiB）。LDMEM-3 の 256 化はスラッシングで点滅の増幅要因になったため取りやめ
    this.map = new Map();      // key → { layer, w, h, state:'loading'|'ready'|'failed' }  （Map の挿入順＝LRU 順。使うたびに末尾へ）
    this.free = []; for (let i = this.cap - 1; i >= 0; i--) this.free.push(i);
    this.maxInflight = opts.maxInflight || 6; this.inflight = 0; this.queue = [];
    this.stats = { loaded: 0, evicted: 0, failed: 0 };
    this.onReady = null;       // (key, layer) → 利用側が描画の作り直しを判断する用
    this.onEvict = opts.onEvict || null; // (key, layer) → ready なエントリを LRU で追い出す直前/直後に呼ぶ（その層は別画像に再利用される）。代入でも可
    this.protectedKeys = null; // FLICKER-4：近傍チャンクが使うキーの集合（利用側が定期更新）。_alloc はこの集合のキーを最後まで追い出さない
  }
  async init() { const res = await fetch(this.base + 'texpack.json'); if (!res.ok) throw new Error('texpack.json ' + res.status); this.manifest = await res.json(); return this; }
  sizeOf(key) { const m = this.manifest && this.manifest[key]; return m ? { w: m.w, h: m.h } : null; }
  layerFor(key) {
    const e = this.map.get(key);
    if (e) { this.map.delete(key); this.map.set(key, e); return e.state === 'ready' ? e.layer : -1; }
    if (!this.manifest || !this.manifest[key]) return -1;
    this._request(key); return -1;
  }
  _alloc() {
    if (this.free.length) return this.free.pop();
    let fallback = null;
    for (const [k, e] of this.map) {
      if (e.state !== 'ready') continue;
      if (!fallback) fallback = [k, e];
      if (this.protectedKeys && this.protectedKeys.has(k)) continue; // FLICKER-4：近傍キーは保護し、古い順でも追い出さない
      this.map.delete(k); this.stats.evicted++; if (this.onEvict) this.onEvict(k, e.layer); return e.layer; // 最も古い ready（保護外）を追い出す
    }
    if (fallback) { const [k, e] = fallback; this.map.delete(k); this.stats.evicted++; if (this.onEvict) this.onEvict(k, e.layer); return e.layer; } // 全て保護対象なら最も古いものを追い出す（空きは必ず作る）
    return -1; // 全層が読み込み中
  }
  _request(key) {
    const layer = this._alloc(); if (layer < 0) return;
    const m = this.manifest[key]; this.map.set(key, { layer, w: m.w, h: m.h, state: 'loading' });
    this.queue.push(key); this._pump();
  }
  _pump() {
    while (this.inflight < this.maxInflight && this.queue.length) {
      const key = this.queue.shift(), e = this.map.get(key); if (!e) continue;
      this.inflight++;
      this._load(key, e).catch(() => { e.state = 'failed'; this.stats.failed++; this.map.delete(key); this.free.push(e.layer); }).finally(() => { this.inflight--; this._pump(); });
    }
  }
  async _load(key, e) {
    const m = this.manifest[key];
    const res = await fetch(this.base + m.file); if (!res.ok) throw new Error(res.status);
    const bmp = await createImageBitmap(await res.blob());
    if (this.map.get(key) !== e) { bmp.close && bmp.close(); return; } // 待っている間に追い出された
    const w = Math.min(bmp.width, 256), h = Math.min(bmp.height, 256);
    const cv = this._cv || (this._cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 }));
    const g = cv.getContext('2d', { willReadFrequently: false });
    g.clearRect(0, 0, 256, 256); g.drawImage(bmp, 0, 0, w, h);
    if (w < 256) g.drawImage(cv, w - 1, 0, 1, h, w, 0, 256 - w, h);   // 右へ端列を引き伸ばし
    if (h < 256) g.drawImage(cv, 0, h - 1, 256, 1, 0, h, 256, 256 - h); // 下へ端行を引き伸ばし
    this.r.setPoolLayer(e.layer, cv);
    e.w = w; e.h = h; e.state = 'ready'; this.stats.loaded++;
    bmp.close && bmp.close();
    if (this.onReady) this.onReady(key, e.layer);
  }
}
