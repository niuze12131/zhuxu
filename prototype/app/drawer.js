/* 筑序原型 · 抽屉交互：工作包 / 风险 / 文档 / 会议 详情，以及占位按钮提示 */
(function () {
  'use strict';

  const ZX = window.ZX;
  if (!ZX) return;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const drawer = $('#zx-drawer');
  const overlay = $('[data-overlay]');
  if (!drawer) return;

  const ICON = { 漏洞: 'i-vuln', 需求: 'i-bug', 缺陷: 'i-bug', 阶段: 'i-phase', 任务: 'i-task', 里程碑: 'i-milestone', 风险: 'i-alert', 问题: 'i-alert', 会议: 'i-mic', 文档: 'i-file', 项目: 'i-briefcase', 维保: 'i-wrench' };
  const STATUS = {
    已完成: ['badge-green', 'var(--c-done-2)'],
    进行中: ['badge-blue', 'var(--c-info)'],
    阻塞: ['badge-amber', 'var(--c-milestone)'],
    未开始: ['badge-gray', 'var(--c-muted)'],
    监控中: ['badge-blue', 'var(--c-info)'],
    已缓解: ['badge-green', 'var(--c-done-2)'],
    处理中: ['badge-amber', 'var(--c-milestone)'],
    待确认: ['badge-gray', 'var(--c-muted)'],
    已归档: ['badge-gray', 'var(--c-muted)'],
    规划中: ['badge-gray', 'var(--c-muted)'],
    已交付: ['badge-green', 'var(--c-done-2)'],
    临期: ['badge-amber', 'var(--c-milestone)'],
    在保: ['badge-green', 'var(--c-done-2)'],
    已过保: ['badge-red', 'var(--c-late-2)'],
    未进入: ['badge-gray', 'var(--c-muted)'],
    暂停: ['badge-amber', 'var(--c-milestone)'],
    处理中: ['badge-blue', 'var(--c-info)'],
    待响应: ['badge-amber', 'var(--c-milestone)'],
    已闭环: ['badge-green', 'var(--c-done-2)'],
    待验收: ['badge-blue', 'var(--c-info)'],
    待提交: ['badge-gray', 'var(--c-muted)'],
    已驳回: ['badge-red', 'var(--c-late-2)'],
    整改中: ['badge-amber', 'var(--c-milestone)'],
    待复测: ['badge-blue', 'var(--c-info)'],
    已关闭: ['badge-green', 'var(--c-done-2)'],
    风险接受: ['badge-gray', 'var(--c-muted)'],
  };
  const PRIO = { 高: 'badge-red', 中: 'badge-amber', 低: 'badge-outline' };
  const LEVEL = { 严重: 'badge-red', 高: 'badge-amber', 中: 'badge-gray' };

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const person = (key) => {
    const p = ZX.people[key] || ZX.people.zhou;
    return `<span class="avatar avatar-sm ${p.cls}">${p.ini}</span>${esc(p.name)}`;
  };

  function wpLink(id) {
    if (!id || id === '—') return '<span class="dim">未关联</span>';
    return `<button class="zx-link" data-zx-open="wp:${id}">${id}</button>`;
  }

  function pageId() {
    const el = document.querySelector('.page.is-active');
    return el ? el.dataset.page : 'dashboard';
  }

  function setHash(kind, id) {
    if (!kind || !id) return;
    history.replaceState(null, '', `#${pageId()}/${kind}/${encodeURIComponent(id)}`);
  }

  function open(html) {
    drawer.innerHTML = html;
    drawer.classList.add('is-open');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    if (overlay) overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    if (window.zxReleaseFocus) window.zxReleaseFocus();
    if (window.zxTrapFocus) window.zxTrapFocus(drawer);
  }

  /* ---------- 工作包 ---------- */
  function wpView(id) {
    const w = ZX.wps[id];
    if (!w) return null;
    const [badgeCls, dot] = STATUS[w.status] || ['badge-gray', 'var(--c-muted)'];
    const est = w.est === '—' ? '—' : w.est;
    return `
      <div class="drawer-head">
        <span class="wp-type-icon"${w.type === '里程碑' ? ' style="color:var(--c-milestone)"' : ''}><svg><use href="#${ICON[w.type]}"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(w.title)}</div>
          <div class="tiny dim mono">${id} · ${w.type} · ${esc(w.phase)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${badgeCls}"><i class="badge-dot" style="background:${dot}"></i>${w.status}</span>
          ${w.overdue ? '<span class="badge badge-red">超期 12 天</span>' : ''}
          ${w.prio !== '—' ? `<span class="badge ${PRIO[w.prio]}">${w.prio}优先级</span>` : ''}
          <span class="tiny dim" style="margin-left:auto">更新于今天 09:12</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>负责人</dt><dd>${person(w.owner)}</dd></div>
          <div class="prop"><dt>所属阶段</dt><dd>${esc(w.phase)}</dd></div>
          <div class="prop"><dt>计划</dt><dd>${w.start} → ${w.end}</dd></div>
          <div class="prop"><dt>预估投入</dt><dd>${w.est === '—' ? '—' : w.est}</dd></div>
          <div class="prop"><dt>完成度</dt><dd><div class="row" style="flex:1;gap:8px"><div class="progress" style="flex:1"><i style="width:${w.done}%"></i></div><span class="pct">${w.done}%</span></div></dd></div>
          <div class="prop"><dt>关注人</dt><dd><span class="avatar-stack"><span class="avatar avatar-sm a-1">周</span><span class="avatar avatar-sm a-2">林</span><span class="avatar avatar-sm a-5">何</span></span></dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc">
          <strong>说明</strong>
          <p style="margin-top:4px">${esc(w.note)}</p>
          <ul>${(w.bullets || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">动态</span><span class="tiny dim">最近 3 条</span></div>
        <div class="feed">
          <div class="feed-item">
            <span class="avatar avatar-sm a-1">周</span>
            <div class="body"><p><b>周维</b> 更新状态 → <b>${w.status}</b></p><div class="time">今天 09:12</div></div>
          </div>
          <div class="feed-item">
            <span class="avatar avatar-sm a-2">林</span>
            <div class="body"><p><b>林岚</b> 上传附件「详细设计（第三版）.pdf」</p><div class="time">昨天 17:40</div></div>
          </div>
          <div class="feed-item">
            <span class="avatar avatar-sm a-3">陈</span>
            <div class="body"><p><b>陈默</b> 登记工时 6 h</p><div class="time">昨天 11:05</div></div>
          </div>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="comment-box">
          <textarea placeholder="写下进展、问题或决定…"></textarea>
          <div class="comment-actions">
            <button class="btn btn-quiet btn-sm"><svg><use href="#i-link"/></svg>附件</button>
            <div class="right"><button class="btn btn-primary btn-sm">评论</button></div>
          </div>
        </div>
      </div>`;
  }

  /* ---------- 风险 / 问题 ---------- */
  function riskView(id) {
    const r = ZX.risks[id];
    if (!r) return null;
    const [badgeCls, dot] = STATUS[r.status] || ['badge-gray', 'var(--c-muted)'];
    const isRisk = r.kind === '风险';
    return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:${isRisk ? '#ac2c22' : 'var(--c-milestone)'}"><svg><use href="#${isRisk ? 'i-alert' : 'i-message'}"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(r.title)}</div>
          <div class="tiny dim mono">${id} · ${r.kind} · 滨江智慧园区平台</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${badgeCls}"><i class="badge-dot" style="background:${dot}"></i>${r.status}</span>
          <span class="badge ${LEVEL[r.level]}">${r.level}</span>
          <span class="tiny dim" style="margin-left:auto">应对截止 ${r.due}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>类型</dt><dd>${r.kind}</dd></div>
          ${isRisk ? `<div class="prop"><dt>概率 × 影响</dt><dd>${r.prob} × ${r.impact}</dd></div>` : `<div class="prop"><dt>影响</dt><dd>${r.impact}</dd></div>`}
          <div class="prop"><dt>负责人</dt><dd>${person(r.owner)}</dd></div>
          <div class="prop"><dt>关联工作包</dt><dd>${wpLink(r.linked)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>描述</strong><p style="margin-top:4px">${esc(r.desc)}</p></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>应对措施</strong><p style="margin-top:4px">${esc(r.mitigation)}</p></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">登记记录</span></div>
        <div class="feed">
          <div class="feed-item">
            <span class="avatar avatar-sm a-1">周</span>
            <div class="body"><p><b>周维</b> 在项目周例会上确认应对方案</p><div class="time">10-28 14:00</div></div>
          </div>
          <div class="feed-item">
            <span class="avatar avatar-sm a-4">苏</span>
            <div class="body"><p><b>苏昊</b> 将状态更新为「${r.status}」</p><div class="time">10-26 16:20</div></div>
          </div>
        </div>
      </div>`;
  }

  /* ---------- 文档 ---------- */
  function docView(id) {
    const d = ZX.docs[id];
    if (!d) return null;
    const history = d.history.length
      ? d.history.map(([v, date, note]) => `
          <div class="stat-line"><span class="k"><b class="mono" style="color:var(--text)">${v}</b> · ${note}</span><span class="v">${date}</span></div>`).join('')
      : '<div class="tiny dim" style="padding:8px 0">这份文件还没有建立版本号，首次替换时自动生成。</div>';
    return `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-file"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(d.name)}</div>
          <div class="tiny dim mono">${esc(d.file)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge badge-outline">${d.kind}</span>
          ${d.version !== '—' ? `<span class="badge badge-blue">${d.version}</span>` : '<span class="badge badge-gray">未建版本</span>'}
          <span class="tiny dim" style="margin-left:auto">${d.size} · ${d.date}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>所属分类</dt><dd>${esc(d.cat)}</dd></div>
          <div class="prop"><dt>上传人</dt><dd>${person(d.owner)}</dd></div>
          <div class="prop"><dt>关联工作包</dt><dd>${d.linked === '—' ? '<span class="dim">未关联</span>' : wpLink(d.linked)}</dd></div>
          <div class="prop"><dt>更新时间</dt><dd>${d.date}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">版本历史</span><span class="tiny dim">${d.history.length || 0} 个版本</span></div>
        <div>${history}</div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>预览</strong>
          <div class="empty" style="padding:28px 16px;border:1px dashed var(--line);border-radius:var(--radius);margin-top:8px">
            <div class="ring"><svg width="16" height="16"><use href="#i-file"/></svg></div>
            <b>${d.kind} 文件预览</b>
            <p>原型阶段不渲染真实文件内容，实现阶段接入 PDF / Office 在线预览。</p>
          </div>
        </div>
        <div class="row mt-3" style="gap:8px">
          <button class="btn btn-ghost btn-sm"><svg><use href="#i-download"/></svg>下载</button>
          <button class="btn btn-ghost btn-sm">替换为新版本</button>
        </div>
      </div>`;
  }

  /* ---------- 会议 ---------- */
  function meetingView(id) {
    const m = ZX.meetings[id];
    if (!m) return null;
    const [badgeCls, dot] = STATUS[m.status] || ['badge-gray', 'var(--c-muted)'];
    return `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-mic"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(m.title)}</div>
          <div class="tiny dim mono">${m.time} · ${m.duration} · ${esc(m.place)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${badgeCls}"><i class="badge-dot" style="background:${dot}"></i>${m.status}</span>
          <span class="tiny dim" style="margin-left:auto">主持 ${ZX.people[m.host].name}</span>
        </div>
        <div class="prop"><dt style="color:var(--text-3);font-size:11.5px">参与人</dt><dd><span class="avatar-stack">${m.people.map((k) => `<span class="avatar avatar-sm ${ZX.people[k].cls}">${ZX.people[k].ini}</span>`).join('')}</span><span class="tiny dim" style="margin-left:6px">${m.people.length} 人</span></dd></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">议程</span><span class="tiny dim">${m.agenda.length} 项</span></div>
        <div class="stack" style="gap:6px">${m.agenda.map((a, i) => `<div class="row" style="gap:8px"><span class="mono dim" style="font-size:10.5px">0${i + 1}</span><span class="sm">${esc(a)}</span></div>`).join('')}</div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">纪要</span><span class="tiny dim">由记录人整理</span></div>
        <div class="desc" style="border-left:2px solid var(--line);padding-left:10px">${esc(m.minutes)}</div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">决议</span><span class="tiny dim">${m.decisions.length} 条</span></div>
        <div class="stack" style="gap:8px">${m.decisions.map((d, i) => `<div class="row" style="gap:8px;align-items:flex-start"><span class="mono dim" style="font-size:10.5px;margin-top:2px">0${i + 1}</span><span class="sm">${esc(d)}</span></div>`).join('')}</div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between"><span class="sm strong">附件</span><span class="tiny dim">${m.files} 个</span></div>
        <div class="mt-2 row" style="gap:8px">
          <button class="btn btn-ghost btn-sm"><svg><use href="#i-file"/></svg>查看全部附件</button>
          <button class="btn btn-ghost btn-sm">导出纪要</button>
        </div>
      </div>`;
  }


  /* ---------- 成员 ---------- */
  function memberView(key) {
    const p = ZX.people[key];
    if (!p) return null;
    const ex = MEMBER_EXTRA[p.name] || { mail: '—', joined: '—', week: '—', wps: 0, last: '—' };
    const mine = Object.keys(ZX.wps).filter((id) => ZX.wps[id].owner === key);
    return `
      <div class="drawer-head">
        <span class="avatar ${p.cls}">${p.ini}</span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(p.name)}</div>
          <div class="tiny dim">${esc(p.role)} · 滨江智慧园区平台</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <dl class="prop-list">
          <div class="prop"><dt>项目角色</dt><dd>${esc(p.role)}</dd></div>
          <div class="prop"><dt>邮箱</dt><dd class="mono">${esc(ex.mail)}</dd></div>
          <div class="prop"><dt>加入时间</dt><dd>${ex.joined}</dd></div>
          <div class="prop"><dt>本周登记</dt><dd>${ex.week}</dd></div>
          <div class="prop"><dt>负责工作包</dt><dd>${mine.length || ex.wps} 个</dd></div>
          <div class="prop"><dt>最近活动</dt><dd class="sm muted">${esc(ex.last)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">负责的工作包</span><span class="tiny dim">${mine.length} 个</span></div>
        <div class="stack" style="gap:6px">
          ${mine.slice(0, 6).map((id) => {
            const w = ZX.wps[id];
            const [cls, dot] = STATUS[w.status] || ['badge-gray', 'var(--c-muted)'];
            return `<div class="row" style="gap:8px;justify-content:space-between;cursor:pointer" data-zx-open="wp:${id}">
              <span class="sm ellipsis">${esc(w.title)}</span>
              <span class="badge ${cls}"><i class="badge-dot" style="background:${dot}"></i>${w.status}</span>
            </div>`;
          }).join('')}
          ${mine.length ? '' : '<div class="tiny dim">该成员暂未负责工作包</div>'}
        </div>
      </div>`;
  }


  /* ---------- 项目（组合行） ---------- */
  function projectView(code) {
    const p = ZX.projects[code];
    if (!p) return null;
    const [scls, sdot] = STATUS[p.status] || ['badge-gray', 'var(--c-muted)'];
    const hcls = p.health === '有风险' ? 'health-warn' : p.health === '严重' ? 'health-bad' : 'health-ok';
    const w = ZX.warranty[code];
    return `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-briefcase"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(p.name)}</div>
          <div class="tiny dim mono">${code} · ${esc(p.client)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${scls}"><i class="badge-dot" style="background:${sdot}"></i>${p.status}</span>
          ${p.health !== '—' ? `<span class="health ${hcls}">${p.health}</span>` : ''}
          <span class="tiny dim" style="margin-left:auto">${p.start} → ${p.end}</span>
        </div>
        <div class="row mb-3" style="gap:8px">
          <div class="progress" style="flex:1"><i style="width:${p.progress}%"></i></div>
          <span class="pct">${p.progress}%</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>客户</dt><dd>${esc(p.client)}</dd></div>
          <div class="prop"><dt>项目经理</dt><dd>${person(p.owner)}</dd></div>
          <div class="prop"><dt>工时</dt><dd>${p.hours}</dd></div>
          <div class="prop"><dt>逾期工作包</dt><dd>${p.overdue ? `<b style="color:var(--red)">${p.overdue} 项</b>` : '<span class="dim">无</span>'}</dd></div>
          <div class="prop"><dt>风险与问题</dt><dd>${p.risks} 条</dd></div>
          <div class="prop"><dt>质保</dt><dd>${w ? `<span class="badge ${(STATUS[w.status] || ['badge-gray'])[0]}">${w.status}</span> ${w.status === '未进入' ? '' : '至 ' + w.end}` : '<span class="dim">未登记</span>'}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>当前情况</strong><p style="margin-top:4px">${esc(p.note)}</p></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${code === 'PRJ-2026-011' ? '<a class="btn btn-ghost btn-sm" href="#overview">进入项目</a>' : ''}
          ${w ? `<button class="btn btn-ghost btn-sm" data-zx-open="warranty:${code}">查看质保</button>` : ''}
          <button class="btn btn-quiet btn-sm">导出项目周报</button>
        </div>
      </div>`;
  }

  /* ---------- 维保（质保台账行） ---------- */
  function warrantyView(code) {
    const w = ZX.warranty[code];
    if (!w) return null;
    const [scls, sdot] = STATUS[w.status] || ['badge-gray', 'var(--c-muted)'];
    const remain = w.days === null ? '—' : w.days > 0 ? `${w.days} 天` : `已过保 ${Math.abs(w.days)} 天`;
    const ts = ZX.tickets.filter((t) => t.code === code);
    return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:var(--brand)"><svg><use href="#i-wrench"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(w.project)}</div>
          <div class="tiny dim mono">${code} · ${esc(w.contract)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${scls}"><i class="badge-dot" style="background:${sdot}"></i>${w.status}</span>
          <span class="tiny dim" style="margin-left:auto">剩余 ${remain}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>客户</dt><dd>${esc(w.client)}</dd></div>
          <div class="prop"><dt>质保期</dt><dd>${w.start} → ${w.end}</dd></div>
          <div class="prop"><dt>剩余天数</dt><dd>${remain}</dd></div>
          <div class="prop"><dt>维保负责人</dt><dd>${person(w.owner)}</dd></div>
          <div class="prop"><dt>SLA</dt><dd>${esc(w.sla)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>质保范围</strong><ul>${(w.scope || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">最近工单</span><span class="tiny dim">${w.tickets} 条</span></div>
        ${ts.length ? `<div class="feed">${ts.map((t) => `
          <div class="feed-item">
            <span class="avatar avatar-sm ${(ZX.people[t.handler] || ZX.people.zhou).cls}">${(ZX.people[t.handler] || ZX.people.zhou).ini}</span>
            <div class="body"><p><b>${esc(t.issue)}</b></p><div class="time">${t.time} · 响应 ${t.resp} · ${t.status}</div></div>
          </div>`).join('')}</div>`
        : '<div class="tiny dim" style="padding:8px 0">还没有维保工单。</div>'}
        <div class="divider" style="margin:14px 0"></div>
        <div class="row" style="gap:8px">
          <button class="btn btn-ghost btn-sm">登记工单</button>
          <button class="btn btn-primary btn-sm">${w.status === '已过保' ? '发起续保' : '提交续保评估'}</button>
        </div>
      </div>`;
  }


  /* ---------- 交付物 ---------- */
  function deliverableView(id) {
    const d = ZX.deliverables[id];
    if (!d) return null;
    const w = ZX.wps[d.wp];
    const [scls, sdot] = STATUS[d.status] || ['badge-gray', 'var(--c-muted)'];
    const accepted = d.status === '已验收';
    const isFinal = d.kind === '验收';
    const warranty = isFinal
      ? `<div class="zx-done-block">
           <div class="row" style="gap:6px;margin-bottom:6px"><svg width="14" height="14" style="color:var(--brand)"><use href="#i-check"/></svg><span class="sm strong">已进入维保流程</span></div>
           <div class="stat-line"><span class="k">质保起算</span><span class="v">${d.acceptedAt}</span></div>
           <div class="stat-line"><span class="k">质保到期</span><span class="v">2027-12-25</span></div>
           <div class="stat-line"><span class="k">维保台账</span><span class="v"><a class="zx-link" href="#warranty">已新增一条记录</a></span></div>
         </div>`
      : '';

    if (accepted) {
      return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:var(--brand)"><svg><use href="#i-award"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(d.title)}</div>
          <div class="tiny dim mono">${id} · ${d.kind} · ${esc(d.phase)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge badge-green"><i class="badge-dot" style="background:var(--c-done-2)"></i>已验收</span>
          <span class="badge badge-outline">${d.kind}</span>
          <span class="tiny dim" style="margin-left:auto">应交付 ${d.due}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>关联工作包</dt><dd>${wpLink(d.wp)}</dd></div>
          <div class="prop"><dt>负责人</dt><dd>${person(d.owner)}</dd></div>
          <div class="prop"><dt>验收人（线下）</dt><dd>${esc(d.acceptedBy)}</dd></div>
          <div class="prop"><dt>验收日期</dt><dd>${d.acceptedAt}</dd></div>
          <div class="prop"><dt>验收结论</dt><dd><span class="badge badge-green">${d.result}</span></dd></div>
          <div class="prop"><dt>录入人</dt><dd>${person('zhou')}<span class="tiny dim" style="margin-left:4px">代录甲方签字件</span></dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc"><strong>说明</strong><p style="margin-top:4px">${esc(d.note)}</p></div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">验收单</span><span class="tiny dim">已录入 · 不可撤回</span></div>
        <div class="attach" style="cursor:default">
          <span class="ico"><svg><use href="#i-file"/></svg></span>
          <div class="meta"><b>${esc(d.title)}-验收单.pdf</b><span>${d.acceptedAt} 录入 · 代办人 ${person('zhou')} · 结论 ${d.result}</span></div>
          <svg width="14" height="14" style="color:var(--text-3)"><use href="#i-download"/></svg>
        </div>
        ${warranty}
        <div class="row mt-3" style="gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm">下载验收单</button>
          ${w ? `<button class="btn btn-ghost btn-sm" data-zx-open="wp:${d.wp}">查看工作包</button>` : ''}
        </div>
      </div>`;
    }

    return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:var(--brand)"><svg><use href="#i-award"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(d.title)}</div>
          <div class="tiny dim mono">${id} · ${d.kind} · ${esc(d.phase)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${scls}"><i class="badge-dot" style="background:${sdot}"></i>${d.status}</span>
          <span class="badge badge-outline">${d.kind}</span>
          <span class="tiny dim" style="margin-left:auto">应交付 ${d.due}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>关联工作包</dt><dd>${wpLink(d.wp)}</dd></div>
          <div class="prop"><dt>负责人</dt><dd>${person(d.owner)}</dd></div>
          <div class="prop"><dt>说明</dt><dd class="sm muted">${esc(d.note)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">录入验收结果</span><span class="tiny dim">甲方线下验收，由我方代录</span></div>
        <div class="zx-form">
          <div class="field mb-3">
            <label>验收结论</label>
            <select class="select" data-acc-result>
              <option value="通过">通过</option>
              <option value="有条件通过">有条件通过（附遗留问题）</option>
              <option value="不通过">不通过（退回负责人）</option>
            </select>
          </div>
          <div class="field mb-3">
            <label>验收日期</label>
            <input class="input" type="date" value="2026-10-30" data-acc-date>
          </div>
          <div class="field mb-3">
            <label>备注 / 遗留问题</label>
            <input class="input" type="text" placeholder="如：遗留能耗侧点位待 11-05 确认" data-acc-note>
          </div>
          <div class="row" style="gap:8px">
            <button class="btn btn-ghost btn-sm">上传签字件</button>
            <button class="btn btn-primary btn-sm" style="margin-left:auto" data-zx-accept="${id}">确认验收</button>
          </div>
          <div class="tiny dim mt-2">确认后：交付物变「已验收」；若为竣工验收单，同时写入质保起止并进入维保台账。</div>
        </div>
      </div>`;
  }


  /* ---------- 漏洞 ---------- */
  function vulnView(id) {
    const v = (ZX.vulns || []).find((x) => x.id === id);
    if (!v) return null;
    const [badgeCls, dot] = STATUS[v.status] || ['badge-gray', 'var(--c-muted)'];
    const levelCls = v.level === '严重' ? 'badge-red' : v.level === '高' ? 'badge-amber' : v.level === '中' ? 'badge-gray' : 'badge-outline';
    return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:${v.level === '严重' ? 'var(--red)' : v.level === '高' ? 'var(--amber)' : 'var(--text-3)'}"><svg><use href="#i-vuln"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(v.title)}</div>
          <div class="tiny dim mono">${v.id} · ${esc(v.asset)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${levelCls}">${v.level}</span>
          <span class="badge ${badgeCls}"><i class="badge-dot" style="background:${dot}"></i>${v.status}</span>
          <span class="badge badge-gray">${esc(v.type)}</span>
          ${v.overdue ? `<span class="badge badge-red">${esc(v.remain)}</span>` : `<span class="tiny dim">${esc(v.remain)}</span>`}
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>来源</dt><dd>${esc(v.source)}</dd></div>
          <div class="prop"><dt>影响资产</dt><dd class="mono">${esc(v.asset)}</dd></div>
          <div class="prop"><dt>CVSS</dt><dd class="mono">${esc(v.cvss)}</dd></div>
          <div class="prop"><dt>责任人</dt><dd>${person(v.owner)}</dd></div>
          <div class="prop"><dt>发现日期</dt><dd>${esc(v.found)}</dd></div>
          <div class="prop"><dt>整改期限</dt><dd>${esc(v.due)} <span class="tiny dim">· ${esc(v.remain)}</span></dd></div>
          <div class="prop"><dt>复测结论</dt><dd>${esc(v.retest)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc">
          <strong>漏洞说明</strong>
          <p style="margin-top:4px">${esc(v.desc)}</p>
          <strong style="display:block;margin-top:10px">整改方案</strong>
          <p style="margin-top:4px">${esc(v.plan)}</p>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">整改记录</span><span class="tiny dim">${v.fixLog.length} 条</span></div>
        <div class="feed">
          ${v.fixLog.map((f) => {
            const p = ZX.people[f.who] || ZX.people.zhou;
            return `<div class="feed-item">
              <span class="avatar avatar-sm ${p.cls}">${p.ini}</span>
              <div class="body"><p><b>${esc(p.name)}</b> ${esc(f.text)}</p><div class="time">${esc(f.time)}</div></div>
            </div>`;
          }).join('')}
        </div>
        <div class="row mt-3" style="gap:8px;flex-wrap:wrap">
          ${v.status === '已关闭' ? '<span class="tiny dim">已归档到等保整改材料</span>' : `
            <button class="btn btn-ghost btn-sm">提交整改说明</button>
            <button class="btn btn-ghost btn-sm">登记复测结果</button>
            <button class="btn btn-primary btn-sm">${v.status === '待复测' ? '复测通过并关闭' : '标记已关闭'}</button>`}
        </div>
      </div>`;
  }


  /* ---------- 需求 / 缺陷 ---------- */
  function reqbugView(id) {
    const r = (ZX.reqbugs || []).find((x) => x.id === id);
    if (!r) return null;
    const isBug = r.type === '缺陷';
    const [badgeCls, dot] = STATUS[r.status] || ['badge-gray', 'var(--c-muted)'];
    const level = isBug ? r.level : r.prio;
    const levelCls = level === '严重' || level === '高' ? 'badge-red'
      : level === '一般' || level === '中' ? 'badge-amber'
      : 'badge-outline';
    return `
      <div class="drawer-head">
        <span class="wp-type-icon" style="color:${isBug ? 'var(--red)' : 'var(--c-info)'}"><svg><use href="#i-bug"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong ellipsis">${esc(r.title)}</div>
          <div class="tiny dim mono">${r.id} · ${esc(r.module)}</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="row mb-3" style="flex-wrap:wrap">
          <span class="badge ${isBug ? 'badge-violet' : 'badge-blue'}">${r.type}</span>
          <span class="badge ${levelCls}">${level}</span>
          <span class="badge ${badgeCls}"><i class="badge-dot" style="background:${dot}"></i>${r.status}</span>
          <span class="tiny dim" style="margin-left:auto">来源：${esc(r.source)}</span>
        </div>
        <dl class="prop-list">
          <div class="prop"><dt>业务模块</dt><dd>${esc(r.module)}</dd></div>
          <div class="prop"><dt>提出 / 发现来源</dt><dd>${esc(r.source)}</dd></div>
          <div class="prop"><dt>负责人</dt><dd>${person(r.owner)}</dd></div>
          <div class="prop"><dt>${isBug ? '计划修复版本' : '计划版本'}</dt><dd class="mono">${esc(r.version)}</dd></div>
          <div class="prop"><dt>${isBug ? '期望修复日期' : '期望上线日期'}</dt><dd>${esc(r.date)}</dd></div>
        </dl>
        <div class="divider" style="margin:14px 0"></div>
        <div class="desc">
          <strong>${isBug ? '缺陷描述' : '需求描述'}</strong>
          <p style="margin-top:4px">${esc(r.desc)}</p>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="row-between mb-2"><span class="sm strong">处理记录</span><span class="tiny dim">${r.log.length} 条</span></div>
        <div class="feed">
          ${r.log.map((f) => {
            const p = ZX.people[f.who] || ZX.people.zhou;
            return `<div class="feed-item">
              <span class="avatar avatar-sm ${p.cls}">${p.ini}</span>
              <div class="body"><p><b>${esc(p.name)}</b> ${esc(f.text)}</p><div class="time">${esc(f.time)}</div></div>
            </div>`;
          }).join('')}
        </div>
        <div class="row mt-3" style="gap:8px;flex-wrap:wrap">
          ${r.status === '已上线' || r.status === '已关闭' || r.status === '已拒绝'
            ? '<span class="tiny dim">该记录已关闭，如需变更请新开一条</span>'
            : `<button class="btn btn-ghost btn-sm">${isBug ? '转派' : '调整优先级'}</button>
               <button class="btn btn-ghost btn-sm">${isBug ? '记录修复说明' : '更新评估结论'}</button>
               <button class="btn btn-primary btn-sm">${isBug ? '标记已修复' : '标记已上线'}</button>`}
        </div>
      </div>`;
  }


  /* ---------- 登记需求 / 缺陷（统一入口，类型在表单里选） ---------- */
  function reqbugNewView() {
    return `
      <div class="drawer-head">
        <span class="wp-type-icon"><svg><use href="#i-plus"/></svg></span>
        <div style="flex:1;min-width:0">
          <div class="strong">登记</div>
          <div class="tiny dim">先选类型，表单字段随类型变化</div>
        </div>
        <button class="icon-btn" data-drawer-close title="关闭"><svg><use href="#i-close"/></svg></button>
      </div>
      <div class="drawer-body">
        <div class="segmented" style="display:flex;width:100%;margin-bottom:14px" id="rb-type">
          <button class="is-on" style="flex:1" data-rb-type="需求">需求</button>
          <button style="flex:1" data-rb-type="缺陷">缺陷</button>
        </div>
        <div class="form-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px">
          <label class="field" style="grid-column:1/-1" id="rb-title">
            <span class="field-label">标题<span class="req">*</span></span>
            <input class="input" id="rb-title-input" placeholder="一句话说清要什么 / 哪里坏了">
            <span class="field-err"></span>
          </label>
          <label class="field"><span class="field-label">业务模块</span>
            <select class="select"><option>能耗监测</option><option>通行管理</option><option>工单系统</option><option>安防监控</option><option>平台能力</option></select>
          </label>
          <label class="field"><span class="field-label">来源</span>
            <select class="select" id="rb-source"><option>甲方</option><option>内部</option><option>验收</option><option>测试</option><option>现场</option></select>
          </label>
          <label class="field"><span class="field-label" id="rb-level-label">优先级</span>
            <select class="select" id="rb-level"><option>高</option><option selected>中</option><option>低</option></select>
          </label>
          <label class="field"><span class="field-label" id="rb-date-label">期望上线日期</span>
            <input class="input" id="rb-date" value="2026-11-20">
          </label>
          <label class="field"><span class="field-label">负责人</span>
            <select class="select"><option>周维</option><option>林岚</option><option>陈默</option><option>苏昊</option><option>何静</option></select>
          </label>
          <label class="field"><span class="field-label">计划版本</span>
            <select class="select"><option>V1.2</option><option>V1.3</option><option>待排期</option></select>
          </label>
          <label class="field" style="grid-column:1/-1"><span class="field-label">描述</span>
            <textarea class="input" rows="3" style="resize:vertical" placeholder="背景、复现步骤或验收标准"></textarea>
          </label>
        </div>
        <div class="tiny dim" style="margin-top:12px;line-height:1.7">登记后状态为「待评估」（需求）或「待确认」（缺陷），由项目经理评估后排入版本。</div>
        <div class="row" style="gap:8px;margin-top:16px">
          <button class="btn btn-ghost btn-sm" data-drawer-close>取消</button>
          <button class="btn btn-primary btn-sm" data-reqbug-submit>提交登记</button>
        </div>
      </div>`;
  }

  const RENDER = { wp: wpView, risk: riskView, doc: docView, meeting: meetingView, member: memberView, project: projectView, warranty: warrantyView, deliverable: deliverableView, vuln: vulnView, reqbug: reqbugView, reqbugNew: reqbugNewView };

  /* ---------- 识别页面里可点开的对象 ---------- */
  const MEMBER_EXTRA = {
    周维: { mail: 'zhou.wei@zhuxu.cn', joined: '2026-08-01', week: '10 h', wps: 6, last: '10-30 09:12 更新 WP-0113 状态' },
    林岚: { mail: 'lin.lan@zhuxu.cn', joined: '2026-08-03', week: '25 h', wps: 5, last: '10-29 17:40 上传设计文档' },
    陈默: { mail: 'chen.mo@zhuxu.cn', joined: '2026-08-18', week: '28 h', wps: 4, last: '10-29 11:05 登记工时 6 h' },
    苏昊: { mail: 'su.hao@zhuxu.cn', joined: '2026-09-02', week: '9 h', wps: 3, last: '10-28 16:40 关闭 WP-0122' },
    何静: { mail: 'he.jing@zhuxu.cn', joined: '2026-09-10', week: '12 h', wps: 3, last: '10-22 14:20 上传验收计划' },
    赵一鸣: { mail: 'zhao.ym@partner.cn', joined: '2026-09-20', week: '—', wps: 2, last: '10-27 10:02 在 WP-0112 评论' },
    王珂: { mail: 'wang.ke@gaoxin.gov.cn', joined: '2026-08-05', week: '—', wps: 4, last: '10-30 09:30 参加方案冻结评审会' },
  };

  function personByName(name) {
    for (const k in ZX.people) if (ZX.people[k].name === name) return k;
    return null;
  }

  function resolve(el) {
    // ① 明确的编号元素（工作包 / 风险 / 问题）
    const ids = el.querySelectorAll('.wp-id, .bcard-id, .cell-num, .mono');
    for (const n of ids) {
      const t = (n.textContent || '').trim();
      let m = t.match(/^(WP-\d{4})\b/);
      if (m && ZX.wps[m[1]]) return { kind: 'wp', id: m[1] };
      m = t.match(/^(R-\d{2}|I-\d{2})\b/);
      if (m && ZX.risks[m[1]]) return { kind: 'risk', id: m[1] };
    }
    // ② 甘特行：条形/里程碑的 title 里带编号
    const titled = el.querySelector('[title^="WP-"]');
    if (titled) {
      const m = (titled.getAttribute('title') || '').match(/WP-\d{4}/);
      if (m && ZX.wps[m[0]]) return { kind: 'wp', id: m[0] };
    }
    // ③ 里程碑/时间轴条目：标题行里直接写编号
    if (el.matches('.tl-item')) {
      const m = (el.textContent || '').match(/WP-\d{4}/);
      if (m && ZX.wps[m[0]]) return { kind: 'wp', id: m[0] };
    }
    // ④ 按页面限定：文档 / 会议 / 成员
    const page = el.closest('.page');
    const pid = page ? page.id : '';
    const text = (el.textContent || '').replace(/\s+/g, ' ');
    if (pid === 'page-docs' && el.matches('tr')) {
      for (const k in ZX.docs) if (text.includes(ZX.docs[k].name)) return { kind: 'doc', id: k };
    }
    if (el.matches('.attach')) {
      for (const k in ZX.docs) if (text.includes(ZX.docs[k].name)) return { kind: 'doc', id: k };
    }
    if (pid === 'page-meetings' && el.matches('.mt-card, article')) {
      for (const k in ZX.meetings) if (text.includes(ZX.meetings[k].title)) return { kind: 'meeting', id: k };
    }
    if ((pid === 'page-members' || pid === 'page-time' || pid === 'page-workload') && el.matches('tr, .wl-who')) {
      const nameEl = el.querySelector('.ts-name, .who-t b, .strong, b');
      const name = nameEl ? (nameEl.textContent || '').trim() : '';
      const key = personByName(name);
      if (key) return { kind: 'member', id: key };
    }
    return null;
  }

  function containerOf(node) {
    let n = node;
    while (n && n !== document.body) {
      if (n.nodeType === 1 && n.matches && n.matches(CONTAINERS)) return n;
      n = n.parentElement;
    }
    return null;
  }

  const CONTAINERS = 'tr, .bcard, .g-row, .tl-item, .attach, .mt-card, .wl-who, .rem-row, .due-item, article';

  function markClickable(root) {
    $$(CONTAINERS, root).forEach((el) => {
      if (el.classList.contains('group-row')) return;
      if (el.closest('.drawer') || el.closest('.toolbar') || el.closest('.tabs')) return;
      if (el.dataset.zxKind && el.dataset.zxId) {
        el.classList.add('is-clickable');
        return;
      }
      const hit = resolve(el);
      if (hit) {
        el.classList.add('is-clickable');
        if (!el.dataset.zxKind) {
          el.dataset.zxKind = hit.kind;
          el.dataset.zxId = hit.id;
        }
      }
    });
  }

  markClickable(document);

  /* 页面切换后重新标记（懒一点：轮询 DOM 变化） */
  let scheduled = false;
  const mo = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      markClickable(document);
    }, 60);
  });
  mo.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] });

  /* ---------- 深链：#work-packages/wp/WP-0112 ---------- */
  function routeDrawer() {
    const raw = (location.hash || '').replace('#', '').replace(/^page-/, '');
    const parts = raw.split('/');
    const kind = parts[1];
    const val = parts[2] ? decodeURIComponent(parts[2]) : '';
    const kindMap = { wp: wpView, risk: riskView, doc: docView, meeting: meetingView, member: memberView, project: projectView, warranty: warrantyView, deliverable: deliverableView, vuln: vulnView, reqbug: reqbugView, reqbugNew: reqbugNewView };
    if (kind && kindMap[kind] && val) {
      const html = kindMap[kind](val);
      if (html) open(html);
    }
  }
  function resetHash() {
    if ((location.hash || '').indexOf('/') > -1) {
      history.replaceState(null, '', '#' + pageId());
    }
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-drawer-close]') || e.target === overlay) setTimeout(resetHash, 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setTimeout(resetHash, 0);
  });
  window.addEventListener('hashchange', routeDrawer);
  setTimeout(routeDrawer, 60);

  /* ---------- 抽屉内跳转（关联工作包等） ---------- */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-zx-open]');
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    const [kind, id] = (link.dataset.zxOpen || '').split(':');
    const html = RENDER[kind] && RENDER[kind](id);
    if (html) {
      setHash(kind, id);
      open(html);
    }
  }, true);

  /* ---------- 录入验收结果 ---------- */
  function patchRow(id, status, who, date) {
    const row = document.querySelector(`[data-zx-kind="deliverable"][data-zx-id="${id}"]`);
    if (!row) return;
    const cells = row.querySelectorAll('td');
    if (cells[5]) cells[5].innerHTML = '<span class="badge badge-green"><i class="badge-dot" style="background:var(--c-done-2)"></i>' + status + '</span>';
    if (cells[6]) cells[6].innerHTML = '<span class="sm">' + who + ' <span class="dim">· ' + date + '</span></span>';
  }

  function bumpKpi(patch) {
    const set = (k, v) => {
      const el = document.querySelector(`#page-deliverables [data-kpi="${k}"]`);
      if (el) el.textContent = v;
    };
    set('accepted', patch.accepted);
    set('pending', patch.pending);
    set('todo', patch.todo);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-zx-accept]');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.zxAccept;
    const d = ZX.deliverables[id];
    if (!d) return;
    const body = btn.closest('.drawer-body');
    const result = (body.querySelector('[data-acc-result]') || {}).value || '通过';
    const date = (body.querySelector('[data-acc-date]') || {}).value || '2026-10-30';
    const note = (body.querySelector('[data-acc-note]') || {}).value || '';

    if (result === '不通过') {
      d.status = '待提交';
      d.acceptedAt = '—';
      d.result = '不通过';
      patchRow(id, '待提交', '', '—');
      open(deliverableView(id));
      window.zxToast && window.zxToast('已记录不通过，交付物退回负责人重新提交');
      return;
    }

    d.status = '已验收';
    d.acceptedBy = '王珂';
    d.acceptedAt = date;
    d.result = result;
    if (note) d.note = note;
    patchRow(id, '已验收', '周维', date);
    const list = Object.values(ZX.deliverables);
    bumpKpi({
      accepted: list.filter((x) => x.status === '已验收').length,
      pending: list.filter((x) => x.status === '待验收').length,
      todo: list.filter((x) => x.status === '待提交').length,
    });
    open(deliverableView(id));
    window.zxToast && window.zxToast(d.kind === '验收'
      ? '验收完成：质保已起算，维保台账新增一条记录'
      : '验收完成：交付物已标记为「已验收」');
  }, true);

  /* ---------- 点击 ---------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('.drawer')) return;
    if (e.target.closest('a, input, select, textarea, .toolbar, .tabs, .pager, .board-col-head, .comment-box, .menu')) return;
    const el = containerOf(e.target);
    if (!el) return;
    const kind = el.dataset.zxKind;
    const id = el.dataset.zxId;
    if (!kind || !id) return;
    const html = RENDER[kind] && RENDER[kind](id);
    if (html) {
      e.preventDefault();
      setHash(kind, id);
      open(html);
    }
  });

  /* ---------- 占位按钮提示 ---------- */
  let toastEl = null;
  let toastTimer = null;
  function toast(msg, opts) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'zx-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = '';
    const text = document.createElement('span');
    text.textContent = msg;
    toastEl.appendChild(text);
    const wait = (opts && opts.action) ? 6000 : 1900;
    if (opts && opts.action) {
      const btn = document.createElement('button');
      btn.className = 'zx-toast-action';
      btn.textContent = opts.action.label;
      btn.addEventListener('click', () => {
        try { opts.action.run(); } catch (err) { /* 忽略 */ }
        toastEl.classList.remove('is-on');
      });
      toastEl.appendChild(btn);
    }
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), wait);
  }

  window.zxToast = toast;
  window.zxRenderReqbugNew = reqbugNewView;

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn, .icon-btn, .bulk-btn');
    if (!btn) return;
    if (btn.closest('.drawer') || btn.closest('.tabs') || btn.closest('.segmented') || btn.closest('.pager')) return;
    if (btn.closest('.is-clickable')) return;
    if (btn.hasAttribute('data-drawer') || btn.hasAttribute('data-drawer-close')) return;
    const label = (btn.textContent || '').trim().replace(/\s+/g, ' ') || btn.getAttribute('title') || '该操作';
    toast(`原型示意：「${label}」在实现阶段接入`);
  });
})();