// 橋の形（構造形式ごと）。局所座標：x=橋の長さ方向, y=高さ, z=橋の幅方向。gb は setXf 済みの GB。
// 形と色の根拠は refs/bridge-forms.md と BRIDGE_AUDIT.md。y=橋面の高さ, wy=水面の高さ。
const HW = 6; // 橋の半幅
const stone = { c: [.7, .68, .62] };

function pier(gb, x, y0, y1, c = stone, wd = 3.4) {
  gb.box(x - wd / 2, y0, -HW - .8, x + wd / 2, y1, HW + .8, c);
  gb.box(x - wd / 2 - .5, y0, -HW - 1.3, x + wd / 2 + .5, y0 + 1.6, HW + 1.3, c);
}
function deck(gb, x0, x1, y, c, depth = .7) { gb.box(x0, y - depth, -HW, x1, y, HW, { c, bottom: true }); }
function railing(gb, x0, x1, y, c) {
  for (const z of [-HW + .2, HW - .2]) { gb.beam([x0, y + 1.1, z], [x1, y + 1.1, z], .18, { c }); for (let x = x0; x <= x1; x += 3) gb.box(x - .09, y, z - .09, x + .09, y + 1.1, z + .09, { c }); }
}
// 親柱（石の柱の上に丸い橋灯）
function newelPosts(gb, x0, x1, y, lamp) {
  for (const x of [x0 + 1, x1 - 1]) for (const z of [-HW, HW]) {
    gb.box(x - .8, y, z - .8, x + .8, y + 2.2, z + .8, { c: [.76, .73, .66] });
    gb.cyl(x, y + 2.2, z, .5, .3, 8, { c: [.5, .48, .44] });
    for (const [dy, r] of [[2.5, .55], [2.8, .8], [3.3, .55]]) gb.cyl(x, y + dy, z, r, .5, 8, { c: lamp, mat: 8 });
  }
}
// 側面の主桁（下端が折れ線）。pts=[[x, 下端の高さ]...]
function webPlate(gb, pts, top, c) {
  for (const z of [-HW - .05, HW + .05]) for (let i = 0; i < pts.length - 1; i++) {
    const [a, ya] = pts[i], [b, yb] = pts[i + 1];
    gb.quadN([a, ya, z], [b, yb, z], [b, top, z], [a, top, z], [0, 0, Math.sign(z)], { c });
    gb.beam([a, ya, z], [b, yb, z], .3, { c: c.map(v => v * .7) });
  }
}

// 両国橋：3径間ゲルバー式鋼鈑桁橋。塔もアーチもケーブルもない。橋脚の上で少し深くなる桁。
export function girderBridge(gb, x0, x1, y, wy) {
  const c = [.24, .33, .3], L = x1 - x0, p1 = x0 + L * .31, p2 = x0 + L * .69, d = 3, D = 4.8;
  deck(gb, x0, x1, y, [.5, .52, .5], .5);
  webPlate(gb, [[x0, y - d], [p1 - L * .14, y - d], [p1, y - D], [p1 + L * .14, y - d], [p2 - L * .14, y - d], [p2, y - D], [p2 + L * .14, y - d], [x1, y - d]], y - .5, c);
  for (const x of [p1, p2]) pier(gb, x, wy - 1.5, y - D, stone, 4);
  railing(gb, x0, x1, y, [.82, .8, .72]);
  newelPosts(gb, x0, x1, y, [1, .93, .74]);
}

// 新大橋：2径間連続斜張橋。橋の中央に黄色い主塔1基、ケーブルは扇状。
export function cableStayedBridge(gb, x0, x1, y, wy) {
  const c = [.98, .74, .1], m = (x0 + x1) / 2, half = (x1 - x0) / 2, H = 32;
  deck(gb, x0, x1, y, [.66, .67, .68], 1.4);
  railing(gb, x0, x1, y, [.7, .72, .74]);
  pier(gb, m, wy - 1.5, y - 1.4, stone, 4.6);
  // 中央橋脚の直上に既存の柱を1本だけ置く。実物の断面は要確認。
  gb.box(m - 1.1, y, -.7, m + 1.1, y + H, .7, { c });

  // 既存の最上段から放射。従来の桁側5点の各間を二分して扇を描く（実索数は要確認）。
  const apex = [m, y + 29.8, 0], stay = { c: [.96, .84, .42] };
  for (let k = 0; k <= 8; k++) {
    const reach = half * (.32 + k * .075);
    for (const d of [-1, 1]) gb.beam(apex, [m + d * reach, y - .24, 0], .24, stay);
  }
}

