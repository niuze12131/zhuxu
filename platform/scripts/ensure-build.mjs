/**
 * 防止本地 E2E 误用旧的 .next 构建：
 * 源码比 .next/BUILD_ID 新时直接报错，提示先 npm run build。
 */
import { statSync, readdirSync } from "node:fs";
import path from "node:path";

const BUILD_ID = path.join(".next", "BUILD_ID");
const SOURCE_DIRS = ["app", "components", "lib", "prisma", "styles", "middleware.ts"];
const EXTS = new Set([".ts", ".tsx", ".css", ".prisma", ".js", ".mjs"]);

const buildTime = statSync(BUILD_ID).mtimeMs;

let newest = { file: "", mtime: 0 };
function walk(p) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p)) walk(path.join(p, name));
    return;
  }
  if (!EXTS.has(path.extname(p))) return;
  if (st.mtimeMs > newest.mtime) newest = { file: p, mtime: st.mtimeMs };
}

for (const dir of SOURCE_DIRS) {
  try {
    walk(dir);
  } catch {
    /* 允许目录不存在 */
  }
}

if (newest.mtime > buildTime + 1000) {
  console.error(`\n[E2E] .next 构建落后于源码：${newest.file}\n请先执行 npm run build，再跑 E2E。\n`);
  process.exit(1);
}
