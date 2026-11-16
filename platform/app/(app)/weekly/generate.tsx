"use client";

import { useState } from "react";
import { generateWeekly } from "./actions";

export function GenerateWeekly({ projectId }: { projectId: number }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function run() {
    setBusy(true);
    const res = await generateWeekly(projectId);
    setBusy(false);
    setDone(!!res.ok);
    if (res.ok) location.href = "/weekly?generated=1";
  }

  return (
    <button className="btn btn-primary btn-sm" onClick={run} disabled={busy}>
      {busy ? "生成中…" : done ? "已生成" : "生成周报快照"}
    </button>
  );
}
