#!/bin/sh
set -e

DB_PATH="${DATABASE_URL#file:}"
DB_DIR=$(dirname "$DB_PATH")

mkdir -p "$DB_DIR" 2>/dev/null || true

if ! touch "$DB_PATH" 2>/dev/null; then
  echo "[entrypoint] ✗ 无法写入数据库文件: $DB_PATH"
  echo "[entrypoint]   容器内用户: $(id -u):$(id -g)"
  echo "[entrypoint]   常见原因：宿主机挂载目录属主不是 uid 1000"
  echo "[entrypoint]   修复（Linux）: sudo chown -R 1000:1000 ./platform/data"
  echo "[entrypoint]   或改用命名卷: 删除 compose 里的 DATA_DIR 挂载（默认即命名卷）"
  exit 1
fi
echo "[entrypoint] 数据库: $DB_PATH（可写 ✓，用户 $(id -u):$(id -g)）"

echo "[entrypoint] 同步表结构…"
npx prisma db push --skip-generate --accept-data-loss

echo "[entrypoint] 检查演示数据…"
node scripts/ensure-seed.mjs

echo "[entrypoint] 启动应用 :${PORT:-3000}"
exec node node_modules/next/dist/bin/next start -p "${PORT:-3000}"
