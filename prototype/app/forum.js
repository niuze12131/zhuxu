/* 筑序原型 · 讨论区：帖子列表选中 → 渲染详情（数据来自 data.js 的 ZX.forum） */
(function () {
  'use strict';
  const ZX = window.ZX;
  if (!ZX || !ZX.forum) return;

  const page = document.getElementById('page-forum');
  if (!page) return;

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const person = (key) => ZX.people[key] || ZX.people.zhou;
  const catName = (code) => ((ZX.forum.categories.find((c) => c.code === code) || {}).name) || code;

  const $ = (sel) => page.querySelector(sel);
  const bodyEl = $('#f-body');
  const replyEl = $('#f-replies');
  const attEl = $('#f-attachments');
  const titleEl = $('#f-title');
  const metaEl = $('#f-meta');
  const catEl = $('#f-cat');
  const pinEl = $('#f-pin');
  const digestEl = $('#f-digest');
  const countEl = $('#f-count');
  const replyCountEl = $('#f-reply-count');

  function render(id) {
    const t = ZX.forum.threads.find((x) => x.id === id) || ZX.forum.threads[0];
    titleEl.textContent = t.title;
    catEl.textContent = catName(t.cat);
    catEl.className = 'badge ' + (t.cat === 'notice' ? 'badge-amber' : t.cat === 'share' ? 'badge-violet' : 'badge-blue');
    pinEl.style.display = t.pinned ? '' : 'none';
    digestEl.style.display = t.digest ? '' : 'none';
    const p = person(t.author);
    metaEl.innerHTML = `<span class="avatar avatar-sm ${p.cls}">${p.ini}</span><span class="sm">${esc(p.name)}</span>`
      + `<span class="dim">·</span><span class="tiny dim">${esc(t.time)}</span>`
      + `<span class="dim">·</span><span class="tiny dim">浏览 ${t.views}</span>`;

    bodyEl.innerHTML = t.body.map((x) => `<p>${esc(x)}</p>`).join('');
    attEl.innerHTML = (t.attachments || []).map((name) => `
      <div class="attach" style="cursor:pointer">
        <span class="ico"><svg><use href="#i-file"/></svg></span>
        <div class="meta"><b>${esc(name)}</b><span>附件 · 点击下载</span></div>
        <svg width="14" height="14" style="color:var(--text-3)"><use href="#i-download"/></svg>
      </div>`).join('');
    attEl.style.display = (t.attachments || []).length ? '' : 'none';

    replyEl.innerHTML = (t.replyList || []).map((r, i) => {
      const who = person(r.who);
      return `<div class="f-reply">
        <span class="avatar avatar-sm ${who.cls}">${who.ini}</span>
        <div class="f-reply-body">
          <div class="row" style="gap:8px">
            <span class="sm strong">${esc(who.name)}</span>
            <span class="tiny dim">${esc(r.time)}</span>
            <span class="tiny dim" style="margin-left:auto">${i + 2} 楼</span>
          </div>
          ${r.quote ? `<div class="f-quote">${esc(r.quote)}</div>` : ''}
          <p class="f-text">${esc(r.text)}</p>
        </div>
      </div>`;
    }).join('');

    countEl.textContent = t.replies + ' 条回复';
    replyCountEl.textContent = t.replies;

    // 列表选中态
    page.querySelectorAll('.f-thread').forEach((el) => el.classList.toggle('is-active', el.dataset.thread === t.id));
    const link = page.querySelector(`.f-thread[data-thread="${t.id}"]`);
    if (link) link.setAttribute('aria-current', 'true');
    page.querySelectorAll('.f-thread[aria-current]').forEach((el) => { if (el !== link) el.removeAttribute('aria-current'); });
  }

  page.querySelectorAll('.f-thread').forEach((el) => {
    el.addEventListener('click', () => render(el.dataset.thread));
  });

  // 搜索：无结果时展示空状态（真实过滤）
  const search = page.querySelector('.f-list-head input');
  const emptyEl = page.querySelector('#forum-empty');
  if (search) {
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      page.querySelectorAll('.f-thread').forEach((el) => {
        const hit = !q || el.textContent.toLowerCase().includes(q);
        el.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      if (emptyEl) emptyEl.style.display = shown ? 'none' : '';
      const box = page.querySelector('.f-threads');
      if (box) box.style.display = shown ? '' : 'none';
    });
  }

  const hash = (location.hash || '').split('/')[2];
  render(hash && ZX.forum.threads.some((t) => t.id === hash) ? hash : 'F-02');
})();
