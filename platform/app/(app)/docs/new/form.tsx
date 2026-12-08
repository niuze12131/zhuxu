"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createDocument, type DocCreateState } from "../actions";

export function DocForm({ projects, defaultProjectId }: { projects: { id: number; name: string }[]; defaultProjectId: number }) {
  const [state, action, pending] = useActionState<DocCreateState, FormData>(createDocument, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">归属项目<span className="req">*</span></span>
        <select className="select" name="projectId" defaultValue={defaultProjectId}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="field-label">标题<span className="req">*</span></span>
        <input className="input" name="title" placeholder="例如：数据迁移方案说明书" required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">分类</span>
          <select className="select" name="category" defaultValue="design">
            <option value="requirement">需求</option>
            <option value="design">设计</option>
            <option value="acceptance">验收</option>
            <option value="security">安全</option>
            <option value="weekly">周报</option>
            <option value="other">其他</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">版本（可选）</span>
          <input className="input" name="version" placeholder="v1" />
        </label>
      </div>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "创建中…" : "创建文档"}</button>
        <Link className="btn btn-ghost btn-sm" href="/docs">取消</Link>
      </div>
      <p className="tiny dim">创建后自动跳到详情页，可继续上传附件（pdf/docx/xlsx/png/jpg/txt/md，≤5MB）。</p>
    </form>
  );
}
