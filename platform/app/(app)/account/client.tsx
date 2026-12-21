"use client";

import { useActionState } from "react";
import { changePassword, revokeOtherSessions, revokeSession, saveNotify, saveSkin, type FormState } from "./actions";

const SKINS: { skin: string; pxtheme: string; name: string }[] = [
  { skin: "default", pxtheme: "", name: "常规" },
  { skin: "neon", pxtheme: "", name: "霓虹" },
  { skin: "candy", pxtheme: "", name: "糖果" },
  { skin: "pop", pxtheme: "", name: "新粗野" },
  { skin: "hud", pxtheme: "", name: "指挥舱" },
  { skin: "noel", pxtheme: "", name: "圣诞 · 灯火" },
  { skin: "pixel", pxtheme: "matrix", name: "像素·矩阵绿" },
  { skin: "pixel", pxtheme: "famicom", name: "像素·红白机" },
  { skin: "pixel", pxtheme: "paper", name: "像素·复古纸张" },
  { skin: "pixel", pxtheme: "snes", name: "像素·16-BIT" },
];

const EVENTS: { key: string; label: string }[] = [
  { key: "assign", label: "指派给我" },
  { key: "due", label: "到期与逾期" },
  { key: "comment", label: "评论与 @" },
  { key: "status", label: "状态变更" },
  { key: "weekly", label: "每周摘要" },
];

export function PasswordForm() {
  const [pwd, pwdAction, pwdPending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">修改密码</div><div className="right"><span className="tiny dim">改密后其他设备立即失效</span></div></div>
      <div className="card-body">
        <form action={pwdAction} className="set-form">
          <div className="set-grid">
            <label className="field fs-span2">
              <span className="field-label">当前密码</span>
              <input className="input" type="password" name="current" placeholder="输入当前密码" autoComplete="current-password" />
            </label>
            <label className="field">
              <span className="field-label">新密码</span>
              <input className="input" type="password" name="next" placeholder="至少 10 位，含字母与数字" autoComplete="new-password" />
            </label>
            <label className="field">
              <span className="field-label">确认新密码</span>
              <input className="input" type="password" name="confirm" placeholder="再次输入新密码" autoComplete="new-password" />
            </label>
          </div>
          {pwd.error ? <div className="state-error"><span>{pwd.error}</span></div> : null}
          {pwd.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{pwd.message}</div> : null}
          <div className="set-actions">
            <span className="tiny dim">密码至少 10 位、含字母与数字；改密后其他设备立即失效。</span>
            <button className="btn btn-primary" type="submit" disabled={pwdPending}>
              {pwdPending ? "更新中…" : "更新密码"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AppearancePicker({ skin, pxtheme }: { skin: string; pxtheme: string }) {
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">外观</div><div className="right"><span className="tiny dim">10 套 · 存 UserPreference</span></div></div>
      <div className="card-body">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {SKINS.map((s) => {
            const on = s.skin === skin && (s.skin !== "pixel" || s.pxtheme === (pxtheme || "paper"));
            return (
              <form key={`${s.skin}-${s.pxtheme}`} action={saveSkin}>
                <input type="hidden" name="skin" value={s.skin} />
                <input type="hidden" name="pxtheme" value={s.pxtheme} />
                <button className={`btn btn-ghost btn-sm ${on ? "is-on" : ""}`} style={{ width: "100%", justifyContent: "center", borderColor: on ? "var(--brand)" : undefined }}>
                  {s.name}
                </button>
              </form>
            );
          })}
        </div>
        <p className="tiny dim" style={{ marginTop: 10 }}>个人偏好优先于组织默认；可在「平台设置 → 全局外观」修改组织默认。</p>
      </div>
    </div>
  );
}

export function NotifyMatrix({ notify }: { notify: Record<string, boolean> }) {
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">通知</div><div className="right"><span className="tiny dim">站内始终开启 · 邮件/IM 按通道配置</span></div></div>
      <div className="card-body">
        <form action={saveNotify} className="set-form">
          <table className="data" style={{ fontSize: 11.5 }}>
            <thead><tr><th>事件</th><th style={{ width: 60 }}>站内</th><th style={{ width: 60 }}>邮件</th><th style={{ width: 60 }}>IM</th></tr></thead>
            <tbody>
              {EVENTS.map((e) => (
                <tr key={e.key}>
                  <td>{e.label}</td>
                  <td><input type="checkbox" checked disabled aria-label={`${e.label} 站内`} /></td>
                  <td><input type="checkbox" name={`email.${e.key}`} defaultChecked={notify[`${e.key}.email`] ?? e.key !== "comment"} aria-label={`${e.label} 邮件`} /></td>
                  <td><input type="checkbox" name={`im.${e.key}`} defaultChecked={notify[`${e.key}.im`] ?? e.key === "comment"} aria-label={`${e.label} IM`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="set-actions">
            <span className="tiny dim">站内始终开启；邮件 / IM 按事件分别设置。</span>
            <button className="btn btn-primary" type="submit">保存通知偏好</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SessionList({
  sessions,
  total,
}: {
  sessions: { id: number; device: string; ip: string; location: string | null; lastActiveAt: string; current: boolean }[];
  total: number;
}) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">登录设备</div>
        <div className="right"><span className="tiny dim">共 {total} 台 · 显示最近 {sessions.length} 台</span></div>
      </div>
      <div className="card-body" style={{ display: "grid", gap: 8 }}>
        {sessions.map((s) => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="sm">{s.device}{s.current ? <span className="badge badge-green" style={{ marginLeft: 6 }}>当前</span> : null}</div>
              <div className="tiny dim">{s.ip}{s.location ? ` · ${s.location}` : ""} · 最近 {s.lastActiveAt}</div>
            </div>
            {s.current ? null : (
              <form action={revokeSession}>
                <input type="hidden" name="sessionId" value={s.id} />
                <button className="btn btn-ghost btn-sm" type="submit">退出</button>
              </form>
            )}
          </div>
        ))}
        {total > 1 ? (
          <form action={revokeOtherSessions} style={{ marginTop: 4 }}>
            <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>退出其他所有设备</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
