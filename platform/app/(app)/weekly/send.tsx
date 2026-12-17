"use client";

import { useState } from "react";
import { sendWeekly } from "./actions";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function SendWeekly({ projectId, memberCount }: { projectId: number; memberCount: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    const res = await sendWeekly(projectId);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      setConfirming(false);
      return;
    }
    location.href = "/weekly?sent=1";
  }

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {error ? <span className="tiny" style={{ color: "var(--red)" }}>{error}</span> : null}
      <button className="btn btn-sm" onClick={() => setConfirming(true)} disabled={busy}>
        {busy ? "发送中…" : "发送给成员"}
      </button>
      {confirming ? (
        <ConfirmDialog title="把本周周报发送给项目成员？" onClose={() => (busy ? undefined : setConfirming(false))}>
          <p>
            发送给项目成员（{Math.max(0, memberCount - 1)} 人）。发送后会生成一份不可变的快照。
          </p>
          <div className="modal-actions">
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirming(false)} disabled={busy}>取消</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={run} disabled={busy}>
              {busy ? "发送中…" : "确认发送"}
            </button>
          </div>
        </ConfirmDialog>
      ) : null}
    </span>
  );
}
