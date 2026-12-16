import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (p: string) => readFileSync(path.join(root, p), "utf-8");

describe("CI 配置", () => {
  it("工作流存在，包含类型检查、单测、E2E 三步", () => {
    const wf = read("../.github/workflows/ci.yml");
    expect(wf).toContain("npm run typecheck");
    expect(wf).toContain("npm test");
    expect(wf).toContain("npm run test:e2e");
    expect(wf).toContain("playwright install");
  });

  it("package.json 暴露 typecheck 与 ci 脚本", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts.typecheck).toBe("tsc --noEmit");
    expect(pkg.scripts.ci).toContain("typecheck");
  });

  it("Playwright 配置不写死机器路径（CI 用工作目录推导测试库）", () => {
    const cfg = read("playwright.config.ts");
    expect(cfg).toContain("process.cwd()");
    expect(cfg).toContain("CHROME_PATH");
    expect(cfg).not.toContain("/workspace/项目管理");
  });

  it("迁移脚本与种子就位，CI 才能建库", () => {
    expect(existsSync(path.join(root, "prisma/schema.prisma"))).toBe(true);
    expect(existsSync(path.join(root, "prisma/seed.ts"))).toBe(true);
  });
});

describe("XLSX 读写对称", () => {
  it("写出再读回内容一致（含中文与空单元格）", async () => {
    const { buildXlsx } = await import("../lib/xlsx");
    const { readXlsx } = await import("../lib/xlsx-read");
    const buf = buildXlsx("测试", [["主题", "负责人", "日期"], ["立项与调研", "周维", "2026-11-02"], ["验收", "", "2026-12-31"]]);
    const rows = readXlsx(buf);
    expect(rows[0]).toEqual(["主题", "负责人", "日期"]);
    expect(rows[1]).toEqual(["立项与调研", "周维", "2026-11-02"]);
    expect(rows[2][1]).toBe("");
  });

  it("Excel 日期序列号可还原", async () => {
    const { excelSerialToDate } = await import("../lib/xlsx-read");
    expect(excelSerialToDate(46318)).toBe("2026-10-23");
    expect(excelSerialToDate(0)).toBeNull();
  });
});

describe("工程化脚本", () => {
  it("demo:reset 与 lint 脚本存在，且 reset 会清附件目录", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["demo:reset"]).toContain("demo-reset");
    expect(pkg.scripts.lint).toContain("eslint");
    const script = read("scripts/demo-reset.mjs");
    expect(script).toContain("uploads");
    expect(script).toContain("prisma db push");
    expect(script).toContain("prisma/seed.ts");
  });

  it("ESLint 配置忽略构建产物，CI 含 lint 步骤", () => {
    const cfg = JSON.parse(read(".eslintrc.json"));
    expect(cfg.ignorePatterns.join(",")).toContain(".next/");
    expect(read("../.github/workflows/ci.yml")).toContain("npm run lint");
  });
});

describe("数据保留", () => {
  it("清理脚本与 npm 命令存在，保留天数可配置", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts.cleanup).toContain("cleanup.mjs");
    const script = read("scripts/cleanup.mjs");
    expect(script).toContain("RETENTION_DAYS");
    expect(script).toContain("uploads");
  });
});

describe("健康检查暴露构建信息", () => {
  it("health 路由返回 commit 与 builtAt，便于确认容器跑的是哪版代码", () => {
    const src = read("app/api/health/route.ts");
    expect(src).toContain("BUILD_COMMIT");
    expect(src).toContain("builtAt");
    expect(read("Dockerfile")).toContain("ARG BUILD_COMMIT");
  });
});

