import Link from "next/link";
import { logout } from "@/app/(auth)/login/logout-action";
import { NotificationBell } from "@/components/notification-bell";
import { SearchBox } from "@/components/search-box";

export function Topbar({ user }: { user: { name: string; isAdmin: boolean } }) {
  return (
    <header className="topbar">
      <div className="crumbs">
        <span className="current">工作台</span>
      </div>
      <div className="topbar-right">
        <SearchBox />
        <NotificationBell />
        {user.isAdmin ? <Link className="icon-btn" href="/admin" title="平台设置">⚙</Link> : null}
        <form action={logout}>
          <button className="btn btn-ghost btn-sm" type="submit">退出</button>
        </form>
      </div>
    </header>
  );
}
