// 敷地割り（設計書 5.2）。純関数：帯状の街区（道路沿い長さ F）を、用途・era・種から区画リストに切る
// 乱数は座標から作る種（6章：salt, ix, iz）で呼び出し側が rng を作って渡す。大域カウンタに依存しない
import { ERA_KEYS, pickEraIdx, clusterPalette } from './palette.js?v=0.9.43';

export function hash32(a) { a = Math.imul(a ^ a >>> 16, 0x85ebca6b); a = Math.imul(a ^ a >>> 13, 0xc2b2ae35); return (a ^ a >>> 16) >>> 0; }
// seed(salt, ix, iz) = hash32(salt*73856093 ^ ix*19349663 ^ iz*83492791)（6章）
export const parcelSeed = (salt, ix, iz) => hash32(Math.imul(salt, 73856093) ^ Math.imul(ix, 19349663) ^ Math.imul(iz, 83492791));
export const PARCEL_SALT = 0x4B01; // 敷地割り用（K-a）

// 間口の候補（m）と重み。era キー別（5.2）
const FRONT = {
  shinko: [[9, .20], [10.5, .35], [12, .30], [13.5, .15]],
  showa: [[7.5, .25], [9, .35], [10.5, .25], [12, .15]],
  wa: [[7.5, .25], [9, .35], [10.5, .25], [12, .15]],
  farm: [[14, .30], [18, .40], [22, .30]]
};
const APT_FRONT = [14, 16, 20];

function wpick(R, list) { let t = 0; for (const e of list) t += e[1]; let x = R() * t; for (const e of list) { x -= e[1]; if (x < 0) return e[0]; } return list[list.length - 1][0]; }

// F：道路沿いの長さ。o = { R, era:[新興,昭和,和,農家], corner:true（両端が交差道路＝角地）, housesOnly:false }
// 戻り値 { parcels:[{u0,u1,kind:'lot'|'apt'|'park',corner,cl}], clusters:[{eraIdx,eraKey,front,set,depthMax,pal}] }
export function cutParcels(F, o) {
  const R = o.R, era = o.era || [50, 40, 10, 0], corner = o.corner !== false, houses = !!o.housesOnly;
  const parcels = [], clusters = [];
  let u = 0, run = 0, k = 0, cl = null, left = 0, guard = 0;
  while (F - u >= 5 && guard++ < 80) {
    if (left <= 0) { // 新しい分譲クラスタ（4〜7軒。同じ間口・era・セットバック・壁色の絞り込み）
      const ei = pickEraIdx(R, era), key = ERA_KEYS[ei];
      cl = { eraIdx: ei, eraKey: key, front: wpick(R, FRONT[key]), set: 0, depthMax: 9.5, pal: null };
      cl.set = ei === 0 ? 4.6 + R() * 1.0 : ei === 1 ? 1.5 + R() * 0.7 : 1.5 + R() * 1.0; // 新興は駐車2台分、昭和・和は道路ぎわ
      cl.depthMax = ei === 0 ? 9.5 : ei === 1 ? 8 : 8.5;
      cl.pal = clusterPalette(R, key);
      clusters.push(cl); left = 4 + (R() * 4 | 0);
    }
    left--;
    const rem = F - u, isFirst = k === 0;
    let kind = 'lot', w = cl.front;
    if (!houses) {
      const startP = isFirst ? 0.06 : 0.05;
      if (run > 0 ? (run < 4 && R() < 0.38) : R() < startP) { kind = 'park'; run++; } else { run = 0; if (R() < (isFirst && corner ? 0.18 : 0.12)) { kind = 'apt'; w = APT_FRONT[R() * 3 | 0]; } }
    }
    if (isFirst && corner && kind === 'lot') w += 2 + R(); // 角地：間口 +2〜3m
    if (rem < w * 2.2) { // 最後の1〜2区画：残りを等分して端まで詰める（半端な幅の区画を作らない）
      const n = Math.max(1, Math.round(rem / w)), ww = rem / n;
      for (let i = 0; i < n; i++) parcels.push({ u0: u + i * ww, u1: u + (i + 1) * ww, kind: i === 0 ? kind : 'lot', corner: false, cl: clusters.length - 1 });
      u = F; break;
    }
    const u1 = Math.min(F, u + w);
    parcels.push({ u0: u, u1, kind, corner: false, cl: clusters.length - 1 });
    u = u1; k++;
  }
  if (!parcels.length) { if (F >= 3) parcels.push({ u0: 0, u1: F, kind: 'lot', corner: false, cl: 0 }); }
  else if (corner) { parcels[0].corner = true; if (parcels.length > 1) parcels[parcels.length - 1].corner = true; }
  if (!clusters.length) clusters.push({ eraIdx: 0, eraKey: 'shinko', front: 10.5, set: 5.4, depthMax: 9.5, pal: null });
  return { parcels, clusters };
}