describe("镜像与编排", () => {
  it("运行镜像只装生产依赖，并在构建期编译 seed", () => {
    const df = read("Dockerfile");
    expect(df).toContain("npm ci --omit=dev");
    expect(df).toContain("esbuild prisma/seed.ts");
    expect(df).toContain("COPY --from=prod-deps");
  });

  it("prisma CLI 是运行时依赖（容器里要执行 db push）", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies.prisma).toBeTruthy();
    expect(pkg.devDependencies.prisma).toBeUndefined();
  });

  it("compose 有一次性的 migrate 服务，app 等它完成后再起", () => {
    const compose = readFileSync(path.join(root, "..", "docker-compose.yml"), "utf-8");
    expect(compose).toContain("migrate:");
    expect(compose).toContain("service_completed_successfully");
    expect(compose).toContain("ensure-seed.mjs");
  });
});

describe("项目编号规则", () => {
  it("按 PRJ-年度-序号 生成，序号递增且不跨年复用", async () => {
    const { formatProjectCode, parseProjectCode } = await import("../lib/domain/project-code");
    expect(formatProjectCode(2026, 1)).toBe("PRJ-2026-001");
    expect(formatProjectCode(2026, 32)).toBe("PRJ-2026-032");
    expect(parseProjectCode("PRJ-2026-032")).toEqual({ year: 2026, seq: 32 });
    expect(parseProjectCode("PRJ-2026-ABC")).toBeNull();
  });
});

