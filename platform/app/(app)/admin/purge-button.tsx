"use client";

import { useState } from "react";
import { purgeItem } from "./actions";

export function PurgeButton({ kind, id }: { kind: string; id: number }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => setConfirming(true)}>彻底删除</button>
    );
  }

  return (
    <form action={purgeItem} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <span className="tiny" style={{ color: "var(--red)" }}>不可恢复，确认？</span>
      <button className="btn btn-sm" type="submit" style={{ background: "var(--red)", color: "#fff" }}>确认</button>
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirming(false)}>取消</button>
    </form>
  );
}
