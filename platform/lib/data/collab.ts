import { prisma } from "@/lib/db";

export async function listThreads(projectId: number, category?: string) {
  return prisma.forumThread.findMany({
    where: { projectId, ...(category ? { category: { code: category } } : {}) },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true, title: true, pinned: true, closed: true, createdAt: true, updatedAt: true, authorId: true,
      category: { select: { code: true, name: true } },
      _count: { select: { posts: true } },
    },
  });
}

export async function getThread(id: number) {
  return prisma.forumThread.findUnique({
    where: { id },
    select: {
      id: true, projectId: true, title: true, body: true, pinned: true, closed: true, createdAt: true, updatedAt: true, authorId: true,
      category: { select: { name: true } },
      posts: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, createdAt: true, authorId: true } },
    },
  });
}

export async function listCategories() {
  return prisma.forumCategory.findMany({ orderBy: { sort: "asc" } });
}

export async function listMeetings(projectId: number) {
  return prisma.meeting.findMany({
    where: { projectId },
    orderBy: { startAt: "asc" },
    select: { id: true, title: true, startAt: true, endAt: true, location: true, _count: { select: { items: true, decisions: true } } },
  });
}

export async function getMeeting(id: number) {
  return prisma.meeting.findUnique({
    where: { id },
    select: {
      id: true, projectId: true, title: true, startAt: true, endAt: true, location: true,
      items: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true } },
      decisions: { orderBy: { createdAt: "asc" }, select: { id: true, text: true, dueDate: true } },
    },
  });
}

export const AUTHOR_NAMES: Record<number, string> = {};
export async function userName(id: number) {
  const u = await prisma.user.findUnique({ where: { id }, select: { name: true } });
  return u?.name ?? "未知";
}


export async function listThreadsForProjects(projectIds: number[], category?: string) {
  return prisma.forumThread.findMany({
    where: { projectId: { in: projectIds }, ...(category ? { category: { code: category } } : {}) },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true, title: true, pinned: true, closed: true, createdAt: true, updatedAt: true, authorId: true,
      project: { select: { id: true, name: true, code: true } },
      category: { select: { code: true, name: true } },
      _count: { select: { posts: true } },
    },
  });
}

export async function listMeetingsForProjects(projectIds: number[]) {
  return prisma.meeting.findMany({
    where: { projectId: { in: projectIds } },
    orderBy: { startAt: "asc" },
    select: { id: true, title: true, startAt: true, endAt: true, location: true, project: { select: { id: true, name: true } }, _count: { select: { items: true, decisions: true } } },
  });
}
