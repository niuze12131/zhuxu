import Link from "next/link";
import { prisma } from "@/lib/db";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "./form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { name: true, allowSelfRegister: true } });
  const allowed = org?.allowSelfRegister ?? true;

  return (
    <AuthShell
      title="注册"
      subtitle={allowed ? "填写信息申请账号，管理员开通后即可登录" : "当前未开放自助注册"}
      footer={<Link href="/login" className="tiny">← 返回登录</Link>}
    >
      {allowed ? <RegisterForm /> : null}
    </AuthShell>
  );
}
