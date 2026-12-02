import type { Metadata } from "next";
import "./globals.css";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "筑序 · 项目管理",
  description: "项目立项、工作包、时间线、交付验收与周报的一体化管理平台",
};

async function orgDefaultSkin() {
  try {
    const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { defaultSkin: true, defaultPxTheme: true } });
    return { skin: org?.defaultSkin ?? "pixel", pxtheme: org?.defaultPxTheme ?? "paper" };
  } catch {
    return { skin: "pixel", pxtheme: "paper" };
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  // 个人偏好优先；未自定义时继承组织默认（登录页也走组织默认）
  const fallback = await orgDefaultSkin();
  const skin = user?.skin ?? fallback.skin;
  const pxtheme = user?.pxtheme ?? fallback.pxtheme;

  return (
    <html lang="zh-CN" data-skin={skin} data-pxtheme={skin === "pixel" ? pxtheme : undefined}>
      <body>{children}</body>
    </html>
  );
}
