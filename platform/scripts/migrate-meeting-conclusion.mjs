/**
 * 会议模型迁移前置脚本（在 prisma db push 之前跑，幂等）。
 *
 * 新版 Meeting 去掉了议程（MeetingItem）与决议（Decision），改为单个「会议结论」。
 * 为了不丢旧数据：在表被 db push 删除之前，把每场会议的议程 + 决议合并写入 Meeting.conclusion
 *（旧数据没有 conclusion 列时先 ALTER TABLE 加上）。
 *
 * 新库（还没有 Meeting 表）或已迁移过（旧表已不存在）时直接跳过。
 * 用法：node scripts/migrate-meeting-conclusion.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const tables = await prisma.$queryRawUnsafe(
  `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('Meeting','MeetingItem','Decision')`
);
const names = new Set(tables.map((t) => t.name));
if (!names.has("Meeting") || (!names.has("MeetingItem") && !names.has("Decision"))) {
  console.log("[migrate-meeting-conclusion] 没有旧议程/决议表，跳过");
  await prisma.$disconnect();
  process.exit(0);
}

const cols = await prisma.$queryRawUnsafe(`PRAGMA table_info("Meeting")`);
if (!cols.some((c) => c.name === "conclusion")) {
  await prisma.$executeRawUnsafe(`ALTER TABLE "Meeting" ADD COLUMN "conclusion" TEXT`);
}

const pad = (n) => String(n).padStart(2, "0");
function fmtDate(v) {
  if (v === null || v === undefined) return "";
  const n = Number(v);
  const d = Number.isNaN(n) ? new Date(v) : new Date(n);
  if (Number.isNaN(d.getTime())) return "";
  const cn = new Date(d.getTime() + 8 * 3600_000);
  return `${cn.getUTCFullYear()}-${pad(cn.getUTCMonth() + 1)}-${pad(cn.getUTCDate())}`;
}

const meetings = await prisma.$queryRawUnsafe(`SELECT id, title, conclusion FROM "Meeting"`);
let changed = 0;

for (const m of meetings) {
  if (m.conclusion && String(m.conclusion).trim()) continue;

  const items = names.has("MeetingItem")
    ? await prisma.$queryRawUnsafe(
        `SELECT title FROM "MeetingItem" WHERE meetingId = ? ORDER BY sortOrder ASC, id ASC`,
        m.id
      )
    : [];
  const decisions = names.has("Decision")
    ? await prisma.$queryRawUnsafe(
        `SELECT text, dueDate FROM "Decision" WHERE meetingId = ? ORDER BY createdAt ASC, id ASC`,
        m.id
      )
    : [];

  const parts = [];
  if (items.length) {
    parts.push("议程：\n" + items.map((it, i) => `${i + 1}. ${it.title}`).join("\n"));
  }
  if (decisions.length) {
    parts.push(
      "决议：\n" + decisions.map((d) => `- ${d.text}${d.dueDate ? `（截止 ${fmtDate(d.dueDate)}）` : ""}`).join("\n")
    );
  }
  if (!parts.length) continue;

  await prisma.$executeRawUnsafe(
    `UPDATE "Meeting" SET "conclusion" = ? WHERE id = ?`,
    parts.join("\n\n"),
    m.id
  );
  changed++;
  console.log(`[migrate-meeting-conclusion] ${m.title}: 旧议程/决议 → 会议结论`);
}

console.log(`[migrate-meeting-conclusion] 检查 ${meetings.length} 场会议，合并 ${changed} 场`);
await prisma.$disconnect();
