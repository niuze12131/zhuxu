"use client";

import { useState } from "react";
import { setBaseline } from "./actions";

/**
 * 设基线：内联展开一个理由输入，提交后由服务端建版本。
 * 不引入弹窗库 —— 一个输入框就够，避免为单点操作加一层遮罩。
 */
export function SetBaselineButton({ projectId, version }: { projectId: number; version: number }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen(true)}>
        设基线（当前 v{version}）
      </button>
    );
  }

  return (
    <form action={setBaseline} className="baseline-form">
      <input type="hidden" name="projectId" value={projectId} />
      <input
        className="input"
        name="reason"
        placeholder="基线变更理由（≥ 10 字）"
        minLength={10}
        required
        autoFocus
        style={{ width: 220, height: 28, fontSize: 12 }}
      />
      <button className="btn btn-sm" type="submit">确认设基线</button>
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen(false)}>取消</button>
    </form>
  );
}
