"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { updateWorkPackage, type UpdateState } from "./actions";

type Draft = { status: string; progress: string; at: number };

const draftKey = (id: number) => `zx.draft.wp.${id}`;

export function WpEditor({ id, statusCode, progress, updatedAt }: { id: number; statusCode: string; progress: number; updatedAt: string }) {
  const [state, action, pending] = useActionState<UpdateState, FormData>(updateWorkPackage, {});
  const [status, setStatus] = useState(statusCode);
  const [progressValue, setProgressValue] = useState(String(progress));
  const [draftAt, setDraftAt] = useState<number | null>(null);
  const restored = useRef(false);

  // 打开时恢复草稿（按用户 + 对象本地存）
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(draftKey(id));
      if (!raw) return;
      const d = JSON.parse(raw) as Draft;
      if (d.status !== statusCode || d.progress !== String(progress)) {
        setStatus(d.status);
        setProgressValue(d.progress);
        setDraftAt(d.at);
      }
    } catch { /* 忽略损坏草稿 */ }
  }, [id, statusCode, progress]);

  // 输入即存（简单去抖）
  useEffect(() => {
    if (!restored.current) return;
    if (status === statusCode && progressValue === String(progress)) return;
    const t = setTimeout(() => {
      const at = Date.now();
      localStorage.setItem(draftKey(id), JSON.stringify({ status, progress: progressValue, at } satisfies Draft));
      setDraftAt(at);
    }, 400);
    return () => clearTimeout(t);
  }, [status, progressValue, id, statusCode, progress]);

  // 保存成功后清草稿
  useEffect(() => {
    if (state.ok) {
      localStorage.removeItem(draftKey(id));
      setDraftAt(null);
    }
  }, [state.ok, id]);

  const discard = () => {
    localStorage.removeItem(draftKey(id));
    setDraftAt(null);
    setStatus(statusCode);
    setProgressValue(String(progress));
  };

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">修改</div></div>
      <div className="card-body">
        <form action={action} style={{ display: "grid", gap: 10 }}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="baseVersionAt" value={updatedAt} />

          <label className="field">
            <span className="field-label">状态</span>
            <select className="select" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="not_started">未开始</option>
              <option value="in_progress">进行中</option>
              <option value="blocked">阻塞</option>
              <option value="done">已完成</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">完成度</span>
            <input className="input" type="number" min={0} max={100} name="progress" value={progressValue} onChange={(e) => setProgressValue(e.target.value)} />
          </label>

          {draftAt ? (
            <div className="tiny" style={{ color: "var(--brand-700)", background: "var(--brand-50)", border: "1px solid var(--brand-line)", borderRadius: "var(--radius-xs)", padding: "6px 8px", display: "flex", gap: 8, alignItems: "center" }}>
              <span>已恢复草稿（{new Date(draftAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}）</span>
              <button className="btn btn-ghost btn-sm" type="button" onClick={discard}>放弃草稿</button>
            </div>
          ) : null}

          {state.error ? (
            <div className="state-error">
              <span>{state.error}</span>
              {state.conflict ? <button className="btn btn-ghost btn-sm" name="force" value="1">覆盖保存</button> : null}
            </div>
          ) : null}
          {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已保存</div> : null}

          <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
            {pending ? "保存中…" : "保存"}
          </button>
          <span className="tiny dim">草稿自动保存在本机；保存使用乐观锁（updatedAt），冲突时可覆盖保存。</span>
        </form>
      </div>
    </div>
  );
}
