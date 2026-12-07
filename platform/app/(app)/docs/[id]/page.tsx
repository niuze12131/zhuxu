export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { fmtDT } from "@/lib/format";
import { UploadForm } from "./upload-form";
import { DocEditForm } from "./edit-form";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { AttachmentPreview } from "@/components/attachment-preview";

export default async function DocDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await prisma.document.findUnique({
    where: { id: Number(id) },
    select: {
      id: true, projectId: true, title: true, category: true, version: true, body: true, createdAt: true, deletedAt: true,
      deliverables: { orderBy: { id: "asc" }, select: { id: true, deliverable: { select: { id: true, title: true, status: true } } } },
      attachments: { orderBy: { createdAt: "desc" }, select: { id: true, filename: true, mimeType: true, size: true, createdAt: true, version: true, supersedesId: true } },
    },
  });
  if (!doc || doc.deletedAt) notFound();
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, doc.projectId) : null;
  const editable = Boolean(membership && can(membership.role, "doc.manage", { isAdmin: user?.isAdmin }));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/docs" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 文档</Link>
            {doc.title}
          </h1>
          <div className="page-sub">{doc.category} · v{doc.version ?? "1"} · 创建于 {fmtDT(doc.createdAt)}</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {doc.body ? (
            <div className="card">
              <div className="card-head"><div className="card-title">正文</div></div>
              <div className="card-body">
                <pre className="doc-body">{doc.body}</pre>
              </div>
            </div>
          ) : null}

          {doc.deliverables.length > 0 ? (
            <div className="card">
              <div className="card-head"><div className="card-title">所属交付物</div></div>
              <div className="card-body" style={{ display: "grid", gap: 6 }}>
                {doc.deliverables.map((x) => (
                  <div key={x.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <a className="sm" href={`/deliverables/${x.deliverable.id}`} style={{ flex: 1 }}>{x.deliverable.title}</a>
                    <span className="badge badge-outline">{x.deliverable.status}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="card">
            <div className="card-head"><div className="card-title">附件</div><div className="right"><span className="tiny dim">{doc.attachments.length} 个</span></div></div>
            <div className="card-body" style={{ padding: doc.attachments.length ? 0 : undefined }}>
              {doc.attachments.length ? (
                <table className="data">
                  <thead><tr><th>文件</th><th style={{ width: 56 }} className="col-num">版本</th><th style={{ width: 80 }} className="col-num">大小</th><th style={{ width: 110 }} className="col-num">上传时间</th></tr></thead>
                  <tbody>
                    {doc.attachments.map((a) => {
                      const newest = !doc.attachments.some((x) => x.supersedesId === a.id);
                      return (
                        <tr key={a.id}>
                          <td>
                            <span style={{ color: newest ? undefined : "var(--text-3)" }}><AttachmentPreview id={a.id} filename={a.filename} mimeType={a.mimeType} /></span>
                            {newest ? null : <span className="tiny dim">（已被新版本替换）</span>}
                            <div className="tiny dim">{a.mimeType}</div>
                          </td>
                          <td className="col-num sm mono">v{a.version}</td>
                          <td className="col-num sm dim">{Math.max(1, Math.round(a.size / 1024))} KB</td>
                          <td className="col-num sm dim">{fmtDT(a.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : <span className="sm dim">还没有附件，上传第一份材料。</span>}
            </div>
          </div>
        </div>
        <div className="stack">
          <DocEditForm doc={{ id: doc.id, title: doc.title, category: doc.category }} editable={editable} />
          <UploadForm documentId={doc.id} attachments={doc.attachments.filter((a) => !doc.attachments.some((x) => x.supersedesId === a.id)).map((a) => ({ id: a.id, filename: a.filename, version: a.version }))} />
          <div className="card">
            <div className="card-head"><div className="card-title">限制</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              单个文件 ≤ 5MB；支持 PDF / Word / Excel / 图片 / 文本。<br />
              上传写审计日志；下载需项目成员身份。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
