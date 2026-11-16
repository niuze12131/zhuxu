import type { Metadata } from "next";
import "./globals.css";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "筑序 · 项目管理",
  description: "滨江智慧园区综合管理平台建设",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const skin = user?.skin ?? "pixel";
  const pxtheme = user?.pxtheme ?? "paper";
  return (
    <html lang="zh-CN" data-skin={skin} data-pxtheme={skin === "pixel" ? pxtheme : undefined}>
      <body>{children}</body>
    </html>
  );
}
