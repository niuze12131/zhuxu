/** 以 Asia/Shanghai 输出 YYYY-MM-DD（避免 toISOString 在 UTC 下退一天） */
export function ymdCN(d: Date | null | undefined): string {
  if (!d) return "";
  const shifted = new Date(d.getTime() + 8 * 3600_000);
  return shifted.toISOString().slice(0, 10);
}

/** 两个时刻相差的自然日数（东八区），b - a */
export function diffDaysCN(a: Date, b: Date): number {
  return Math.round((cnStartOfDay(b).getTime() - cnStartOfDay(a).getTime()) / DAY_MS);
}

/** 东八区的 YYYY-MM-DDTHH:mm（用于 <input type="datetime-local"> 回显） */
export function datetimeLocalCN(d: Date | null | undefined): string {
  if (!d) return "";
  return new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 16);
}

/** 今天（上海时区）的 YYYY-MM-DD */
export function todayCN(): string {
  return ymdCN(new Date());
}

/** 今天 +n 天（上海时区） */
export function plusDaysCN(n: number): string {
  return ymdCN(new Date(Date.now() + n * 86400_000));
}

const DAY_MS = 86400000;
const CN_OFFSET = 8 * 3600_000;

/** 东八区的当天 00:00（返回 UTC 瞬时） */
export function cnStartOfDay(d: Date): Date {
  const shifted = new Date(d.getTime() + CN_OFFSET);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - CN_OFFSET);
}

/**
 * 截止任务是否「已逾期」——按东八区自然日比较：当天到期不算逾期，次日 00:00 才算。
 * 与提醒页的分桶口径保持一致（见 lib/domain/reminders.ts）。
 */
export function isOverdueCN(due: Date | null | undefined, now = new Date()): boolean {
  if (!due) return false;
  return cnStartOfDay(due).getTime() < cnStartOfDay(now).getTime();
}

/** 东八区、以周一为一周开始的本周 00:00（返回 UTC 瞬时） */
export function cnWeekStart(d: Date): Date {
  const start = cnStartOfDay(d);
  const dow = new Date(start.getTime() + CN_OFFSET).getUTCDay(); // 0=周日
  const delta = (dow + 6) % 7; // 周一=0 … 周日=6
  return new Date(start.getTime() - delta * DAY_MS);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}
