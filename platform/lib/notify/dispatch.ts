import { prisma } from "@/lib/db";
import { getIntegrationSecrets } from "@/lib/integrations";
import { formatOutbound } from "@/lib/notify/format";
import { assertWebhookOk } from "@/lib/notify/webhook";
import { alertDeliveryFailures } from "@/lib/notify/alerts";

export type DispatchResult = {
  channel: string;
  live: boolean;
  processed: number;
  sent: number;
  simulated: number;
  failed: number;
};

async function deliver(channel: string, cfg: Awaited<ReturnType<typeof getIntegrationSecrets>>, item: { to: string; subject: string; body: string }) {
  if (channel === "webhook") {
    const res = await fetch(cfg.webhookUrl!, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ msgtype: "text", text: { content: formatOutbound(item.subject, item.body) } }),
    });
    await assertWebhookOk(res);
    return;
  }
  if (channel === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.resendKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: cfg.resendFrom ?? "noreply@example.com", to: item.to, subject: formatOutbound(item.subject), text: item.body }),
    });
    if (!res.ok) throw new Error(`resend HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`);
    return;
  }
  throw new Error(`unknown channel ${channel}`);
}

/** 投递一批待发消息；webhook / resend 真实发送，未启用时标记 simulated */
export async function dispatchPending(limit = 50): Promise<DispatchResult> {
  const cfg = await getIntegrationSecrets();
  const live = cfg.enabled && cfg.channel !== "simulated" && (cfg.channel === "webhook" ? !!cfg.webhookUrl : !!cfg.resendKey);

  const pending = await prisma.outbox.findMany({ where: { status: "pending" }, take: limit, orderBy: { createdAt: "asc" } });
  let sent = 0;
  let simulated = 0;
  let failed = 0;
  let lastError: string | null = null;

  for (const item of pending) {
    if (!live) {
      await prisma.outbox.update({
        where: { id: item.id },
        data: { status: "simulated", attempts: { increment: 1 }, sentAt: new Date(), error: "未启用真实通道，模拟投递" },
      });
      simulated++;
      continue;
    }
    try {
      await deliver(cfg.channel, cfg, item);
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "sent", attempts: { increment: 1 }, sentAt: new Date(), error: null } });
      sent++;
    } catch (err) {
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "failed", attempts: { increment: 1 }, error: (err as Error).message.slice(0, 200) } });
      failed++;
      lastError = (err as Error).message.slice(0, 200);
    }
  }

  if (failed) await alertDeliveryFailures({ failed, lastError });

  return { channel: live ? cfg.channel : "simulated", live, processed: pending.length, sent, simulated, failed };
}
