"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrentProject } from "@/app/(app)/project-actions";

/** 维保台账直接跳到该项目的信息编辑页 */
export function WarrantyEditLink({ projectId, name }: { projectId: number; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={pending}
      aria-label={`编辑 ${name} 质保`}
      onClick={() => start(async () => { await setCurrentProject(projectId); router.push("/overview/edit"); })}
    >
      编辑质保
    </button>
  );
}
