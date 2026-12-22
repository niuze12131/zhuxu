import { prisma } from "@/lib/db";
import { getIntegrationSecrets } from "@/lib/integrations";
import { formatOutbound } from "@/lib/notify/format";
import { assertWebhookOk } from "@/lib/notify/webhook";
import { alertDeliveryFailures } from "@/lib/notify/alerts";

type DispatchResult = {
  channel: string;
  live: boolean;
  processed: number;
  sent: number;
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

/** 投递一批待发消息；只走 Webhook / Resend。未配置通道时不改发件箱状态，等配置后再投递。 */
export async function dispatchPending(limit = 50): Promise<DispatchResult> {
  const cfg = await getIntegrationSecrets();
  const channel = cfg.channel;
  const live = Boolean(channel && (channel === "webhook" ? cfg.webhookUrl : cfg.resendKey));
  if (!live || !channel) {
    return { channel: channel ?? "none", live: false, processed: 0, sent: 0, failed: 0 };
  }

  const pending = await prisma.outbox.findMany({ where: { status: "pending" }, take: limit, orderBy: { createdAt: "asc" } });
  let sent = 0;
  let failed = 0;
  let lastError: string | null = null;

  for (const item of pending) {
    try {
      await deliver(channel, cfg, item);
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "sent", attempts: { increment: 1 }, sentAt: new Date(), error: null } });
      sent++;
    } catch (err) {
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "failed", attempts: { increment: 1 }, error: (err as Error).message.slice(0, 200) } });
      failed++;
      lastError = (err as Error).message.slice(0, 200);
    }
  }

  if (failed) await alertDeliveryFailures({ failed, lastError });

  return { channel, live: true, processed: pending.length, sent, failed };
}
