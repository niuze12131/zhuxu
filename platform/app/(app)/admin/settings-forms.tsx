"use client";

import { useActionState, useState } from "react";
import { saveOrganization, saveOrgAppearance, type SettingsState } from "./settings-actions";

const SKINS = [
  { skin: "pixel", pxtheme: "paper", name: "像素 · 复古纸张" },
  { skin: "pixel", pxtheme: "matrix", name: "像素 · 矩阵绿" },
  { skin: "pixel", pxtheme: "famicom", name: "像素 · 红白机" },
  { skin: "pixel", pxtheme: "snes", name: "像素 · 16-BIT" },
  { skin: "default", pxtheme: "", name: "常规（浅灰）" },
  { skin: "neon", pxtheme: "", name: "霓虹" },
  { skin: "candy", pxtheme: "", name: "糖果" },
  { skin: "pop", pxtheme: "", name: "新粗野" },
  { skin: "hud", pxtheme: "", name: "指挥舱" },
];

export function OrgForm({
  org,
}: {
  org: {
    name: string;
    shortName: string;
    domain: string | null;
    timezone: string;
    locale: string;
    defaultTemplate: string;
    allowSelfRegister: boolean;
    weeklyAutoEnabled: boolean;
    weeklyAutoWeekday: number;
    weeklyAutoTime: string;
  };
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveOrganization, {});

  return (
    <form action={action} className="set-form">
      <div className="set-grid">
        <label className="field">
          <span className="field-label">组织全称</span>
          <input className="input" name="name" defaultValue={org.name} required />
        </label>
        <label className="field">
          <span className="field-label">简称</span>
          <input className="input" name="shortName" defaultValue={org.shortName} required />
        </label>
        <label className="field">
          <span className="field-label">企业域名</span>
          <input className="input" name="domain" defaultValue={org.domain ?? ""} placeholder="zhuxu.cn（可空）" />
        </label>
        <label className="field">
          <span className="field-label">时区</span>
          <select className="select" name="timezone" defaultValue={org.timezone}>
            {["Asia/Shanghai", "Asia/Hong_Kong", "Asia/Singapore", "UTC"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">语言</span>
          <select className="select" name="locale" defaultValue={org.locale}>
            <option value="zh-CN">简体中文</option>
            <option value="zh-TW">繁體中文</option>
            <option value="en-US">English</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">自助注册</span>
          <select className="select" name="allowSelfRegister" defaultValue={org.allowSelfRegister ? "1" : "0"}>
            <option value="1">允许（注册后待管理员开通）</option>
            <option value="0">关闭（仅邀请加入）</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">项目模板默认值</span>
          <select className="select" name="defaultTemplate" defaultValue={org.defaultTemplate}>
            <option value="standard">标准（启动 / 设计 / 实施 / 验收）</option>
            <option value="light">轻量（启动 / 实施 / 验收）</option>
            <option value="full">完整（启动 / 设计 / 采购 / 实施 / 验收）</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">自动生成周报</span>
          <select className="select" name="weeklyAutoEnabled" defaultValue={org.weeklyAutoEnabled ? "1" : "0"}>
            <option value="0">关闭</option>
            <option value="1">每周自动生成</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">生成日（东八区）</span>
          <select className="select" name="weeklyAutoWeekday" defaultValue={String(org.weeklyAutoWeekday)}>
            {["周一","周二","周三","周四","周五","周六","周日"].map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">生成时间</span>
          <input className="input" type="time" name="weeklyAutoTime" defaultValue={org.weeklyAutoTime} />
        </label>
      </div>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}

      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
          {pending ? "保存中…" : "保存组织信息"}
        </button>
      </div>
    </form>
  );
}

export function AppearanceForm({ skin, pxtheme }: { skin: string; pxtheme: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveOrgAppearance, {});
  const [pick, setPick] = useState(`${skin}|${skin === "pixel" ? pxtheme : ""}`);

  const [curSkin, curPx] = pick.split("|");

  return (
    <form action={action} className="set-form">
      <input type="hidden" name="skin" value={curSkin} />
      <input type="hidden" name="pxtheme" value={curPx || "paper"} />

      <div className="set-skins">
        {SKINS.map((s) => {
          const key = `${s.skin}|${s.pxtheme}`;
          const on = key === pick;
          return (
            <button
              key={key}
              type="button"
              className={`set-skin${on ? " is-on" : ""}`}
              onClick={() => setPick(key)}
              aria-pressed={on}
            >
              <span className={`set-swatch sw-${s.skin}${s.pxtheme ? ` px-${s.pxtheme}` : ""}`} aria-hidden />
              <span>{s.name}</span>
            </button>
          );
        })}
      </div>

      <div className="tiny dim">
        仅对未在「我的账户」中自定义外观的用户生效；已自定义的用户不受影响。
      </div>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}

      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
          {pending ? "保存中…" : "设为组织默认"}
        </button>
        <a className="btn btn-ghost btn-sm" href="/account">修改我自己的外观 →</a>
      </div>
    </form>
  );
}
