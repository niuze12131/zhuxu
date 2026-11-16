"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function saveColumns(hidden: string[]): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const clean = hidden.filter((k) => typeof k === "string").slice(0, 20);
  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: { cols: clean as Prisma.InputJsonValue },
    create: { userId: user.id, cols: clean as Prisma.InputJsonValue, notify: {} },
  });
  revalidatePath("/work-packages");
}

export async function readColumns(userId: number): Promise<string[]> {
  const pref = await prisma.userPreference.findUnique({ where: { userId }, select: { cols: true } });
  const raw = pref?.cols;
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}
