import { beforeEach, describe, expect, it } from "vitest";
import {
  LOGIN_LIMITS,
  __resetLoginLimiter,
  checkLoginBlocked,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/domain/rate-limit";

const attempt = { accountKey: "zhou.wei@zhuxu.cn", ipKey: "127.0.0.1" };

describe("登录限流", () => {
  beforeEach(() => __resetLoginLimiter());

  it("未达上限不锁定", () => {
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_ACCOUNT - 1; i++) recordLoginFailure(attempt);
    expect(checkLoginBlocked(attempt)).toBeNull();
  });

  it("达到账号上限后锁定，并返回剩余毫秒", () => {
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_ACCOUNT; i++) recordLoginFailure(attempt);
    const ms = checkLoginBlocked(attempt);
    expect(ms).not.toBeNull();
    expect(ms!).toBeGreaterThan(0);
    expect(ms!).toBeLessThanOrEqual(LOGIN_LIMITS.WINDOW_MS);
  });

  it("窗口过期后自动解锁", () => {
    const t0 = Date.now();
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_ACCOUNT; i++) recordLoginFailure(attempt, t0);
    expect(checkLoginBlocked(attempt, t0 + 1000)).not.toBeNull();
    expect(checkLoginBlocked(attempt, t0 + LOGIN_LIMITS.WINDOW_MS + 1)).toBeNull();
  });

  it("换账号不受同一账号计数影响（但同 IP 仍有全局上限）", () => {
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_ACCOUNT; i++) recordLoginFailure(attempt);
    expect(checkLoginBlocked({ accountKey: "other@zhuxu.cn", ipKey: "10.0.0.9" })).toBeNull();
  });

  it("同 IP 多账号的撞库会被 IP 上限挡住", () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_IP; i++) {
      recordLoginFailure({ accountKey: `victim${i}@zhuxu.cn`, ipKey: ip });
    }
    expect(checkLoginBlocked({ accountKey: "brand-new@zhuxu.cn", ipKey: ip })).not.toBeNull();
  });

  it("登录成功后清空计数", () => {
    for (let i = 0; i < LOGIN_LIMITS.MAX_PER_ACCOUNT; i++) recordLoginFailure(attempt);
    expect(checkLoginBlocked(attempt)).not.toBeNull();
    clearLoginFailures(attempt);
    expect(checkLoginBlocked(attempt)).toBeNull();
  });
});
