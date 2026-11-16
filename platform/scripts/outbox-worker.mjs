/**
 * 发件箱投递进程
 *   node scripts/outbox-worker.mjs            # 常驻，每 60 秒一轮
 *   OUTBOX_ONCE=1 node scripts/outbox-worker.mjs  # 只跑一轮（CI / 手动补发）
 * 依赖：DATABASE_URL；通道配置来自平台设置（IntegrationConfig）
 */
import { PrismaClient } from "@prisma/client";
import { createDecipheriv, scryptSync } from "node:crypto";

const prisma = new PrismaClient();
const KEYWORD_PREFIX = "【筑序】";
const interval = Number(process.env.OUTBOX_INTERVAL_MS ?? 60000);

const fmt = (subject, body) => {
  const head = subject.startsWith(KEYWORD_PREFIX) ? subject : `${KEYWORD_PREFIX}${subject}`;
  return body ? `${head}\n${body}` : head;
};

async function deliver(channel, cfg, item) {
  if (channel === "webhook") {
    const res = await fetch(cfg.webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ msgtype: "text", text: { content: fmt(item.subject, item.body) } }),
    });
    if (!res.ok) throw new Error(`webhook HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
    return;
  }
  if (channel === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.resendKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: cfg.resendFrom ?? "noreply@example.com", to: item.to, subject: fmt(item.subject), text: item.body }),
    });
    if (!res.ok) throw new Error(`resend HTTP ${res.status}`);
    return;
  }
  throw new Error(`unknown channel ${channel}`);
}

const SECRET_KEY = scryptSync(process.env.SESSION_SECRET ?? "zx-dev-secret", "zx-integration", 32);
function decryptSecret(payload) {
  if (!payload) return null;
  const [iv, data, tag] = payload.split(".");
  if (!iv || !data || !tag) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", SECRET_KEY, Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

async function loadConfig() {
  const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  return {
    channel: cfg?.channel ?? "simulated",
    enabled: cfg?.enabled ?? false,
    webhookUrl: cfg?.webhookUrl ?? null,
    resendKey: decryptSecret(cfg?.resendKeyEnc),
    resendFrom: cfg?.resendFrom ?? null,
  };
}

async function runOnce() {
  const cfg = await loadConfig();
  const live = cfg.enabled && (cfg.channel === "webhook" ? !!cfg.webhookUrl : cfg.channel === "resend" ? !!cfg.resendKey : false);
  const pending = await prisma.outbox.findMany({ where: { status: "pending" }, take: 50, orderBy: { createdAt: "asc" } });
  let sent = 0, simulated = 0, failed = 0;

  for (const item of pending) {
    if (!live) {
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "simulated", attempts: { increment: 1 }, sentAt: new Date(), error: "未启用真实通道，模拟投递" } });
      simulated++;
      continue;
    }
    try {
      await deliver(cfg.channel, cfg, item);
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "sent", attempts: { increment: 1 }, sentAt: new Date(), error: null } });
      sent++;
    } catch (err) {
      await prisma.outbox.update({ where: { id: item.id }, data: { status: "failed", attempts: { increment: 1 }, error: String(err.message).slice(0, 200) } });
      failed++;
    }
  }
  return { processed: pending.length, sent, simulated, failed, channel: live ? cfg.channel : "simulated" };
}

async function main() {
  if (process.env.OUTBOX_ONCE === "1") {
    console.log(JSON.stringify(await runOnce()));
    await prisma.$disconnect();
    return;
  }
  console.log(`[outbox-worker] started, interval=${interval}ms`);
  for (;;) {
    try {
      const r = await runOnce();
      if (r.processed > 0) console.log(`[outbox-worker] ${JSON.stringify(r)}`);
    } catch (err) {
      console.error("[outbox-worker] error:", err.message);
    }
    await new Promise((r) => setTimeout(r, interval));
  }
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
