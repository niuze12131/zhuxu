import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./form";

export const dynamic = "force-dynamic";

export default function ForgotPage() {
  return (
    <AuthShell
      title="重置密码"
      subtitle="填写账号邮箱，我们会生成一次性重置链接"
      footer={<Link href="/login" className="tiny">← 返回登录</Link>}
    >
      <ForgotForm />
    </AuthShell>
  );
}
