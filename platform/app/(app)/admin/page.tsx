export const dynamic = "force-dynamic";

import { fmtDT } from "@/lib/format";
import { restoreItem, runCleanup } from "./actions";
import { PurgeButton } from "./purge-button";
import { auditWhere, AUDIT_ACTIONS } from "@/lib/data/audit";
import { AuditFiltersBar } from "./audit-filters";
import { getIntegration } from "@/lib/integrations";
import { cleanupPreview } from "@/lib/maintenance";
import { IntegrationForm } from "./integration-form";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ action?: string; actor?: string; days?: string }> }) {
  const sp = await searchParams;
  const filters = {
    action: sp.action || undefined,
    actorId: sp.actor ? Number(sp.actor) : undefined,
    days: sp.days ? Number(sp.days) : undefined,
  };
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.isAdmin) redirect("/dashboard?denied=admin");

  const [org, users, auditRows, auditCount, trashWps, trashDocs] = await Promise.all([
    prisma.organization.findUnique({ where: { id: 1 } }),
    prisma.user.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, email: true, isAdmin: true } }),
    prisma.auditLog.findMany({
      where: auditWhere(filters),
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, actorId: true, action: true, targetType: true, targetId: true, detail: true, createdAt: true },
    }),
    prisma.auditLog.count({ where: auditWhere(filters) }),
    prisma.workPackage.findMany({ where: { deletedAt: { not: null } }, take: 10, select: { id: true, code: true, subject: true, deletedAt: true } }),
    prisma.document.findMany({ where: { deletedAt: { not: null } }, take: 10, select: { id: true, title: true, deletedAt: true } }),
  ]);
  const outbox = await prisma.outbox.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { id: true, channel: true, to: true, subject: true, status: true, createdAt: true } });
  const pendingOutbox = await prisma.outbox.count({ where: { status: "pending" } });
  const integration = await getIntegration();
  const retention = await cleanupPreview();
  const actorNames = new Map(users.map((u) => [u.id, u.name]));
  const trash = [
    ...trashWps.map((w) => ({ kind: "wp", id: w.id, label: `${w.code} ${w.subject}`, deletedAt: w.deletedAt! })),
    ...trashDocs.map((d) => ({ kind: "doc", id: d.id, label: d.title, deletedAt: d.deletedAt! })),
  ];

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">平台设置 <span className="badge badge-outline" style={{ fontWeight: 500 }}>仅管理员</span></h1>
          <div className="page-sub">组织信息、成员目录、全局字典、审计日志、回收站</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">组织信息</div></div>
            <div className="card-body">
              <div className="acct-row"><span className="acct-k">组织全称</span><span className="acct-v">{org?.name ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">简称</span><span className="acct-v">{org?.shortName ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">时区 / 语言</span><span className="acct-v">{org?.timezone} · {org?.locale}</span></div>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">成员目录</div><div className="right"><span className="tiny dim">{users.length} 人</span></div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th>姓名</th><th>邮箱</th><th>平台权限</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td className="mono sm">{u.email}</td>
                      <td>{u.isAdmin ? <span className="badge badge-green">平台管理员</span> : <span className="badge badge-gray">成员</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">审计日志</div><div className="right"><span className="tiny dim">当前筛选 {auditCount} 条</span></div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <AuditFiltersBar
                actions={[...AUDIT_ACTIONS]}
                users={users.map((u) => ({ id: u.id, name: u.name }))}
                current={{ action: sp.action, actor: sp.actor, days: sp.days }}
              />
              <table className="data" style={{ fontSize: 11 }}>
                <thead><tr><th>时间</th><th>操作人</th><th>动作</th><th>对象</th></tr></thead>
                <tbody>
                  {auditRows.map((a) => (
                    <tr key={a.id}>
                      <td className="mono dim">{fmtDT(a.createdAt)}</td>
                      <td className="sm">{actorNames.get(a.actorId) ?? a.actorId}</td>
                      <td className="sm"><span className="badge badge-outline">{a.action}</span></td>
                      <td className="sm dim">{a.targetType}{a.targetId ? `#${a.targetId}` : ""}</td>
                    </tr>
                  ))}
                  {auditRows.length === 0 ? <tr><td colSpan={4} className="sm dim">暂无审计记录</td></tr> : null}
                </tbody>
              </table>
            </div>
          </div>

          <IntegrationForm cfg={integration} />

          <div className="card">
            <div className="card-head"><div className="card-title">通知发件箱</div><div className="right"><span className="tiny dim">待投递 {pendingOutbox} · 最近 {outbox.length}</span></div></div>
            <div className="card-body" style={{ padding: outbox.length ? 0 : undefined }}>
              {outbox.length ? (
                <table className="data" style={{ fontSize: 11 }}>
                  <thead><tr><th>收件</th><th>主题</th><th style={{ width: 70 }}>状态</th><th style={{ width: 84 }} className="col-num">创建</th></tr></thead>
                  <tbody>
                    {outbox.map((o) => (
                      <tr key={o.id}>
                        <td className="sm">{o.to}<div className="tiny dim">{o.channel}</div></td>
                        <td className="sm" style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.subject}</td>
                        <td><span className={`badge ${o.status === "sent" ? "badge-green" : o.status === "simulated" ? "badge-blue" : o.status === "failed" ? "badge-red" : "badge-amber"}`}>{o.status}</span></td>
                        <td className="col-num sm dim">{fmtDT(o.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <span className="sm dim">暂无待发消息。</span>}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">数据保留</div><div className="right"><span className="tiny dim">保留 {retention.days} 天</span></div></div>
            <div className="card-body sm" style={{ color: "var(--text-2)", lineHeight: 1.9 }}>
              超过保留期的软删除对象会被真正删除（含附件文件），已撤销/失效会话、过期通知与发件箱记录一并清理。
              <div className="row" style={{ display: "flex", gap: 14, marginTop: 8 }}>
                <span>待清理工作包 <b>{retention.workPackages}</b></span>
                <span>文档 <b>{retention.documents}</b></span>
                <span>会话 <b>{retention.sessions}</b></span>
              </div>
              <form action={runCleanup} style={{ marginTop: 10 }}>
                <button className="btn btn-ghost btn-sm" type="submit">立即清理</button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">回收站</div><div className="right"><span className="tiny dim">{trash.length} 项 · 30 天可恢复</span></div></div>
            <div className="card-body" style={{ padding: trash.length ? 0 : undefined }}>
              {trash.length ? (
                <table className="data" style={{ fontSize: 11 }}>
                  <thead><tr><th>对象</th><th style={{ width: 84 }} className="col-num">删除时间</th><th style={{ width: 130 }}></th></tr></thead>
                  <tbody>
                    {trash.map((t) => (
                      <tr key={`${t.kind}-${t.id}`}>
                        <td>{t.label}<div className="tiny dim">{t.kind === "wp" ? "工作包" : "文档"}</div></td>
                        <td className="col-num sm dim">{fmtDT(t.deletedAt)}</td>
                        <td className="col-actions">
                          <form action={restoreItem} style={{ display: "inline" }}>
                            <input type="hidden" name="kind" value={t.kind} />
                            <input type="hidden" name="id" value={t.id} />
                            <button className="btn btn-ghost btn-sm" type="submit">恢复</button>
                          </form>
                          <PurgeButton kind={t.kind} id={t.id} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <span className="sm dim">回收站为空。</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
