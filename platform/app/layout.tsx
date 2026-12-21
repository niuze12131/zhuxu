import type { Metadata } from "next";
import "./globals.css";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeLook, readLookCookie, DEFAULT_LOOK } from "@/lib/theme";
import { NoelSnow } from "@/components/noel-snow";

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
  // 兜底：组织默认外观（已下线的皮肤会在这里被回退，避免留下无样式的 data-skin）
  const org = await orgDefaultSkin();
  const orgLook = normalizeLook(org.skin, org.pxtheme, DEFAULT_LOOK);

  // 登录用户：个人偏好优先，未自定义时继承组织默认
  // 未登录（登录/注册/找回等）：沿用本浏览器最近一次选择的外观，没有则用组织默认
  const look = user
    ? normalizeLook(user.skin ?? orgLook.skin, user.pxtheme ?? orgLook.pxtheme, orgLook)
    : (await readLookCookie()) ?? orgLook;
  const skin = look.skin;
  const pxtheme = look.pxtheme || "paper";

  return (
    <html lang="zh-CN" data-skin={skin} data-pxtheme={skin === "pixel" ? pxtheme : undefined}>
      <body>
        {children}
        {skin === "noel" ? <NoelSnow /> : null}
      </body>
    </html>
  );
}
