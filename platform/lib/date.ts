/** 以 Asia/Shanghai 输出 YYYY-MM-DD（避免 toISOString 在 UTC 下退一天） */
export function ymdCN(d: Date | null | undefined): string {
  if (!d) return "";
  const shifted = new Date(d.getTime() + 8 * 3600_000);
  return shifted.toISOString().slice(0, 10);
}

/** 今天（上海时区）的 YYYY-MM-DD */
export function todayCN(): string {
  return ymdCN(new Date());
}

/** 今天 +n 天（上海时区） */
export function plusDaysCN(n: number): string {
  return ymdCN(new Date(Date.now() + n * 86400_000));
}
