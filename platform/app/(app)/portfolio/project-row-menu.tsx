"use client";

import { useState } from "react";
import { archiveProject, purgeProject, restoreProject, setProjectVisibility } from "./actions";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function ProjectRowMenu({
  projectId,
  name,
  archived,
  visibility,
  canEdit = false,
  canPurge,
}: {
  projectId: number;
  name: string;
  archived: boolean;
  visibility?: string;
  /** 能否改可见性（与「编辑项目信息」同权限） */
  canEdit?: boolean;
  /** 彻底删除不可恢复，仅项目经理可见可做 */
  canPurge: boolean;
}) {
  const [confirming, setConfirming] = useState<null | "purge">(null);
  const [visibilityConfirm, setVisibilityConfirm] = useState(false);

  if (archived) {
    return (
      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <form action={restoreProject}>
          <input type="hidden" name="projectId" value={projectId} />
          <button className="btn btn-ghost btn-sm" type="submit">恢复</button>
        </form>
        {!canPurge ? null : confirming === "purge" ? (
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
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      {canEdit ? (
        visibility === "org" ? (
          // 收回权限不需要确认：打开到「仅成员」是收紧
          <form action={setProjectVisibility} style={{ display: "inline" }}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="visibility" value="members" />
            <button className="btn btn-ghost btn-sm" type="submit">改为仅成员</button>
          </form>
        ) : (
          // 公开项目前用站内弹窗确认：一次误点就等于把内部信息开放给全组织
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setVisibilityConfirm(true)}>设为公开</button>
        )
      ) : null}
      <form action={archiveProject} style={{ display: "inline" }}>
        <input type="hidden" name="projectId" value={projectId} />
        <button className="btn btn-ghost btn-sm" type="submit" aria-label={`归档 ${name}`}>归档</button>
      </form>
      {visibilityConfirm ? (
        <ConfirmDialog title={`把「${name}」设为组织内公开？`} onClose={() => setVisibilityConfirm(false)}>
          <p>组织内所有登录用户都能只读查看该项目的工作包、风险与文档。</p>
          <form action={setProjectVisibility} className="modal-actions" onSubmit={() => setVisibilityConfirm(false)}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="visibility" value="org" />
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setVisibilityConfirm(false)}>取消</button>
            <button className="btn btn-primary btn-sm" type="submit">确认公开</button>
          </form>
        </ConfirmDialog>
      ) : null}
    </span>
  );
}
