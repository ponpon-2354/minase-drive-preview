// 東京スカイツリー：実物の位置に1基だけ。チャンクに入れず専用メッシュにして、常に描く（main.js drawWorld）。
// 位置は OSM の経路座標と実物の座標（35.710063N 139.8107E）の相対方向・距離を、7号の各地点で当てはめたもの
// （work-shots/fix5/sky.mjs。高さ634m・経路からの距離約2〜6km を実寸比で扱う）。
import { GB } from './geo.js?v=0.9.15';
const M = 60000 / 41300; // 1m あたりのゲーム長
export const SKYTREE = { x: -2272, z: 9368, y: -9 };
export function skytreeGeometry() {
  const g = new GB(), o = (c, mat = 100) => ({ c, mat });
  const white = [.80, .86, .94], shade = [.62, .70, .82], dark = [.45, .52, .66];
  // 高さ h0→h1（m）、半径 r0→r1（m）の筒
  const tube = (h0, r0, h1, r1, c, n = 12) => {
    const p = (i, h, r) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r * M, h * M, Math.sin(a) * r * M]; };
    for (let i = 0; i < n; i++) {
      const A = p(i, h0, r0), B = p(i + 1, h0, r0), C = p(i + 1, h1, r1), D = p(i, h1, r1), hint = [0, (h0 + h1) / 2 * M, 0], col = o(i % 2 ? c : c.map(v => v * .93));
      g.tri(A, B, C, col, [0, 0], [0, 0], [0, 0], hint); g.tri(A, C, D, col, [0, 0], [0, 0], [0, 0], hint);
    }
  };
  tube(0, 36, 100, 28, white); tube(100, 28, 340, 19, white);
  tube(340, 19, 346, 33, dark); tube(346, 33, 365, 36, shade); tube(365, 36, 375, 20, white); // 天望デッキ（350m）
  tube(375, 18, 443, 14, white);
  tube(443, 14, 447, 23, dark); tube(447, 23, 458, 23, shade); tube(458, 23, 464, 11, white); // 天望回廊（450m）
  tube(464, 11, 497, 9, white); tube(497, 6, 580, 5, shade, 8); tube(580, 3, 634, 2, dark, 6);   // ゲイン塔
  for (const [h, r] of [[352, 35], [452, 23.6], [496, 10]]) tube(h, r, h + 2.5, r, [1, .86, .55], 12);
  for (let i = 0; i < g.a.length; i += 13) if (g.a[i + 6] > .99 && g.a[i + 8] < .6) g.a[i + 11] = 108; // 灯の帯は夜に光る
  return g;
}
// 描画用の行列。遠いときはカメラを中心に縮めて手前へ寄せる（見かけの方向と大きさは変わらず、描画距離の上限に掛からない）
export function skytreeMatrix(cam) {
  const d = Math.hypot(SKYTREE.x - cam[0], SKYTREE.z - cam[2]), k = Math.min(1, (900 + d * .12) / (d || 1));
  return new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, cam[0] + (SKYTREE.x - cam[0]) * k, cam[1] + (SKYTREE.y - cam[1]) * k, cam[2] + (SKYTREE.z - cam[2]) * k, 1]);
}
