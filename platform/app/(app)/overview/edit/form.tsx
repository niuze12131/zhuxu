"use client";

import Link from "next/link";

import { useActionState } from "react";
import { saveProject, type EditProjectState } from "./actions";

export function EditProjectForm({
  project,
}: {
  project: {
    id: number;
    name: string;
    client: string;
    status: string;
    health: string;
    visibility: string;
    managerId: number;
    managers: { id: number; name: string }[];
    startDate: string;
    dueDate: string;
    warrantyStart: string;
    warrantyEnd: string;
    warrantySla: string;
  };
}) {
  const [state, action, pending] = useActionState<EditProjectState, FormData>(saveProject, {});

  return (
    <form action={action} className="set-form">
      <input type="hidden" name="projectId" value={project.id} />

      <section className="fs-sec">
        <div className="fs-sec-head">
          <h2>项目</h2>
          <span className="fs-sec-note">名称、客户与角色</span>
        </div>
        <div className="set-grid">
          <label className="field fs-span2">
            <span className="field-label">项目名称<span className="req">*</span></span>
            <input className="input" name="name" defaultValue={project.name} required />
          </label>
          <label className="field fs-span2">
            <span className="field-label">甲方 / 客户<span className="req">*</span></span>
            <input className="input" name="client" defaultValue={project.client} required />
          </label>
          <label className="field">
            <span className="field-label">项目状态</span>
            <select className="select" name="status" defaultValue={project.status}>
              <option value="planning">规划中</option>
              <option value="active">进行中</option>
              <option value="paused">暂停</option>
              <option value="delivered">已交付</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">健康度</span>
            <select className="select" name="health" defaultValue={project.health}>
              <option value="normal">正常</option>
              <option value="at_risk">有风险</option>
              <option value="critical">严重</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">项目负责人</span>
            <select className="select" name="managerId" defaultValue={project.managerId}>
              {project.managers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">项目可见性</span>
            <select className="select" name="visibility" defaultValue={project.visibility}>
              <option value="members">仅成员可见</option>
              <option value="org">组织内公开（非成员只读）</option>
            </select>
          </label>
        </div>
      </section>

      <section className="fs-sec">
        <div className="fs-sec-head">
          <h2>计划与质保</h2>
          <span className="fs-sec-note">质保状态由「质保到期」自动推导</span>
        </div>
        <div className="set-grid">
          <label className="field">
            <span className="field-label">开始日期<span className="req">*</span></span>
            <input className="input" type="date" name="startDate" defaultValue={project.startDate} required />
          </label>
          <label className="field">
            <span className="field-label">计划完成<span className="req">*</span></span>
            <input className="input" type="date" name="dueDate" defaultValue={project.dueDate} required />
          </label>
          <label className="field">
            <span className="field-label">质保开始（可空）</span>
            <input className="input" type="date" name="warrantyStart" defaultValue={project.warrantyStart} />
          </label>
          <label className="field">
            <span className="field-label">质保到期（可空）</span>
            <input className="input" type="date" name="warrantyEnd" defaultValue={project.warrantyEnd} />
          </label>
          <label className="field fs-span2">
            <span className="field-label">质保 SLA（可选）</span>
            <input className="input" name="warrantySla" defaultValue={project.warrantySla} placeholder="例如：7×24 响应 2 小时" />
            <span className="field-hint">质保状态由「质保到期」自动推导（在保 / 临期 / 已过保），不需要手工维护。</span>
          </label>
        </div>
      </section>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}

      <div className="set-actions">
        <span className="tiny dim">保存后立即生效，更新于取保存时间。</span>
        <Link className="btn btn-ghost" href="/overview">取消</Link>
        <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "保存中…" : "保存"}</button>
      </div>
    </form>
  );
}