describe("编号不接受外部输入", () => {
  it("提交里带 code 字段会被 schema 丢弃", async () => {
    const { projectCreateSchema } = await import("../lib/domain/project-create");
    const parsed = projectCreateSchema.safeParse({
      code: "PRJ-1999-001",
      name: "测试项目",
      client: "测试甲方",
      managerId: "1",
      pmId: "1",
      status: "planning",
      health: "normal",
      startDate: "2026-12-01",
      dueDate: "2027-03-01",
      warrantyEnd: "",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && "code" in parsed.data).toBe(false);
  });
});

describe("密码重置令牌", () => {
  it("只存 sha256 哈希，明文不落库", async () => {
    const { hashToken, newToken } = await import("../lib/domain/account");
    const raw = newToken();
    const hash = hashToken(raw);
    expect(hash).toHaveLength(64);
    expect(hash).not.toBe(raw);
    expect(hashToken(raw)).toBe(hash);
  });

  it("重置链接有效期 30 分钟", async () => {
    const { RESET_TTL_MINUTES } = await import("../lib/domain/account");
    expect(RESET_TTL_MINUTES).toBe(30);
  });
});

describe("生产初始化脚本", () => {
  it("必须带 --yes 才执行，避免误清库", async () => {
    const { execFileSync } = await import("node:child_process");
    let blocked = false;
    try {
      execFileSync("node", ["scripts/init-production.mjs", "--email", "x@y.z"], { stdio: "pipe", env: { ...process.env, DATABASE_URL: "file:/tmp/should-not-touch.sqlite" } });
    } catch (err) {
      blocked = String((err as { stderr?: Buffer }).stderr ?? "").includes("--yes");
    }
    expect(blocked).toBe(true);
  });

  it("默认只在 SEED_DEMO=1 时灌演示数据", () => {
    const src = read("scripts/ensure-seed.mjs");
    expect(src).toContain('process.env.SEED_DEMO !== "1"');
    expect(src).toContain("跳过演示数据");
  });
});

describe("账户资料字段", () => {
  it("User 模型包含 username/phone/jobTitle/avatarKey", () => {
    const schema = read("prisma/schema.prisma");
    for (const f of ["username", "phone", "jobTitle", "avatarKey"]) {
      expect(schema).toContain(f);
    }
  });

  it("头像接口需要登录，且按用户读取", () => {
    const route = read("app/api/avatars/[id]/route.ts");
    expect(route).toContain("getSessionUser");
    expect(route).toContain("avatarKey");
  });
});

describe("日期与时区", () => {
  it("ymdCN 不因 UTC 偏移退一天", async () => {
    const { ymdCN } = await import("../lib/date");
    expect(ymdCN(new Date("2027-12-29T16:00:00.000Z"))).toBe("2027-12-30");
    expect(ymdCN(null)).toBe("");
  });
});

describe("项目编辑与工作包编号", () => {
  it("项目编辑校验质保顺序", async () => {
    const { projectEditSchema } = await import("../lib/domain/project-edit");
    const base = {
      name: "测试项目", client: "甲方", status: "active", health: "normal", managerId: 1,
      startDate: "2026-08-02", dueDate: "2026-12-30", warrantyStart: "", warrantyEnd: "", warrantySla: "",
    };
    expect(projectEditSchema.safeParse(base).success).toBe(true);
    expect(projectEditSchema.safeParse({ ...base, warrantyStart: "2027-01-10", warrantyEnd: "2026-12-31" }).success).toBe(false);
  });

  it("工作包编号固定四位并递增，兼容历史未补零编号", async () => {
    const { formatWpCode, maxWpSeq, parseWpCode } = await import("../lib/domain/work-package");
    expect(formatWpCode(903)).toBe("WP-0903");
    expect(parseWpCode("WP-0903")).toBe(903);
    expect(parseWpCode("WP-903")).toBe(903);
    expect(parseWpCode("XX-1")).toBeNull();
    // 混合格式取数值最大值，而不是字符串排序
    expect(maxWpSeq(["WP-0902", "WP-903", "WP-0144"])).toBe(903);
  });
});

describe("周报自然周", () => {
  it("本周按周一起算，跨周边界正确", async () => {
    const { cnWeekStart, addDays } = await import("../lib/date");
    // 2026-12-03 周四（东八区）→ 本周一 11-30
    const thu = new Date("2026-12-03T02:00:00.000Z"); // 北京 10:00
    const monday = cnWeekStart(thu);
    expect(new Date(monday.getTime() + 8 * 3600_000).toISOString().slice(0, 10)).toBe("2026-11-30");
    // 12-04 属于同一周，不在下周
    const fri = new Date("2026-12-04T02:00:00.000Z");
    expect(cnWeekStart(fri).getTime()).toBe(monday.getTime());
    // 下周一 12-07 属于下周
    const nextMon = addDays(monday, 7);
    expect(new Date(nextMon.getTime() + 8 * 3600_000).toISOString().slice(0, 10)).toBe("2026-12-07");
  });

  it("台账编号按前缀取最大值 +1", async () => {
    const { nextCode } = await import("../lib/domain/ledgers");
    expect(nextCode("REQ", ["REQ-01", "REQ-09", "REQ-03"])).toBe("REQ-10");
    expect(nextCode("BUG", [])).toBe("BUG-01");
  });
});

describe("附件与工时模型", () => {
  it("Attachment 支持挂载工作包，TimeEntry 有独立表", () => {
    const schema = read("prisma/schema.prisma");
    expect(schema).toMatch(/model Attachment \{[\s\S]*?wpId\s+Int\?/);
    expect(schema).toContain("model TimeEntry");
    expect(schema).toContain("@@index([wpId, spentOn])");
  });
});

describe("操作反馈", () => {
  it("flash cookie 不是 HttpOnly，客户端可读取清除", () => {
    const src = read("lib/flash.ts");
    expect(src).toContain("httpOnly: false");
    expect(src).toContain("zx_flash");
  });

  it("全局提示组件轮询 cookie 并自动清除", () => {
    const src = read("components/flash-toast.tsx");
    expect(src).toContain("setInterval");
    expect(src).toContain("Max-Age=0");
  });
});

describe("种子幂等", () => {
  it("交付物与基线插入前有存在性判断", () => {
    const src = read("prisma/seed.ts");
    expect(src).toContain('prisma.deliverable.findFirst({ where: { projectId: project.id, title } })');
    expect(src).toContain("projectBaseline.findFirst({ where: { projectId: project.id, version: 1 } })");
  });

  it("周报快照写入文档正文", () => {
    const src = read("app/(app)/weekly/actions.ts");
    expect(src).toContain("body }");
    expect(src).not.toContain("void body");
  });
});
