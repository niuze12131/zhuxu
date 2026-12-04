export const dynamic = "force-dynamic";

import Link from "next/link";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getSessionUser, SESSION_COOKIE } from "@/lib/auth";
import { fmtDT } from "@/lib/format";
import { PasswordForm, AppearancePicker, NotifyMatrix, SessionList } from "./client";
import { ProfileCard } from "./profile-forms";

const TABS = [
  { key: "profile", label: "个人资料" },
  { key: "security", label: "登录与安全" },
  { key: "appearance", label: "外观" },
  { key: "notify", label: "通知" },
  { key: "roles", label: "我的角色" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab: TabKey = (TABS.find((t) => t.key === sp.tab)?.key ?? "profile") as TabKey;

  const user = await getSessionUser();
  if (!user) return null;
  const jar = await cookies();
  const currentSid = Number(jar.get(SESSION_COOKIE)?.value);

  const [profileRow, pref, sessions, activeCount, memberships] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true, username: true, phone: true, jobTitle: true, avatarKey: true },
    }),
    prisma.userPreference.findUnique({ where: { userId: user.id } }),
    prisma.userSession.findMany({
      where: { userId: user.id, revokedAt: null },
      orderBy: { lastActiveAt: "desc" },
      take: 8,
      select: { id: true, device: true, ip: true, location: true, lastActiveAt: true },
    }),
    prisma.userSession.count({ where: { userId: user.id, revokedAt: null } }),
    prisma.projectMember.findMany({
      where: { userId: user.id },
      orderBy: { projectId: "asc" },
      select: { role: { select: { code: true, name: true } }, jobTitle: true, project: { select: { id: true, code: true, name: true } } },
    }),
  ]);

  const notify = (pref?.notify ?? {}) as Record<string, boolean>;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">我的账户</h1>
          <div className="page-sub">
            {user.name} · {user.username ? `${user.username} / ` : ""}{user.email} · {user.isAdmin ? "平台管理员" : "成员"}
          </div>
        </div>
      </div>

      <div className="settings">
        <nav className="settings-nav" aria-label="账户设置分区">
          {TABS.map((t) => (
            <Link key={t.key} href={`/account?tab=${t.key}`} className={`settings-tab${tab === t.key ? " is-on" : ""}`}>
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="settings-body">
          {tab === "profile" ? (
            <ProfileCard
              isAdmin={user.isAdmin}
              profile={{
                name: profileRow?.name ?? user.name,
                email: profileRow?.email ?? user.email,
                username: profileRow?.username ?? null,
                phone: profileRow?.phone ?? null,
                jobTitle: profileRow?.jobTitle ?? null,
                avatarUrl: profileRow?.avatarKey ? `/api/avatars/${user.id}` : null,
              }}
            />
          ) : null}

          {tab === "security" ? (
            <>
              <PasswordForm />
              <SessionList
                total={activeCount}
                sessions={sessions.map((s) => ({ id: s.id, device: s.device, ip: s.ip, location: s.location, lastActiveAt: fmtDT(s.lastActiveAt), current: s.id === currentSid }))}
              />
              <div className="card">
                <div className="card-head"><div className="card-title">安全规则</div></div>
                <div className="card-body sm" style={{ color: "var(--text-2)", lineHeight: 1.9 }}>
                  密码至少 10 位、含字母与数字；改密后其他设备立即失效。<br />
                  会话 7 天过期，可逐个踢出；登录设备与最近活动时间会保留在会话列表。
                </div>
              </div>
            </>
          ) : null}

          {tab === "appearance" ? <AppearancePicker skin={pref?.skin ?? "pixel"} pxtheme={pref?.pxtheme ?? "paper"} /> : null}

          {tab === "notify" ? <NotifyMatrix notify={notify} /> : null}

          {tab === "roles" ? (
            <div className="card">
              <div className="card-head"><div className="card-title">我的角色</div><div className="right"><span className="tiny dim">{memberships.length} 个项目</span></div></div>
              <div className="card-body">
                <div className="acct-row">
                  <span className="acct-k">平台角色</span>
                  <span className="acct-v">{user.isAdmin ? <span className="badge badge-green">平台管理员</span> : <span className="badge badge-gray">普通成员</span>}</span>
                </div>
                {memberships.length === 0 ? <p className="sm dim" style={{ marginTop: 8 }}>还没有加入任何项目。</p> : null}
                {memberships.map((m) => (
                  <div className="acct-row" key={m.project.id}>
                    <span className="acct-k ellipsis">
                      <Link href="/portfolio">{m.project.name}</Link>
                      <span className="tiny dim mono" style={{ marginLeft: 6 }}>{m.project.code}</span>
                    </span>
                    <span className="acct-v">
                      <span className={`badge ${m.role.code === "pm" ? "badge-green" : m.role.code === "member" ? "badge-blue" : "badge-gray"}`}>{m.role.name}</span>
                      {m.jobTitle ? <span className="tiny dim" style={{ marginLeft: 6 }}>{m.jobTitle}</span> : null}
                    </span>
                  </div>
                ))}
                <p className="tiny dim" style={{ marginTop: 8, lineHeight: 1.8 }}>
                  项目角色由账号的全局角色决定（项目经理 / 成员 / 只读观察者），在「平台设置 → 成员与权限」调整。
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
