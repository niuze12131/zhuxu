import { describe, expect, it } from "vitest";
import { assertWebhookOk } from "@/lib/notify/webhook";

/**
 * 回归：钉钉/企业微信「失败也返回 200」，只判断 res.ok 会把失败记成已发送。
 */
const res = (status: number, body: string) =>
  new Response(body, { status, headers: { "content-type": "application/json" } });

describe("IM Webhook 成功判定", () => {
  it("钉钉成功（errcode 0）不抛错", async () => {
    await expect(assertWebhookOk(res(200, '{"errcode":0,"errmsg":"ok"}'))).resolves.toBeUndefined();
  });

  it("钉钉关键词不匹配（200 + errcode）必须抛错", async () => {
    await expect(assertWebhookOk(res(200, '{"errcode":310000,"errmsg":"keywords not in content"}'))).rejects.toThrow(/310000/);
  });

  it("token 失效（200 + errcode）必须抛错", async () => {
    await expect(assertWebhookOk(res(200, '{"errcode":300001,"errmsg":"token is not exist"}'))).rejects.toThrow(/300001/);
  });

  it("Slack 的 ok:false 必须抛错", async () => {
    await expect(assertWebhookOk(res(200, '{"ok":false,"error":"channel_not_found"}'))).rejects.toThrow(/channel_not_found/);
  });

  it("HTTP 错误必须抛错", async () => {
    await expect(assertWebhookOk(res(500, "boom"))).rejects.toThrow(/HTTP 500/);
  });

  it("非 JSON 的 200（部分网关只回空体）视为成功", async () => {
    await expect(assertWebhookOk(res(200, ""))).resolves.toBeUndefined();
    await expect(assertWebhookOk(res(200, "ok"))).resolves.toBeUndefined();
  });
});

import { decodeWebhookUrl, encodeWebhookUrl, maskWebhookUrl } from "@/lib/integrations";

describe("Webhook 地址的加密存储与掩码", () => {
  const url = "https://oapi.dingtalk.com/robot/send?access_token=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

  it("加密后不再是明文，且能解回原值", () => {
    const stored = encodeWebhookUrl(url);
    expect(stored.startsWith("enc:v1:")).toBe(true);
    expect(stored).not.toContain("access_token");
    expect(decodeWebhookUrl(stored)).toBe(url);
  });

  it("兼容历史明文（未加密的旧数据仍可用）", () => {
    expect(decodeWebhookUrl(url)).toBe(url);
  });

  it("掩码只露 token 尾 4 位，不吐完整 token", () => {
    const masked = maskWebhookUrl(url)!;
    expect(masked).toContain("…cdef");
    expect(masked).not.toContain("0123456789abcdef0123456789abcdef");
  });

  it("加签模式的 sign 参数同样被掩码", () => {
    const signed = "https://oapi.dingtalk.com/robot/send?access_token=abcdef123456&timestamp=1730000000000&sign=SECRETSIGN1234";
    const masked = maskWebhookUrl(signed)!;
    expect(masked).toContain("access_token=…3456");
    expect(masked).toContain("sign=…1234");
    expect(masked).not.toContain("SECRETSIGN");
    expect(masked).toContain("timestamp=1730000000000"); // 时间戳不是密钥，保留便于排查
  });

  it("空值与不可解析地址不抛错", () => {
    expect(decodeWebhookUrl(null)).toBeNull();
    expect(maskWebhookUrl(null)).toBeNull();
    expect(maskWebhookUrl("not a url")).toBe("已配置（地址格式无法解析）");
  });
});
