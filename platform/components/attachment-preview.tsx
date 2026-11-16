"use client";

import { useEffect, useState } from "react";

export function AttachmentPreview({ id, filename, mimeType }: { id: number; filename: string; mimeType: string }) {
  const [open, setOpen] = useState(false);
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";
  const previewable = isImage || isPdf || mimeType.startsWith("text/");
  const url = `/api/attachments/${id}`;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!previewable) {
    return <a href={url}>{filename}</a>;
  }

  return (
    <>
      <a
        href={url}
        onClick={(e) => { e.preventDefault(); setOpen(true); }}
        title={isImage ? "点击预览图片" : isPdf ? "点击预览 PDF" : "点击预览文本"}
      >
        {filename}
      </a>

      {open ? (
        <div className="pal-mask" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="preview-box" role="dialog" aria-modal="true" aria-label={`预览 ${filename}`}>
            <div className="preview-head">
              <span className="sm strong ellipsis">{filename}</span>
              <a className="btn btn-ghost btn-sm" href={url} download>下载</a>
              <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>关闭</button>
            </div>
            <div className="preview-body">
              {isImage ? <img src={url} alt={filename} /> : <iframe src={url} title={filename} />}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
