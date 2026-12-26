// PLATEAU 建物（9号深川線・辰巳側）の描画。出典: 国土交通省 Project PLATEAU の3D都市モデル（2023年度 江東区 CityGML LOD1）。
// データは plateau_tatsumi.js（生成済み）。壁＝輪郭の各辺 quad、屋根＝輪郭の耳切り三角形分割。当たり判定は足さない（路外の建物）。
// 底は fukagawaGround()（暫定の平坦な地面）、屋根は 底+h。PLATEAU の標高は使わない。
import { PLATEAU_TATSUMI } from './plateau_tatsumi.js?v=0.9.22';
import { fukagawaGround } from './fukagawa_edge.js?v=0.9.22';

// 高さ帯 c → [壁色, 屋根色]（屋根は壁より少し暗く/明るく）
const COL = [
  [[.74, .70, .64], [.56, .52, .48]], // 0 <8m 住宅系の暖かい灰色
  [[.72, .72, .71], [.58, .58, .58]], // 1 8-15m 灰色
  [[.66, .70, .76], [.52, .56, .62]], // 2 15-25m やや青い灰色
  [[.84, .85, .86], [.93, .94, .95]], // 3 >=25m 明るい灰色（屋根は明るく）
];
const area2 = (p) => { let a = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a; };

// 耳切り（ccw 正規化済み [x,z,...]）→ 頂点添字3つ組の配列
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
      if (idx.some(q => q !== a && q !== b && q !== c && inside(a, b, c, q))) continue;
      out.push([a, b, c]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  else for (let k = 1; k + 1 < idx.length; k++) out.push([idx[0], idx[k], idx[k + 1]]); // 失敗時はファン
  return out;
}

export function drawPlateauTatsumi(w) {
  const G = fukagawaGround(), groups = new Map();
  for (const b of PLATEAU_TATSUMI) {
    const n = b.p.length / 2; if (n < 3) continue;
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += b.p[2 * i]; cz += b.p[2 * i + 1]; } cx /= n; cz /= n;
    const ch = w.branchChunkAt(cx, cz); let l = groups.get(ch); if (!l) groups.set(ch, l = []); l.push(b);
  }
  for (const [ch, list] of groups) {
    const cmd = g => {
      for (const b of list) {
        let p = b.p.slice(); if (area2(p) < 0) { const q = []; for (let i = p.length / 2 - 1; i >= 0; i--) q.push(p[2 * i], p[2 * i + 1]); p = q; } // 反時計回り（x右・z上の符号付き面積が正）に正規化
        const n = p.length / 2, y0 = G, y1 = G + b.h, [wc, rc] = COL[b.c] || COL[1];
        // ccw（x,z 平面で面積正）の辺 a→b の外向き法線は (dz, -dx)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * j], bz = p[2 * j + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
          if (L < 0.05) continue;
          g.s.quadN([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [dz / L, 0, -dx / L], { c: wc });
        }
        for (const [a, c, d] of triangulate(p)) { // 屋根は三角形1枚=3頂点（quadN だと縮退で6頂点になる）。巻きは quadN と同じ規則で上向きに合わせる
          let P0 = [p[2 * a], y1, p[2 * a + 1]], P1 = [p[2 * c], y1, p[2 * c + 1]], P2 = [p[2 * d], y1, p[2 * d + 1]];
          if ((P1[2] - P0[2]) * (P2[0] - P0[0]) - (P1[0] - P0[0]) * (P2[2] - P0[2]) < 0) [P1, P2] = [P2, P1];
          for (const q of [P0, P1, P2]) g.s.vert(q, [0, 1, 0], rc, [0, 0], 0, 0);
        }
      }
    };
    cmd.plateau = true; // 検証用の目印
    ch.cmds.push(cmd);
  }
}
