/**
 * 登录失败限流（进程内滑动窗口）。
 *
 * 定位：单容器部署（docker-compose 一实例），进程内计数足够；
 * 若将来多副本，需要换成共享存储（Redis / 数据库表）。
 *
 * 策略：
 *  - 同一 (IP + 账号) 连续失败 8 次 → 锁 10 分钟
 *  - 同一 IP 连续失败 30 次 → 锁 10 分钟（挡撞库/喷洒）
 * 成功登录会清空该账号的失败计数。
 */

type Bucket = { count: number; resetAt: number };

const MAX_PER_ACCOUNT = Number(process.env.LOGIN_MAX_FAILURES ?? 8);
const MAX_PER_IP = Number(process.env.LOGIN_MAX_FAILURES_IP ?? 30);
const WINDOW_MS = 10 * 60 * 1000;

const accountBuckets = new Map<string, Bucket>();
const ipBuckets = new Map<string, Bucket>();

function hit(map: Map<string, Bucket>, key: string, limit: number, now: number): boolean {
  const b = map.get(key);
  if (!b || b.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  b.count += 1;
  return b.count > limit;
}

/** 超过上限时返回剩余锁定毫秒数，否则 null */
function remaining(map: Map<string, Bucket>, key: string, limit: number, now: number): number | null {
  const b = map.get(key);
  if (!b || b.resetAt <= now) return null;
  return b.count >= limit ? b.resetAt - now : null;
}

export type LoginAttempt = { accountKey: string; ipKey: string };

/** 登录前调用：是否已经被锁 */
export function checkLoginBlocked({ accountKey, ipKey }: LoginAttempt, now = Date.now()): number | null {
  const a = remaining(accountBuckets, accountKey, MAX_PER_ACCOUNT, now);
  if (a !== null) return a;
  return remaining(ipBuckets, ipKey, MAX_PER_IP, now);
}

/** 登录失败后调用：记账，返回是否因此触发锁定 */
export function recordLoginFailure({ accountKey, ipKey }: LoginAttempt, now = Date.now()) {
  const lockedByAccount = hit(accountBuckets, accountKey, MAX_PER_ACCOUNT, now);
  const lockedByIp = hit(ipBuckets, ipKey, MAX_PER_IP, now);
  return lockedByAccount || lockedByIp;
}

/** 登录成功后调用：清掉该账号与 IP 的失败计数 */
export function clearLoginFailures({ accountKey, ipKey }: LoginAttempt) {
  accountBuckets.delete(accountKey);
  ipBuckets.delete(ipKey);
}

/** 仅供测试：清空所有计数 */
export function __resetLoginLimiter() {
  accountBuckets.clear();
  ipBuckets.clear();
}

export const LOGIN_LIMITS = { MAX_PER_ACCOUNT, MAX_PER_IP, WINDOW_MS };
