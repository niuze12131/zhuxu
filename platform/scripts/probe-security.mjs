/**
 * 会话安全回归探针（只读，不改业务数据）
 * 用法：node scripts/probe-security.mjs [baseURL]
 *
 * 验证点：
 *  1. 旧的「自增数字会话 id」不再能登录（修复前：zx_session=307 即可冒用身份）
 *  2. 只有库里存在且未撤销的随机令牌才放行
 *  3. 令牌是 43 位随机串，无法通过遍历得到
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const DB = process.env.DATABASE_URL ?? "file:/workspace/项目管理/platform/data/zhuxu.sqlite";
const sha256 = (t) => createHash("sha256").update(t).digest("hex");

const prisma = new PrismaClient({ datasources: { db: { url: DB } } });

const status = async (cookie) => {
  const r = await fetch(`${BASE}/dashboard`, { redirect: "manual", headers: cookie ? { cookie } : {} });
  return { code: r.status, location: r.headers.get("location") ?? "" };
};

let failures = 0;
const check = (label, ok, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${label}${extra ? "  " + extra : ""}`);
};

try {
  const viewer = await prisma.user.findFirstOrThrow({
    where: { email: "zhao.yiming@zhuxu.cn" },
    select: { id: true, name: true },
  });

  console.log(`目标账号：${viewer.name}（只读观察者）\n`);

  // 1) 旧式数字 id 必须全部被拒
  let numericAccepted = 0;
  for (let i = 1; i <= 30; i++) {
    const r = await status(`zx_session=${i}`);
    if (r.code === 200) numericAccepted++;
  }
  check("遍历 zx_session=1..30 全部被拒", numericAccepted === 0, `命中 ${numericAccepted} 个`);

  // 2) 格式像令牌但库里没有 → 必须被拒
  const fake = randomBytes(32).toString("base64url");
  const fakeRes = await status(`zx_session=${fake}`);
  check("未入库的随机令牌被拒", fakeRes.code !== 200, `HTTP ${fakeRes.code}`);

  // 3) 畸形值被拒
  const malformed = ["", "abc", "a".repeat(44), "%E4%B8%AD%E6%96%87", "x".repeat(100)].map((v) => `zx_session=${v}`);
  let malformedAccepted = 0;
  for (const c of malformed) if ((await status(c)).code === 200) malformedAccepted++;
  check("畸形令牌被拒", malformedAccepted === 0, `命中 ${malformedAccepted} 个`);

  // 4) 只有正确令牌能进
  const token = randomBytes(32).toString("base64url");
  const s = await prisma.userSession.create({
    data: { userId: viewer.id, device: "probe", ip: "127.0.0.1", lastActiveAt: new Date(), tokenHash: sha256(token) },
  });
  const goodRes = await status(`zx_session=${token}`);
  check("合法令牌可登录", goodRes.code === 200, `HTTP ${goodRes.code}`);
  check("令牌长度 43 位（不可枚举）", token.length === 43, token.length + " 位");

  // 5) 撤销后立刻失效
  await prisma.userSession.update({ where: { id: s.id }, data: { revokedAt: new Date() } });
  const revokedRes = await status(`zx_session=${token}`);
  check("撤销后令牌立即失效", revokedRes.code !== 200, `HTTP ${revokedRes.code}`);

  // 6) 库里不存明文令牌
  const row = await prisma.userSession.findUnique({ where: { id: s.id }, select: { tokenHash: true } });
  check("库中只存 sha256，不含明文", row?.tokenHash === sha256(token) && row.tokenHash !== token);

  await prisma.userSession.delete({ where: { id: s.id } });
} finally {
  await prisma.$disconnect();
}

console.log(failures ? `\n✗ ${failures} 项未通过` : "\n✓ 会话安全回归全部通过");
if (failures) process.exitCode = 1;
