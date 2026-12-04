export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getMeeting } from "@/lib/data/collab";
import { fmtDT, fmtYMD } from "@/lib/format";
import { addAgendaItem, addDecision } from "../actions";

export default async function MeetingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMeeting(Number(id));
  if (!m) notFound();

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/meetings" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 会议</Link>
            {m.title}
          </h1>
          <div className="page-sub">{fmtDT(m.startAt)} — {fmtDT(m.endAt)}<span className="dim">·</span>{m.location ?? "未定地点"}</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">议程</div><div className="right"><span className="tiny dim">{m.items.length} 项</span></div></div>
            <div className="card-body">
              {m.items.length === 0 ? <span className="sm dim">暂无议程。</span> : (
                <ol className="sm" style={{ lineHeight: 2, paddingLeft: 18 }}>
                  {m.items.map((i) => <li key={i.id}>{i.title}</li>)}
                </ol>
              )}
              <form action={addAgendaItem} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 8 }}>
                <input type="hidden" name="meetingId" value={m.id} />
                <input className="input" name="title" placeholder="追加一项议程…" style={{ flex: 1 }} />
                <button className="btn btn-ghost btn-sm" type="submit">添加</button>
              </form>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">决议</div><div className="right"><span className="tiny dim">{m.decisions.length} 条</span></div></div>
            <div className="card-body" style={{ padding: m.decisions.length ? 0 : undefined }}>
              {m.decisions.length ? (
                <table className="data">
                  <thead><tr><th>决议</th><th style={{ width: 100 }}>截止</th></tr></thead>
                  <tbody>
                    {m.decisions.map((d) => (
                      <tr key={d.id}><td className="sm">{d.text}</td><td className="sm dim">{d.dueDate ? fmtYMD(d.dueDate) : "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
              ) : <span className="sm dim">尚无决议。</span>}
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">记录决议</div></div>
            <div className="card-body">
              <form action={addDecision} style={{ display: "grid", gap: 8 }}>
                <input type="hidden" name="meetingId" value={m.id} />
                <textarea className="input" name="text" rows={3} placeholder="决议内容（≥ 5 字）" />
                <input className="input" type="date" name="dueDate" />
                <button className="btn btn-primary btn-sm" type="submit">添加决议</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
