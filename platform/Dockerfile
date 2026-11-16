# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# 构建阶段不需要真实数据库，给个占位即可
ENV DATABASE_URL="file:/tmp/build.sqlite"
RUN npx prisma generate && npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

RUN addgroup -S app && adduser -S app -G app
RUN mkdir -p /app/data && chown -R app:app /app

COPY --from=builder --chown=app:app /app/.next ./.next
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/package.json ./package.json
COPY --from=builder --chown=app:app /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=app:app /app/middleware.ts ./middleware.ts
COPY --from=builder --chown=app:app /app/prisma ./prisma
COPY --from=builder --chown=app:app /app/public ./public
COPY --from=builder --chown=app:app /app/styles ./styles
COPY --from=builder --chown=app:app /app/components ./components
COPY --from=builder --chown=app:app /app/lib ./lib
COPY --from=builder --chown=app:app /app/app ./app
# worker / cleanup 脚本与种子需要留在镜像里
COPY --from=builder --chown=app:app /app/scripts ./scripts
COPY --from=builder --chown=app:app /app/tsconfig.json ./tsconfig.json

USER app
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# 首次启动自动建表；数据目录挂载到宿主机持久化
CMD ["sh", "-c", "npx prisma db push --skip-generate --accept-data-loss && node node_modules/next/dist/bin/next start -p ${PORT:-3000}"]
