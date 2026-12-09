/** 取一组工作包里最晚的完成时间（全部未完成时返回 null） */
export function latestCompletedAt(items: { completedAt: Date | null }[]): Date | null {
  let latest: Date | null = null;
  for (const item of items) {
    if (!item.completedAt) continue;
    if (!latest || item.completedAt.getTime() > latest.getTime()) latest = item.completedAt;
  }
  return latest;
}
