// stage-perf（2026-12-12）：NPC 車種メッシュを裏で生成する Web ワーカー。main.js の npcGeo と同じ関数・同じ引数で作り、Float32Array（GB.build() と同じ）を返す
import { MODELS, buildHull, buildMiraNPC, tractorDef } from './carmodels.js?v=0.9.19';
import { GB } from './geo.js?v=0.9.19';
self.onmessage = e => {
  const [id, lod] = e.data;
  try {
    const m0 = MODELS[id], g = new GB(), t0 = performance.now();
    if (id === 0 && lod === 0) buildMiraNPC(g); else buildHull(m0.semi ? tractorDef(m0) : m0, g, { lod });
    const f = g.build(); self.postMessage({ id, lod, f, ms: performance.now() - t0 }, [f.buffer]);
  } catch (err) { self.postMessage({ id, lod, err: String(err && err.message || err) }); }
};
