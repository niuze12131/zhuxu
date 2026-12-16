"use client";

import { useState } from "react";
import { sendWeekly } from "./actions";

export function SendWeekly({ projectId, memberCount }: { projectId: number; memberCount: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!confirm(`把本周周报发送给项目成员（${Math.max(0, memberCount - 1)} 人）？\n发送后会生成一份不可变的快照。`)) return;
    setBusy(true);
    setError(null);
    const res = await sendWeekly(projectId);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    location.href = "/weekly?sent=1";
  }

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {error ? <span className="tiny" style={{ color: "var(--red)" }}>{error}</span> : null}
      <button className="btn btn-sm" onClick={run} disabled={busy}>
        {busy ? "发送中…" : "发送给成员"}
      </button>
    </span>
  );
}
