import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { readStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return new Response("未登录", { status: 401 });

  const { id } = await ctx.params;
  const att = await prisma.attachment.findUnique({
    where: { id: Number(id) },
    select: { filename: true, mimeType: true, storageKey: true, document: { select: { projectId: true } }, wp: { select: { projectId: true } } },
  });
  if (!att) return new Response("附件不存在", { status: 404 });

  const projectId = att.document?.projectId ?? att.wp?.projectId;
  if (projectId) {
    const m = await projectRole(user.id, projectId);
    if (!m) return new Response("无权访问", { status: 403 });
  } else if (!user.isAdmin) {
    // 既不属于文档也不属于工作包的「孤儿附件」不放进任何项目成员手里
    return new Response("无权访问", { status: 403 });
  }

  const buf = await readStored(att.storageKey);
  if (!buf) return new Response("文件已丢失", { status: 410 });

  const inline = new URL(req.url).searchParams.get("inline") === "1";
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": att.mimeType || "application/octet-stream",
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(att.filename)}`,
      "content-length": String(buf.byteLength),
      "cache-control": "private, max-age=300",
    },
  });
}
