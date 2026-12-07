import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const d = (s: string) => new Date(`${s}T00:00:00+08:00`);

async function main() {
  const org = await prisma.organization.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, name: "筑序项目管理咨询", shortName: "筑序" },
  });

  const pass = await bcrypt.hash("zhuxu@2026", 10);
  // [姓名, 邮箱, 是否平台管理员, 全局角色]
  const users = [
    ["周维", "zhou.wei@zhuxu.cn", true, "pm"],
    ["林岚", "lin.lan@zhuxu.cn", false, "member"],
    ["陈默", "chen.mo@zhuxu.cn", false, "member"],
    ["苏昊", "su.hao@zhuxu.cn", false, "member"],
    ["何静", "he.jing@zhuxu.cn", false, "member"],
    ["赵一鸣", "zhao.yiming@zhuxu.cn", false, "viewer"],
  ] as const;

  const ids: Record<string, number> = {};
  for (const [name, email, isAdmin, globalRole] of users) {
    const u = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { name, email, passwordHash: pass, isAdmin, globalRole, orgId: org.id, preference: { create: { notify: {
        "assign.site": true, "assign.email": true, "assign.im": false,
        "due.site": true, "due.email": true, "due.im": false,
        "comment.site": true, "comment.email": false, "comment.im": true,
        "status.site": true, "status.email": true, "status.im": false,
        "weekly.site": true, "weekly.email": true, "weekly.im": false,
      } } } },
    });
    ids[name] = u.id;
  }

  const roles = [
    ["pm", "项目经理"],
    ["member", "成员"],
    ["viewer", "只读观察者"],
  ] as const;
  for (const [code, name] of roles) await prisma.role.upsert({ where: { code }, update: {}, create: { code, name } });
  const roleRows = await prisma.role.findMany();
  const roleId = (code: string) => roleRows.find((r) => r.code === code)!.id;

  const project = await prisma.project.upsert({
    where: { code: "PRJ-2026-011" },
    update: {},
    create: {
      code: "PRJ-2026-011",
      name: "滨江智慧园区综合管理平台建设",
      client: "滨江市高新区管委会",
      status: "active",
      health: "at_risk",
      startDate: d("2026-08-03"),
      dueDate: d("2026-12-31"),
      managerId: ids["周维"],
      baselineVersion: 1,
      baselineCreatedAt: d("2026-08-03"),
      baselineReason: "项目启动",
    },
  });

  const members: [string, string][] = [
    ["周维", "pm"], ["林岚", "member"], ["陈默", "member"],
    ["苏昊", "member"], ["何静", "member"], ["赵一鸣", "viewer"],
  ];
  for (const [name, code] of members) {
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: ids[name] } },
      update: { roleId: roleId(code) },
      create: { projectId: project.id, userId: ids[name], roleId: roleId(code) },
    });
  }

  const dict = async (model: "wpType" | "wpStatus" | "priority", rows: [string, string, string?][]) => {
    for (const [code, name, color] of rows) {
      await (prisma[model] as any).upsert({ where: { code }, update: {}, create: { code, name, color } });
    }
  };
  await dict("wpType", [["phase", "阶段", "#8d94a1"], ["task", "任务", "#8d94a1"], ["milestone", "里程碑", "#b8832b"]]);
  await dict("wpStatus", [["not_started", "未开始", "#8d94a1"], ["in_progress", "进行中", "#4a7cae"], ["blocked", "阻塞", "#c2564a"], ["done", "已完成", "#1e5c4c"]]);
  await dict("priority", [["high", "高", "#c2564a"], ["mid", "中", "#b8832b"], ["low", "低", "#8d94a1"]]);

  const types = await prisma.wpType.findMany();
  const statuses = await prisma.wpStatus.findMany();
  const prios = await prisma.priority.findMany();
  const t = (c: string) => types.find((x) => x.code === c)!.id;
  const s = (c: string) => statuses.find((x) => x.code === c)!.id;
  const p = (c: string) => prios.find((x) => x.code === c)!.id;

  const wps: any[] = [
    ["WP-0100", "立项与调研", "phase", "done", null, "周维", "2026-08-03", "2026-09-12", 100, null],
    ["WP-0101", "现场调研与需求访谈", "task", "done", "周维", "周维", "2026-08-03", "2026-08-21", 100, 96],
    ["WP-0102", "需求规格说明书", "task", "done", "林岚", "林岚", "2026-08-22", "2026-09-08", 100, 64],
    ["WP-0103", "需求确认评审", "milestone", "done", "周维", "周维", "2026-09-12", "2026-09-12", 100, null],
    ["WP-0110", "方案设计", "phase", "in_progress", null, "林岚", "2026-09-01", "2026-10-30", 62, null],
    ["WP-0111", "总体架构与接口方案", "task", "done", "林岚", "林岚", "2026-09-01", "2026-09-25", 100, 88],
    ["WP-0112", "子系统详细设计", "task", "in_progress", "林岚", "林岚", "2026-09-26", "2026-10-18", 70, 120],
    ["WP-0113", "方案冻结评审", "milestone", "in_progress", "周维", "周维", "2026-10-30", "2026-10-30", 0, null],
    ["WP-0120", "采购与合同", "phase", "done", null, "苏昊", "2026-09-15", "2026-10-28", 100, null],
    ["WP-0121", "供应商比选", "task", "done", "苏昊", "苏昊", "2026-09-15", "2026-10-09", 100, 40],
    ["WP-0122", "合同签订与备案", "task", "done", "苏昊", "苏昊", "2026-10-10", "2026-10-28", 100, 24],
    ["WP-0130", "实施与集成", "phase", "in_progress", null, "陈默", "2026-10-19", "2026-12-05", 18, null],
    ["WP-0131", "硬件到货与部署", "task", "blocked", "陈默", "陈默", "2026-10-19", "2026-11-13", 35, 160],
    ["WP-0132", "平台部署与数据迁移", "task", "not_started", "陈默", "陈默", "2026-11-02", "2026-11-20", 0, 180],
    ["WP-0133", "集成联调", "task", "not_started", "陈默", "陈默", "2026-11-09", "2026-11-27", 0, 140],
    ["WP-0140", "试运行与验收", "phase", "not_started", null, "何静", "2026-11-23", "2026-12-31", 0, null],
    ["WP-0141", "用户培训", "task", "not_started", "何静", "何静", "2026-11-23", "2026-11-27", 0, 48],
    ["WP-0142", "试运行", "task", "not_started", "何静", "何静", "2026-11-30", "2026-12-18", 0, 80],
    ["WP-0143", "竣工验收", "milestone", "not_started", "周维", "周维", "2026-12-26", "2026-12-26", 0, null],
  ];
  for (const [code, subject, type, status, , owner, start, due, progress, hours] of wps) {
    await prisma.workPackage.upsert({
      where: { projectId_code: { projectId: project.id, code } },
      update: {},
      create: {
        projectId: project.id, code, subject, typeId: t(type), statusId: s(status),
        priorityId: type === "milestone" ? p("high") : p("mid"),
        assigneeId: owner ? await memberId(owner) : null,
        startDate: d(start), dueDate: d(due), progress, estimatedHours: hours,
      },
    });
  }

  async function memberId(name: string) {
    return (await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: ids[name] } }))!.id;
  }

  // 基线 v1（幂等：已存在就复用，不重复建）
  let base = await prisma.projectBaseline.findFirst({ where: { projectId: project.id, version: 1 } });
  if (!base) {
    base = await prisma.projectBaseline.create({
      data: { projectId: project.id, version: 1, reason: "项目启动", createdById: ids["周维"], isCurrent: true },
    });
    const allWps = await prisma.workPackage.findMany({ where: { projectId: project.id } });
    for (const wp of allWps) {
      // WP-0112 基线比当前计划早 7 天，用于展示偏差
      if (!wp.startDate || !wp.dueDate) continue;
      const baseDue = wp.code === "WP-0112" ? new Date(wp.dueDate.getTime() - 7 * 86400000) : wp.dueDate;
      await prisma.baselineItem.create({ data: { baselineId: base.id, wpId: wp.id, startDate: wp.startDate, dueDate: baseDue } });
    }
  }

  // 让「本周完成」有内容：最近 3 天完成的 2 条
  const recentDone = ["WP-0102", "WP-0121"];
  for (const code of recentDone) {
    const wp = await prisma.workPackage.findUnique({ where: { projectId_code: { projectId: project.id, code } }, select: { completedAt: true } });
    if (!wp?.completedAt) {
      await prisma.workPackage.update({
        where: { projectId_code: { projectId: project.id, code } },
        data: { completedAt: new Date(Date.now() - (recentDone.indexOf(code) + 2) * 86400000) },
      });
    }
  }

  // 风险 / 漏洞 / 需求
  const risks = [
    ["R-01", "供应商硬件交付延迟", "risk", 3, 3, "severe", "watching", "2026-10-20", "2026-11-06", "锁定备选供应商"],
    ["R-02", "历史数据迁移质量不足", "risk", 2, 3, "high", "watching", "2026-09-12", "2026-11-18", "增加一次全量校验"],
    ["R-03", "现场施工与园区业务冲突", "risk", 2, 2, "mid", "mitigated", "2026-09-25", "2026-12-05", "夜间施工窗口"],
    ["R-04", "甲方审批流程较长", "risk", 3, 2, "high", "watching", "2026-10-10", "2026-11-10", "提前提交审批材料"],
    ["I-01", "机房承重评估报告未齐", "issue", null, 3, "severe", "handling", "2026-10-18", "2026-10-31", "阻塞硬件部署"],
    ["I-02", "网络分区策略待甲方确认", "issue", null, 2, "mid", "pending", "2026-10-28", "2026-11-05", "影响联调启动"],
  ] as const;
  for (const [code, title, category, prob, impact, level, status, raised, due, response] of risks) {
    const wp = await prisma.workPackage.findFirst({ where: { projectId: project.id, code: `WP-01${code.startsWith("I") ? "31" : "12"}`, deletedAt: null } });
    await prisma.workPackage.upsert({
      where: { projectId_code: { projectId: project.id, code } },
      update: {},
      create: {
        projectId: project.id, code, subject: title, typeId: t("task"), statusId: s("in_progress"),
        startDate: d(raised), dueDate: d(due), progress: 0,
        risk: { create: { category, probability: prob, impact, level, response, raised: d(raised), dueDate: d(due), status } },
      },
    });
  }

  const vulns = [
    ["VUL-01", "登录接口 SQL 注入", "pentest", "门户系统 · /api/auth/login", "注入", "critical", "fixing", "陈默", "2026-10-12", "2026-10-26", 9.1],
    ["VUL-03", "运维账号弱口令", "inspection", "运维通道 · SSH", "弱口令", "high", "fixing", "陈默", "2026-10-20", "2026-11-05", 7.5],
    ["VUL-06", "视频网关 HTTP 明文传输", "djcp", "视频网关 · :8080", "传输安全", "medium", "fixing", "林岚", "2026-10-22", "2026-11-08", 5.3],
  ] as const;
  for (const [code, title, source, asset, type, level, status, owner, found, due, cvss] of vulns) {
    await prisma.vulnRecord.upsert({
      where: { projectId_code: { projectId: project.id, code } },
      update: {},
      create: {
        projectId: project.id, code, title, source, asset, type, level, status,
        ownerId: ids[owner], foundAt: d(found), dueAt: d(due), cvss,
        description: `${asset} 存在 ${type} 风险`,
      },
    });
  }

  const reqbugs = [
    ["REQ-01", "requirement", "大屏驾驶舱增加能耗同比分析", "能耗监测", "client", "high", null, "confirmed", "周维", "V1.2", "2026-11-15"],
    ["REQ-02", "requirement", "门禁记录支持按楼栋导出", "通行管理", "client", "medium", null, "developing", "陈默", "V1.2", "2026-11-20"],
    ["REQ-03", "requirement", "移动端支持工单拍照上传", "工单系统", "internal", "medium", null, "pending_review", "林岚", null, null],
    ["REQ-04", "requirement", "访客预约增加审批流", "通行管理", "client", "high", null, "pending_review", "周维", null, null],
    ["REQ-05", "requirement", "能耗报表支持自定义时间范围", "能耗监测", "acceptance", "low", null, "confirmed", "何静", "V1.3", "2026-11-04"],
    ["REQ-06", "requirement", "视频巡检增加截图留存", "安防监控", "client", "medium", null, "released", "林岚", "V1.1", "2026-09-30"],
    ["REQ-07", "requirement", "短信通知模板可配置", "平台能力", "internal", "low", null, "rejected", "周维", null, null],
    ["REQ-08", "requirement", "支持第三方系统单点登录", "平台能力", "client", "high", null, "developing", "苏昊", "V1.3", "2026-12-20"],
    ["REQ-09", "requirement", "大屏首页增加项目 Logo 与标语", "能耗监测", "acceptance", "medium", null, "confirmed", "周维", "V1.2", "2026-10-29"],
    ["BUG-01", "bug", "能耗看板加载超过 8 秒（4K 大屏）", "能耗监测", "test", null, "critical", "fixing", "林岚", "V1.2", "2026-10-31"],
    ["BUG-02", "bug", "门禁记录导出缺少楼栋列", "通行管理", "acceptance", null, "normal", "pending_verify", "陈默", "V1.2", "2026-11-02"],
    ["BUG-03", "bug", "工单审批后列表状态未刷新", "工单系统", "field", null, "critical", "fixing", "何静", "V1.2", "2026-10-30"],
    ["BUG-04", "bug", "视频回放偶发黑屏 2 秒", "安防监控", "field", null, "normal", "pending_confirm", "林岚", null, "2026-11-05"],
    ["BUG-05", "bug", "登录页在 Safari 16 下样式错位", "平台能力", "test", null, "minor", "closed", "苏昊", "V1.1", "2026-10-28"],
    ["BUG-06", "bug", "导出 CSV 中文乱码", "平台能力", "test", null, "normal", "closed", "何静", "V1.1", "2026-10-24"],
  ] as const;
  for (const [code, kind, title, module, source, priority, severity, status, owner, version, expect] of reqbugs) {
    await prisma.reqBugRecord.upsert({
      where: { projectId_code: { projectId: project.id, code } },
      update: {},
      create: {
        projectId: project.id, code, kind, title, module, source, priority, severity, status,
        ownerId: ids[owner], version, expectAt: expect ? d(expect) : null,
      },
    });
  }


  // 交付物（10 条）
  const deliverables = [
    ["需求规格说明书 v1.2", "document", "2026-09-08", "accepted", "林岚"],
    ["总体架构与接口方案", "document", "2026-09-25", "accepted", "林岚"],
    ["子系统详细设计", "document", "2026-10-30", "submitted", "林岚"],
    ["采购合同与备案材料", "document", "2026-10-28", "accepted", "苏昊"],
    ["硬件到货验收单", "hardware", "2026-11-13", "pending", "陈默"],
    ["机房承重评估报告", "document", "2026-10-31", "rejected", "陈默"],
    ["平台部署手册", "document", "2026-11-20", "pending", "陈默"],
    ["集成联调记录", "document", "2026-11-27", "pending", "陈默"],
    ["用户培训材料", "document", "2026-11-27", "pending", "何静"],
    ["试运行报告", "acceptance", "2026-12-18", "pending", "何静"],
  ] as const;
  for (const [title, kind, planned, status, owner] of deliverables) {
    const exists = await prisma.deliverable.findFirst({ where: { projectId: project.id, title } });
    if (exists) continue;
    const wp = await prisma.workPackage.findFirst({ where: { projectId: project.id, code: { startsWith: "WP-01" } }, orderBy: { id: "asc" } });
    await prisma.deliverable.create({
      data: {
        projectId: project.id,
        workPackageId: wp!.id,
        title,
        kind,
        plannedDate: d(planned),
        status,
        ownerId: ids[owner],
        submittedAt: status === "submitted" || status === "accepted" ? d(planned) : null,
        acceptedAt: status === "accepted" ? d(planned) : null,
        rejectReason: status === "rejected" ? "签字页缺失，需补充甲方盖章" : null,
      },
    });
  }


  // 讨论区：3 分类 + 8 帖
  const cats = [["notice", "公告"], ["qa", "问题讨论"], ["share", "经验分享"]] as const;
  for (const [code, name] of cats) {
    await prisma.forumCategory.upsert({ where: { code }, update: {}, create: { code, name } });
  }
  const catsDb = await prisma.forumCategory.findMany();
  const catId = (code: string) => catsDb.find((c) => c.code === code)!.id;

  const threads = [
    ["notice", "本周五方案冻结评审安排", "本周五 09:30 会议室 A，请各模块负责人带上设计稿与接口清单。", "周维", true],
    ["notice", "验收资料提交截止 12-20", "交付物验收前请把签字扫描件补齐，模板见文档库。", "周维", false],
    ["qa", "能耗看板 4K 下加载慢，有什么优化思路？", "首屏 8 秒，图表数据一次性拉取。考虑按需加载 + 分页。", "林岚", false],
    ["qa", "门禁记录导出缺楼栋字段，是接口问题吗？", "导出走的是旧接口，新接口已经带 buildingId。", "陈默", false],
    ["qa", "工单审批后列表不刷新，有遇到的吗？", "缓存未失效，前端需要 invalidate。", "何静", false],
    ["share", "等保测评准备清单（实测版）", "整理了这次等保 2.0 三级测评要准备的材料和常见扣分点。", "苏昊", false],
    ["share", "现场施工与园区业务错峰的排期经验", "把噪声大的工序放在 18:00 后，甲方配合度高很多。", "陈默", false],
    ["share", "甘特 + 基线偏差在周会上的用法", "每周只看偏差 Top5，不逐条过，效率提高明显。", "周维", false],
  ] as const;
  for (const [cat, title, body, author, pinned] of threads) {
    const exists = await prisma.forumThread.findFirst({ where: { projectId: project.id, title } });
    if (!exists) {
      await prisma.forumThread.create({
        data: {
          projectId: project.id, categoryId: catId(cat), title, body, authorId: ids[author], pinned,
          posts: { create: [{ authorId: ids[author], body: "补充：相关材料已上传到文档库。" }] },
        },
      });
    }
  }

  // 会议：3 场
  const meetings = [
    ["方案冻结评审", "2026-10-30T09:30:00+08:00", "2026-10-30T11:00:00+08:00", "会议室 A", ["评审总体架构", "确认接口清单", "冻结后变更流程"]],
    ["项目周例会", "2026-11-06T10:00:00+08:00", "2026-11-06T11:00:00+08:00", "线上", ["进度同步", "风险升级", "下周计划"]],
    ["验收准备会", "2026-11-20T14:00:00+08:00", "2026-11-20T15:30:00+08:00", "会议室 B", ["交付物清单核对", "签字材料", "试运行安排"]],
  ] as const;
  for (const [title, startAt, endAt, location, items] of meetings) {
    const exists = await prisma.meeting.findFirst({ where: { projectId: project.id, title } });
    if (!exists) {
      await prisma.meeting.create({
        data: {
          projectId: project.id, title, startAt: new Date(startAt), endAt: new Date(endAt), location,
          items: { create: items.map((t, i) => ({ title: t, sortOrder: i })) },
          decisions: title === "方案冻结评审" ? { create: [{ text: "架构方案通过，接口清单 11-06 前定稿", ownerId: ids["林岚"], dueDate: d("2026-11-06") }] } : undefined,
        },
      });
    }
  }


  // 其余 7 个项目（组合视图用）
  const otherProjects = [
    ["PRJ-2026-004", "办公园区网络改造", "滨江集团行政部", "active", "normal", "2026-09-01", "2026-11-30", "苏昊", "2026-12-01", "2027-12-01", null],
    ["PRJ-2026-018", "园区安防运维外包（年度）", "滨江物业", "active", "normal", "2026-01-01", "2026-12-31", "赵一鸣", null, null, "2026-12-31"],
    ["PRJ-2025-032", "智慧停车一期", "滨江交通公司", "delivered", "at_risk", "2025-03-01", "2025-12-31", "周维", "2025-12-31", "2026-12-31", null],
    ["PRJ-2025-021", "数据中心机房扩容", "滨江高新区管委会", "delivered", "normal", "2025-06-01", "2025-11-30", "陈默", "2025-11-30", "2026-11-30", null],
    ["PRJ-2024-009", "老园区门禁系统升级", "滨江高新区管委会", "delivered", "normal", "2024-05-01", "2024-12-31", "林岚", "2024-12-31", "2025-12-31", null],
    ["PRJ-2026-025", "园区能耗监测二期", "滨江高新区管委会", "planning", "normal", "2026-12-01", "2027-06-30", "周维", null, null, null],
    ["PRJ-2026-031", "视频监控联网平台", "滨江公安分局", "paused", "critical", "2026-04-01", "2026-10-31", "何静", null, null, null],
  ] as const;
  for (const [code, name, client, status, health, startDate, dueDate, manager, warrantyStart, warrantyEnd, serviceEnd] of otherProjects) {
    await prisma.project.upsert({
      where: { code },
      update: {},
      create: {
        code, name, client, status, health,
        startDate: d(startDate), dueDate: d(dueDate),
        managerId: ids[manager],
        warrantyStart: warrantyStart ? d(warrantyStart) : null,
        warrantyEnd: warrantyEnd ? d(warrantyEnd) : null,
        serviceEndDate: serviceEnd ? d(serviceEnd) : null,
      },
    });
  }


  // 文档库
  const docs = [
    ["需求规格说明书 v1.2", "requirement"],
    ["总体架构与接口方案 v1.0", "design"],
    ["子系统详细设计（第三版）", "design"],
    ["验收材料清单", "acceptance"],
    ["等保测评整改记录", "security"],
    ["周报归档 2026-10", "weekly"],
  ] as const;
  for (const [title, category] of docs) {
    const exists = await prisma.document.findFirst({ where: { projectId: project.id, title } });
    if (!exists) await prisma.document.create({ data: { projectId: project.id, title, category, version: "1" } });
  }

  // 回收站示例：一条软删除工作包 + 一份软删除文档
  const trashWp = await prisma.workPackage.findFirst({ where: { projectId: project.id, code: "WP-0143" } });
  if (trashWp) {
    await prisma.workPackage.create({
      data: {
        projectId: project.id, code: "WP-0901", subject: "旧版联调记录（已删除）",
        typeId: trashWp.typeId, statusId: trashWp.statusId,
        startDate: d("2026-09-01"), dueDate: d("2026-09-10"), deletedAt: new Date(Date.now() - 3 * 86400000),
      },
    }).catch(() => null);
  }
  const expiredWp = await prisma.workPackage.findFirst({ where: { projectId: project.id, code: "WP-0902" } });
  if (!expiredWp && trashWp) {
    await prisma.workPackage.create({
      data: {
        projectId: project.id, code: "WP-0902", subject: "超期未清理的删除项（40 天前）",
        typeId: trashWp.typeId, statusId: trashWp.statusId,
        startDate: d("2026-08-01"), dueDate: d("2026-08-10"),
        deletedAt: new Date(Date.now() - 40 * 86400000),
      },
    }).catch(() => null);
  }

  const existedDoc = await prisma.document.findFirst({ where: { projectId: project.id, title: "_废弃_接口草稿.md" } });
  if (!existedDoc) {
    await prisma.document.create({ data: { projectId: project.id, title: "_废弃_接口草稿.md", category: "design", version: "1", deletedAt: new Date(Date.now() - 2 * 86400000) } });
  }

  // 维保工单
  const tickets = [
    ["园区东门闸机无法读卡", "handling", "陈默", "2026-11-05", null, false],
    ["监控画面延迟 3 秒", "closed", "林岚", "2026-10-20", "2026-10-22", false],
  ] as const;
  for (const [title, status, owner, opened, closed, billable] of tickets) {
    const exists = await prisma.maintenanceTicket.findFirst({ where: { projectId: project.id, title } });
    if (!exists) {
      await prisma.maintenanceTicket.create({
        data: { projectId: project.id, code: `MT-${Date.now() % 1000}`, title, status, ownerId: ids[owner], openedAt: d(opened), closedAt: closed ? d(closed) : null, billable },
      });
    }
  }


  // 通知中心示例（给周维 2 条未读 + 1 条已读）
  const notifyCount = await prisma.notification.count({ where: { userId: ids["周维"] } });
  if (notifyCount === 0) {
    await prisma.notification.createMany({
      data: [
        { userId: ids["周维"], kind: "due", title: "WP-0131 硬件到货与部署 今天到期", body: "滨江智慧园区 · 陈默负责", link: "/work-packages/13" },
        { userId: ids["周维"], kind: "status", title: "VUL-01 已复测通过，等待关闭", body: "整改人：陈默", link: "/vulns/1" },
        { userId: ids["周维"], kind: "comment", title: "林岚 在「能耗看板加载慢」里回复了你", body: "讨论区 · 问题讨论", link: "/forum", readAt: new Date(Date.now() - 3600_000) },
      ],
    });
  }

  console.log("seed done:", { users: users.length, wps: wps.length, vulns: vulns.length, reqbugs: reqbugs.length });
}

main().finally(() => prisma.$disconnect());
