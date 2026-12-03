"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createVuln, type VulnCreateState } from "./actions";

export function VulnForm({ members, today }: { members: { id: number; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState<VulnCreateState, FormData>(createVuln, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">漏洞标题<span className="req">*</span></span>
        <input className="input" name="title" placeholder="例如：登录接口未限制失败次数" required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">来源</span>
          <input className="input" name="source" placeholder="渗透测试 / 代码审计 / 客户反馈" defaultValue="渗透测试" required />
        </label>
        <label className="field">
          <span className="field-label">资产 / 系统</span>
          <input className="input" name="asset" placeholder="例如：园区门户" required />
        </label>
        <label className="field">
          <span className="field-label">类型</span>
          <input className="input" name="type" placeholder="例如：越权 / 注入 / 配置" defaultValue="配置缺陷" required />
        </label>
        <label className="field">
          <span className="field-label">等级</span>
          <select className="select" name="level" defaultValue="mid">
            <option value="critical">严重</option>
            <option value="high">高</option>
            <option value="mid">中</option>
            <option value="low">低</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">CVSS（可选）</span>
          <input className="input" name="cvss" type="number" step="0.1" min={0} max={10} placeholder="0-10" />
        </label>
        <label className="field">
          <span className="field-label">负责人</span>
          <select className="select" name="ownerId" defaultValue={members[0]?.id ?? 0}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">发现日期</span>
          <input className="input" type="date" name="foundAt" defaultValue={today} required />
        </label>
        <label className="field">
          <span className="field-label">整改期限</span>
          <input className="input" type="date" name="dueAt" defaultValue={today} required />
        </label>
      </div>
      <label className="field">
        <span className="field-label">漏洞描述<span className="req">*</span></span>
        <textarea className="input" name="description" rows={3} placeholder="复现步骤、影响范围" required />
      </label>
      <label className="field">
        <span className="field-label">整改计划（可选）</span>
        <textarea className="input" name="plan" rows={2} placeholder="修复方案、验证方式" />
      </label>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "登记中…" : "登记漏洞"}</button>
        <Link className="btn btn-ghost btn-sm" href="/vulns">取消</Link>
      </div>
    </form>
  );
}
