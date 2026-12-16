import { describe, expect, it } from "vitest";
import { hashSessionToken, isSessionToken, newSessionToken } from "@/lib/domain/session-token";

describe("会话令牌", () => {
  it("生成的是 43 位 base64url 且通过格式校验", () => {
    const t = newSessionToken();
    expect(t).toHaveLength(43);
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isSessionToken(t)).toBe(true);
  });

  it("每次生成都不同（不可预测）", () => {
    const set = new Set(Array.from({ length: 200 }, () => newSessionToken()));
    expect(set.size).toBe(200);
  });

  it("拒绝旧版自增数字 id —— 这是会话可枚举漏洞的根因", () => {
    for (const raw of ["1", "2", "307", "0", "12", "999999"]) {
      expect(isSessionToken(raw)).toBe(false);
    }
  });

  it("拒绝空值、畸形与超长值", () => {
    for (const raw of ["", " ", "abc", "a".repeat(42), "a".repeat(44), "有中文的令牌", "a.b.c"]) {
      expect(isSessionToken(raw)).toBe(false);
    }
    expect(isSessionToken(null)).toBe(false);
    expect(isSessionToken(undefined)).toBe(false);
  });

  it("哈希稳定且不可逆（只用于落库比对）", () => {
    const t = newSessionToken();
    expect(hashSessionToken(t)).toBe(hashSessionToken(t));
    expect(hashSessionToken(t)).toHaveLength(64);
    expect(hashSessionToken(t)).not.toBe(t);
    expect(hashSessionToken(t)).not.toBe(hashSessionToken(newSessionToken()));
  });
});
