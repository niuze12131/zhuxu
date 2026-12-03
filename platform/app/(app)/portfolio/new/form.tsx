"use client";

import Link from "next/link";

import { useActionState } from "react";
import { createProject, type CreateState } from "./actions";

export function CreateProjectForm({
  users,
  year,
  today,
  plus90,
  defaultManagerId,
}: {
  users: { id: number; name: string }[];
  year: number;
  today: string;
  plus90: string;
  defaultManagerId: number;
}) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createProject, {});

  return (
    <form action={action} className="set-form">
      <div className="set-grid">
        <div className="field">
          <span className="field-label">项目编号</span>
          <div className="input mono" style={{ display: "flex", alignItems: "center", background: "var(--canvas)", color: "var(--text-2)" }}>
            PRJ-{year}-NNN<span className="tiny dim" style={{ marginLeft: 8 }}>创建后按年度顺序自动分配</span>
          </div>
        </div>
        <label className="field">
          <span className="field-label">项目名称<span className="req">*</span></span>
          <input className="input" name="name" placeholder="例如：园区能耗监测二期" required />
        </label>
        <label className="field">
          <span className="field-label">甲方 / 客户<span className="req">*</span></span>
          <input className="input" name="client" placeholder="例如：滨江高新区管委会" required />
        </label>
        <label className="field">
          <span className="field-label">项目负责人<span className="req">*</span></span>
          <select className="select" name="managerId" defaultValue={defaultManagerId}>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">项目状态</span>
          <select className="select" name="status" defaultValue="planning">
            <option value="planning">规划中</option>
            <option value="active">进行中</option>
            <option value="paused">暂停</option>
            <option value="delivered">已交付</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">健康度</span>
          <select className="select" name="health" defaultValue="normal">
            <option value="normal">正常</option>
            <option value="at_risk">有风险</option>
            <option value="critical">严重</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">开始日期<span className="req">*</span></span>
          <input className="input" type="date" name="startDate" defaultValue={today} required />
        </label>
        <label className="field">
          <span className="field-label">计划完成<span className="req">*</span></span>
          <input className="input" type="date" name="dueDate" defaultValue={plus90} required />
        </label>
        <label className="field">
          <span className="field-label">质保到期（可空）</span>
          <input className="input" type="date" name="warrantyEnd" />
        </label>
      </div>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}

      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
          {pending ? "创建中…" : "创建项目"}
        </button>
        <Link className="btn btn-ghost btn-sm" href="/portfolio">取消</Link>
      </div>
      <p className="tiny dim">创建后可在「成员与权限」里继续加人；工作包、台账从零开始。</p>
    </form>
  );
}
