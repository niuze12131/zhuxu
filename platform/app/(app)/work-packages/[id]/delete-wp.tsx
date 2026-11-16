"use client";

import { useState } from "react";
import { deleteWorkPackage } from "./collab-actions";

export function DeleteWp({ wpId, code }: { wpId: number; code: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => setConfirming(true)}>删除</button>;
  }

  return (
    <form action={deleteWorkPackage} style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <input type="hidden" name="wpId" value={wpId} />
      <span className="tiny" style={{ color: "var(--red)" }}>删除 {code}？</span>
      <button className="btn btn-sm" type="submit" style={{ background: "var(--red)", color: "#fff" }}>确认删除</button>
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirming(false)}>取消</button>
    </form>
  );
}
