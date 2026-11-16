/* 筑序原型交互：hash 路由、菜单、抽屉、标签页、筛选条 */
(function () {
  'use strict';

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  const pages = $$('.page');
  const navItems = $$('.nav-item');
  const crumb = $('#crumb-current');
  const crumbProject = $('#crumb-project');
  // 跨项目页（全部项目段）+ 平台设置：不显示当前项目名
  const GLOBAL_PAGES = ['dashboard', 'portfolio', 'reminders', 'warranty', 'workload', 'admin'];
  function syncCrumb(id) {
    if (!crumbProject) return;
    crumbProject.style.display = GLOBAL_PAGES.includes(id) ? 'none' : '';
  }

  /* ---------- 标签页 ---------- */
  function activateTab(group, name) {
    const scope = group.closest('.page') || document;
    $$('[data-tab]', group).forEach((t) => t.classList.toggle('is-on', t.dataset.tab === name));
    $$('[data-pane]', scope).forEach((p) => {
      const on = p.dataset.pane === name;
      p.classList.toggle('is-active', on);
      p.style.display = on ? '' : 'none';
    });
  }

  $$('[data-tabs]').forEach((group) => {
    const on = $('[data-tab].is-on', group) || $('[data-tab]', group);
    if (on) activateTab(group, on.dataset.tab);
  });

  /* ---------- hash 路由 ---------- */
  function route() {
    const pageEls = $$('.page');
    if (!pageEls.length) return;
    const raw = (location.hash || '#dashboard').replace('#', '').replace(/^page-/, '');
    const [id, seg, tabName] = raw.split('/');
    let target = pageEls.find((p) => p.dataset.page === id) || pageEls[0];
    const role = window.__zxRole || 'pm';
    const pmOnlyPage = target.dataset.page === 'workload';
    const adminPage = target.dataset.page === 'admin';
    if (role !== 'pm' && (pmOnlyPage || adminPage)) {
      target = pageEls.find((p) => p.dataset.page === 'dashboard') || pageEls[0];
      history.replaceState(null, '', '#dashboard');
      window.zxToast && window.zxToast(adminPage ? '平台设置仅平台管理员可见' : '团队负载仅项目经理可见');
    }
    pageEls.forEach((p) => p.classList.toggle('is-active', p === target));
    navItems.forEach((a) => {
      const on = a.dataset.nav === target.dataset.page;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const title = target.dataset.title || '';
    if (crumb) crumb.textContent = title;
    syncCrumb(target.dataset.page);
    if (title) document.title = `${title} · 筑序`;
    const isObjectLink = seg && seg !== 'tab';
    if (!isObjectLink) requestAnimationFrame(() => window.scrollTo(0, 0));
    // 页签深链：#members/tab/roles
    const group = $('[data-tabs]', target);
    if (group) {
      if (seg === 'tab' && tabName && $(`[data-tab="${tabName}"]`, group)) {
        activateTab(group, tabName);
      } else {
        const on = $('[data-tab].is-on', group) || $('[data-tab]', group);
        if (on) activateTab(group, on.dataset.tab);
      }
    }
  }

  window.addEventListener('hashchange', route);
  route();

  /* ---------- 下拉菜单 ---------- */
  function closeMenus(except) {
    $$('.menu.is-open').forEach((m) => m !== except && m.classList.remove('is-open'));
  }
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-menu]');
    if (trigger) {
      e.preventDefault();
      const menu = document.getElementById(trigger.dataset.menu);
      if (!menu) return;
      const willOpen = !menu.classList.contains('is-open');
      closeMenus();
      menu.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      return;
    }
    if (!e.target.closest('.menu')) closeMenus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenus();
      closeDrawer();
    }
  });

  /* ---------- 抽屉 ---------- */
  /* ---------- 焦点陷阱（抽屉 / 弹窗） ---------- */
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let lastFocused = null;
  function trapFocus(container) {
    if (!container) return;
    lastFocused = document.activeElement;
    const focusables = () => Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
    const first = focusables()[0];
    if (first) setTimeout(() => first.focus(), 20);
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const list = focusables();
      if (!list.length) return;
      const firstEl = list[0], lastEl = list[list.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    container.addEventListener('keydown', onKey);
    container._releaseTrap = () => container.removeEventListener('keydown', onKey);
  }
  window.zxTrapFocus = trapFocus;
  window.zxReleaseFocus = releaseFocus;
  function releaseFocus() {
    const el = document.getElementById('zx-drawer');
    if (el && el._releaseTrap) { el._releaseTrap(); el._releaseTrap = null; }
    if (lastFocused && lastFocused.focus) { try { lastFocused.focus(); } catch (err) { /* 忽略 */ } }
  }

  const overlay = $('[data-overlay]');
  function closeDrawer() {
    releaseFocus();
    $$('.drawer.is-open').forEach((d) => d.classList.remove('is-open'));
    if (overlay) overlay.classList.remove('is-open');
    document.body.style.overflow = '';
  }
  function openDrawer(id) {
    const drawer = document.getElementById(id);
    if (!drawer) return;
    drawer.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    trapFocus(drawer);
  }
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-drawer]');
    if (open) {
      e.preventDefault();
      openDrawer(open.dataset.drawer);
      return;
    }
    if (e.target.closest('[data-drawer-close]') || e.target === overlay) closeDrawer();
  });

  /* ---------- 外观：9 套风格（?skin= / ?pxtheme= / localStorage） ---------- */
  const SKIN_KEY = 'zx.skin';
  const PXT_KEY = 'zx.pxtheme';
  const SKINS = [
    ['default', ''], ['neon', ''], ['candy', ''], ['pop', ''], ['hud', ''],
    ['pixel', 'matrix'], ['pixel', 'famicom'], ['pixel', 'paper'], ['pixel', 'snes'],
  ];
  const readLS = (k) => { try { return localStorage.getItem(k); } catch (err) { return null; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, v); } catch (err) { /* 忽略 */ } };

  function applySkin(skin, theme) {
    const root = document.documentElement;
    root.setAttribute('data-skin', skin);
    if (skin === 'pixel') root.setAttribute('data-pxtheme', theme || 'paper');
    else root.removeAttribute('data-pxtheme');
    syncSkinCards(skin, theme);
  }

  function syncSkinCards(skin, theme) {
    document.querySelectorAll('[data-skin]').forEach((b) => {
      const on = b.dataset.skin === skin && (b.dataset.pxtheme || '') === (theme || '');
      b.classList.toggle('is-on', on);
    });
  }

  const params = new URLSearchParams(location.search);
  const qSkin = params.get('skin');
  const qTheme = params.get('pxtheme');
  let skin = qSkin || readLS(SKIN_KEY) || 'pixel';
  let pxtheme = skin === 'pixel' ? (qTheme || readLS(PXT_KEY) || 'paper') : '';
  if (!SKINS.some(([s2, t2]) => s2 === skin && (t2 || '') === (pxtheme || ''))) { skin = 'pixel'; pxtheme = 'paper'; }
  applySkin(skin, pxtheme);
  if (qSkin) { writeLS(SKIN_KEY, skin); writeLS(PXT_KEY, pxtheme); }

  document.addEventListener('click', (e) => {
    const card = e.target.closest('.skin-card[data-skin]');
    if (!card) return;
    e.preventDefault();
    const nextSkin = card.dataset.skin;
    const nextTheme = card.dataset.pxtheme || (nextSkin === 'pixel' ? 'paper' : '');
    applySkin(nextSkin, nextTheme);
    writeLS(SKIN_KEY, nextSkin);
    writeLS(PXT_KEY, nextTheme);
    window.zxToast && window.zxToast(`已切换外观：${card.querySelector('.skin-name').textContent}`);
  });

  /* ---------- 预览身份（仅原型演示） ---------- */
  const ROLE_KEY = 'zx.role';
  function applyRole(role) {
    document.documentElement.setAttribute('data-role', role);
    window.__zxRole = role;
    document.querySelectorAll('.nav-item[data-pm-only]').forEach((a) => {
      a.style.display = role === 'pm' ? '' : 'none';
    });
    document.querySelectorAll('[data-admin-only]').forEach((b) => {
      b.style.display = role === 'pm' ? '' : 'none';
    });
    document.querySelectorAll('[data-role-btn]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.roleBtn === role);
    });
    const label = { pm: '项目经理', member: '成员', viewer: '只读观察者' }[role] || '项目经理';
    const who = document.querySelector('.sidebar-foot .who span');
    if (who) who.textContent = `${label} · 我的账户`;
    const cur = (location.hash || '').replace('#', '').split('/')[0];
    if (role !== 'pm' && (cur === 'workload' || cur === 'admin')) {
      location.hash = '#dashboard';
      window.zxToast && window.zxToast(cur === 'admin' ? '平台设置仅平台管理员可见，已跳回工作台' : '团队负载仅项目经理可见，已跳回工作台');
    }
  }
  let roleSaved = 'pm';
  try { roleSaved = localStorage.getItem(ROLE_KEY) || 'pm'; } catch (err) { roleSaved = 'pm'; }
  applyRole(roleSaved);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-role-btn]');
    if (!b) return;
    e.preventDefault();
    const role = b.dataset.roleBtn;
    applyRole(role);
    try { localStorage.setItem(ROLE_KEY, role); } catch (err) { /* 忽略 */ }
  });

  /* ---------- 看板 / 时间线：工作包 ↔ 登记事项 视图切换 ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    e.preventDefault();
    const page = btn.closest('.page');
    if (!page) return;
    const view = btn.dataset.view;
    page.querySelectorAll('[data-board-view] [data-view]').forEach((b) => b.classList.toggle('is-on', b === btn));
    const wp = page.querySelector('#board-wp');
    const reg = page.querySelector('#board-reg');
    if (wp) wp.style.display = view === 'wp' ? '' : 'none';
    if (reg) reg.style.display = view === 'reg' ? '' : 'none';
    // 副标题与泳道控件跟随视图
    const sub = page.querySelector('.page-sub');
    if (sub) {
      if (!page.dataset.subWp) page.dataset.subWp = sub.innerHTML;
      sub.innerHTML = view === 'reg'
        ? '29 条登记事项 <span class="dim">·</span> 风险 6 / 漏洞 8 / 需求 9 / 缺陷 6 <span class="dim">·</span> 9 待处理 / 11 进行中 / 2 待验证 / 7 已关闭'
        : page.dataset.subWp;
    }
    const laneLabel = page.querySelector('.page-actions > .tiny.dim');
    const lane = page.querySelector('.page-actions .segmented[title="泳道分组"]');
    if (laneLabel) laneLabel.style.display = view === 'reg' ? 'none' : '';
    if (lane) lane.style.display = view === 'reg' ? 'none' : '';
    const primary = page.querySelector('.page-actions .btn-primary');
    if (primary) {
      if (!primary.dataset.labelWp) primary.dataset.labelWp = primary.innerHTML;
      primary.innerHTML = view === 'reg'
        ? '<svg><use href="#i-plus"/></svg>登记'
        : primary.dataset.labelWp;
    }
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gantt-scope]');
    if (!btn) return;
    e.preventDefault();
    const page = btn.closest('.page');
    if (!page) return;
    page.querySelectorAll('[data-gantt-scope]').forEach((b) => b.classList.toggle('is-on', b === btn));
    const scope = btn.dataset.ganttScope;
    page.dataset.scope = scope;
    // 仅登记事项时隐藏「显示基线 / 显示依赖 / 仅显示阶段」——这三个只对工作包有意义
    const wpOnly = page.querySelectorAll('.toolbar .chip.is-toggle');
    wpOnly.forEach((c) => { c.style.display = scope === 'reg' ? 'none' : ''; });
    // 图例与标题徽标跟随范围
    const legend = page.querySelector('.toolbar .legend');
    if (legend) {
      if (!legend.dataset.wpHtml) legend.dataset.wpHtml = legend.innerHTML;
      legend.innerHTML = scope === 'reg'
        ? '<span><i style="background:var(--c-milestone)"></i>风险（识别 → 应对截止）</span>'
          + '<span><i style="background:var(--c-late)"></i>漏洞（发现 → 整改期限）</span>'
          + '<span><i style="background:var(--c-info)"></i>需求（提出 → 期望上线）</span>'
        : legend.dataset.wpHtml;
    }
    const treeHead = page.querySelector('.tree-head span');
    if (treeHead) {
      if (!treeHead.dataset.wpText) treeHead.dataset.wpText = treeHead.textContent;
      treeHead.textContent = scope === 'reg' ? '登记事项' : treeHead.dataset.wpText;
    }
    const badge = page.querySelector('.page-title .badge.badge-outline');
    if (badge) {
      if (!badge.dataset.wpLabel) badge.dataset.wpLabel = badge.textContent;
      badge.textContent = scope === 'reg' ? '8 条登记事项' : badge.dataset.wpLabel;
    }
  });

  /* ---------- 我的账户抽屉 ---------- */
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-pref-open]');
    if (!trigger) return;
    e.preventDefault();
    const tpl = document.getElementById('tpl-pref');
    const drawer = document.getElementById('zx-drawer');
    if (!tpl || !drawer) return;
    drawer.innerHTML = tpl.innerHTML;
    drawer.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    syncSkinCards(document.documentElement.getAttribute('data-skin') || 'pixel', document.documentElement.getAttribute('data-pxtheme') || '');
    applyNotifyPrefs();
    const role = window.__zxRole || 'pm';
    document.querySelectorAll('[data-role-btn]').forEach((b) => b.classList.toggle('is-on', b.dataset.roleBtn === role));
    const px = document.querySelector('[data-pixel-toggle]');
    if (px) px.classList.toggle('is-on', document.documentElement.getAttribute('data-pixel') === '1');
  });

  // 通知开关 / 账户动作 / 站内跳转
  document.addEventListener('click', (e) => {
    const sw = e.target.closest('.switch[data-toggle]');
    if (sw) { e.preventDefault(); sw.classList.toggle('is-on'); return; }
    const acct = e.target.closest('[data-acct-action]');
    if (acct) {
      e.preventDefault();
      const msg = {
        password: '密码已更新，其他设备已退出登录',
        revoke: '已退出其他设备',
        'revoke-one': '已退出该设备',
        logout: '已退出登录（原型示意）',
      }[acct.dataset.acctAction] || '已完成';
      window.zxToast && window.zxToast(msg);
      return;
    }
    const go = e.target.closest('[data-goto]');
    if (go) { e.preventDefault(); location.hash = '#' + go.dataset.goto; }
  });

  /* ---------- 登记需求/缺陷：统一入口 + 类型切换 ---------- */
  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-reqbug-new]');
    if (openBtn) {
      e.preventDefault();
      const tpl = document.getElementById('zx-drawer');
      if (!tpl) return;
      const html = window.zxRenderReqbugNew ? window.zxRenderReqbugNew() : null;
      if (!html) return;
      tpl.innerHTML = html;
      tpl.classList.add('is-open');
      const ov = document.querySelector('[data-overlay]');
      if (ov) ov.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      if (window.zxTrapFocus) window.zxTrapFocus(tpl);
      return;
    }

    const typeBtn = e.target.closest('[data-rb-type]');
    if (typeBtn) {
      e.preventDefault();
      const isBug = typeBtn.dataset.rbType === '缺陷';
      document.querySelectorAll('[data-rb-type]').forEach((b) => b.classList.toggle('is-on', b === typeBtn));
      const levelLabel = document.getElementById('rb-level-label');
      const level = document.getElementById('rb-level');
      const dateLabel = document.getElementById('rb-date-label');
      const date = document.getElementById('rb-date');
      if (levelLabel) levelLabel.textContent = isBug ? '严重程度' : '优先级';
      if (level) level.innerHTML = isBug
        ? '<option>严重</option><option selected>一般</option><option>轻微</option>'
        : '<option>高</option><option selected>中</option><option>低</option>';
      if (dateLabel) dateLabel.textContent = isBug ? '期望修复日期' : '期望上线日期';
      if (date) date.value = isBug ? '2026-11-05' : '2026-11-20';
      return;
    }

    const submit = e.target.closest('[data-reqbug-submit]');
    if (submit) {
      e.preventDefault();
      const titleField = document.getElementById('rb-title');
      const titleInput = document.getElementById('rb-title-input');
      if (!titleInput.value.trim()) {
        titleField.classList.add('is-invalid');
        titleInput.classList.add('is-invalid');
        titleField.querySelector('.field-err').textContent = '标题不能为空';
        titleInput.focus();
        return;
      }
      const isBug = document.querySelector('[data-rb-type].is-on')?.dataset.rbType === '缺陷';
      const levelVal = document.getElementById('rb-level').value;
      const dateVal = document.getElementById('rb-date').value;
      const tbody = document.querySelector('#page-reqbug tbody');
      const nextId = isBug ? 'BUG-07' : 'REQ-10';
      const row = document.createElement('tr');
      row.dataset.zxKind = 'reqbug';
      row.dataset.zxId = nextId;
      row.innerHTML = `
        <td class="cell-num mono">${nextId}</td>
        <td><div class="strong">${titleInput.value.trim()}</div><div class="tiny dim">待补充模块 · ${document.getElementById('rb-source').value}</div></td>
        <td><span class="badge ${isBug ? 'badge-violet' : 'badge-blue'}">${isBug ? '缺陷' : '需求'}</span></td>
        <td class="sm dim">${document.getElementById('rb-source').value}</td>
        <td><span class="badge ${levelVal === '严重' || levelVal === '高' ? 'badge-red' : levelVal === '一般' || levelVal === '中' ? 'badge-amber' : 'badge-outline'}">${levelVal}</span></td>
        <td><span class="badge badge-gray">${isBug ? '待确认' : '待评估'}</span></td>
        <td class="sm">周维</td>
        <td class="sm mono">V1.2</td>
        <td class="col-num sm dim">${dateVal.slice(5)}</td>`;
      if (tbody) {
        const firstBug = tbody.querySelector('tr[data-zx-id^="BUG-"]');
        tbody.insertBefore(row, firstBug || null);
        // 同步计数：KPI、页脚、类型 chips、导航徽标
        const rows = Array.from(tbody.querySelectorAll('tr'));
        const isReq = (tr) => tr.querySelector('.badge') && /需求/.test(tr.children[2].textContent);
        const reqCount = rows.filter(isReq).length;
        const bugCount = rows.length - reqCount;
        const openBug = rows.filter((tr) => !isReq(tr) && !/已关闭|不予修复/.test(tr.children[5].textContent)).length;
        const kpis = document.querySelectorAll('#page-reqbug .kpi');
        if (kpis[0]) kpis[0].querySelector('.kpi-value b').textContent = reqCount;
        if (kpis[1]) kpis[1].querySelector('.kpi-value b').textContent = openBug;
        const foot = document.querySelector('#page-reqbug .table-foot span');
        if (foot) foot.textContent = `共 ${rows.length} 条 · 需求 ${reqCount} · 缺陷 ${bugCount}`;
        const chips = document.querySelectorAll('#page-reqbug .toolbar .chip');
        if (chips[0]) chips[0].textContent = `全部 ${rows.length}`;
        if (chips[1]) chips[1].textContent = `需求 ${reqCount}`;
        if (chips[2]) chips[2].textContent = `缺陷 ${bugCount}`;
        const nav = document.querySelector('.nav-item[data-nav="reqbug"] .count');
        if (nav) nav.textContent = String(reqCount + openBug);
      }
      if (typeof closeDrawer === 'function') closeDrawer();
      window.zxToast && window.zxToast(`${isBug ? '缺陷' : '需求'} ${nextId} 已登记（待评估）`);
    }
  });



  /* ---------- 保存视图 + 列设置 ---------- */
  const COLS_KEY = 'zx.cols';
  const VIEWS_KEY = 'zx.views';
  const COL_LABEL = { id: '编号', subject: '工作包', type: '类型', status: '状态', prio: '优先级', owner: '负责人', start: '开始', due: '截止', progress: '进度', estimate: '预估' };
  const LOCKED_COLS = ['check', 'subject', 'actions'];

  function ensureCols() {
    document.querySelectorAll('table.data[data-cols="1"]').forEach(() => {});
    document.querySelectorAll('table.data').forEach((table) => {
      if (!table.tHead || table.dataset.colsReady) return;
      const heads = Array.from(table.tHead.rows[0].cells);
      heads.forEach((th, i) => { if (!th.dataset.col) th.dataset.col = `c${i}`; });
      Array.from(table.tBodies).forEach((tb) => {
        Array.from(tb.rows).forEach((tr) => {
          Array.from(tr.cells).forEach((td, i) => { if (heads[i]) td.dataset.col = heads[i].dataset.col; });
        });
      });
      table.dataset.colsReady = '1';
    });
  }

  function readJSON(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (err) { return fallback; }
  }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (err) { /* 忽略 */ } }

  function applyColPrefs() {
    ensureCols();
    const hidden = readJSON(COLS_KEY, []);
    document.querySelectorAll('table.data [data-col]').forEach((cell) => {
      cell.classList.toggle('is-hidden', hidden.includes(cell.dataset.col));
    });
  }

  function openColSettings(anchor) {
    closePop();
    const hidden = readJSON(COLS_KEY, []);
    const keys = Object.keys(COL_LABEL);
    const pop = document.createElement('div');
    pop.className = 'pop';
    pop.dataset.pop = 'cols';
    pop.innerHTML = '<div class="pop-title">显示列</div>' + keys.map((k) => `
      <label class="pop-col"><input type="checkbox" data-col-key="${k}" ${hidden.includes(k) ? '' : 'checked'} ${LOCKED_COLS.includes(k) ? 'disabled' : ''}>${COL_LABEL[k]}${LOCKED_COLS.includes(k) ? ' <span class="tiny dim">（固定）</span>' : ''}</label>
    `).join('') + '<div class="pop-sep"></div><button class="pop-item" data-col-reset>恢复默认</button>';
    document.body.appendChild(pop);
    placePop(pop, anchor);
    pop.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-col-key]');
      if (!cb) return;
      const list = readJSON(COLS_KEY, []);
      const k = cb.dataset.colKey;
      if (cb.checked) list.splice(list.indexOf(k) >>> 0, list.includes(k) ? 1 : 0);
      else if (!list.includes(k)) list.push(k);
      writeJSON(COLS_KEY, list);
      applyColPrefs();
    });
    pop.addEventListener('click', (e) => {
      if (e.target.closest('[data-col-reset]')) { writeJSON(COLS_KEY, []); applyColPrefs(); closePop(); }
    });
  }

  function openViewMenu(anchor) {
    closePop();
    const saved = readJSON(VIEWS_KEY, []);
    const active = readJSON('zx.view', 'all');
    const pop = document.createElement('div');
    pop.className = 'pop';
    pop.dataset.pop = 'views';
    pop.innerHTML = '<div class="pop-title">视图</div>'
      + `<button class="pop-item ${active === 'all' ? 'is-on' : ''}" data-view-apply="all">全部工作包<span class="tick">✓</span></button>`
      + `<button class="pop-item ${active === 'mine' ? 'is-on' : ''}" data-view-apply="mine">我的进行中<span class="tick">✓</span></button>`
      + `<button class="pop-item ${active === 'overdue' ? 'is-on' : ''}" data-view-apply="overdue">逾期与严重<span class="tick">✓</span></button>`
      + (saved.length ? '<div class="pop-sep"></div><div class="pop-title">已保存</div>' + saved.map((v, i) => `<button class="pop-item ${active === 'saved:' + v.name ? 'is-on' : ''}" data-view-saved="${i}">${v.name}<span class="tick">✓</span></button>`).join('') : '')
      + '<div class="pop-sep"></div><button class="pop-item" data-view-save>保存当前筛选为视图…</button>';
    document.body.appendChild(pop);
    placePop(pop, anchor);
  }

  function applyView(kind) {
    const chips = document.querySelectorAll('#page-work-packages .toolbar .chip.is-toggle');
    chips.forEach((c) => c.classList.toggle('is-on', false));
    if (kind === 'all') {
      // 清空筛选
    } else if (kind === 'mine') {
      chips[0] && chips[0].classList.add('is-on');
      chips[1] && chips[1].classList.add('is-on');
    } else if (kind === 'overdue') {
      chips[2] && chips[2].classList.add('is-on');
    }
    writeJSON('zx.view', kind);
    const name = { all: '全部工作包', mine: '我的进行中', overdue: '逾期与严重' }[kind] || kind.replace('saved:', '');
    const el = document.querySelector('[data-view-name]');
    if (el) el.textContent = name;
  }

  document.addEventListener('hashchange', () => { ensureCols(); applyColPrefs(); });
  ensureCols();
  applyColPrefs();

  function placePop(pop, anchor) {
    const r = anchor.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 6)}px`;
    pop.style.left = `${Math.round(Math.min(r.left, window.innerWidth - 260))}px`;
  }
  function closePop() { document.querySelectorAll('[data-pop]').forEach((p) => p.remove()); }

  document.addEventListener('click', (e) => {
    const vm = e.target.closest('[data-view-menu]');
    if (vm) { e.stopPropagation(); openViewMenu(vm); return; }
    const cs = e.target.closest('[data-col-settings]');
    if (cs) { e.stopPropagation(); openColSettings(cs); return; }
    const va = e.target.closest('[data-view-apply]');
    if (va) { applyView(va.dataset.viewApply); closePop(); return; }
    const vs = e.target.closest('[data-view-saved]');
    if (vs) {
      const saved = readJSON(VIEWS_KEY, []);
      const v = saved[Number(vs.dataset.viewSaved)];
      if (v) { applyView('saved:' + v.name); closePop(); window.zxToast && window.zxToast(`已应用视图「${v.name}」`); }
      return;
    }
    const sv = e.target.closest('[data-view-save]');
    if (sv) {
      const name = window.prompt('视图名称', '我的视图') || '';
      if (name.trim()) {
        const saved = readJSON(VIEWS_KEY, []);
        saved.push({ name: name.trim() });
        writeJSON(VIEWS_KEY, saved);
        applyView('saved:' + name.trim());
        window.zxToast && window.zxToast(`已保存视图「${name.trim()}」`);
      }
      closePop();
      return;
    }
    if (!e.target.closest('[data-pop]')) closePop();
  });

  /* ---------- 命令面板（⌘K / Ctrl+K） ---------- */
  let palIndex = 0;
  let palItems = [];
  let palOpen = false;

  function buildPaletteItems(q) {
    const kw = q.trim().toLowerCase();
    const items = [];
    // 页面
    document.querySelectorAll('.nav-item[href]').forEach((a) => {
      const label = a.textContent.trim().replace(/\s+/g, ' ');
      items.push({ group: '页面', icon: 'i-layers', label, meta: a.getAttribute('href'), run: () => { location.hash = a.getAttribute('href'); } });
    });
    // 工作包
    Object.entries((window.ZX && ZX.wps) || {}).forEach(([id, wp]) => {
      items.push({ group: '工作包', icon: 'i-task', label: `${id} ${wp.title}`, meta: wp.status || '', run: () => { location.hash = `#work-packages/wp/${id}`; } });
    });
    // 台账
    Object.entries((window.ZX && ZX.risks) || {}).forEach(([id, r]) => {
      items.push({ group: '台账', icon: 'i-alert', label: `${id} ${r.title}`, meta: '风险', run: () => { location.hash = `#risks/risk/${id}`; } });
    });
    ((window.ZX && ZX.vulns) || []).forEach((v) => {
      items.push({ group: '台账', icon: 'i-vuln', label: `${v.id} ${v.title}`, meta: '漏洞', run: () => { location.hash = `#vulns/vuln/${v.id}`; } });
    });
    ((window.ZX && ZX.reqbugs) || []).forEach((r) => {
      items.push({ group: '台账', icon: 'i-bug', label: `${r.id} ${r.title}`, meta: r.type, run: () => { location.hash = `#reqbug/reqbug/${r.id}`; } });
    });
    // 操作
    const actions = [
      ['新建工作包', 'i-plus', () => { location.hash = '#work-packages'; window.zxToast && window.zxToast('原型：工作包新建抽屉未接入'); }],
      ['登记需求 / 缺陷', 'i-bug', () => { location.hash = '#reqbug'; setTimeout(() => document.querySelector('[data-reqbug-new]') && document.querySelector('[data-reqbug-new]').click(), 120); }],
      ['查看到期提醒', 'i-bell', () => { location.hash = '#reminders'; }],
      ['切换外观', 'i-settings', () => { document.querySelector('[data-pref-open]') && document.querySelector('[data-pref-open]').click(); }],
      ['平台设置', 'i-org', () => { location.hash = '#admin'; }],
    ];
    actions.forEach(([label, icon, run]) => items.push({ group: '操作', icon, label, meta: '执行', run }));
    if (!kw) return items.slice(0, 40);
    const scored = items
      .map((it) => {
        const t = it.label.toLowerCase();
        let s2 = -1;
        if (t.startsWith(kw)) s2 = 0;
        else if (t.includes(kw)) s2 = 1;
        else if (kw.split(/\s+/).every((w) => w && t.includes(w))) s2 = 2;
        return { it, s2 };
      })
      .filter((x) => x.s2 >= 0)
      .sort((a, b) => a.s2 - b.s2);
    return scored.slice(0, 40).map((x) => x.it);
  }

  function renderPalette(q) {
    palItems = buildPaletteItems(q);
    palIndex = 0;
    const list = document.getElementById('pal-list');
    const count = document.getElementById('pal-count');
    if (count) count.textContent = palItems.length;
    if (!list) return;
    if (!palItems.length) { list.innerHTML = '<div class="pal-empty">没有匹配项，换个关键词试试</div>'; return; }
    let html = '';
    let group = '';
    palItems.forEach((it, i) => {
      if (it.group !== group) { group = it.group; html += `<div class="pal-group">${group}</div>`; }
      html += `<div class="pal-item${i === 0 ? ' is-on' : ''}" data-pal-i="${i}">
        <svg class="ic"><use href="#${it.icon}"/></svg>
        <span>${it.label}</span>
        <span class="meta">${it.meta || ''}</span>
      </div>`;
    });
    list.innerHTML = html;
  }

  function openPalette() {
    if (palOpen) return;
    const tpl = document.getElementById('tpl-palette');
    if (!tpl) return;
    const mask = document.createElement('div');
    mask.innerHTML = tpl.innerHTML;
    const node = mask.firstElementChild;
    document.body.appendChild(node);
    palOpen = true;
    renderPalette('');
    const input = document.getElementById('pal-q');
    setTimeout(() => input && input.focus(), 30);
    input.addEventListener('input', () => renderPalette(input.value));
    node.addEventListener('click', (e) => { if (e.target === node) closePalette(); });
    document.addEventListener('keydown', palKeydown);
  }

  function closePalette() {
    const mask = document.querySelector('[data-pal-mask]');
    if (mask) mask.remove();
    palOpen = false;
    document.removeEventListener('keydown', palKeydown);
  }

  function palKeydown(e) {
    if (!palOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      palIndex = (palIndex + dir + palItems.length) % palItems.length;
      document.querySelectorAll('.pal-item').forEach((el, i) => el.classList.toggle('is-on', i === palIndex));
      const on = document.querySelector('.pal-item.is-on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const it = palItems[palIndex];
      if (it) { closePalette(); it.run(); }
    }
  }

  document.addEventListener('click', (e) => {
    const item = e.target.closest('[data-pal-i]');
    if (!item) return;
    const it = palItems[Number(item.dataset.palI)];
    if (it) { closePalette(); it.run(); }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palOpen ? closePalette() : openPalette(); }
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.search input, [data-pal-open]');
    if (trigger) { e.preventDefault(); openPalette(); }
  }, true);




  /* ---------- 导出（字段选择 + 真实 CSV） ---------- */
  const EXPORT_FIELDS = [
    ['id', '编号', true], ['title', '工作包', true], ['type', '类型', true],
    ['status', '状态', true], ['prio', '优先级', true], ['owner', '负责人', true],
    ['start', '开始', true], ['due', '截止', true], ['progress', '进度', true],
    ['estimate', '预估', false],
  ];
  let exportPop = null;

  function collectTable(scope) {
    const rows = Array.from(document.querySelectorAll(`${scope} tbody tr`)).filter((tr) => !tr.querySelector('.is-group') && tr.children.length > 3);
    return rows.map((tr) => {
      const cell = (col) => { const td = tr.querySelector(`td[data-col="${col}"]`); return td ? td.innerText.replace(/\s+/g, ' ').trim() : ''; };
      const get = (col) => {
        if (col === 'id') return cell('id');
        if (col === 'title') return (tr.querySelector('td[data-col="subject"] .strong') || {}).textContent || cell('subject');
        if (col === 'type') return (tr.querySelector('td[data-col="type"] .badge') || {}).textContent || '';
        if (col === 'status') return (tr.querySelector('td[data-col="status"] .badge') || {}).textContent || '';
        if (col === 'prio') return (tr.querySelector('td[data-col="prio"] .badge') || {}).textContent || '';
        if (col === 'owner') return cell('owner');
        if (col === 'start') return cell('start');
        if (col === 'due') return cell('due');
        if (col === 'progress') return cell('progress');
        if (col === 'estimate') return cell('estimate');
        return cell(col);
      };
      const out = {};
      EXPORT_FIELDS.forEach(([k]) => { out[k] = get(k); });
      return out;
    });
  }

  function openExportPop(anchor) {
    closePop();
    const scope = '#page-work-packages';
    const rows = collectTable(scope);
    const pop = document.createElement('div');
    pop.className = 'pop';
    pop.dataset.pop = 'export';
    pop.innerHTML = `<div class="pop-title">导出范围</div>
      <label class="pop-col"><input type="radio" name="exp-range" value="all" checked>全部 ${rows.length} 条</label>
      <label class="pop-col"><input type="radio" name="exp-range" value="filtered">当前筛选结果</label>
      <div class="pop-sep"></div>
      <div class="pop-title">导出字段</div>
      ${EXPORT_FIELDS.map(([k, label, on]) => `<label class="pop-col"><input type="checkbox" data-exp-field="${k}" ${on ? 'checked' : ''}>${label}</label>`).join('')}
      <div class="pop-sep"></div>
      <div class="pop-col" style="justify-content:space-between"><span class="tiny dim">格式</span><span class="mono tiny">CSV · UTF-8</span></div>
      <button class="pop-item" data-exp-run style="justify-content:center;background:var(--brand);color:#fff;font-weight:600;margin-top:4px">导出 CSV</button>`;
    document.body.appendChild(pop);
    exportPop = pop;
    placePop(pop, anchor);
    pop.addEventListener('click', (e) => {
      if (!e.target.closest('[data-exp-run]')) return;
      const fields = Array.from(pop.querySelectorAll('[data-exp-field]:checked')).map((cb) => cb.dataset.expField);
      if (!fields.length) { window.zxToast && window.zxToast('至少选择一个字段'); return; }
      const header = fields.map((f) => (EXPORT_FIELDS.find(([k]) => k === f) || [])[1] || f);
      const lines = [header.join(',')].concat(rows.map((r) => fields.map((f) => `"${String(r[f] || '').replace(/"/g, '""')}"`).join(',')));
      const csv = '\uFEFF' + lines.join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `工作包_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      closePop();
      window.zxToast && window.zxToast(`已导出 ${rows.length} 条 · ${fields.length} 个字段`);
    });
  }

  /* ---------- 导入（模板 + 字段映射 + 校验） ---------- */
  function openImportDrawer() {
    const drawer = document.getElementById('zx-drawer');
    const overlay = document.querySelector('[data-overlay]');
    if (!drawer) return;
    drawer.innerHTML = `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-upload"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong">导入工作包</div>
          <div class="tiny dim">CSV / XLSX · 先下载模板再填写</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row-between mb-2"><span class="sm strong">1 · 下载模板</span><button class="btn btn-ghost btn-sm" data-import-template><svg><use href="#i-download"/></svg>工作包导入模板.csv</button></div>
        <div class="row-between mb-2"><span class="sm strong">2 · 选择文件</span></div>
        <div class="dropzone" data-dropzone>
          <svg><use href="#i-upload"/></svg>
          <div class="sm">把文件拖到这里，或点击选择</div>
          <div class="tiny dim">支持 .csv / .xlsx，单次不超过 2,000 行</div>
        </div>
        <div class="row-between mt-3 mb-2"><span class="sm strong">3 · 字段映射</span><span class="tiny dim">自动匹配 9 / 10 列</span></div>
        <div class="table-card" style="margin:0">
          <table class="data" style="font-size:11px">
            <thead><tr><th>文件列</th><th>系统字段</th><th style="width:70px">状态</th></tr></thead>
            <tbody>
              <tr><td class="mono">主题</td><td>工作包名称</td><td><span class="badge badge-green">已匹配</span></td></tr>
              <tr><td class="mono">类型</td><td>类型（阶段/任务/里程碑）</td><td><span class="badge badge-green">已匹配</span></td></tr>
              <tr><td class="mono">负责人</td><td>负责人</td><td><span class="badge badge-green">已匹配</span></td></tr>
              <tr><td class="mono">开始日期</td><td>开始</td><td><span class="badge badge-green">已匹配</span></td></tr>
              <tr><td class="mono">结束日期</td><td>截止</td><td><span class="badge badge-green">已匹配</span></td></tr>
              <tr><td class="mono">预估工时</td><td>预估</td><td><span class="badge badge-amber">需确认单位</span></td></tr>
              <tr><td class="mono">备注</td><td>—</td><td><span class="badge badge-gray">忽略</span></td></tr>
            </tbody>
          </table>
        </div>
        <div class="row-between mt-3 mb-2"><span class="sm strong">4 · 校验结果</span><span class="tiny dim">共 4 行</span></div>
        <div class="state-error" style="margin-bottom:8px"><svg><use href="#i-alert"/></svg><span>第 3 行：截止日期为空，将按「开始 + 3 天」补齐</span></div>
        <div class="tiny dim">成功 3 行 · 自动修正 1 行 · 失败 0 行</div>
        <div class="row" style="gap:8px;margin-top:16px">
          <button class="btn btn-ghost btn-sm" data-drawer-close>取消</button>
          <button class="btn btn-primary btn-sm" data-import-run>导入 4 行</button>
        </div>
      </div>`;
    drawer.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    if (window.zxReleaseFocus) window.zxReleaseFocus();
    if (window.zxTrapFocus) window.zxTrapFocus(drawer);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-export-btn]')) {
      e.stopImmediatePropagation();
      e.preventDefault();
      openExportPop(e.target.closest('[data-export-btn]'));
      return;
    }
    if (e.target.closest('[data-import-btn]')) {
      e.stopImmediatePropagation();
      e.preventDefault();
      openImportDrawer();
      return;
    }
    if (e.target.closest('[data-import-run]')) {
      e.preventDefault();
      closeDrawer();
      window.zxToast && window.zxToast('已导入 4 行（3 条成功，1 条自动修正）');
      return;
    }
    if (e.target.closest('[data-import-template]')) {
      e.preventDefault();
      const csv = '\uFEFF主题,类型,负责人,开始日期,结束日期,预估工时,状态,优先级,备注\r\n示例：平台部署,任务,陈默,2026-11-02,2026-11-20,120,未开始,高,';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = '工作包导入模板.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1200);
      window.zxToast && window.zxToast('模板已下载');
      return;
    }
    if (e.target.closest('[data-dropzone]')) {
      e.preventDefault();
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = '.csv,.xlsx';
      file.onchange = () => {
        if (file.files && file.files[0]) {
          const zone = document.querySelector('[data-dropzone]');
          if (zone) zone.querySelector('.sm').textContent = `已选择：${file.files[0].name}`;
          window.zxToast && window.zxToast('文件已读取，开始校验');
        }
      };
      file.click();
    }
  });

  /* ---------- 首次引导 ---------- */
  const WELCOME_KEY = 'zx.welcome';
  const ONBOARD_KEY = 'zx.onboardHidden';
  function showWelcome() {
    const tpl = document.getElementById('tpl-welcome');
    if (!tpl) return;
    const holder = document.createElement('div');
    holder.innerHTML = tpl.innerHTML;
    const node = holder.firstElementChild;
    document.body.appendChild(node);
    const close = () => { node.remove(); try { localStorage.setItem(WELCOME_KEY, '1'); } catch (err) { /* 忽略 */ } };
    node.querySelector('[data-welcome-start]').addEventListener('click', () => { close(); location.hash = '#work-packages'; });
    node.querySelector('[data-welcome-skip]').addEventListener('click', close);
    node.addEventListener('click', (e) => { if (e.target === node) close(); });
    setTimeout(() => { const b = node.querySelector('[data-welcome-start]'); if (b) b.focus(); }, 40);
  }
  try { if (!localStorage.getItem(WELCOME_KEY)) setTimeout(showWelcome, 600); } catch (err) { /* 忽略 */ }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-onboard-dismiss]')) {
      const card = document.querySelector('[data-onboard-card]');
      if (card) card.remove();
      try { localStorage.setItem(ONBOARD_KEY, '1'); } catch (err) { /* 忽略 */ }
      window.zxToast && window.zxToast('已隐藏引导清单');
    }
  });
  try { if (localStorage.getItem(ONBOARD_KEY)) { const c = document.querySelector('[data-onboard-card]'); if (c) c.remove(); } } catch (err) { /* 忽略 */ }

  /* ---------- 通知偏好（事件 × 渠道） ---------- */
  const NOTIFY_KEY = 'zx.notify';
  function applyNotifyPrefs() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(NOTIFY_KEY) || '{}'); } catch (err) { saved = {}; }
    document.querySelectorAll('[data-notify]').forEach((cb) => {
      if (typeof saved[cb.dataset.notify] === 'boolean') cb.checked = saved[cb.dataset.notify];
    });
  }
  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-notify]');
    if (!cb) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(NOTIFY_KEY) || '{}'); } catch (err) { saved = {}; }
    saved[cb.dataset.notify] = cb.checked;
    try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(saved)); } catch (err) { /* 忽略 */ }
  });

  /* ---------- 回收站：恢复 / 彻底删除 ---------- */
  document.addEventListener('click', (e) => {
    const restore = e.target.closest('[data-trash-restore]');
    if (restore) {
      const row = restore.closest('[data-trash-row]');
      if (row) row.remove();
      window.zxToast && window.zxToast('已恢复到原位置');
      return;
    }
    const purge = e.target.closest('[data-trash-purge]');
    if (purge) {
      const row = purge.closest('[data-trash-row]');
      confirmModal({
        title: '彻底删除这条记录？',
        text: '彻底删除后无法恢复，相关附件也会一并清除。',
        okLabel: '彻底删除', danger: true,
      }).then((ok) => { if (ok && row) row.remove(); if (ok) window.zxToast && window.zxToast('已彻底删除'); });
    }
  });

  /* ---------- 项目 ⋯ 菜单 + 编辑项目信息（草稿 / 并发） ---------- */
  const DRAFT_PREFIX = 'zx.draft.project.';
  const CONFLICT_PREFIX = 'zx.conflict.';
  let projMenuEl = null;

  function closeProjMenu() {
    if (projMenuEl) { projMenuEl.remove(); projMenuEl = null; }
  }

  function openProjMenu(anchor, pid) {
    closeProjMenu();
    const p = (window.ZX && ZX.projects && ZX.projects[pid]) || { id: pid, name: pid };
    const el = document.createElement('div');
    el.className = 'proj-menu';
    el.innerHTML = `
      <button data-proj-action="edit" data-proj-id="${pid}"><svg><use href="#i-edit"/></svg>编辑项目信息</button>
      <button data-proj-action="archive" data-proj-id="${pid}"><svg><use href="#i-archive"/></svg>归档项目</button>
      <button data-proj-action="export" data-proj-id="${pid}"><svg><use href="#i-download"/></svg>导出项目数据</button>
      <div class="pm-sep"></div>
      <button class="is-danger" data-proj-action="delete" data-proj-id="${pid}"><svg><use href="#i-trash"/></svg>删除项目</button>`;
    document.body.appendChild(el);
    projMenuEl = el;
    const r = anchor.getBoundingClientRect();
    el.style.top = `${Math.round(r.bottom + 6)}px`;
    el.style.left = `${Math.round(Math.min(r.left - 150, window.innerWidth - 230))}px`;
  }

  function esc2(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function openProjectEdit(pid) {
    const p = (window.ZX && ZX.projects && ZX.projects[pid]) || { id: pid, name: pid };
    const drawer = document.getElementById('zx-drawer');
    const overlay = document.querySelector('[data-overlay]');
    if (!drawer) return;
    const draftKey = DRAFT_PREFIX + pid;
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch (err) { draft = null; }
    const val = (k, fallback) => (draft && draft[k] != null ? draft[k] : fallback);
    drawer.innerHTML = `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-edit"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong">编辑项目信息</div>
          <div class="tiny dim mono">${esc2(pid)} · 上次更新 10-30 09:12 · 周维</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="state-error" id="pf-conflict" style="display:none;margin-bottom:12px">
          <svg><use href="#i-alert"/></svg>
          <span>该项目已被「林岚」于 10:32 修改（质保期），你的版本已过期。</span>
          <button class="btn btn-ghost btn-sm" data-pf-overwrite>覆盖保存</button>
        </div>
        <div class="state-error" id="pf-draft" style="display:${draft ? '' : 'none'};margin-bottom:12px">
          <svg><use href="#i-layers"/></svg>
          <span>已恢复上次未保存的修改</span>
          <button class="btn btn-ghost btn-sm" data-pf-cleardraft>放弃草稿</button>
        </div>
        <div class="form-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px">
          <label class="field" id="pf-name" style="grid-column:1/-1"><span class="field-label">项目名称<span class="req">*</span></span><input class="input" id="pf-name-input" value="${esc2(val('name', p.name))}"><span class="field-err"></span></label>
          <label class="field"><span class="field-label">客户</span><input class="input" id="pf-client" value="${esc2(val('client', p.client || '滨江市高新区管委会'))}"></label>
          <label class="field"><span class="field-label">项目经理</span><select class="select" id="pf-pm"><option>周维</option><option>林岚</option><option>苏昊</option></select></label>
          <label class="field"><span class="field-label">计划开始</span><input class="input" id="pf-start" value="${esc2(val('start', p.start || '2026-08-03'))}"></label>
          <label class="field" id="pf-end"><span class="field-label">计划结束<span class="req">*</span></span><input class="input" id="pf-end-input" value="${esc2(val('end', p.end || '2026-12-31'))}"><span class="field-err"></span></label>
          <label class="field"><span class="field-label">质保期（月）</span><input class="input" id="pf-warranty" value="${esc2(val('warranty', '12'))}"></label>
          <label class="field"><span class="field-label">SLA</span><select class="select" id="pf-sla"><option>7×24 四小时响应</option><option>5×8 次日响应</option><option>不适用</option></select></label>
          <label class="field" style="grid-column:1/-1"><span class="field-label">备注</span><textarea class="input" id="pf-note" rows="3" style="resize:vertical">${esc2(val('note', ''))}</textarea></label>
        </div>
        <div class="row" style="gap:8px;margin-top:16px">
          <button class="btn btn-ghost btn-sm" data-drawer-close>取消</button>
          <button class="btn btn-ghost btn-sm" data-pf-simulate>（演示）模拟他人修改</button>
          <button class="btn btn-primary btn-sm" data-save-project="${pid}">保存</button>
        </div>
      </div>`;
    drawer.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    if (window.zxReleaseFocus) window.zxReleaseFocus();
    if (window.zxTrapFocus) window.zxTrapFocus(drawer);

    // 输入即存草稿
    drawer.querySelectorAll('input, textarea, select').forEach((el) => {
      el.addEventListener('input', () => {
        const d = {};
        d.name = drawer.querySelector('#pf-name-input').value;
        d.client = drawer.querySelector('#pf-client').value;
        d.start = drawer.querySelector('#pf-start').value;
        d.end = drawer.querySelector('#pf-end-input').value;
        d.warranty = drawer.querySelector('#pf-warranty').value;
        d.note = drawer.querySelector('#pf-note').value;
        try { localStorage.setItem(draftKey, JSON.stringify(d)); } catch (err) { /* 忽略 */ }
      });
    });
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-project-menu-btn]');
    if (btn) { e.stopPropagation(); openProjMenu(btn, btn.dataset.projectMenuBtn); return; }
    if (!e.target.closest('.proj-menu')) closeProjMenu();

    const item = e.target.closest('[data-proj-action]');
    if (item) {
      e.stopPropagation();
      const pid = item.dataset.projId;
      const action = item.dataset.projAction;
      closeProjMenu();
      if (action === 'edit') { openProjectEdit(pid); return; }
      if (action === 'archive') { window.zxToast && window.zxToast('已归档该项目，可随时恢复'); return; }
      if (action === 'export') { window.zxToast && window.zxToast('正在导出项目数据（CSV + 附件清单）'); return; }
      if (action === 'delete') {
        confirmModal({
          title: `删除项目「${(window.ZX.projects[pid] || {}).name || pid}」？`,
          text: '项目下的工作包、交付物、文档与会议会一并软删除，30 天内可在回收站恢复。',
          okLabel: '确认删除', danger: true,
        }).then((ok) => {
          if (!ok) return;
          const row = document.querySelector(`tr[data-zx-id="${pid}"]`);
          const holder = row ? row.parentNode : null;
          const clone = row ? row.cloneNode(true) : null;
          if (row) row.remove();
          window.zxToast && window.zxToast('已删除，30 天内可在回收站恢复', {
            action: { label: '撤销', run: () => { if (clone && holder) holder.insertBefore(clone, holder.firstChild); } },
          });
        });
      }
      return;
    }

    // 编辑抽屉动作
    if (e.target.closest('[data-pf-simulate]')) {
      const pid = document.querySelector('[data-save-project]').dataset.saveProject;
      try { localStorage.setItem(CONFLICT_PREFIX + pid, '1'); } catch (err) { /* 忽略 */ }
      window.zxToast && window.zxToast('已模拟他人修改，点保存试试');
      return;
    }
    if (e.target.closest('[data-pf-cleardraft]')) {
      const pid = document.querySelector('[data-save-project]').dataset.saveProject;
      try { localStorage.removeItem(DRAFT_PREFIX + pid); } catch (err) { /* 忽略 */ }
      document.getElementById('pf-draft').style.display = 'none';
      window.zxToast && window.zxToast('已放弃草稿');
      return;
    }
    if (e.target.closest('[data-pf-overwrite]')) {
      const save = document.querySelector('[data-save-project]');
      if (save) { try { localStorage.removeItem(CONFLICT_PREFIX + save.dataset.saveProject); } catch (err) { /* 忽略 */ } }
      document.getElementById('pf-conflict').style.display = 'none';
      window.zxToast && window.zxToast('已覆盖保存');
      closeDrawer();
      return;
    }

    const save = e.target.closest('[data-save-project]');
    if (save) {
      e.preventDefault();
      const drawer = document.getElementById('zx-drawer');
      const nameField = drawer.querySelector('#pf-name');
      const nameInput = drawer.querySelector('#pf-name-input');
      const endField = drawer.querySelector('#pf-end');
      const endInput = drawer.querySelector('#pf-end-input');
      let bad = null;
      const setErr = (field, input, msg) => {
        field.classList.toggle('is-invalid', !!msg);
        input.classList.toggle('is-invalid', !!msg);
        const err = field.querySelector('.field-err');
        if (err) err.textContent = msg || '';
        if (msg && !bad) bad = input;
      };
      setErr(nameField, nameInput, nameInput.value.trim() ? '' : '项目名称不能为空');
      const okDate = /^\d{4}-\d{2}-\d{2}$/.test(endInput.value.trim());
      setErr(endField, endInput, okDate ? '' : '日期格式无效，请用 YYYY-MM-DD');
      if (bad) { bad.focus(); return; }
      const pid = save.dataset.saveProject;
      const conflict = (() => { try { return localStorage.getItem(CONFLICT_PREFIX + pid) === '1'; } catch (err) { return false; } })();
      if (conflict) { document.getElementById('pf-conflict').style.display = ''; return; }
      try { localStorage.removeItem(DRAFT_PREFIX + pid); } catch (err) { /* 忽略 */ }
      const p = window.ZX.projects[pid];
      if (p) { p.name = nameInput.value.trim(); p.end = endInput.value.trim(); }
      closeDrawer();
      window.zxToast && window.zxToast('项目信息已保存');
      return;
    }
  });

  /* ---------- 批量操作 + 撤销 ---------- */
  document.addEventListener('click', (e) => {
    const bulk = e.target.closest('.bulk-btn');
    if (!bulk) return;
    const label = bulk.textContent.trim();
    // 接管：避免 drawer.js 的通用「原型示意」提示覆盖
    e.stopImmediatePropagation();
    const rows = Array.from(document.querySelectorAll('#page-work-packages tbody tr')).filter((tr) => tr.querySelector('.row-check.is-checked'));
    if (!rows.length) return;
    // 记录原状态，模拟批量改为「进行中」
    const backups = rows.map((tr) => {
      const badge = tr.querySelector('td[data-col="status"] .badge');
      return { el: badge, html: badge ? badge.outerHTML : '' };
    });
    rows.forEach((tr) => {
      const badge = tr.querySelector('td[data-col="status"] .badge');
      if (badge) { badge.className = 'badge badge-blue'; badge.innerHTML = '<i class="badge-dot" style="background:var(--c-info)"></i>进行中'; }
    });
    window.zxToast && window.zxToast(`已对 ${rows.length} 项执行「${label}」`, {
      action: {
        label: '撤销',
        run: () => {
          backups.forEach(({ el, html }) => { if (el && el.parentNode) el.outerHTML = html; });
          backups.forEach(({ el }) => {});
          window.zxToast && window.zxToast('已撤销');
        },
      },
    });
  });

  /* ---------- 确认弹窗 ---------- */
  function confirmModal(opts) {
    return new Promise((resolve) => {
      const mask = document.createElement('div');
      mask.className = 'modal-mask';
      mask.innerHTML = `
        <div class="modal${opts.danger ? ' is-danger' : ''}" role="dialog" aria-modal="true" aria-labelledby="zx-modal-title">
          <h3 id="zx-modal-title">${opts.title}</h3>
          <p>${opts.text}</p>
          <div class="modal-actions">
            <button class="btn btn-ghost btn-sm" data-modal-cancel>${opts.cancelLabel || '取消'}</button>
            <button class="btn btn-primary btn-sm btn-confirm" data-modal-ok>${opts.okLabel || '确认'}</button>
          </div>
        </div>`;
      document.body.appendChild(mask);
      const done = (v) => { mask.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') done(false); };
      mask.addEventListener('click', (e) => {
        if (e.target === mask || e.target.closest('[data-modal-cancel]')) done(false);
        if (e.target.closest('[data-modal-ok]')) done(true);
      });
      document.addEventListener('keydown', onKey);
      setTimeout(() => mask.querySelector('[data-modal-ok]').focus(), 30);
    });
  }

  /* ---------- 通知面板 ---------- */
  function closeNotify() {
    const p = document.getElementById('zx-notify');
    if (p) p.remove();
  }
  function openNotify(btn) {
    const open = document.getElementById('zx-notify');
    if (open) { closeNotify(); return; }
    const tpl = document.getElementById('tpl-notify');
    if (!tpl) return;
    const panel = document.createElement('div');
    panel.className = 'notify-panel';
    panel.id = 'zx-notify';
    panel.innerHTML = tpl.innerHTML;
    document.body.appendChild(panel);
    const r = btn.getBoundingClientRect();
    panel.style.top = `${Math.round(r.bottom + 8)}px`;
    panel.style.right = `${Math.round(window.innerWidth - r.right - 6)}px`;
    panel.querySelector('[data-notify-read]').addEventListener('click', () => {
      panel.querySelectorAll('.notify-item').forEach((i) => i.classList.add('is-read'));
      const dot = btn.querySelector('.dot');
      if (dot) dot.style.display = 'none';
      window.zxToast && window.zxToast('已全部标为已读');
    });
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-notify-btn]');
    if (btn) { e.preventDefault(); e.stopPropagation(); openNotify(btn); return; }
    if (!e.target.closest('.notify-panel')) closeNotify();
  }, true);

  /* ---------- 项目切换 ---------- */
  document.addEventListener('click', (e) => {
    const item = e.target.closest('[data-project]');
    if (!item) return;
    closeMenus();
    const name = item.dataset.project;
    const cur = ($('.switch-name') || {}).textContent || '';
    if (name === '__all') {
      window.zxToast && window.zxToast('原型示意：跨项目工作台（工作台页）在实现阶段提供');
    } else if (name === cur.trim()) {
      window.zxToast && window.zxToast('已经是当前项目');
    } else {
      window.zxToast && window.zxToast(`原型示意：切换到「${name}」——本版只做了滨江项目的完整演示数据`);
    }
  });

  /* ---------- 甘特：显示/隐藏基线 ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-baseline-toggle]');
    if (!btn) return;
    const page = btn.closest('.page');
    if (page) page.classList.toggle('hide-baseline');
  });

  /* ---------- 标签 / 分段控件 / 筛选 chip ---------- */
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      const group = tab.closest('[data-tabs]');
      if (group) activateTab(group, tab.dataset.tab);
      return;
    }
    const seg = e.target.closest('.segmented button');
    if (seg) {
      $$('button', seg.parentElement).forEach((b) => b.classList.remove('is-on'));
      seg.classList.add('is-on');
      return;
    }
    const chip = e.target.closest('.chip.is-toggle');
    if (chip) chip.classList.toggle('is-on');
  });
})();
