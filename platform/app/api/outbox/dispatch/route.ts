import { getSessionUser } from "@/lib/auth";
import { dispatchPending } from "@/lib/notify/dispatch";

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const token = req.headers.get("x-outbox-token") ?? new URL(req.url).searchParams.get("token");
  const hasToken = Boolean(process.env.OUTBOX_TOKEN) && token === process.env.OUTBOX_TOKEN;
  if (!hasToken) {
    const user = await getSessionUser();
    if (!user?.isAdmin) return new Response("需要管理员会话或 OUTBOX_TOKEN", { status: 401 });
  }

  const result = await dispatchPending();
  return Response.json({ ok: true, ...result });
}

export async function GET(req: Request) { return handle(req); }
export async function POST(req: Request) { return handle(req); }
