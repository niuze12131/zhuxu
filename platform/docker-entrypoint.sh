#!/bin/sh
set -e

PUID="${PUID:-1000}"
PGID="${PGID:-1000}"
DB_PATH="${DATABASE_URL#file:}"
DB_DIR=$(dirname "$DB_PATH")

# 第一步：root 身份启动时，把数据目录改成宿主机用户的 UID/GID，然后降权
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DB_DIR" 2>/dev/null || true
  for d in "$DB_DIR" /backups /app/.next; do
    [ -d "$d" ] && chown -R "$PUID:$PGID" "$d" 2>/dev/null || true
  done
  echo "[entrypoint] root → 降权到 ${PUID}:${PGID}（数据目录 $DB_DIR）"
  exec su-exec "$PUID:$PGID" "$0" "$@"
fi

# 第二步：以目标用户身份执行
if ! touch "$DB_PATH" 2>/dev/null; then
  echo "[entrypoint] ✗ 无法写入数据库: $DB_PATH"
  echo "[entrypoint]   当前用户: $(id -u):$(id -g)"
  echo "[entrypoint]   修复（Linux）: sudo chown -R $(id -u):$(id -g) ./platform/data"
  echo "[entrypoint]   或在 .env 设置 PUID/PGID 与宿主机一致（id -u / id -g）"
  exit 1
fi

# 服务传了命令（worker / cleanup / backup）时直接执行，不跑应用启动流程
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

echo "[entrypoint] 用户 $(id -u):$(id -g) · 数据库 $DB_PATH（可写 ✓）"
echo "[entrypoint] 同步表结构…"
npx prisma db push --skip-generate --accept-data-loss
echo "[entrypoint] 检查演示数据…"
node scripts/ensure-seed.mjs
echo "[entrypoint] 启动应用 :${PORT:-3000}"
exec node node_modules/next/dist/bin/next start -p "${PORT:-3000}"
