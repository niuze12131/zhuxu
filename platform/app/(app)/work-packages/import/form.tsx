"use client";

import { useActionState } from "react";
import { runImport, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(runImport, {});

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">上传文件</div><div className="right"><a className="tiny" href="/api/import-template">下载 CSV 模板</a><span className="dim"> · </span><a className="tiny" href="/api/import-template?format=xlsx">下载 XLSX 模板</a></div></div>
      <div className="card-body">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
            fd.set("dryRun", submitter?.value ?? "1");
            action(fd);
          }}
          style={{ display: "grid", gap: 12 }}
        >
          <input className="input" type="file" name="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" />
          <div className="row" style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-primary btn-sm" type="submit" name="dryRun" value="1" disabled={pending}>
              {pending ? "处理中…" : "解析并预览"}
            </button>
            <button className="btn btn-ghost btn-sm" type="submit" name="dryRun" value="0" disabled={pending}>
              确认导入
            </button>
          </div>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
        </form>

        {state.preview ? (
          <div style={{ marginTop: 14 }}>
            <div className="tiny dim" style={{ marginBottom: 6 }}>
              共 {state.preview.total} 行 · 可导入 {state.preview.ok} · 自动修正 {state.preview.fixed} · 失败 {state.preview.failed}
            </div>
            {state.preview.errors.length ? (
              <div className="state-error" style={{ display: "block", marginBottom: 8 }}>
                {state.preview.errors.map((e) => <div key={e.line} className="tiny">第 {e.line} 行：{e.message}</div>)}
              </div>
            ) : null}
            {state.imported ? (
              <div className="tiny" style={{ color: "var(--brand)" }}>
                已导入 {state.imported.created} 条（修正 {state.imported.fixed}），任务编号 {state.jobId ? `#${state.jobId}` : ""} 已记录
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
