"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const LABEL: Record<string, string> = { pm: "项目经理", member: "成员", viewer: "只读观察者" };

export function GlobalRoleSelect({
  userId,
  name,
  current,
  isSelf,
}: {
  userId: number;
  name: string;
  current: string;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // 服务端数据变化时同步（例如别人改了）
  useEffect(() => setValue(current), [current]);

  const commit = (next: string) => {
    const prev = value;
    setValue(next); // 乐观更新，立即显示
    setMsg(null);
    startTransition(async () => {
      const res = await fetch("/api/admin/global-role", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, globalRole: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setValue(prev);
        setMsg({ kind: "err", text: data.error ?? "保存失败" });
        return;
      }
      setMsg({ kind: "ok", text: `${name} → ${LABEL[next] ?? next}` });
      router.refresh();
    });
  };

  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <select
        className="select"
        value={value}
        style={{ width: 100 }}
        disabled={pending}
        onChange={(e) => commit(e.currentTarget.value)}
        aria-label={`${name} 的全局角色`}
        data-role-user={userId}
      >
        <option value="pm">项目经理</option>
        <option value="member">成员</option>
        <option value="viewer">只读观察者</option>
      </select>
      {pending ? <span className="tiny dim">保存中…</span> : null}
      {msg ? <span className="tiny" style={{ color: msg.kind === "ok" ? "var(--brand)" : "var(--red)" }}>{msg.text}</span> : null}
      {isSelf ? <span className="tiny dim">（我）</span> : null}
    </span>
  );
}
