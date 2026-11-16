"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function ignoreReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  if (!key) return;
  await prisma.reminderAck.upsert({
    where: { userId_key: { userId: user.id, key } },
    update: { ackedAt: new Date() },
    create: { userId: user.id, key },
  });
  revalidatePath("/reminders");
}

export async function restoreReminder(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const key = String(formData.get("key") ?? "");
  await prisma.reminderAck.deleteMany({ where: { userId: user.id, key } });
  revalidatePath("/reminders");
}
