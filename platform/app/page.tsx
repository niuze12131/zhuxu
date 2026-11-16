import { redirect } from "next/navigation";

/** 根路径统一进工作台；未登录时由 middleware 转去 /login?next=/dashboard */
export default function RootPage() {
  redirect("/dashboard");
}
