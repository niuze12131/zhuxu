/**
 * 认证态边界探测：分页越界、搜索回显、导出鉴权、404、孤儿附件。
 * 用法：node scripts/probe-edge.mjs [baseURL] [sessionId]
 */
const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const CK = `zx_session=${process.argv[3] ?? "2"}`;

const get = async (p) => {
  const r = await fetch(BASE + p, { redirect: "manual", headers: { cookie: CK } });
  return { status: r.status, location: r.headers.get("location"), text: await r.text() };
};

// 1. 分页越界
for (const p of ["/work-packages?page=999", "/work-packages?page=0", "/work-packages?page=-1", "/work-packages?size=99999"]) {
  const r = await get(p);
  const flag = r.status === 200 ? (r.text.includes("没有匹配") ? "空态" : "有数据") : `${r.status}`;
  console.log(`1) ${p.padEnd(30)} → ${r.status} ${flag}`);
}

// 2. 搜索输入回显（XSS 面）
const payload = "<img src=x onerror=alert(1)>";
const r2 = await get(`/work-packages?q=${encodeURIComponent(payload)}`);
console.log(`\n2) 搜索回显原始标签 → ${r2.text.includes(payload) ? "是（未转义，XSS 风险）" : "否（已转义）"}`);
console.log(`   回显转义形态 → ${r2.text.includes("&lt;img") ? "已转义" : "未检测到转义"}`);

// 3. 导出接口鉴权
for (const p of ["/api/export?type=wp", "/api/export?type=vuln", "/api/audit/export?from=2026-01-01"]) {
  const r = await get(p);
  console.log(`3) ${p.padEnd(34)} → ${r.status} ${r.status === 200 ? "（可下载）" : ""}`);
}

// 4. 404 与未知路由
for (const p of ["/no-such-page", "/work-packages/999999", "/api/attachments/999999"]) {
  const r = await get(p);
  console.log(`4) ${p.padEnd(34)} → ${r.status}`);
}

// 5. 未登录路径校验
const anon = await fetch(`${BASE}/work-packages`, { redirect: "manual" });
console.log(`\n5) 未登录 /work-packages → ${anon.status} ${anon.headers.get("location") ?? ""}`);

// 6. 健康检查方法面
for (const m of ["GET", "POST", "OPTIONS"]) {
  const r = await fetch(`${BASE}/api/health`, { method: m, redirect: "manual" });
  console.log(`6) ${m.padEnd(7)} /api/health → ${r.status}`);
}
