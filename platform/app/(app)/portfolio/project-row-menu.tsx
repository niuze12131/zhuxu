"use client";

import { useState } from "react";
import { archiveProject, purgeProject, restoreProject } from "./actions";

export function ProjectRowMenu({ projectId, name, archived }: { projectId: number; name: string; archived: boolean }) {
  const [confirming, setConfirming] = useState<null | "purge">(null);

  if (archived) {
    return (
      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <form action={restoreProject}>
          <input type="hidden" name="projectId" value={projectId} />
          <button className="btn btn-ghost btn-sm" type="submit">恢复</button>
        </form>
        {confirming === "purge" ? (
          <form action={purgeProject} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
            <input type="hidden" name="projectId" value={projectId} />
            <span className="tiny" style={{ color: "var(--red)" }}>彻底删除？</span>
            <button className="btn btn-sm" type="submit" style={{ background: "var(--red)", color: "#fff" }}>确认</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirming(null)}>取消</button>
          </form>
        ) : (
          <button className="btn btn-ghost btn-sm" type="button" style={{ color: "var(--red)" }} onClick={() => setConfirming("purge")}>彻底删除</button>
        )}
      </span>
    );
  }

  return (
    <form action={archiveProject} style={{ display: "inline" }}>
      <input type="hidden" name="projectId" value={projectId} />
      <button className="btn btn-ghost btn-sm" type="submit" aria-label={`归档 ${name}`}>归档</button>
    </form>
  );
}
