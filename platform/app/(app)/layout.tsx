import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
import { getSessionUser } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { IconSprite } from "@/components/icons";
import { CommandPalette } from "@/components/command-palette";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <div className="app">
      <IconSprite />
      <CommandPalette />
      <Sidebar user={user} />
      <main className="main">
        <Topbar user={user} />
        <div className="page-wrap">{children}</div>
      </main>
    </div>
  );
}
