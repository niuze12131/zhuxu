"use client";

import Link from "next/link";

import { useActionState, useState } from "react";
import { createProject, type CreateState } from "./actions";
import { TEMPLATE_LABEL, TEMPLATE_PHASES, type ProjectTemplate } from "@/lib/domain/project-template";

export function CreateProjectForm({
  users,
  pms,
  year,
  today,
  plus90,
  defaultManagerId,
  defaultPmId,
  defaultTemplate,
}: {
  users: { id: number; name: string }[];
  pms: { id: number; name: string }[];
  year: number;
  today: string;
  plus90: string;
  defaultManagerId: number;
  defaultPmId?: number;
  defaultTemplate: ProjectTemplate;
}) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createProject, {});
  const [template, setTemplate] = useState<ProjectTemplate>(defaultTemplate);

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
          <span className="field-label">项目经理<span className="req">*</span></span>
          <select className="select" name="pmId" defaultValue={defaultPmId ?? 0} required>
            {pms.length === 0 ? <option value={0} disabled>请先在平台设置里指定全局项目经理</option> : null}
            {pms.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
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
        <div className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">阶段模板</span>
          <div className="tpl-grid">
            {(Object.keys(TEMPLATE_PHASES) as ProjectTemplate[]).map((key) => (
              <label key={key} className={`tpl-card${template === key ? " is-on" : ""}`}>
                <input type="radio" name="templateCode" value={key} checked={template === key} onChange={() => setTemplate(key)} />
                <span className="tpl-name">{TEMPLATE_LABEL[key]}</span>
                <span className="tpl-phases">{TEMPLATE_PHASES[key].map((p) => `阶段：${p}`).join(" → ")}</span>
              </label>
            ))}
          </div>
          <span className="field-hint">创建后按模板生成阶段工作包；之后可在「编辑项目」里补齐缺失阶段。</span>
        </div>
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
      <p className="tiny dim">
            项目经理必须由全局角色为「项目经理」的账号担任；创建人不会自动成为项目经理。项目角色由平台设置里的全局角色决定。
          </p>
    </form>
  );
}