// 清洲橋：3径間自碇式吊橋。主塔2基（上部がアーチ）、吊りチェーン（アイバー）が桁の端へつながる。
export function suspensionBridge(gb, x0, x1, y, wy) {
  const c = [.22, .5, .82], L = x1 - x0, t1 = x0 + L / 4, t2 = x1 - L / 4, H = 17, low = 2.2;
  deck(gb, x0, x1, y, [.56, .7, .84], .5);
  webPlate(gb, [[x0, y - 2], [t1, y - 2.5], [(t1 + t2) / 2, y - 1.8], [t2, y - 2.5], [x1, y - 2]], y - .5, c);
  railing(gb, x0, x1, y, c);
  // チェーンの高さ：中央径間は放物線、側径間はゆるく垂れて桁端へ
  const chain = x => x < t1 ? y + H * Math.pow((x - x0) / (t1 - x0), 1.6) : x > t2 ? y + H * Math.pow((x1 - x) / (x1 - t2), 1.6)
    : y + low + (H - low) * Math.pow((x - (t1 + t2) / 2) / ((t2 - t1) / 2), 2);
  for (const z of [-HW, HW]) {
    for (const [a, b, n] of [[x0, t1, 6], [t1, t2, 12], [t2, x1, 6]]) for (let i = 0; i < n; i++) {
      const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n;
      gb.beam([p, chain(p), z], [q, chain(q), z], .85, { c });
      if (i) { gb.box(p - .55, chain(p) - .55, z - .3, p + .55, chain(p) + .55, z + .3, { c: [.14, .34, .6] }); gb.beam([p, chain(p), z], [p, y, z], .2, { c }); }
    }
    for (const x of [t1, t2]) gb.box(x - 1.1, y - 1, z - .7, x + 1.1, y + H, z + .7, { c });
  }
  for (const x of [t1, t2]) {
    pier(gb, x, wy - 1.5, y - 2.5);
    // 塔をつなぐ梁と、その下の半円アーチ
    gb.box(x - 1, y + H - .6, -HW - .7, x + 1, y + H + .9, HW + .7, { c, bottom: true });
    const R = HW - .7, cy = y + H - .6 - R;
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 10, b = (i + 1) * Math.PI / 10; gb.beam([x, cy + Math.sin(a) * R, Math.cos(a) * R], [x, cy + Math.sin(b) * R, Math.cos(b) * R], .7, { c }); }
    for (const z of [-HW, HW]) gb.cyl(x, y + H + .9, z, .9, 1.1, 8, { c });
  }
}

// 蔵前橋：3径間の上路アーチ（アーチは橋面の下）。橋全体が黄色。主塔なし。
export function deckArchBridge(gb, x0, x1, y, wy) {
  const c = [.99, .77, .08], w = (x1 - x0) / 3;
  deck(gb, x0, x1, y, c, .8);
  railing(gb, x0, x1, y, c);
  for (let k = 0; k < 3; k++) {
    const a = x0 + k * w + 1.4, b = a + w - 2.8, ys = wy + .4, arc = t => ys + (y - 1.6 - ys) * 4 * t * (1 - t);
    for (const z of [-HW + .3, 0, HW - .3]) for (let i = 0; i < 12; i++) {
      const p = a + (b - a) * i / 12, q = a + (b - a) * (i + 1) / 12;
      gb.beam([p, arc(i / 12), z], [q, arc((i + 1) / 12), z], 1.2, { c });
      if (z && i % 2 === 0) gb.beam([p, arc(i / 12), z], [p, y - .8, z], .45, { c });
    }
  }
  for (let k = 0; k <= 3; k++) pier(gb, x0 + k * w, wy - 1.5, y - .8, stone, 3);
}

// 吾妻橋：3径間タイドアーチ（橋面の両側に弓形のアーチリブと垂直の吊材）。赤。
export function tiedArchBridge(gb, x0, x1, y, wy, rise = 10) {
  const c = [.84, .17, .11], w = (x1 - x0) / 3;
  deck(gb, x0, x1, y, [.6, .56, .52], .6);
  webPlate(gb, [[x0, y - 1.9], [x1, y - 1.9]], y - .2, c);
  railing(gb, x0, x1, y, c);
  for (let k = 0; k < 3; k++) {
    const a = x0 + k * w + .6, b = a + w - 1.2, arc = t => y + rise * 4 * t * (1 - t);
    for (const z of [-HW, HW]) for (let i = 0; i < 12; i++) {
      const p = a + (b - a) * i / 12, q = a + (b - a) * (i + 1) / 12;
      gb.beam([p, arc(i / 12), z], [q, arc((i + 1) / 12), z], 1, { c });
      if (i) gb.beam([p, arc(i / 12), z], [p, y, z], .28, { c });
    }
  }
  for (let k = 0; k <= 3; k++) pier(gb, x0 + k * w, wy - 1.5, y - 1.9, stone, 2.8);
}
