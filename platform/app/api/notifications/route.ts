import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("未登录", { status: 401 });

  const kind = new URL(req.url).searchParams.get("kind") ?? "";

  const [unread, items, groups] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.notification.findMany({
      where: { userId: user.id, ...(kind ? { kind } : {}) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, kind: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.groupBy({
      by: ["kind"],
      where: { userId: user.id, readAt: null },
      _count: { _all: true },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const g of groups) counts[g.kind] = g._count._all;

  return Response.json({ unread, items, counts });
}
