"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { encodeWebhookUrl, encryptSecret, getIntegrationSecrets } from "@/lib/integrations";
import { formatOutbound } from "@/lib/notify/format";

export type IntegrationState = { ok?: boolean; error?: string; message?: string };

const schema = z.object({
  channel: z.enum(["simulated", "webhook", "resend"]),
  enabled: z.string().optional(),
  webhookUrl: z.string().trim().optional(),
  resendKey: z.string().trim().optional(),
  resendFrom: z.string().trim().optional(),
});

export async function saveIntegration(_prev: IntegrationState, formData: FormData): Promise<IntegrationState> {
  const user = await getSessionUser();
  if (!user?.isAdmin) return { error: "仅平台管理员可配置通道" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "参数不合法" };
  const { channel, enabled, webhookUrl, resendKey, resendFrom } = parsed.data;

  const existing = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  if (channel === "webhook" && !webhookUrl && !existing?.webhookUrl) return { error: "选择 Webhook 时必须填写地址" };
  if (channel === "resend" && !resendKey && !existing?.resendKeyEnc) {
    return { error: "选择 Resend 时必须填写 API Key" };
  }

  const data = {
    channel,
    enabled: enabled === "on",
    // Webhook 地址含 access_token，等同密钥：加密落库；留空表示沿用已保存的地址
    ...(webhookUrl ? { webhookUrl: encodeWebhookUrl(webhookUrl) } : {}),
    resendFrom: resendFrom || null,
    // 留空表示不修改已保存的密钥
    ...(resendKey ? { resendKeyEnc: encryptSecret(resendKey) } : {}),
    updatedBy: user.id,
  };

  await prisma.integrationConfig.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "update_integration", targetType: "integration", targetId: 1, detail: `通道=${channel} 启用=${data.enabled}` } });
  revalidatePath("/admin");
  return { ok: true, message: "通道配置已保存" };
}

export async function testIntegration(): Promise<IntegrationState> {
  const user = await getSessionUser();
  if (!user?.isAdmin) return { error: "仅平台管理员可测试通道" };
  const cfg = await getIntegrationSecrets();
  if (!cfg.enabled || cfg.channel === "simulated") return { error: "当前为模拟通道，未启用真实投递" };

  let ok = false;
  let msg = "";
  try {
    if (cfg.channel === "webhook" && cfg.webhookUrl) {
      const res = await fetch(cfg.webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ msgtype: "text", text: { content: formatOutbound("通知通道测试消息（收到即配置成功）") } }),
      });
      ok = res.ok;
      msg = `HTTP ${res.status}`;
    } else if (cfg.channel === "resend" && cfg.resendKey) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${cfg.resendKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from: cfg.resendFrom ?? "noreply@example.com", to: user.email, subject: formatOutbound("通知通道测试"), text: "这是一条测试消息，收到即配置成功。" }),
      });
      ok = res.ok;
      msg = `HTTP ${res.status}${ok ? "" : " " + (await res.text()).slice(0, 120)}`;
    } else {
      msg = "通道参数不完整";
    }
  } catch (err) {
    msg = (err as Error).message.slice(0, 160);
  }

  await prisma.integrationConfig.update({ where: { id: 1 }, data: { lastTestAt: new Date(), lastTestOk: ok, lastTestMsg: msg } });
  revalidatePath("/admin");
  return ok ? { ok: true, message: `测试成功（${msg}）` } : { error: `测试失败：${msg}` };
}
