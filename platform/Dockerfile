# syntax=docker/dockerfile:1

# ---------- 依赖（构建期，含 devDependencies） ----------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 构建 ----------
FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# 构建标识：镜像里会写进 /api/health，方便确认线上跑的是哪个提交
ARG BUILD_COMMIT=dev
ARG BUILD_TIME=unknown
ENV BUILD_COMMIT=${BUILD_COMMIT} \
    BUILD_TIME=${BUILD_TIME}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DATABASE_URL="file:/tmp/build.sqlite"
RUN npx prisma generate \
 && npm run build \
 && node_modules/.bin/esbuild prisma/seed.ts --bundle --platform=node --format=esm \
      --target=node22 --external:@prisma/client --external:bcryptjs --outfile=prisma/seed.mjs

# ---------- 运行时依赖（仅生产依赖） ----------
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# 生产依赖里已包含 prisma CLI（运行时 db push 需要），这里生成 client
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

# ---------- 运行 ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

RUN apk add --no-cache su-exec
RUN mkdir -p /app/data

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/middleware.ts ./middleware.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/styles ./styles
COPY --from=builder /app/components ./components
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/app ./app
# prisma 目录含 schema 与构建期编译好的 seed.mjs
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# 以 root 启动，entrypoint 按 PUID/PGID 修正目录权限后降权运行
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
