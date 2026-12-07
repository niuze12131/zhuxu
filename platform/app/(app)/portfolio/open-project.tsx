"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrentProject } from "@/app/(app)/project-actions";

/** 打开项目：先切换当前项目 Cookie，再跳概览 */
export function OpenProject({ projectId, name, autoOpen = false }: { projectId: number; name: string; autoOpen?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className="link-btn strong"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setCurrentProject(projectId);
          router.push(autoOpen ? "/overview" : "/overview");
          router.refresh();
        })
      }
    >
      {name}
    </button>
  );
}
