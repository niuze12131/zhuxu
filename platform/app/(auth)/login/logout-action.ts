"use server";

import { redirect } from "next/navigation";
import { destroySession, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function logout() {
  const user = await getSessionUser();
  if (user) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "logout", targetType: "user", targetId: user.id } });
  }
  await destroySession();
  redirect("/login");
}
