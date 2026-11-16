import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { prisma } from "@/lib/db";

const KEY = scryptSync(process.env.SESSION_SECRET ?? "zx-dev-secret", "zx-integration", 32);

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${iv.toString("base64")}.${enc.toString("base64")}.${cipher.getAuthTag().toString("base64")}`;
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

export type IntegrationView = {
  channel: "simulated" | "webhook" | "resend";
  enabled: boolean;
  webhookUrl: string | null;
  resendFrom: string | null;
  resendConfigured: boolean;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpFrom: string | null;
  smtpConfigured: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastTestMsg: string | null;
};

/** 只返回脱敏视图：密钥一律不回传，只给「是否已配置」 */
export async function getIntegration(): Promise<IntegrationView> {
  const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  return {
    channel: (cfg?.channel as IntegrationView["channel"]) ?? "simulated",
    enabled: cfg?.enabled ?? false,
    webhookUrl: cfg?.webhookUrl ?? null,
    resendFrom: cfg?.resendFrom ?? null,
    resendConfigured: Boolean(cfg?.resendKeyEnc),
    smtpHost: cfg?.smtpHost ?? null,
    smtpPort: cfg?.smtpPort ?? null,
    smtpUser: cfg?.smtpUser ?? null,
    smtpFrom: cfg?.smtpFrom ?? null,
    smtpConfigured: Boolean(cfg?.smtpPassEnc),
    lastTestAt: cfg?.lastTestAt ? cfg.lastTestAt.toISOString() : null,
    lastTestOk: cfg?.lastTestOk ?? null,
    lastTestMsg: cfg?.lastTestMsg ?? null,
  };
}

export async function getIntegrationSecrets() {
  const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 } });
  return {
    channel: (cfg?.channel ?? "simulated") as IntegrationView["channel"],
    enabled: cfg?.enabled ?? false,
    webhookUrl: cfg?.webhookUrl ?? null,
    resendKey: decryptSecret(cfg?.resendKeyEnc),
    resendFrom: cfg?.resendFrom ?? null,
  };
}
