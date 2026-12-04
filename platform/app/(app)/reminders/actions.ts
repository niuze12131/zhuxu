"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { setFlash } from "@/lib/flash";

export async function ignoreReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  if (!key) { await setFlash("error", "缺少提醒标识，操作未生效"); return; }
  await prisma.reminderAck.upsert({
    where: { userId_key: { userId: user.id, key } },
    update: { ackedAt: new Date() },
    create: { userId: user.id, key },
  });
  await setFlash("ok", "已暂时忽略该提醒");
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
