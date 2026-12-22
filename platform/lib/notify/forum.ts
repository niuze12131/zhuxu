import { prisma } from "@/lib/db";
import { enqueueNotify } from "@/lib/notify/outbox";
import { mentionedUserIds } from "@/lib/notify/mentions";

const excerpt = (body: string) => body.replace(/\s+/g, " ").trim().slice(0, 300);

/** 发新帖时 @ 本项目成员 → kind=comment 通知。 */
export async function notifyForumNewThread(input: {
  projectId: number;
  threadId: number;
  threadTitle: string;
  actorId: number;
  actorName: string;
  body: string;
}): Promise<number> {
  try {
    const mentioned = await mentionedUserIds(input.projectId, `${input.threadTitle}\n${input.body}`);
    if (!mentioned.length) return 0;
    const res = await enqueueNotify({
      projectId: input.projectId,
      recipients: mentioned,
      kind: "comment",
      title: `${input.actorName} 在帖子「${input.threadTitle}」中提到了你`,
      body: excerpt(input.body),
      link: `/forum/${input.threadId}`,
      excludeUserId: input.actorId,
    });
    return res.notified;
  } catch (err) {
    console.error("[notify:forum:new]", err);
    return 0;
  }
}

/** 回复帖子：@ 项目成员发提及通知；楼主不是操作者且未被 @ 时发回复通知。 */
export async function notifyForumReply(input: {
  projectId: number;
  threadId: number;
  threadTitle: string;
  threadAuthorId: number;
  actorId: number;
  actorName: string;
  body: string;
}): Promise<number> {
  try {
    const mentioned = (await mentionedUserIds(input.projectId, input.body)).filter((id) => id !== input.actorId);
    let notified = 0;

    if (mentioned.length) {
      const res = await enqueueNotify({
        projectId: input.projectId,
        recipients: mentioned,
        kind: "comment",
        title: `${input.actorName} 在「${input.threadTitle}」中提到了你`,
        body: excerpt(input.body),
        link: `/forum/${input.threadId}`,
        excludeUserId: input.actorId,
      });
      notified += res.notified;
    }

    // 楼主已收到提及通知时不重复发回复通知；操作者本人不发
    if (input.threadAuthorId !== input.actorId && !mentioned.includes(input.threadAuthorId)) {
      const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: input.projectId, userId: input.threadAuthorId } },
        select: { userId: true },
      });
      if (member) {
        const res = await enqueueNotify({
          projectId: input.projectId,
          recipients: [input.threadAuthorId],
          kind: "comment",
          title: `${input.actorName} 回复了你的帖子「${input.threadTitle}」`,
          body: excerpt(input.body),
          link: `/forum/${input.threadId}`,
          excludeUserId: input.actorId,
        });
        notified += res.notified;
      }
    }

    return notified;
  } catch (err) {
    console.error("[notify:forum:reply]", err);
    return 0;
  }
}
