import { prisma } from "@/lib/db";

/** 解析正文里的 @姓名；只认当前项目成员。 */
export async function mentionedUserIds(projectId: number, body: string): Promise<number[]> {
  if (!body.includes("@") && !body.includes("＠")) return [];
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true, user: { select: { name: true } } },
  });
  return members
    .filter((m) => m.user.name && (body.includes(`@${m.user.name}`) || body.includes(`＠${m.user.name}`)))
    .map((m) => m.userId);
}
