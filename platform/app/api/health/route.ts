import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const BUILD_COMMIT = process.env.BUILD_COMMIT ?? "dev";
const BUILD_TIME = process.env.BUILD_TIME ?? "unknown";

export async function GET() {
  const base = { commit: BUILD_COMMIT, builtAt: BUILD_TIME, at: new Date().toISOString() };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, db: "up", ...base });
  } catch (err) {
    return Response.json({ ok: false, db: "down", error: (err as Error).message, ...base }, { status: 503 });
  }
}
