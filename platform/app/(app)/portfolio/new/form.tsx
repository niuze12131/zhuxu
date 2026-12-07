"use client";

import Link from "next/link";

import { useActionState } from "react";
import { createProject, type CreateState } from "./actions";
import { TEMPLATE_LABEL, TEMPLATE_PHASES } from "@/lib/domain/project-template";

export function CreateProjectForm({
  users,
  pms,
  year,
  today,
  plus90,
  defaultManagerId,
  defaultPmId,
}: {
  users: { id: number; name: string }[];
  pms: { id: number; name: string }[];
  year: number;
  today: string;
  plus90: string;
  defaultManagerId: number;
  defaultPmId?: number;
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
          <div className="tpl-panel">
            <div className="tpl-head">
              <div>
                <div className="tpl-title">
                  阶段模板
                  <span className="badge badge-outline" style={{ fontWeight: 500, marginLeft: 8 }}>{TEMPLATE_LABEL}</span>
                </div>
                <div className="tpl-sub">按项目周期平均分配，覆盖调研到后期维护的 12 个阶段</div>
              </div>
              <label className="tpl-switch">
                <input type="checkbox" name="useTemplate" value="1" />
                <span className="tpl-track" aria-hidden><i /></span>
                <span className="tpl-switch-text">创建后生成阶段</span>
              </label>
            </div>

            <ol className="tpl-steps">
              {TEMPLATE_PHASES.map((phase, i) => (
                <li className="tpl-step" key={phase}>
                  <span className="tpl-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="tpl-name">{phase.replace(/^\d+_/, "")}</span>
                </li>
              ))}
            </ol>

            <p className="tpl-hint">
              不勾选则创建空项目，之后可自行建阶段；也可以在「编辑项目 → 阶段模板」里按需补齐。
            </p>
          </div>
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
