export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fmtDT } from "@/lib/format";
import { auditWhere, AUDIT_ACTIONS } from "@/lib/data/audit";
import { getIntegration } from "@/lib/integrations";
import { cleanupPreview } from "@/lib/maintenance";
import { AuditFiltersBar } from "./audit-filters";
import { IntegrationForm } from "./integration-form";
import { OrgForm, AppearanceForm } from "./settings-forms";
import { restoreItem, runCleanup, dispatchOutboxNow, retryFailedOutbox, requeueOutboxItem } from "./actions";
import { toggleAdmin, toggleDisabled, saveDictItem } from "./settings-actions";
import { ResetLinkButton } from "./reset-link-button";
import { GlobalRoleSelect } from "./global-role-select";
import { PurgeButton } from "./purge-button";

const TABS = [
  { key: "org", label: "组织信息", icon: "i-org" },
  { key: "appearance", label: "全局外观", icon: "i-grid" },
  { key: "members", label: "成员与权限", icon: "i-users" },
  { key: "dict", label: "数据字典", icon: "i-layers" },
  { key: "notify", label: "通知与集成", icon: "i-bell" },
  { key: "audit", label: "审计日志", icon: "i-report" },
  { key: "trash", label: "回收站与保留", icon: "i-folder" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; action?: string; actor?: string; days?: string }>;
}) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.isAdmin) redirect("/dashboard?denied=admin");

  const tab: TabKey = (TABS.find((t) => t.key === sp.tab)?.key ?? "org") as TabKey;
  const filters = {
    action: sp.action || undefined,
    actorId: sp.actor ? Number(sp.actor) : undefined,
    days: sp.days ? Number(sp.days) : undefined,
  };

  const [org, users, dictTypes, dictStatuses, dictPriorities] = await Promise.all([
    prisma.organization.findUnique({ where: { id: 1 } }),
    prisma.user.findMany({
      orderBy: [{ isAdmin: "desc" }, { id: "asc" }],
      select: { id: true, name: true, email: true, isAdmin: true, disabledAt: true, createdAt: true, globalRole: true },
    }),
    prisma.wpType.findMany({ orderBy: { sort: "asc" } }),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" } }),
    prisma.priority.findMany({ orderBy: { sort: "asc" } }),
  ]);

  const counts = await prisma.workPackage.groupBy({ by: ["typeId"], where: { deletedAt: null, code: { startsWith: "WP-" } }, _count: { _all: true } });
  const typeCount = new Map(counts.map((c) => [c.typeId, c._count._all]));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">平台设置 <span className="badge badge-outline" style={{ fontWeight: 500 }}>仅管理员</span></h1>
          <div className="page-sub">组织与外观、成员权限、数据字典、通知集成、审计与回收站</div>
        </div>
      </div>

      <div className="settings">
        <nav className="settings-nav" aria-label="设置分区">
          {TABS.map((t) => (
            <Link key={t.key} href={`/admin?tab=${t.key}`} className={`settings-tab${tab === t.key ? " is-on" : ""}`}>
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="settings-body">
          {tab === "org" ? (
            <section className="card">
              <div className="card-head">
                <div className="card-title">组织信息</div>
                <div className="right"><span className="tiny dim">显示在登录页与顶栏</span></div>
              </div>
              <div className="card-body">
                <OrgForm
                  org={{
                    name: org?.name ?? "筑序项目管理咨询",
                    shortName: org?.shortName ?? "筑序",
                    domain: org?.domain ?? null,
                    timezone: org?.timezone ?? "Asia/Shanghai",
                    locale: org?.locale ?? "zh-CN",
                    allowSelfRegister: org?.allowSelfRegister ?? true,
                    weeklyAutoEnabled: org?.weeklyAutoEnabled ?? false,
                    weeklyAutoWeekday: org?.weeklyAutoWeekday ?? 1,
                    weeklyAutoTime: org?.weeklyAutoTime ?? "08:00",
                  }}
                />
              </div>
            </section>
          ) : null}

          {tab === "appearance" ? (
            <>
              <section className="card">
                <div className="card-head">
                  <div className="card-title">全局外观</div>
                  <div className="right"><span className="tiny dim">10 套皮肤</span></div>
                </div>
                <div className="card-body">
                  <AppearanceForm skin={org?.defaultSkin ?? "pixel"} pxtheme={org?.defaultPxTheme ?? "paper"} />
                </div>
              </section>
              <section className="card">
                <div className="card-head"><div className="card-title">说明</div></div>
                <div className="card-body sm" style={{ color: "var(--text-2)", lineHeight: 1.9 }}>
                  外观分两级：<b>组织默认</b>（这里设置，新用户与登录页继承）与<b>个人偏好</b>（「我的账户」里设置，优先级更高）。
                  个人改过之后，组织默认不再覆盖他。
                </div>
              </section>
            </>
          ) : null}

          {tab === "members" ? (
            <section className="card">
              <div className="card-head">
                <div className="card-title">成员与权限</div>
                <div className="right">
                  <span className="tiny dim">
                    {users.length} 人 · 管理员 {users.filter((u) => u.isAdmin).length} 人
                    {users.some((u) => u.disabledAt) ? ` · 待开通/停用 ${users.filter((u) => u.disabledAt).length} 人` : ""}
                  </span>
                </div>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                <table className="data">
                  <thead>
                    <tr>
                      <th>姓名</th>
                      <th>邮箱</th>
                      <th style={{ width: 120 }}>全局角色</th>
                      <th style={{ width: 90 }}>平台权限</th>
                      <th style={{ width: 80 }}>状态</th>
                      <th style={{ width: 200 }}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const self = u.id === user.id;
                      return (
                        <tr key={u.id}>
                          <td>{u.name}{self ? <span className="tiny dim">（我）</span> : null}</td>
                          <td className="mono sm dim">{u.email}</td>
                          <td>
                            {/* 全局角色：管理员可改所有人，包括自己；受控 + 乐观更新 */}
                            <GlobalRoleSelect userId={u.id} name={u.name} current={u.globalRole} isSelf={u.id === user.id} />
                          </td>
                          <td>{u.isAdmin ? <span className="badge badge-green">管理员</span> : <span className="badge badge-gray">普通</span>}</td>
                          <td>{u.disabledAt ? <span className="badge badge-amber">待开通 / 已停用</span> : <span className="badge badge-blue">正常</span>}</td>
                          <td className="col-actions">
                            {self ? <span className="tiny dim">管理员/停用不能改自己</span> : (
                              <>
                                <form action={toggleAdmin} style={{ display: "inline" }}>
                                  <input type="hidden" name="userId" value={u.id} />
                                  <button className="btn btn-ghost btn-sm" type="submit">{u.isAdmin ? "取消管理员" : "设为管理员"}</button>
                                </form>
                                <form action={toggleDisabled} style={{ display: "inline" }}>
                                  <input type="hidden" name="userId" value={u.id} />
                                  <button className="btn btn-ghost btn-sm" type="submit" style={{ color: u.disabledAt ? undefined : "var(--red)" }}>
                                    {u.disabledAt ? "启用" : "停用"}
                                  </button>
                                </form>
                                <ResetLinkButton userId={u.id} name={u.name} />
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {tab === "dict" ? (
            <>
              <DictCard title="工作包类型" table="type" rows={dictTypes.map((t) => ({ ...t, count: typeCount.get(t.id) ?? 0 }))} />
              <DictCard title="工作包状态" table="status" rows={dictStatuses.map((s) => ({ ...s }))} />
              <DictCard title="优先级" table="priority" rows={dictPriorities.map((p) => ({ ...p }))} />
            </>
          ) : null}

          {tab === "notify" ? (
            <>
              <IntegrationForm cfg={await getIntegration()} />
              <OutboxCard />
            </>
          ) : null}

          {tab === "audit" ? <AuditCard users={users} filters={filters} sp={sp} /> : null}

          {tab === "trash" ? <TrashSection retention={await cleanupPreview()} /> : null}
        </div>
      </div>
    </div>
  );
}

function DictCard({
  title,
  table,
  rows,
}: {
  title: string;
  table: "type" | "status" | "priority";
  rows: { id: number; code: string; name: string; sort: number; color?: string | null; count?: number }[];
}) {
  return (
    <section className="card">
      <div className="card-head"><div className="card-title">{title}</div><div className="right"><span className="tiny dim">{rows.length} 项</span></div></div>
      <div className="card-body" style={{ padding: 0 }}>
        <table className="data">
          <thead><tr><th style={{ width: 120 }}>编码</th><th>显示名称</th><th style={{ width: 90 }} className="col-num">排序</th>{table === "type" ? <th style={{ width: 80 }} className="col-num">引用</th> : null}<th style={{ width: 90 }}></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono sm dim">{r.code}</td>
                <td>
                  <form action={saveDictItem} id={`dict-${table}-${r.id}`} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input type="hidden" name="table" value={table} />
                    <input type="hidden" name="id" value={r.id} />
                    <input className="input" name="name" defaultValue={r.name} style={{ maxWidth: 200 }} />
                  </form>
                </td>
                <td className="col-num">
                  <input className="input" form={`dict-${table}-${r.id}`} name="sort" type="number" min={0} max={999} defaultValue={r.sort} style={{ width: 74, textAlign: "right" }} />
                </td>
                {table === "type" ? <td className="col-num sm dim">{r.count ?? 0}</td> : null}
                <td className="col-actions">
                  <button className="btn btn-ghost btn-sm" type="submit" form={`dict-${table}-${r.id}`}>保存</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const OUTBOX_STATUS: Record<string, { label: string; badge: string }> = {
  pending: { label: "待投递", badge: "badge-amber" },
  sent: { label: "已发送", badge: "badge-green" },
  simulated: { label: "模拟投递", badge: "badge-blue" },
  failed: { label: "失败", badge: "badge-red" },
};

async function OutboxCard() {
  const [outbox, counts, integration] = await Promise.all([
    prisma.outbox.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, channel: true, to: true, subject: true, body: true, status: true, attempts: true, error: true, sentAt: true, createdAt: true },
    }),
    prisma.outbox.groupBy({ by: ["status"], _count: { _all: true } }),
    getIntegration(),
  ]);
  const byStatus = new Map(counts.map((c) => [c.status, c._count._all]));
  const pending = byStatus.get("pending") ?? 0;
  const failed = byStatus.get("failed") ?? 0;
  const channelLabel =
    !integration.enabled || integration.channel === "simulated"
      ? "未启用真实通道（模拟投递）"
      : integration.channel === "webhook"
        ? "Webhook（真实发送）"
        : "Resend 邮件（真实发送）";

  return (
    <section className="card">
      <div className="card-head">
        <div className="card-title">通知发件箱</div>
        <div className="right" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="tiny dim">待投递 {pending} · 失败 {failed} · 最近 {outbox.length}</span>
          <form action={dispatchOutboxNow}>
            <button className="btn btn-ghost btn-sm" type="submit" disabled={pending === 0}>立即投递</button>
          </form>
          <form action={retryFailedOutbox}>
            <button className="btn btn-ghost btn-sm" type="submit" disabled={failed === 0}>重试失败</button>
          </form>
        </div>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        <div className="toolbar" style={{ border: 0, borderBottom: "1px solid var(--line-2)", borderRadius: 0 }}>
          <span className="tiny dim">通道：{channelLabel}</span>
          <span className="tiny dim" style={{ marginLeft: "auto" }}>
            已发送 {byStatus.get("sent") ?? 0} · 模拟 {byStatus.get("simulated") ?? 0} · 待投递 {pending} · 失败 {failed}
          </span>
        </div>
        {outbox.length ? (
          <table className="data">
            <thead>
              <tr>
                <th>收件</th>
                <th>主题</th>
                <th style={{ width: 90 }}>状态</th>
                <th style={{ width: 60 }} className="col-num">尝试</th>
                <th style={{ width: 150 }}>投递时间 / 错误</th>
                <th style={{ width: 76 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {outbox.map((o) => {
                const st = OUTBOX_STATUS[o.status] ?? { label: o.status, badge: "badge-gray" };
                return (
                  <tr key={o.id}>
                    <td className="sm">{o.to}<div className="tiny dim">{o.channel}</div></td>
                    <td className="sm">
                      <details>
                        <summary style={{ cursor: "pointer" }}>{o.subject}</summary>
                        <pre className="tiny" style={{ whiteSpace: "pre-wrap", margin: "6px 0 0", color: "var(--text-2)", maxHeight: 180, overflow: "auto" }}>
                          {o.body ?? "（无正文）"}
                        </pre>
                      </details>
                    </td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                    <td className="col-num sm dim">{o.attempts}</td>
                    <td className="sm dim">
                      {o.sentAt ? fmtDT(o.sentAt) : "—"}
                      {o.error ? <div className="tiny" style={{ color: "var(--red)" }}>{o.error.slice(0, 60)}</div> : null}
                    </td>
                    <td>
                      {o.status === "pending" ? <span className="tiny dim">投递中</span> : (
                        <form action={requeueOutboxItem}>
                          <input type="hidden" name="id" value={o.id} />
                          <button className="btn btn-ghost btn-sm" type="submit">重发</button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <div style={{ padding: 14 }} className="sm dim">暂无消息。周报、指派、评论等触发后，会按成员的通知偏好进入这里。</div>}
      </div>
    </section>
  );
}

async function AuditCard({
  users,
  filters,
  sp,
}: {
  users: { id: number; name: string }[];
  filters: { action?: string; actorId?: number; days?: number };
  sp: { action?: string; actor?: string; days?: string };
}) {
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: auditWhere(filters),
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, actorId: true, action: true, targetType: true, targetId: true, detail: true, createdAt: true },
    }),
    prisma.auditLog.count({ where: auditWhere(filters) }),
  ]);
  const names = new Map(users.map((u) => [u.id, u.name]));

  return (
    <section className="card">
      <div className="card-head"><div className="card-title">审计日志</div><div className="right"><span className="tiny dim">筛选 {total} 条 · 显示最近 {rows.length} 条</span></div></div>
      <div className="card-body" style={{ padding: 0 }}>
        <AuditFiltersBar actions={[...AUDIT_ACTIONS]} users={users} current={{ action: sp.action, actor: sp.actor, days: sp.days }} />
        <table className="data">
          <thead><tr><th style={{ width: 130 }}>时间</th><th style={{ width: 90 }}>操作人</th><th style={{ width: 170 }}>动作</th><th style={{ width: 130 }}>对象</th><th>说明</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="mono sm dim">{fmtDT(a.createdAt)}</td>
                <td className="sm">{names.get(a.actorId) ?? a.actorId}</td>
                <td className="sm"><span className="badge badge-outline">{a.action}</span></td>
                <td className="sm dim">{a.targetType}{a.targetId ? `#${a.targetId}` : ""}</td>
                <td className="sm dim">{a.detail ?? ""}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="sm dim">暂无审计记录</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function TrashSection({ retention }: { retention: { days: number; workPackages: number; documents: number; sessions: number } }) {
  const [wps, docs] = await Promise.all([
    prisma.workPackage.findMany({ where: { deletedAt: { not: null } }, take: 20, select: { id: true, code: true, subject: true, deletedAt: true } }),
    prisma.document.findMany({ where: { deletedAt: { not: null } }, take: 20, select: { id: true, title: true, deletedAt: true } }),
  ]);
  const trash = [
    ...wps.map((w) => ({ kind: "wp", id: w.id, label: `${w.code} ${w.subject}`, deletedAt: w.deletedAt! })),
    ...docs.map((d) => ({ kind: "doc", id: d.id, label: d.title, deletedAt: d.deletedAt! })),
  ];

  return (
    <>
      <section className="card">
        <div className="card-head"><div className="card-title">数据保留</div><div className="right"><span className="tiny dim">保留 {retention.days} 天</span></div></div>
        <div className="card-body">
          <div className="set-grid">
            <div className="acct-row"><span className="acct-k">待清理工作包</span><span className="acct-v">{retention.workPackages}</span></div>
            <div className="acct-row"><span className="acct-k">待清理文档</span><span className="acct-v">{retention.documents}</span></div>
            <div className="acct-row"><span className="acct-k">可清理会话</span><span className="acct-v">{retention.sessions}</span></div>
          </div>
          <p className="tiny dim" style={{ marginTop: 10, lineHeight: 1.8 }}>
            超过保留期的软删除对象会被真正删除（含附件文件）；失效会话、90 天前已读通知、30 天前已投递发件箱一并清理。
          </p>
          <div className="set-actions">
            <form action={runCleanup}><button className="btn btn-ghost btn-sm" type="submit">立即清理</button></form>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><div className="card-title">回收站</div><div className="right"><span className="tiny dim">{trash.length} 项</span></div></div>
        <div className="card-body" style={{ padding: trash.length ? 0 : undefined }}>
          {trash.length ? (
            <table className="data">
              <thead><tr><th>对象</th><th style={{ width: 130 }} className="col-num">删除时间</th><th style={{ width: 180 }}></th></tr></thead>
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
      </section>
    </>
  );
}
