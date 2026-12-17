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

  // 上传允许 png/jpg/webp，按存储 key 的扩展名返回正确的类型
  const ext = user.avatarKey.slice(user.avatarKey.lastIndexOf(".")).toLowerCase();
  const mime =
    ext === ".png" ? "image/png" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    ext === ".webp" ? "image/webp" :
    "application/octet-stream";
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": mime,
      // 头像地址带 ?v=<avatarKey>，每次更换头像 URL 都会变，可以放心长缓存
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}
