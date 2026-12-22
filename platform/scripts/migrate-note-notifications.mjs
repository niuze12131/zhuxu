/**
 * 工作包进展备注通知类型迁移（幂等）。
 *
 * 2026-12-21 的通知实现曾把工作包进展备注记为 kind="comment"，
 * 2026-12-22 起改为 kind="note"（"评论" 保留给讨论区）。
 * 这里只迁移旧实现生成的、标题为「X 评论了工作包：…」且链接指向 /work-packages/ 的通知；
 * 讨论区回复（link 为 /forum）等其它 comment 通知保持不动。
 *
 * 用法：node scripts/migrate-note-notifications.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
try {
  const res = await prisma.notification.updateMany({
    where: {
      kind: "comment",
      link: { startsWith: "/work-packages/" },
      title: { contains: "评论了工作包：" },
    },
    data: { kind: "note" },
  });
  console.log(`[migrate-note-notifications] 迁移 ${res.count} 条工作包备注通知`);
} finally {
  await prisma.$disconnect();
}
