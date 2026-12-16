"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { setFlash } from "@/lib/flash";
import { BUCKET_LABEL, reminderBucketsForProjects, snoozeUntilFrom, type BucketKey } from "@/lib/domain/reminders";
import { scopedProjectIds } from "@/lib/data/scope";

const SNOOZE_DAYS = [1, 3, 7];

export async function ignoreReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  if (!key) { await setFlash("error", "缺少提醒标识，操作未生效"); return; }
  await prisma.reminderAck.upsert({
    where: { userId_key: { userId: user.id, key } },
    update: { ackedAt: new Date(), snoozeUntil: null },
    create: { userId: user.id, key, ackedAt: new Date() },
  });
  await setFlash("ok", "已忽略该提醒（可在「全部」里恢复）");
  revalidatePath("/reminders");
}

/**
 * 稍后提醒：只影响本人视图，到期后自动回到列表。
 * 与「忽略」的区别是自动恢复，不需要用户再回来动手。
 */
export async function snoozeReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  const days = Number(formData.get("days") ?? 1);
  if (!key || !SNOOZE_DAYS.includes(days)) { await setFlash("error", "稍后提醒参数不合法"); return; }

  const until = snoozeUntilFrom(days);
  await prisma.reminderAck.upsert({
    where: { userId_key: { userId: user.id, key } },
    update: { ackedAt: null, snoozeUntil: until },
    create: { userId: user.id, key, snoozeUntil: until },
  });
  await setFlash("ok", `已稍后 ${days} 天，到期自动回到列表`);
  revalidatePath("/reminders");
}

/**
 * 批量稍后：只做「顺延本人视图」，不做批量关闭。
 * 设计上明确不提供批量关闭 —— 批量把逾期项藏起来会掩盖逾期事实（docs/04 §3.6）。
 */
export async function snoozeMany(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const keys = formData.getAll("key").map((k) => String(k)).filter(Boolean).slice(0, 200);
  const days = Number(formData.get("days") ?? 1);
  if (!keys.length) { await setFlash("error", "请先勾选要稍后的提醒"); return; }
  if (!SNOOZE_DAYS.includes(days)) { await setFlash("error", "稍后提醒参数不合法"); return; }

  const until = snoozeUntilFrom(days);
  await prisma.$transaction(
    keys.map((key) =>
      prisma.reminderAck.upsert({
        where: { userId_key: { userId: user.id, key } },
        update: { ackedAt: null, snoozeUntil: until },
        create: { userId: user.id, key, snoozeUntil: until },
      })
    )
  );
  await setFlash("ok", `已把 ${keys.length} 条提醒稍后 ${days} 天`);
  revalidatePath("/reminders");
}

/**
 * 整组稍后：按桶把「当前可见」的条目一次性顺延。
 * 服务端重新聚合一次再取桶，避免前端传来的条目列表与实际不一致。
 */
export async function snoozeBucket(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const bucket = String(formData.get("bucket") ?? "") as BucketKey;
  const days = Number(formData.get("days") ?? 1);
  if (!BUCKET_LABEL[bucket]) { await setFlash("error", "分组不存在"); return; }
  if (!SNOOZE_DAYS.includes(days)) { await setFlash("error", "稍后提醒参数不合法"); return; }

  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  if (!projectIds.length) { await setFlash("error", "没有可见项目"); return; }
  const { buckets } = await reminderBucketsForProjects(projectIds);
  const rows = buckets.get(bucket) ?? [];

  const acks = await prisma.reminderAck.findMany({
    where: { userId: user.id, ackedAt: { not: null } },
    select: { key: true },
  });
  const ignored = new Set(acks.map((a) => a.key));
  const keys = rows
    .map((r) => `${r.kind}:${r.projectId}:${r.id}`)
    .filter((k) => !ignored.has(k))
    .slice(0, 500);
  if (!keys.length) { await setFlash("error", "该分组没有可稍后的提醒"); return; }

  const until = snoozeUntilFrom(days);
  await prisma.$transaction(
    keys.map((key) =>
      prisma.reminderAck.upsert({
        where: { userId_key: { userId: user.id, key } },
        update: { ackedAt: null, snoozeUntil: until },
        create: { userId: user.id, key, snoozeUntil: until },
      })
    )
  );
  await setFlash("ok", `已把「${BUCKET_LABEL[bucket]}」${keys.length} 条稍后 ${days} 天`);
  revalidatePath("/reminders");
}

export async function restoreReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  await prisma.reminderAck.deleteMany({ where: { userId: user.id, key } });
  await setFlash("ok", "已恢复该提醒");
  revalidatePath("/reminders");
}
