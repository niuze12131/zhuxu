"use client";

import { useState } from "react";

/** 把指定区域渲染为 A4 PDF 下载（纯客户端，无需服务端 Chromium） */
export function ExportPdf({
  target,
  filename,
  label = "导出 PDF",
  blocks,
}: {
  target: string;
  filename: string;
  label?: string;
  /** 按块导出：每块尽量完整落在同一页（避免标题孤行） */
  blocks?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    const el = document.querySelector<HTMLElement>(target);
    if (!el) {
      setError("没有找到要导出的内容");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas-pro"),
        import("jspdf"),
      ]);
      // 导出时收窄版心，避免整页缩放到 A4 后字太小
      document.documentElement.classList.add("pdf-mode");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const options = {
        scale: 1.5,
        backgroundColor: "#ffffff",
        useCORS: true,
        onclone: (doc: Document) => {
          doc.querySelectorAll(".no-print, .report-actions, .page-actions, .flash-toast").forEach((n) => n.remove());
        },
      } as const;

      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 22;
      const usableW = pageW - margin * 2;
      const usableH = pageH - margin * 2;

      function paint(canvas: HTMLCanvasElement, x: number, y: number, w: number) {
        const h = canvas.height * (w / canvas.width);
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", x, y, w, h);
        return h;
      }

      if (blocks) {
        const nodes = [...el.querySelectorAll<HTMLElement>(blocks)].filter((n) => !n.classList.contains("no-print"));
        let top = margin;
        let painted = 0;
        for (const node of nodes) {
          const canvas = await html2canvas(node, options);
          const hPt = canvas.height * (usableW / canvas.width);
          if (hPt <= usableH) {
            // 整块放得下：放不下就另起一页，绝不从中间切断
            if (top > margin && top + hPt > pageH - margin) {
              pdf.addPage();
              top = margin;
            }
            paint(canvas, margin, top, usableW);
            top += hPt + 10;
            painted += 1;
            continue;
          }
          // 超长块才切片
          let offset = 0;
          while (offset < canvas.height) {
            const remainingPt = pageH - margin - top;
            const pxPerPt = canvas.width / usableW;
            const maxPx = Math.floor(remainingPt * pxPerPt);
            if (maxPx < 60) {
              pdf.addPage();
              top = margin;
              continue;
            }
            const hPx = Math.min(maxPx, canvas.height - offset);
            const slice = document.createElement("canvas");
            slice.width = canvas.width;
            slice.height = hPx;
            const ctx = slice.getContext("2d");
            if (!ctx) throw new Error("无法创建画布");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, slice.width, hPx);
            ctx.drawImage(canvas, 0, offset, canvas.width, hPx, 0, 0, canvas.width, hPx);
            const slicePt = paint(slice, margin, top, usableW);
            top += slicePt;
            offset += hPx;
            painted += 1;
            if (offset < canvas.height) {
              pdf.addPage();
              top = margin;
            } else {
              top += 10;
            }
          }
        }
        if (painted === 0) throw new Error("没有可导出的内容");
      } else {
        const canvas = await html2canvas(el, options);
        const pxPerPt = canvas.width / usableW;
        const sliceHeight = Math.floor(usableH * pxPerPt);
        let y = 0;
        let page = 0;
        while (y < canvas.height) {
          const h = Math.min(sliceHeight, canvas.height - y);
          const slice = document.createElement("canvas");
          slice.width = canvas.width;
          slice.height = h;
          const ctx = slice.getContext("2d");
          if (!ctx) throw new Error("无法创建画布");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, slice.width, h);
          ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
          if (page > 0) pdf.addPage();
          pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, usableW, h / pxPerPt);
          y += h;
          page += 1;
        }
      }
      const name = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
      const url = URL.createObjectURL(pdf.output("blob"));
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      setError(e instanceof Error ? `导出失败：${e.message}` : "导出失败");
    } finally {
      document.documentElement.classList.remove("pdf-mode");
      setBusy(false);
    }
  }

  return (
    <div className="export-pdf">
      <button className="btn btn-primary btn-sm" type="button" onClick={run} disabled={busy}>
        {busy ? "生成中…" : label}
      </button>
      {error ? <span className="tiny" style={{ color: "var(--red)" }}>{error}</span> : null}
    </div>
  );
}
