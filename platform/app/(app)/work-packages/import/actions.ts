"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { formatWpCode, maxWpSeq } from "@/lib/domain/work-package";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { asFile } from "@/lib/storage";
import { readXlsx, excelSerialToDate } from "@/lib/xlsx-read";

export type ImportState = {
  error?: string;
  preview?: { total: number; ok: number; fixed: number; failed: number; errors: { line: number; message: string }[] };
  imported?: { created: number; fixed: number; failed: number };
  jobId?: number;
};

const HEADERS = ["主题", "类型", "负责人", "开始日期", "结束日期", "预估工时", "状态", "优先级", "备注"];
const TYPE_MAP: Record<string, string> = { 阶段: "phase", 任务: "task", 里程碑: "milestone" };
const STATUS_MAP: Record<string, string> = { 未开始: "not_started", 进行中: "in_progress", 阻塞: "blocked", 已完成: "done" };
const PRIO_MAP: Record<string, string> = { 高: "high", 中: "mid", 低: "low" };

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

export async function runImport(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const file = asFile(formData.get("file"));
  const dryRun = formData.get("dryRun") === "1";
  if (!file || file.size === 0) return { error: "请选择 CSV 文件" };
  if (file.size > 2_000_000) return { error: "文件过大（上限 2MB）" };

  const project = await prisma.project.findFirst({ where: { archivedAt: null }, orderBy: { id: "asc" }, select: { id: true } });
  if (!project) return { error: "没有可用项目" };
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "wp.create", { isAdmin: user.isAdmin })) return { error: "当前角色不能导入工作包" };

  const isXlsx = file.name.toLowerCase().endsWith(".xlsx") || file.type.includes("spreadsheetml");
  const rows: (string | number)[][] = isXlsx
    ? readXlsx(Buffer.from(await file.arrayBuffer()))
    : parseCsv(await file.text());
  if (rows.length < 2) return { error: "文件为空，至少要有一行表头 + 一行数据" };
  if (rows.length > 2001) return { error: "超过 2,000 行上限，请分批导入" };

  const header = rows[0].map((h) => String(h).trim());
  const idx = (name: string) => header.indexOf(name);
  const missing = HEADERS.filter((h) => h !== "备注" && idx(h) === -1);
  if (missing.length) return { error: `表头缺少列：${missing.join("、")}` };

  const types = await prisma.wpType.findMany({ select: { id: true, code: true } });
  const statuses = await prisma.wpStatus.findMany({ select: { id: true, code: true } });
  const prios = await prisma.priority.findMany({ select: { id: true, code: true } });
  const members = await prisma.projectMember.findMany({ where: { projectId: project.id }, select: { id: true, user: { select: { name: true } } } });
  const memberByName = new Map(members.map((x) => [x.user.name, x.id]));
  const wpCodes = (await prisma.workPackage.findMany({ where: { code: { startsWith: "WP-" } }, select: { code: true } })).map((r) => r.code);
  let nextNo = (maxWpSeq(wpCodes) || 2000) + 1;

  const errors: { line: number; message: string }[] = [];
  let ok = 0;
  let fixed = 0;
  const creates: any[] = [];

  const rawCell = (r: (string | number)[], name: string) => r[idx(name)];
  const cell = (r: (string | number)[], name: string) => {
    const v = rawCell(r, name);
    return v === undefined || v === null ? "" : String(v).trim();
  };
  const dateCell = (r: (string | number)[], name: string) => {
    const v = rawCell(r, name);
    if (typeof v === "number") return excelSerialToDate(v) ?? "";
    return v === undefined || v === null ? "" : String(v).trim();
  };

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const line = i + 1;
    const subject = cell(r, "主题");
    if (!subject) { errors.push({ line, message: "主题为空" }); continue; }

    const typeCode = TYPE_MAP[cell(r, "类型")] ?? "task";
    const statusCode = STATUS_MAP[cell(r, "状态")] ?? "not_started";
    const prioCode = PRIO_MAP[cell(r, "优先级")] ?? "mid";
    const ownerName = cell(r, "负责人");
    const startRaw = dateCell(r, "开始日期");
    let dueRaw = dateCell(r, "结束日期");
    const estRaw = cell(r, "预估工时");

    const start = /^\d{4}-\d{2}-\d{2}$/.test(startRaw) ? new Date(`${startRaw}T00:00:00+08:00`) : null;
    if (!start) { errors.push({ line, message: `开始日期无效：${startRaw || "空"}` }); continue; }

    let repaired = false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueRaw)) {
      const d2 = new Date(start.getTime() + 3 * 86400000);
      dueRaw = d2.toISOString().slice(0, 10);
      repaired = true;
    }
    const due = new Date(`${dueRaw}T00:00:00+08:00`);
    if (due < start) { errors.push({ line, message: "结束日期早于开始日期" }); continue; }

    const assigneeId = ownerName ? memberByName.get(ownerName) : undefined;
    if (ownerName && !assigneeId) { errors.push({ line, message: `负责人不存在：${ownerName}` }); continue; }

    const est = estRaw ? Number(estRaw) : null;
    if (estRaw && (!Number.isFinite(est) || est! < 0)) { errors.push({ line, message: `预估工时无效：${estRaw}` }); continue; }

    const type = types.find((t) => t.code === typeCode)!;
    const status = statuses.find((s) => s.code === statusCode)!;
    const prio = prios.find((p) => p.code === prioCode)!;

    creates.push({
      projectId: project.id,
      code: formatWpCode(nextNo++),
      subject,
      typeId: type.id,
      statusId: status.id,
      priorityId: typeCode === "milestone" ? null : prio.id,
      assigneeId: assigneeId ?? null,
      startDate: start,
      dueDate: due,
      progress: statusCode === "done" ? 100 : 0,
      completedAt: statusCode === "done" ? new Date() : null,
      estimatedHours: est,
    });

    if (repaired) fixed++;
    else ok++;
  }

  const preview = { total: rows.length - 1, ok, fixed, failed: errors.length, errors: errors.slice(0, 20) };
  if (dryRun) return { preview };

  if (creates.length === 0) return { preview, error: "没有可导入的行" };

  const job = await prisma.importJob.create({
    data: {
      projectId: project.id,
      actorId: user.id,
      filename: file.name,
      totalRows: rows.length - 1,
      successRows: ok,
      fixedRows: fixed,
      failedRows: errors.length,
      mapping: { header },
      status: errors.length ? "partial" : "done",
      errorSample: errors.slice(0, 20),
    },
  });

  for (let i = 0; i < creates.length; i += 200) {
    await prisma.workPackage.createMany({ data: creates.slice(i, i + 200) });
  }
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "import", targetType: "work_package", detail: `${file.name} · 成功 ${ok} / 修正 ${fixed} / 失败 ${errors.length}` },
  });

  revalidatePath("/work-packages");
  return { preview, imported: { created: creates.length, fixed, failed: errors.length }, jobId: job.id };
}
