#!/usr/bin/env node
/**
 * 构建原型：把 app/pages/*.html 片段 + app/shell.html 合成为单文件 index.html。
 * 页面之间用 hash 路由切换：#work-packages、#gantt …
 *
 * 片段首行元数据格式：
 * <!-- page: id=work-packages | nav=工作包 | group=项目空间 | icon=layers | order=30 | title=工作包 -->
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(root, 'app', 'pages');
const META = /<!--\s*page:\s*([^>]*?)-->/;

function parseMeta(raw, file) {
  const m = raw.match(META);
  if (!m) throw new Error(`缺少页面元数据注释：${file}`);
  const meta = {};
  for (const kv of m[1].split('|')) {
    const [k, ...rest] = kv.split('=');
    if (!k.trim()) continue;
    meta[k.trim()] = rest.join('=').trim();
  }
  for (const key of ['id', 'nav', 'group', 'icon', 'order']) {
    if (!meta[key]) throw new Error(`${file} 元数据缺少 ${key}`);
  }
  meta.order = Number(meta.order);
  meta.icon = meta.icon.replace(/^i-/, '');
  meta.title = meta.title || meta.nav;
  meta.count = meta.count || '';
  meta.hidden = meta.hidden === '1';
  meta.pmOnly = meta.pm === '1';
  return meta;
}

const files = readdirSync(pagesDir).filter((f) => f.endsWith('.html')).sort();
const pages = files.map((f) => {
  const raw = readFileSync(join(pagesDir, f), 'utf8');
  const meta = parseMeta(raw, f);
  return { ...meta, html: raw.replace(META, '').trim(), file: f };
});

pages.sort((a, b) => a.order - b.order);

const groups = [];
for (const p of pages) {
  let g = groups.find((x) => x.name === p.group);
  if (!g) {
    g = { name: p.group, items: [] };
    groups.push(g);
  }
  if (p.hidden) continue;
  g.items.push(p);
}

const visibleGroups = groups.filter((g) => g.items.length > 0);
const projectMenu = readFileSync(join(root, 'app', 'project-menu.html'), 'utf8').trim();

const navFor = (currentId) => {
  const item = (p) => {
    const active = p.id === currentId;
    return `          <a class="nav-item${active ? ' is-active' : ''}" href="#${p.id}" data-nav="${p.id}"${p.pmOnly ? ' data-pm-only="1"' : ''}${active ? ' aria-current="page"' : ''}>
            <svg><use href="#i-${p.icon}"/></svg><span>${p.nav}</span>${p.count ? `<em class="count">${p.count}</em>` : ''}
          </a>`;
  };
  return visibleGroups
    .map((g) => {
      const switcher = g.name === '当前项目'
        ? `
        <div class="nav-switch">
          <button class="switch-btn" data-menu="menu-project" aria-haspopup="true">
            <span class="switch-dot"></span>
            <span class="switch-name">滨江智慧园区平台</span>
            <svg><use href="#i-chevron-down"/></svg>
          </button>
          ${projectMenu}
        </div>`
        : '';
      return `      <div class="nav-group" data-group="${g.name}">
        <button class="nav-label nav-label-btn" data-nav-toggle aria-expanded="true">
          <span>${g.name}</span>
          <svg class="nav-chev"><use href="#i-chevron-down"/></svg>
        </button>${switcher}
        <div class="nav-panel">
${g.items.map(item).join('\n')}
        </div>
      </div>`;
    })
    .join('\n');
};

const shell = readFileSync(join(root, 'app', 'shell.html'), 'utf8');
const html = shell
  .replace('{{TITLE}}', '筑序 · 项目管理')
  .replace('{{CRUMB}}', '工作台')
  .replace('{{NAV}}', navFor('dashboard'))
  .replace('{{PAGES}}', pages.map((p) => p.html).join('\n\n'));

writeFileSync(join(root, 'index.html'), html);
console.log(`✓ index.html 已生成：${pages.length} 个页面 · ${visibleGroups.length} 个导航分组`);
for (const p of pages) console.log(`  - ${String(p.order).padStart(3, '0')} ${p.id.padEnd(16)} ${p.nav}`);
