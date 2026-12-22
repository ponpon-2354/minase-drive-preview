// 自動車教習モード（第1部）の特注街レイアウト。データのみ（K-b）。
// City({ layout }) がこの roads を直交グリッドの道路網として組み立てる。
// 将来の拡張余地：踏切などの種別は、roads の要素や course の点に type フィールドを足す形で
// node/edge に持たせられる（今回は未使用）。ctrlOverrides / signs / checkpoints は K-c 以降の拡張点。
export const KYOSHU_LAYOUT = {
  id: 'kyoshu',
  name: '教習街',
  roads: [
    // NS（x = c、z が a..b）
    { axis: 'ns', c: -240, a: -240, b: 240, kind: 'minor' },
    { axis: 'ns', c: -120, a: -240, b: 240, kind: 'nt' },
    { axis: 'ns', c: 0, a: -240, b: 240, kind: 'art' },
    { axis: 'ns', c: 120, a: -240, b: 240, kind: 'nt' },
    { axis: 'ns', c: 240, a: -240, b: 240, kind: 'minor' },
    // EW（z = c、x が a..b）
    { axis: 'ew', c: -240, a: -240, b: 240, kind: 'minor' },
    { axis: 'ew', c: -120, a: -240, b: 240, kind: 'nt' },
    { axis: 'ew', c: 0, a: -240, b: 240, kind: 'art' },
    { axis: 'ew', c: 120, a: -240, b: 240, kind: 'nt' },
    { axis: 'ew', c: 240, a: -240, b: 240, kind: 'minor' },
  ],
  start: { x: -228, z: 240, yaw: Math.PI / 2 }, // 南辺（EW z=240）を東向きに発進
  course: [[-120, 240], [120, 240], [240, 120], [240, -120], [120, -240], [-120, -240], [-240, -120], [-240, 120], [-228, 240]], // 外周1周の目標点列（CDP検証・将来のナビ用）
  // 交差点制御の明示指定（K-c）。signal 3 / stopNS 8 / stopEW 9 / none 5 = 25。
  // stopNS＝NS側が止まる（EW側が優先）、stopEW＝EW側が止まる。
  ctrlOverrides: {
    // 信号あり十字路（EW幹線 z=0）
    '-120,0': 'signal', '0,0': 'signal', '120,0': 'signal',
    // 一時停止の課題
    '120,120': 'stopNS',   // 見通しの悪い交差点（K-eで建物が角を塞ぐ）。スクールゾーン東端
    '-120,-120': 'stopNS',
    '-120,-240': 'stopNS',
    // 優先交差点（幹線EWが優先・NS側が止まる）
    '-240,0': 'stopNS', '240,0': 'stopNS',
    // z=240行
    '-240,240': 'none', '-120,240': 'stopEW', '0,240': 'stopEW', '120,240': 'stopEW', '240,240': 'none',
    // z=120行
    '-240,120': 'stopNS', '-120,120': 'stopNS', '0,120': 'stopEW', '240,120': 'stopNS',
    // z=-120行
    '-240,-120': 'stopEW', '0,-120': 'stopEW', '120,-120': 'none', /* 無制御の住宅地交差点 */ '240,-120': 'stopEW',
    // z=-240行
    '-240,-240': 'none', '0,-240': 'stopEW', '120,-240': 'stopEW', '240,-240': 'none',
  },
  // 制限速度の上書き。スクールゾーン：EW z=120 の x=0〜120（制限30）
  limOverrides: [
    { axis: 'ew', c: 120, a: 0, b: 120, lim: 30 },
  ],
  // 信号のない中間横断歩道（スクールゾーン内／住宅地）
  crosswalks: [
    { axis: 'ew', c: 120, at: 60 },
    { axis: 'ns', c: -120, at: -60 },
  ],
  trafficTarget: 12, // NPC走行台数の目標（地方都市レベル＝ZONE_TARGET の郊外相当）
  // 標識の宣言配置（K-d）。at は沿軸座標、dir は進行方向（+1/-1）。標識は進行方向左側の路側に立つ。
  signs: [
    // 学校あり警戒（スクールゾーン入口）
    { axis: 'ew', c: 120, at: -16, dir: 1, sign: 'SCHOOLWARN', w: 0.7, h: 0.7, y: 2.2 },
    { axis: 'ew', c: 120, at: 132, dir: -1, sign: 'SCHOOLWARN', w: 0.7, h: 0.7, y: 2.2 },
    // 駐車禁止（学校前）
    { axis: 'ew', c: 120, at: 16, dir: 1, sign: 'NOPARK' },
    { axis: 'ew', c: 120, at: 106, dir: -1, sign: 'NOPARK' },
    // 駐車禁止（幹線）
    { axis: 'ew', c: 0, at: -60, dir: 1, sign: 'NOPARK' },
    { axis: 'ew', c: 0, at: 60, dir: -1, sign: 'NOPARK' },
    // 徐行（見通しの悪い交差点 (120,120) の4進入）
    { axis: 'ns', c: 120, at: 98, dir: 1, sign: 'JOKOSIGN' },
    { axis: 'ns', c: 120, at: 142, dir: -1, sign: 'JOKOSIGN' },
    { axis: 'ew', c: 120, at: 98, dir: 1, sign: 'JOKOSIGN' },
    { axis: 'ew', c: 120, at: 142, dir: -1, sign: 'JOKOSIGN' },
    // 指定方向外進行禁止（(120,120) 手前）
    { axis: 'ew', c: 120, at: 104, dir: 1, sign: 'NODIR' },
    { axis: 'ns', c: 120, at: 104, dir: 1, sign: 'NODIR' },
    // 歩行者専用（住宅地 NS x=-120、z=-240〜-120 区間の両入口）
    { axis: 'ns', c: -120, at: -230, dir: 1, sign: 'PEDONLY' },
    { axis: 'ns', c: -120, at: -136, dir: -1, sign: 'PEDONLY' },
    // 飛び出し注意（スクールゾーン内）
    { type: 'tobidashi', axis: 'ew', c: 120, at: 34, dir: 1 },
    { type: 'tobidashi', axis: 'ew', c: 120, at: 86, dir: -1 },
    // 踏切あり警戒（K-k、踏切の約40m手前に両方向）
    { axis: 'ew', c: 240, at: 138, dir: 1, sign: 'FUMIKIRIWARN', w: 0.7, h: 0.7, y: 2.2 },
    { axis: 'ew', c: 240, at: 222, dir: -1, sign: 'FUMIKIRIWARN', w: 0.7, h: 0.7, y: 2.2 },
  ],
  // 路面文字の宣言配置（K-d）。at は文字の奥端（進行方向側の端）。
  roadPaint: [
    // 徐行（(120,120) の NS 両進入）
    { axis: 'ns', c: 120, at: 112, dir: 1, lay: 'JOKO' },
    { axis: 'ns', c: 120, at: 128, dir: -1, lay: 'JOKO' },
    // 徐行（スクールゾーン横断歩道 (60,120) の手前両方向）
    { axis: 'ew', c: 120, at: 48, dir: 1, lay: 'JOKO' },
    { axis: 'ew', c: 120, at: 72, dir: -1, lay: 'JOKO' },
    // 徐行（住宅地横断歩道 (-120,-60) の手前両方向）
    { axis: 'ns', c: -120, at: -68, dir: 1, lay: 'JOKO' },
    { axis: 'ns', c: -120, at: -52, dir: -1, lay: 'JOKO' },
    // スクールゾーン（EW z=120 区間内両方向）
    { axis: 'ew', c: 120, at: 26, dir: 1, lay: 'SCHOOLZ' },
    { axis: 'ew', c: 120, at: 94, dir: -1, lay: 'SCHOOLZ' },
    // 踏切の「止まれ」（停止線の手前、K-k）。停止線は線路帯の手前3m（x=173.5 / 186.5）
    { axis: 'ew', c: 240, at: 170, dir: 1, lay: 'TOMARE' },
    { axis: 'ew', c: 240, at: 190, dir: -1, lay: 'TOMARE' },
  ],
  blocks: {   // キーは "i,j"（i=x方向の区間番号 0..3 西→東、j=z方向 0..3 南→北）
    '0,0': 'res',    '1,0': 'res', '2,0': 'res',    '3,0': 'res',
    '0,1': 'res',    '1,1': 'office', '2,1': 'apt', '3,1': 'res',
    '0,2': 'res',    '1,2': 'shop',   '2,2': 'res', '3,2': 'res',
    '0,3': 'res',    '1,3': 'apt',    '2,3': 'school', '3,3': 'res',
  },
  parkBlocks: ['2,0'],   // 内側に児童遊園を置く住宅街区
  blindCorners: [{ x: 120, z: 120, size: 18, inset: 0.5, h: 8.4 }],  // 見通しの悪い交差点の角建物
  // 踏切（K-k）：EW z=240 の x=180 に NS 方向の支線を敷く（南 z≈430〜北 z≈124 の車止め）。周期・描画は src/fumikiri.js。
  fumikiri: { x: 180, z: 240, halfWidth: 3.5, zSouth: 430, zNorth: 124 },
  // 課題チェックポイント（K-f）。kind: stop=一時停止 / signal=信号 / slow=徐行 / crosswalk=横断歩道 /
  // priority=優先関係 / speed=区間速度。node は交差点座標 'x,z'、crosswalk は横断歩道の宣言座標、
  // speed は制限区間。判定器（kyoshu_judge.js）が解決して通過イベントを出す。踏切は kind:'fumikiri'（K-k）。
  checkpoints: [
    { id: 'stop-blind', kind: 'stop', node: '120,120', note: '一時停止（見通しの悪い交差点）' },
    { id: 'slow-blind', kind: 'slow', node: '120,120', note: '徐行（見通しの悪い交差点）' },
    { id: 'stop-sw', kind: 'stop', node: '-120,-120', note: '一時停止' },
    { id: 'stop-s', kind: 'stop', node: '-120,-240', note: '一時停止' },
    { id: 'sig-w', kind: 'signal', node: '-120,0', note: '信号（幹線・西）' },
    { id: 'sig-c', kind: 'signal', node: '0,0', note: '信号（幹線・中央）' },
    { id: 'sig-e', kind: 'signal', node: '120,0', note: '信号（幹線・東）' },
    { id: 'cw-school', kind: 'crosswalk', axis: 'ew', c: 120, at: 60, note: '横断歩道（スクールゾーン）' },
    { id: 'cw-res', kind: 'crosswalk', axis: 'ns', c: -120, at: -60, note: '横断歩道（住宅地）' },
    { id: 'prio-w', kind: 'priority', node: '-240,0', note: '優先交差点（西）' },
    { id: 'prio-e', kind: 'priority', node: '240,0', note: '優先交差点（東）' },
    { id: 'speed-school', kind: 'speed', axis: 'ew', c: 120, a: 0, b: 120, note: 'スクールゾーン制限30区間' },
    { id: 'fumikiri-s', kind: 'fumikiri', axis: 'ew', c: 240, at: 180, note: '踏切（一時停止）' }, // K-k
  ],
};
