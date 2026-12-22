import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { prisma } from "@/lib/db";

const KEY = scryptSync(process.env.SESSION_SECRET ?? "zx-dev-secret", "zx-integration", 32);

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${iv.toString("base64")}.${enc.toString("base64")}.${cipher.getAuthTag().toString("base64")}`;
}

const ENC_PREFIX = "enc:v1:";

/** Webhook 地址里带 access_token，等同密钥：落库前加密，读取时兼容历史明文 */
export function encodeWebhookUrl(url: string): string {
  return ENC_PREFIX + encryptSecret(url);
}

export function decodeWebhookUrl(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith(ENC_PREFIX)) return stored; // 兼容历史明文
  return decryptSecret(stored.slice(ENC_PREFIX.length));
}

/** 地址里这些参数等同于密钥：钉钉 access_token / 加签 sign、企业微信 key */
const SECRET_QUERY_KEYS = new Set(["access_token", "sign", "key", "token"]);

/**
 * 给前端看的掩码：主机与路径保留，密钥参数只留尾 4 位。
 * 不用 URL.toString()，否则「…」会被编码成 %E2%80%A6。
 */
export function maskWebhookUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const pairs = [...u.searchParams.entries()].map(([k, v]) =>
      SECRET_QUERY_KEYS.has(k) ? [k, `${v.length > 4 ? "…" : ""}${v.slice(-4)}`] : [k, v]
    );
    const query = pairs.map(([k, v]) => `${k}=${v}`).join("&");
    return `${u.origin}${u.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "已配置（地址格式无法解析）";
  }
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const [ivB64, dataB64, tagB64] = payload.split(".");
  if (!ivB64 || !dataB64 || !tagB64) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", KEY, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type DeliveryChannel = "webhook" | "resend";

export function isDeliveryChannel(value: unknown): value is DeliveryChannel {
  return value === "webhook" || value === "resend";
}

export type IntegrationView = {
  channel: DeliveryChannel | null;
  webhookUrl: string | null;
  webhookConfigured: boolean;
  resendFrom: string | null;
  resendConfigured: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastTestMsg: string | null;
};

/** 只返回脱敏视图：密钥一律不回传，只给「是否已配置」 */
export async function getIntegration(): Promise<IntegrationView> {
  const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  return {
    // 历史数据中的 simulated 视为「未配置通道」；只向页面暴露正式通道
    channel: isDeliveryChannel(cfg?.channel) ? cfg.channel : null,
    webhookUrl: maskWebhookUrl(decodeWebhookUrl(cfg?.webhookUrl)),
    webhookConfigured: Boolean(cfg?.webhookUrl),
    resendFrom: cfg?.resendFrom ?? null,
    resendConfigured: Boolean(cfg?.resendKeyEnc),
    lastTestAt: cfg?.lastTestAt ? cfg.lastTestAt.toISOString() : null,
    lastTestOk: cfg?.lastTestOk ?? null,
    lastTestMsg: cfg?.lastTestMsg ?? null,
  };
}

export async function getIntegrationSecrets() {
  const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  return {
    // 历史数据中的 simulated / 空值都按未配置处理；正式通道不再看 enabled 开关
    channel: isDeliveryChannel(cfg?.channel) ? cfg.channel : null,
    // 这里是给投递用的真值：不能掩码，否则 webhook 会发到错误地址
    webhookUrl: decodeWebhookUrl(cfg?.webhookUrl),
    resendKey: decryptSecret(cfg?.resendKeyEnc),
    resendFrom: cfg?.resendFrom ?? null,
  };
}
