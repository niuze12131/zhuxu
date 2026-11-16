import { prisma } from "@/lib/db";

export type ViewFilters = { status?: string; assignee?: string; q?: string };

export const BUILTIN_VIEWS = [
  { key: "all", name: "全部工作包", filters: {} as ViewFilters },
  { key: "mine", name: "我的进行中", filters: { status: "in_progress" } as ViewFilters },
  { key: "overdue", name: "逾期与严重", filters: { status: "blocked" } as ViewFilters },
];

export async function listSavedViews(userId: number) {
  return prisma.savedView.findMany({
    where: { userId, scope: "work-packages" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, filters: true },
  });
}
