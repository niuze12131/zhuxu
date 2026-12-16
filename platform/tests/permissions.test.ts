import { describe, expect, it } from "vitest";
import { MATRIX, MATRIX_SIZE, can, type Action } from "@/lib/domain/permissions";

describe("04 · 权限矩阵", () => {
  it("覆盖 37 行（36 行设计 + project.purge 治理例外）", () => {
    expect(MATRIX_SIZE).toBe(37);
  });

  it("每个角色的取值都合法", () => {
    for (const [action, row] of Object.entries(MATRIX)) {
      expect(row, action).toHaveLength(3);
      for (const level of row) expect(["y", "own", "draft", "n"]).toContain(level);
    }
  });

  it("只读观察者不能写任何东西", () => {
    const writes: Action[] = ["wp.create", "wp.edit", "wp.changeStatus", "comment.create", "vuln.manage", "reqbug.manage", "baseline.manage"];
    for (const a of writes) expect(can("viewer", a, { isOwner: true }), a).toBe(false);
  });

  it("成员与项目经理在项目内同权", () => {
    const projectActions: Action[] = [
      "wp.create", "wp.edit", "wp.delete", "wp.changeStatus", "wp.assign", "wp.changeDates",
      "member.manage", "doc.manage", "meeting.manage", "risk.manage",
      "project.editInfo", "project.archive", "project.export",
      "warranty.edit", "baseline.manage", "weekly.generate",
      "deliverable.submit", "acceptance.record", "forum.manage", "vuln.close", "reqbug.close",
    ];
    for (const a of projectActions) {
      expect(can("member", a, { isOwner: false }), a).toBe(can("pm", a, { isOwner: false }));
    }
  });

  it("矩阵成员列与项目经理列一致（project.purge 除外）", () => {
    for (const [action, row] of Object.entries(MATRIX)) {
      if (action === "project.purge") continue;
      expect(row[1], action).toBe(row[0]);
    }
  });

  it("彻底删除项目是唯一只给项目经理的动作", () => {
    expect(can("pm", "project.purge")).toBe(true);
    expect(can("member", "project.purge", { isOwner: true })).toBe(false);
    expect(can("viewer", "project.purge")).toBe(false);
    // 归档仍然同权，不要顺手把成员以前能做的事一起收紧
    expect(can("member", "project.archive")).toBe(true);
    expect(can("member", "wp.delete")).toBe(true);
    expect(can("member", "acceptance.record")).toBe(true);
  });

  it("只读观察者仍然只读", () => {
    expect(can("viewer", "wp.delete")).toBe(false);
    expect(can("viewer", "vuln.close")).toBe(false);
    expect(can("viewer", "member.manage")).toBe(false);
  });

  it("平台设置只认 isAdmin，与项目角色无关", () => {
    expect(can("pm", "admin.manage")).toBe(false);
    expect(can("pm", "admin.manage", { isAdmin: true })).toBe(true);
  });

  it("周报生成与验收：成员同权", () => {
    expect(can("pm", "weekly.generate")).toBe(true);
    expect(can("member", "weekly.generate")).toBe(true);
    expect(can("member", "acceptance.record")).toBe(true);
  });
});

import { decryptSecret, encryptSecret } from "@/lib/integrations";

describe("通道密钥加密", () => {
  it("AES-256-GCM 往返一致", () => {
    const plain = "re_live_abcdef123456";
    const enc = encryptSecret(plain);
    expect(enc).not.toContain(plain);
    expect(decryptSecret(enc)).toBe(plain);
  });

  it("密文被篡改时解密失败且不抛错", () => {
    const enc = encryptSecret("secret");
    const [iv, data, tag] = enc.split(".");
    const broken = [iv, data, tag.slice(0, -4) + "AAAA"].join(".");
    expect(decryptSecret(broken)).toBeNull();
  });

  it("空值返回 null", () => {
    expect(decryptSecret(null)).toBeNull();
    expect(decryptSecret("")).toBeNull();
  });
});

import { formatOutbound, NOTIFY_KEYWORD } from "@/lib/notify/format";

describe("出站消息前缀", () => {
  it("关键词是「筑序」，消息统一以【筑序】开头", () => {
    expect(NOTIFY_KEYWORD).toBe("筑序");
    expect(formatOutbound("漏洞已关闭：VUL-03")).toBe("【筑序】漏洞已关闭：VUL-03");
    expect(formatOutbound("漏洞已关闭", "复测通过")).toBe("【筑序】漏洞已关闭\n复测通过");
  });

  it("已带前缀时不重复拼接", () => {
    expect(formatOutbound("【筑序】测试")).toBe("【筑序】测试");
  });
});

import { shouldSecureCookie } from "@/lib/auth";

describe("会话 Cookie 安全标记", () => {
  it("纯 HTTP 不加 Secure（否则浏览器丢弃 Cookie，表现为登录无反应）", () => {
    expect(shouldSecureCookie("http", undefined)).toBe(false);
    expect(shouldSecureCookie(null, undefined)).toBe(false);
    expect(shouldSecureCookie("http", "0")).toBe(false);
  });

  it("HTTPS 或反代标记为 https 时加 Secure", () => {
    expect(shouldSecureCookie("https", undefined)).toBe(true);
    expect(shouldSecureCookie("HTTPS", undefined)).toBe(true);
    expect(shouldSecureCookie("http", "1")).toBe(true);
  });

  it("显式环境变量优先于协议判断", () => {
    expect(shouldSecureCookie("https", "0")).toBe(false);
    expect(shouldSecureCookie("http", "true")).toBe(true);
  });
});

import { safeNext } from "@/lib/nav";

describe("登录后跳转白名单", () => {
  it("空值与非站内地址回落到工作台", () => {
    expect(safeNext(undefined)).toBe("/dashboard");
    expect(safeNext("")).toBe("/dashboard");
    expect(safeNext("//evil.example.com")).toBe("/dashboard");
    expect(safeNext("https://evil.example.com")).toBe("/dashboard");
  });

  it("站内路径保留，登录页自跳被拦", () => {
    expect(safeNext("/")).toBe("/");
    expect(safeNext("/work-packages?page=2")).toBe("/work-packages?page=2");
    expect(safeNext("/login?next=/x")).toBe("/dashboard");
  });
});
