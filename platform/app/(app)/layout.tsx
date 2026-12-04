import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
import { getSessionUser } from "@/lib/auth";
import { FlashToast } from "@/components/flash-toast";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { IconSprite } from "@/components/icons";
import { CommandPalette } from "@/components/command-palette";
import { listProjects, resolveCurrentProject } from "@/lib/data/projects";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [projects, currentProject] = await Promise.all([listProjects(), resolveCurrentProject()]);
  return (
    <div className="app">
      <IconSprite />
      <CommandPalette />
      <Sidebar user={{ id: user.id, name: user.name, isAdmin: user.isAdmin, avatarKey: user.avatarKey }} projects={projects} currentProject={currentProject ?? { id: 0, name: "未选择项目" }} />
      <main className="main">
        <Topbar user={user} />
        <div className="page-wrap"><FlashToast />
        {children}</div>
      </main>
    </div>
  );
}
