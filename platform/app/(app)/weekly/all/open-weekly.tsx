"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrentProject } from "@/app/(app)/project-actions";

/** 切到目标项目后打开该项目周报 */
export function OpenWeekly({ projectId, name }: { projectId: number; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={pending}
      aria-label={`查看 ${name} 的周报`}
      onClick={() => start(async () => {
        await setCurrentProject(projectId);
        router.push("/weekly");
        router.refresh();
      })}
    >
      {pending ? "切换中…" : "查看周报 →"}
    </button>
  );
}
