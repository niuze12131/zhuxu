"use client";

import { useActionState, useState } from "react";
import { saveIntegration, testIntegration, type IntegrationState } from "./integration-actions";
import type { DeliveryChannel, IntegrationView } from "@/lib/integrations";

export function IntegrationForm({ cfg }: { cfg: IntegrationView }) {
  const [state, action, pending] = useActionState<IntegrationState, FormData>(saveIntegration, {});
  const [test, setTest] = useState<IntegrationState | null>(null);
  const [testing, setTesting] = useState(false);
  const [channel, setChannel] = useState<DeliveryChannel | "">(cfg.channel ?? "");

  async function runTest() {
    setTesting(true);
    setTest(await testIntegration());
    setTesting(false);
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">通知通道</div>
        <div className="right">
          <span className={`badge ${cfg.channel ? "badge-green" : "badge-gray"}`}>
            {cfg.channel ? `已启用 · ${cfg.channel}` : "未配置通道"}
          </span>
        </div>
      </div>
      <div className="card-body">
        <form action={action} className="set-form">
          <label className="field">
            <span className="field-label">发送类型</span>
            <select className="select" name="channel" value={channel} onChange={(e) => setChannel(e.target.value as DeliveryChannel | "")}>
              <option value="" disabled>请选择发送方式</option>
              <option value="webhook">Webhook（钉钉 / 企业微信 / Slack）</option>
              <option value="resend">Resend（邮件 API）</option>
            </select>
          </label>

          {channel === "webhook" ? (
            <>
              <label className="field">
                <span className="field-label">Webhook 地址<span className="req">*</span></span>
                <input
                  className="input"
                  name="webhookUrl"
                  defaultValue=""
                  placeholder={cfg.webhookConfigured ? `已配置：${cfg.webhookUrl}（留空表示不修改）` : "https://oapi.dingtalk.com/robot/send?access_token=…"}
                  autoComplete="off"
                />
              </label>
              <div className="tiny" style={{ lineHeight: 1.8, background: "var(--brand-50)", border: "1px solid var(--brand-line)", borderRadius: "var(--radius-xs)", padding: "8px 10px", color: "var(--brand-700)" }}>
                Webhook 通道<b>不需要 API Key</b>，填地址即可；地址里的 access_token 等同密钥，<b>加密存储</b>，页面只显示掩码。<br />
                钉钉机器人若启用「自定义关键词」，关键词填 <b>筑序</b>（所有消息都以「【筑序】」开头）；也可改用「加签 / IP 白名单」。
              </div>
            </>
          ) : null}

          {channel === "resend" ? (
            <>
              <label className="field">
                <span className="field-label">API Key<span className="req">*</span> {cfg.resendConfigured ? <span className="tiny dim">（已配置，留空不修改）</span> : null}</span>
                <input className="input" type="password" name="resendKey" placeholder={cfg.resendConfigured ? "••••••••" : "re_xxx"} autoComplete="off" />
              </label>
              <label className="field">
                <span className="field-label">发件人</span>
                <input className="input" name="resendFrom" defaultValue={cfg.resendFrom ?? ""} placeholder="筑序 <noreply@your-domain.com>" />
              </label>
            </>
          ) : null}

          {!cfg.channel ? (
            <div className="tiny dim" style={{ lineHeight: 1.8 }}>
              未配置发送方式时不会对外发送，消息会留在「通知发件箱」；保存 Webhook 或 Resend 后才会开始投递。
            </div>
          ) : null}

          <div className="set-actions">
            <span className="tiny dim">密钥只回显「已配置」，不会返明文。</span>
            <button className="btn btn-ghost" type="button" onClick={runTest} disabled={testing}>{testing ? "测试中…" : "发送测试消息"}</button>
            <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "保存中…" : "保存配置"}</button>
          </div>

          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}
          {test?.error ? <div className="state-error"><span>{test.error}</span></div> : null}
          {test?.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{test.message}</div> : null}
          {cfg.lastTestAt ? (
            <div className="tiny dim">
              上次测试 {cfg.lastTestAt.slice(0, 16).replace("T", " ")} · {cfg.lastTestOk ? "成功" : "失败"}{cfg.lastTestMsg ? ` · ${cfg.lastTestMsg}` : ""}
            </div>
          ) : null}
          <div className="tiny dim">密钥使用 AES-256-GCM 加密存库，页面只回显「已配置」，不会返明文。</div>
          <div className="tiny dim">投递进程每 60 秒自动把发件箱里的消息发出去（`npm run worker`，或 docker compose 的 worker 服务）。</div>
        </form>
      </div>
    </div>
  );
}
