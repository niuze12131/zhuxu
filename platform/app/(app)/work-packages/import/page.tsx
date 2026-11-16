export const dynamic = "force-dynamic";

import Link from "next/link";
import { prisma } from "@/lib/db";
import { fmtDT } from "@/lib/format";
import { ImportForm } from "./form";

export default async function ImportPage() {
  const jobs = await prisma.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 });

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">导入工作包</h1>
          <div className="page-sub">CSV / XLSX → 解析校验 → 导入 · 缺截止日期按「开始 + 3 天」自动补齐 · 上限 2,000 行</div>
        </div>
        <div className="page-actions">
          <Link className="btn btn-ghost btn-sm" href="/work-packages">返回列表</Link>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <ImportForm />
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">最近导入</div><div className="right"><span className="tiny dim">{jobs.length} 次</span></div></div>
            <div className="card-body" style={{ padding: jobs.length ? 0 : undefined }}>
              {jobs.length ? (
                <table className="data">
                  <thead><tr><th>文件</th><th style={{ width: 60 }} className="col-num">总行</th><th style={{ width: 60 }} className="col-num">成功</th><th style={{ width: 60 }} className="col-num">失败</th><th style={{ width: 90 }} className="col-num">时间</th></tr></thead>
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="sm">{j.filename}<div className="tiny dim">{j.status === "partial" ? "部分成功" : "全部成功"}</div></td>
                        <td className="col-num sm">{j.totalRows}</td>
                        <td className="col-num sm">{j.successRows}</td>
                        <td className="col-num sm" style={{ color: j.failedRows ? "var(--red)" : undefined }}>{j.failedRows}</td>
                        <td className="col-num sm dim">{fmtDT(j.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <span className="sm dim">还没有导入记录。</span>}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">字段说明</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              主题（必填）· 类型（阶段/任务/里程碑，默认任务）<br />
              负责人（须为项目成员，可空）<br />
              开始/结束日期（YYYY-MM-DD，结束缺失自动 +3 天）<br />
              预估工时（小时，可空）· 状态（未开始/进行中/阻塞/已完成）<br />
              优先级（高/中/低）· 备注（不导入）
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
