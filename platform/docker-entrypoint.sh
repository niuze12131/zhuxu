#!/bin/sh
set -e

DB_PATH="${DATABASE_URL#file:}"
DB_DIR=$(dirname "$DB_PATH")

mkdir -p "$DB_DIR" 2>/dev/null || true

if [ ! -d "$DB_DIR" ] || [ ! -w "$DB_DIR" ]; then
  echo "[entrypoint] ✗ 数据目录不可写: $DB_DIR"
  echo "[entrypoint]   容器内用户: $(id -u):$(id -g)"
  echo "[entrypoint]   宿主机修复: sudo chown -R 1000:1000 ./platform/data"
  echo "[entrypoint]   或改用命名卷: 见 docker-compose 注释"
  exit 1
fi

echo "[entrypoint] 数据目录: $DB_DIR（可写 ✓）"
echo "[entrypoint] 同步数据库结构 → ${DATABASE_URL}"
npx prisma db push --skip-generate --accept-data-loss

echo "[entrypoint] 启动应用 :${PORT:-3000}"
exec node node_modules/next/dist/bin/next start -p "${PORT:-3000}"
