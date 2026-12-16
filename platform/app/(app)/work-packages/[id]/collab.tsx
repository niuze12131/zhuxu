"use client";

import { useState, useTransition } from "react";
import { toggleWatch } from "./collab-actions";

export function WatchButton({ wpId, watching }: { wpId: number; watching: boolean }) {
  const [on, setOn] = useState(watching);
  const [pending, start] = useTransition();
  return (
    <button
      className={`btn btn-sm ${on ? "btn-primary" : "btn-ghost"}`}
      disabled={pending}
      onClick={() => start(async () => setOn((await toggleWatch(wpId)).watching))}
    >
      {on ? "已关注" : "关注"}
    </button>
  );
}
