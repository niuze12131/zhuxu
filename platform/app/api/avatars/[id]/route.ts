import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { readStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const viewer = await getSessionUser();
  if (!viewer) return new Response("未登录", { status: 401 });

  const { id } = await ctx.params;
  const user = await prisma.user.findUnique({ where: { id: Number(id) }, select: { avatarKey: true } });
  if (!user?.avatarKey) return new Response("没有头像", { status: 404 });

  const buf = await readStored(user.avatarKey);
  if (!buf) return new Response("文件丢失", { status: 410 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "private, max-age=300",
    },
  });
}
