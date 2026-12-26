// 自動車教習モード第1部のUI（K-h）。判定器 KyoshuJudge は読み取りのみ。
import { getKyoshuResults } from './save.js?v=0.9.24';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AR = ['⬆', '⬉', '⬅', '⬋', '⬇', '⬊', '➡', '⬈'];
const DUR = { bad: 2600, note: 2200, ok: 1800 };
const mmss = t => { const s = Math.max(0, Math.floor(t)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export class KyoshuUI {
  constructor({ $, snd, player, onFinish }) {
    this.$ = $; this.snd = snd; this.player = player; this.onFinish = onFinish;
    this.judge = null; this.layout = null; this.info = [];
    this.reset();
  }
  bind(judge, layout) {
    this.judge = judge; this.layout = layout;
    this.info = layout.checkpoints.map(d => {
      let x, z;
      if (Array.isArray(d.pos)) [x, z] = d.pos;
      else if (typeof d.node === 'string') [x, z] = d.node.split(',').map(Number);
      else if (d.kind === 'speed') { const m = (d.a + d.b) / 2; [x, z] = d.axis === 'ew' ? [m, d.c] : [d.c, m]; }
      else [x, z] = d.axis === 'ew' ? [d.at, d.c] : [d.c, d.at];
      return { id: d.id, note: d.note, x, z };
    });
    this.reset();
  }
  reset() {
    this.seen = 0; this.cpPrev = {}; this.queue = []; this.cur = null; this.curT = 0; this.finished = false;
    this.txtHud = null; this.txtFeed = null;
    const f = this.$('kfeed'), h = this.$('khud');
    if (f) { f.className = ''; f.innerHTML = ''; }
    if (h) h.innerHTML = '';
  }
  update(dt) {
    const j = this.judge; if (!j) return;
    const { snd } = this;
    for (; this.seen < j.records.length; this.seen++) {
      const r = j.records[this.seen];
      if (r.points > 0) {
        this.queue.push({ k: 'bad', h: `${r.item} −${r.points}`, s: r.detail || '' });
        if (r.points >= 20) snd.beep(523, 0.11, 3); else snd.beep(740, 0.09, 2);
      } else this.queue.push({ k: 'note', h: `${r.item}（減点なし）`, s: `${r.detail || ''}${r.detail ? '　' : ''}結果コメントに記録` });
    }
    for (const c of j.cps) {
      if (c.state === 'passed' && this.cpPrev[c.id] !== 'passed') {
        const d = this.info.find(i => i.id === c.id);
        this.queue.push({ k: 'ok', h: '課題クリア', s: d ? d.note : (c.note || '') });
        snd.beep(1318, 0.05, 1);
      }
      this.cpPrev[c.id] = c.state;
    }
    this.feed(dt);
    this.hud();
    if (!this.finished && j.cps.length && j.cps.every(c => c.state === 'passed')) { this.finished = true; this.onFinish(); }
  }
  feed(dt) {
    const f = this.$('kfeed'); if (!f) return;
    if (this.cur) { this.curT -= dt * 1000; if (this.curT <= 0) this.cur = null; }
    if (!this.cur && this.queue.length) { this.cur = this.queue.shift(); this.curT = DUR[this.cur.k]; }
    const key = this.cur ? this.cur.k + '|' + this.cur.h + '|' + this.cur.s : '';
    if (key === this.txtFeed) return;
    this.txtFeed = key;
    if (!this.cur) { f.className = ''; f.innerHTML = ''; return; }
    f.className = 'on ' + this.cur.k;
    f.innerHTML = `<div class="kh">${esc(this.cur.h)}</div>${this.cur.s ? `<div class="ks">${esc(this.cur.s)}</div>` : ''}`;
  }
  hud() {
    const el = this.$('khud'), j = this.judge; if (!el) return;
    const sc = j.score(), n = j.cps.filter(c => c.state === 'passed').length;
    const nx = j.cps.find(c => c.state !== 'passed');
    let l3 = '全課題クリア';
    if (nx) {
      const d = this.info.find(i => i.id === nx.id), p = this.player();
      if (d && p) {
        let rel = Math.atan2(d.x - p.x, d.z - p.z) - p.yaw;
        rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        const idx = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
        l3 = `次：${d.note} ${AR[idx]}${Math.round(Math.hypot(d.x - p.x, d.z - p.z) / 10) * 10}m`;
      } else l3 = `次：${nx.note || ''}`;
    }
    const html = `<div class="sc${sc < 70 ? ' low' : ''}">現在の点数 ${sc}点</div><div>課題 ${n}/${j.cps.length}　合格ライン70点</div><div>${esc(l3)}</div>`;
    if (html !== this.txtHud) { this.txtHud = html; el.innerHTML = html; }
  }
  renderIntro() {
    const list = this.layout.checkpoints.map((c, i) => `<li>${esc(c.note)}</li>`).join('');
    this.$('ksBody').innerHTML = `<h2>${esc(this.layout.title || '自動車教習　第1部（教習街）')}</h2>
<p style="text-align:left;line-height:1.6">コース上の${this.layout.checkpoints.length}の課題（チェックポイント）をすべて巡ると終了です。100点からの減点方式で、70点以上で合格。違反するとその場で項目名と減点が表示され、警告音が鳴ります。衝突・逆走は減点されず、結果コメントに記録されるだけです。制限時間はありません。</p>
<ol style="text-align:left;line-height:1.6;font-size:14px">${list}</ol>${this.historyHtml()}`;
  }
  historyHtml() {
    const a = getKyoshuResults().slice(0, 5); if (!a.length) return '';
    const p2 = n => String(n).padStart(2, '0');
    const kind = r => r.part === 1 ? '第1部（教習街）' : r.part === 2 ? '第2部（首都高）' : `通し（第1部 ${r.p1}点・第2部 ${r.p2}点）`;
    const rows = a.map(r => { const d = new Date(r.at); return `<tr><th>${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}</th><td>${esc(kind(r))}</td><td>${r.score}点</td><td>${r.pass ? '合格' : '不合格'}</td></tr>`; }).join('');
    return `<h3>これまでの受験記録</h3><table class="ldt">${rows}</table>`;
  }
  detailHtml(recs) {
    const bad = recs.filter(r => r.points > 0), note = recs.filter(r => r.points === 0);
    const rows = bad.map(r => `<tr><th>${mmss(r.t)}</th><td>${esc(r.item)}</td><td>${esc(r.detail || '')}</td><td>−${r.points}</td></tr>`).join('');
    return { bad: bad.length ? `<table class="ldt">${rows}</table>` : '<p>減点なし</p>', note: note.length ? `<table class="ldt">${note.map(r => `<tr><th>${esc(r.item)}</th><td>${esc(r.detail || '')}</td></tr>`).join('')}</table>` : '' };
  }
  renderResultThrough1(p1) {
    const d = this.detailHtml(p1.records);
    this.$('kcBody').innerHTML = `<h2>第1部 終了</h2>
<p>第1部得点 <b>${p1.score}点</b> / 100点</p>
<h3>減点明細</h3>${d.bad}
${d.note ? `<h3>コメント</h3>${d.note}` : ''}
<p>通し受験：第1部が終了しました。この結果はまだ保存されていません。下の「第2部へ進む」ボタンを押して、第2部（首都高）へ進んでください。最終結果（合算）は第2部の終了時に表示され、保存されます。</p>`;
  }
  renderResultThroughAll(p1, combined) {
    const ok = combined >= 70, recs2 = this.judge.records, d1 = this.detailHtml(p1.records), d2 = this.detailHtml(recs2);
    this.$('kcBody').innerHTML = `<div class="${ok ? 'kpass' : 'kfail'}">${ok ? '合格' : '不合格'}</div>
<p>合算得点 <b>${combined}点</b> / 100点（合格ライン70点）</p><p>第1部 ${p1.score}点・第2部 ${this.judge.score()}点の平均</p>
<h3>第1部の減点明細</h3>${d1.bad}
${d1.note ? `<h3>第1部のコメント</h3>${d1.note}` : ''}
<h3>第2部の減点明細</h3>${d2.bad}
${d2.note ? `<h3>第2部のコメント</h3>${d2.note}` : ''}
<p>結果を保存しました</p>`;
  }
  renderResult() {
    const j = this.judge, sc = j.score(), ok = sc >= 70;
    const bad = j.records.filter(r => r.points > 0), note = j.records.filter(r => r.points === 0);
    const rows = bad.map(r => `<tr><th>${mmss(r.t)}</th><td>${esc(r.item)}</td><td>${esc(r.detail || '')}</td><td>−${r.points}</td></tr>`).join('');
    this.$('kcBody').innerHTML = `<div class="${ok ? 'kpass' : 'kfail'}">${ok ? '合格' : '不合格'}</div>
<p>最終得点 <b>${sc}点</b> / 100点（合格ライン70点）</p><p>課題 ${j.cps.length}件すべて通過</p>
<h3>減点明細</h3>${bad.length ? `<table class="ldt">${rows}</table>` : '<p>減点なし</p>'}
${note.length ? `<h3>コメント</h3><table class="ldt">${note.map(r => `<tr><th>${esc(r.item)}</th><td>${esc(r.detail || '')}</td></tr>`).join('')}</table>` : ''}`;
  }
}
