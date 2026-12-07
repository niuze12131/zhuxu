"use client";

import { useActionState } from "react";
import { createAndLinkDocument, linkDocument, unlinkDocument, type MaterialState } from "./actions";

export function MaterialsPanel({
  deliverableId,
  linked,
  candidates,
  editable,
  accepted,
}: {
  deliverableId: number;
  linked: { id: number; title: string; category: string }[];
  candidates: { id: number; title: string; category: string }[];
  editable: boolean;
  accepted: boolean;
}) {
  const [linkState, linkAction, linking] = useActionState<MaterialState, FormData>(linkDocument, {});
  const [createState, createAction, creating] = useActionState<MaterialState, FormData>(createAndLinkDocument, {});

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">验收支撑材料</div>
        <div className="right"><span className="tiny dim">{linked.length} 份文档{accepted ? " · 验收材料已归档" : ""}</span></div>
      </div>
      <div className="card-body" style={{ display: "grid", gap: 10 }}>
        {linked.length === 0 ? <span className="sm dim">还没有关联文档。</span> : (
          <div style={{ display: "grid", gap: 6 }}>
            {linked.map((d) => (
              <div key={d.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <a className="sm" href={`/docs/${d.id}`} style={{ flex: 1 }}>{d.title}</a>
                <span className="badge badge-outline">{d.category}</span>
                {editable ? (
                  <form action={unlinkDocument}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="btn btn-ghost btn-sm" type="submit">解除</button>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {editable ? (
          <>
            <form action={linkAction} style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
              <input type="hidden" name="deliverableId" value={deliverableId} />
              <label className="field" style={{ flex: 1, minWidth: 220 }}>
                <span className="field-label">关联已有文档</span>
                <select className="select" name="documentId" defaultValue="">
                  <option value="" disabled>选择文档库里的文档…</option>
                  {candidates.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
              </label>
              <button className="btn btn-ghost btn-sm" type="submit" disabled={linking}>{linking ? "关联中…" : "关联"}</button>
              {linkState.error ? <span className="tiny" style={{ color: "var(--red)" }}>{linkState.error}</span> : null}
            </form>

            <form action={createAction} style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
              <input type="hidden" name="deliverableId" value={deliverableId} />
              <label className="field" style={{ flex: 1, minWidth: 220 }}>
                <span className="field-label">新建文档并关联</span>
                <input className="input" name="title" placeholder="例如：平台部署手册（终版）" />
              </label>
              <label className="field" style={{ width: 150 }}>
                <span className="field-label">分类</span>
                <select className="select" name="category" defaultValue="acceptance">
                  <option value="acceptance">验收</option>
                  <option value="requirement">需求</option>
                  <option value="design">设计</option>
                  <option value="security">安全</option>
                  <option value="other">其他</option>
                </select>
              </label>
              <button className="btn btn-primary btn-sm" type="submit" disabled={creating}>{creating ? "创建中…" : "新建并关联"}</button>
              {createState.error ? <span className="tiny" style={{ color: "var(--red)" }}>{createState.error}</span> : null}
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
}
