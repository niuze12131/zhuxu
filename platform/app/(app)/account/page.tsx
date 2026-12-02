export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fmtDT } from "@/lib/format";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import { AccountForms, SessionList } from "./client";

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const jar = await cookies();
  const currentSid = Number(jar.get(SESSION_COOKIE)?.value);

  const [pref, sessions, activeCount] = await Promise.all([
    prisma.userPreference.findUnique({ where: { userId: user.id } }),
    prisma.userSession.findMany({
      where: { userId: user.id, revokedAt: null },
      orderBy: { lastActiveAt: "desc" },
      take: 8,
      select: { id: true, device: true, ip: true, location: true, lastActiveAt: true },
    }),
    prisma.userSession.count({ where: { userId: user.id, revokedAt: null } }),
  ]);

  const notify = (pref?.notify ?? {}) as Record<string, boolean>;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">我的账户</h1>
          <div className="page-sub">{user.name} · {user.email} · {user.isAdmin ? "平台管理员" : "成员"}</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <AccountForms
            skin={pref?.skin ?? "pixel"}
            pxtheme={pref?.pxtheme ?? "paper"}
            notify={notify}
          />
        </div>
        <div className="stack">
          <SessionList
            total={activeCount}
            sessions={sessions.map((s) => ({ id: s.id, device: s.device, ip: s.ip, location: s.location, lastActiveAt: fmtDT(s.lastActiveAt), current: s.id === currentSid }))}
          />
          <div className="card">
            <div className="card-head"><div className="card-title">安全规则</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              密码至少 10 位、含字母与数字；改密后其他设备立即失效。<br />
              会话 7 天过期，可在左侧逐个踢出；外观与通知偏好存 `UserPreference`，换设备生效。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
