# 筑序平台 · 运行手册

> 设计基线：[../docs/07-设计冻结说明.md](../docs/07-设计冻结说明.md)
> 架构与选型：[../docs/08-架构分析与技术选型.md](../docs/08-架构分析与技术选型.md)
> 数据库设计：[../docs/09-数据库设计.md](../docs/09-数据库设计.md)

---

## 1. 现状

| 项 | 值 |
|---|---|
| 路由 | 19 条页面 + 3 条 API（health / search / export / import-template） |
| 数据模型 | 43 个模型（Prisma schema，SQLite WAL） |
| 页面 | 工作台、项目总览、到期提醒、维保、负载、概览、工作包（列表/详情/导入）、时间线、看板、风险、漏洞、需求、交付物、周报、成员、文档、讨论区（列表/详情）、会议（列表/详情）、我的账户、平台设置 |
| 能力 | 认证与会话、36 行权限矩阵、乐观锁、软删除与回收站、审计、保存视图、列设置、批量+撤销、导入导出、周报快照、⌘K 检索、9 套皮肤 |
| 测试 | 单测 57（6 文件）+ E2E 275（51 文件） |

## 2. 本地启动

```bash
cd platform
cp .env.example .env            # 仓库不提交 .env
npm install
npx prisma generate
npx prisma db push              # 建库 platform/data/zhuxu.sqlite
npm run db:seed                 # 6 用户 / 8 项目 / 19 工作包 / 台账全量
npm run dev                     # http://localhost:3100
```

演示账号：`zhou.wei@zhuxu.cn` / `zhuxu@2026`（其余 5 人同密码，角色见 `docs/04`）。

## 3. 数据库

| 操作 | 命令 |
|---|---|
| 结构同步（开发） | `npx prisma db push` |
| 结构变更（正式） | `npx prisma migrate dev --name xxx` |
| 部署迁移 | `npx prisma migrate deploy` |
| 查看数据 | `npm run db:studio` |
| 热备份 | `sqlite3 data/zhuxu.sqlite ".backup backups/zhuxu-$(date +%F).sqlite"` |
| 恢复 | 停服 → 用备份覆盖 `data/zhuxu.sqlite` → 启服 |

改字段类型时 SQLite 不支持 `ALTER COLUMN`，Prisma 会生成「建新表→迁数据→改名」脚本，务必在预发库演练。

## 4. 测试

```bash
npm test                 # 单测 57 条（权限矩阵 18 + CI 配置 31 + 其余 8）
npm run test:e2e         # E2E 275 条（自建 data/test.sqlite，不污染开发库）
npm run test:all         # 两者一起（332 条）
SHOTS=1 npx playwright test screenshots.spec.ts   # 生成页面截图到 screenshots/
```

E2E 复用系统 Chrome（`CHROME_PATH` 可覆盖）；CI 中装 Playwright 自带 Chromium 后删掉 `executablePath`。

### 4.1 容器里的 pids 上限（重要）

本开发容器 `pids.max = 512`（常驻已占约 200），Chromium 多进程会把进程/线程数顶到上限，
表现为 `Target crashed`，并在 `platform/` 留下 `core.*`（`file` 确认来自
`/usr/lib/chromium/chromium --type=renderer`）。历史上累计过 507 个、31GB。

- **E2E 不要与 `npm run build` 并行跑**，否则两边抢 pid，崩溃率显著上升。
- 冒烟/截图类任务可加 `E2E_SINGLE_PROCESS=1`（配置已支持），用单进程换稳定。
- 已崩溃留下的 `core.*` 可直接删（已在 `.gitignore`）：`cd platform && rm -f core.*`。
- 2026-12-11 复跑全量：244 通过 / 31 跳过（`screenshots.spec.ts` 需 `SHOTS=1`）/ 0 失败，8 分钟，**0 个新 core**。

### 4.2 人工验收辅助脚本

起服务后（`npm run start`，需 `DATABASE_URL` 指向开发库）可跑：

```bash
node scripts/shot-review.mjs     # 登录后抓 工作包/时间线/风险/漏洞/需求 的 1440×900 首屏+整页，落到 screenshots/review/（已 gitignore）
node scripts/shot-skins.mjs      # 逐个主题（9 种外观）抓工作包列表，跑完自动恢复原偏好
node scripts/check-overflow.mjs  # 5 页 × 1440/1280/1024/768/390 的横向溢出体检
node scripts/recalc-parent-progress.mjs  # 幂等：按未删除子项进度的平均值重算父级进度/完成状态（migrate 服务每次启动自动跑）
node scripts/migrate-meeting-conclusion.mjs  # 迁移前把旧会议议程/决议合并到结论（migrate 服务在 db push 之前自动跑）
```

以上脚本都复用系统 Chrome（`CHROME_PATH` 可覆盖），不写业务数据（`shot-skins` 只临时改 `UserPreference` 并还原）。

### 4.3 对比度守卫

```bash
npm run check:contrast           # 解析 app.css + skins.css，逐主题校验灰阶对比度
```

口径：`--text-3`（表格日期/负责人等数据层）必须 **≥ 4.5:1**，`--text-4`（提示装饰层）**≥ 3.0:1**，
且任何皮肤都不得把 `.dim` 改回 `text-4`。`--paper` 为半透明的（如 neon）会先合成到 `--canvas` 再算。
该检查已纳入 `npm run ci`，改配色忘了校准会直接失败。

## 4.5 持续集成

`.github/workflows/ci.yml`，推送到 GitHub 后自动跑：

| Job | 内容 |
|---|---|
| `check` | `npm ci` → `prisma generate` → `typecheck` → `vitest` → `playwright install chromium` → `test:e2e`（独立 `data/test.sqlite`） |
| `build` | `npm run build` + `docker build` |

本地等价：`npm run ci`（类型检查 + 单测 + E2E）。
E2E 的浏览器与测试库路径都可覆盖：`CHROME_PATH` / `E2E_PORT` / `TEST_DB_URL`。

## 5. 部署

```bash
cd ..                   # 仓库根目录，compose 与 .env 都在这里
cp .env.example .env    # 至少设置 SESSION_SECRET
docker compose up -d --build
curl http://127.0.0.1:3000/api/health     # {"ok":true,"db":"up"}
```

五个服务共用同一个镜像：

| 服务 | 作用 | 启动方式 |
|---|---|---|
| `migrate` | 合并旧会议议程/决议 → 结论 + 建表 + 首次灌种子 + 重算父级进度（幂等） | 一次性，`restart: "no"`，成功后退出 |
| `app` | Next.js 应用 | 等 `migrate` 完成后启动 |
| `worker` | 发件箱投递 | 等 app 健康 |
| `cleanup` | 保留期清理 | 等 app 健康 |
| `backup` | 每日 VACUUM INTO 备份 | 等 app 健康 |

`migrate` 跑完显示 `Exited (0)` 是正常的。镜像只装生产依赖（`npm ci --omit=dev`），seed 在构建期编译成 `prisma/seed.mjs`，因此容器里不需要 tsx。

- 容器内 `prisma db push` 保证结构最新；正式发布建议改为 `migrate deploy`。
- 数据挂在宿主机 `platform/data`；容器以 root 启动，entrypoint 先按 `PUID:PGID` 修正属主再降权运行，因此宿主机目录属主与 PUID 一致即可写入。
- Linux 上把 `PUID` / `PGID` 设成 `id -u` / `id -g`（默认 1000）；macOS / Windows 保持默认即可。
- 备份用 `scripts/backup.mjs`（`VACUUM INTO`，WAL 下比 `cp` 安全），落到宿主机 `platform/backups`，保留 14 天。
- 清空重来：`docker compose down && rm -f platform/data/*.sqlite*`，下次启动自动建表并重新灌种子。
- 前置 Nginx 负责 HTTPS 与域名，应用只监听 3000。

## 5.4 更新到新版本（镜像不会自动更新！）

`docker compose up -d` **不会**拉新镜像，也**不会**自动重建 —— 只要本地已有同名镜像，就直接复用它。两条更新路径：

**A. 本地构建（改代码后）**

```bash
cd zhuxu
git pull
BUILD_COMMIT=$(git rev-parse --short HEAD) docker compose build app
docker compose up -d
```

**B. 用 CI 镜像（.env 里设了 APP_IMAGE）**

```bash
docker compose pull
docker compose up -d
```

**怎么确认真的换了新版本**

```bash
docker compose exec app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.json()).then(d=>console.log(d.commit, d.builtAt))"
docker compose images          # 看镜像 ID / CREATED 时间是否变了
```

`/api/health` 里的 `commit` 来自构建参数 `BUILD_COMMIT`；本地构建记得带上（上面命令已带）。

**建议**：生产环境把 `APP_IMAGE` 固定到具体 sha（CI 会推 `latest` 和 7 位 sha 两个 tag），例如
`APP_IMAGE=ghcr.io/niuze12131/zhuxu:205e361`，避免 `latest` 漂移。

## 5.5 用 CI 构建的镜像部署

CI 在 `main` 分支推送时会构建镜像并推到 GitHub Container Registry：

```bash
# 1) 拉取（私有仓库需要先登录）
echo $CR_PAT | docker login ghcr.io -u <github 用户名> --password-stdin
docker pull ghcr.io/niuze12131/zhuxu:latest

# 2) 用镜像启动（不本地构建）
APP_IMAGE=ghcr.io/niuze12131/zhuxu:latest docker compose up -d --no-build
```

- 镜像标签：`latest` 与 7 位 commit sha
- Actions 运行页同时提供 `next-build-<sha>` 产物（`.next` 目录，保留 7 天），仅用于排查构建问题，不单独部署
- 包可见性跟随仓库；在仓库 Packages 里可改成 public

## 5.45 正式上线初始化（清空演示数据）

首次部署后镜像里**不会**自动灌演示数据（`SEED_DEMO` 默认 0），需要一个管理员账号：

```bash
# 1) 确认没有演示数据（默认已关闭）
grep SEED_DEMO .env || echo "SEED_DEMO=0" >> .env

# 2) 创建首个管理员（会先自动备份到 platform/backups/init-*.sqlite）
#    --username 支持直接用 liuzeman 登录；不传 --password 时默认 Zhuxu@2026
docker compose exec app node scripts/init-production.mjs \
  --username liuzeman --name 刘泽曼 --yes

# 3) 给同事批量开号（默认密码 Zhuxu@2026）
docker compose exec app node scripts/create-user.mjs --username linshuang --name 林霜
docker compose exec app node scripts/create-user.mjs --username chenmo --name 陈默 --admin

# 4) 用 liuzeman / Zhuxu@2026 登录 →「我的账户」改密码 → 新建第一个项目
```

登录支持**用户名或邮箱**，用户名在初始化/建号时写入 `User.username`。

`init-production.mjs` 行为：

| 清空 | 保留 |
|---|---|
| 项目、工作包、台账、交付物、文档与附件、会议、讨论帖、通知、审计、会话、令牌、草稿、视图、导入任务、发件箱 | 组织信息、角色、工作包类型/状态/优先级、讨论区分类 |

参数：`--email`（可只给用户名，自动补域名）、`--name`、`--password`（省略则随机生成并打印）、`--domain`、`--yes`（必须）。

## 5.6 容器起不来怎么查

```bash
docker compose ps                 # 看状态与退出码
docker compose logs app --tail=100  # 应用日志（含 entrypoint 的中文提示）
```

| 现象 | 原因 | 处理 |
|---|---|---|
| `无法写入数据库文件: /app/data/zhuxu.sqlite` | `PUID/PGID` 与宿主机目录属主不一致 | `.env` 里设 `PUID=$(id -u)` `PGID=$(id -g)`，或 `sudo chown -R $(id -u):$(id -g) ./platform/data` |
| `EADDRINUSE` | 宿主机 3000 被占用 | `.env` 里改 `APP_PORT=3001` |
| 点登录没反应 / 刷新后又回登录页 | 用 HTTP 访问但 Cookie 带了 Secure（浏览器丢弃） | `.env` 里设 `COOKIE_SECURE=0`；上 HTTPS 后再改 1 |
| `dependency app failed to start` | app 未通过健康检查（启动慢或已退出） | 先看 `logs app`；首次建库 + 灌种子可能需要 60–90 秒 |
| `Environment variable SESSION_SECRET is required` | 没有 `.env` | `cp .env.example .env` 并填值 |

Windows / macOS 的 Docker Desktop 对 bind mount 权限做了映射，一般不会遇到属主问题；Linux 主机最常见。

## 6. 日常运维

| 场景 | 做法 |
|---|---|
| 查看日志 | `docker compose logs -f app`（pino JSON，含 requestId） |
| 健康检查 | `GET /api/health`（DB 可读 + storage 可写） |
| 回滚 | 拉上一版镜像 + 用对应备份覆盖数据库（迁移不可逆时） |
| 磁盘告警 | `data/` 增长主要来自附件；清理归档项目前先导出 |
| 会话异常 | 平台设置 → 成员目录 → 或让用户「我的账户」踢出设备 |
| 保留期清理 | `npm run cleanup`（默认 30 天，`RETENTION_DAYS` 可调）；也可在平台设置点「立即清理」；compose 有 `cleanup` 每日服务 |
| 演示数据重置 | `npm run demo:reset`（删库 + 清附件 + 重建 + 种子；会清掉上传文件） |
| 代码规范 | `npm run lint`（`--max-warnings 0`，CI 与本地一致） |
| 打印交付 | 周报 / 风险 / 漏洞 / 需求页「打印 / 存 PDF」，打印样式自动隐藏导航与操作区 |

## 6.5 通知发件箱

| 项 | 说明 |
|---|---|
| 入箱 | 业务动作（工作包指派/变更/进展备注 @、关闭漏洞/需求、验收、周报、到期摘要）调用 `enqueueNotify`/发件箱逻辑，按 `UserPreference.notify` 的 15 键决定是否进 `Outbox`；站内通知始终写入 |
| 投递 | `POST /api/outbox/dispatch`，管理员会话或 `OUTBOX_TOKEN` 头 |
| 钉钉关键词 | 自定义关键词填 **筑序**（所有出站消息以「【筑序】」开头），或改用「加签 / IP 白名单」 |
| 通道配置 | **平台设置 → 通知通道**：只保留 Webhook / Resend 两种正式发送方式；填地址或密钥后保存即启用，密钥 AES-256-GCM 加密存 `IntegrationConfig`，页面只显示「已配置」 |
| 通道 | 只支持 Webhook POST / Resend API；未配置时消息保持 `pending`，配置后由 worker 投递；失败记 `failed` + 原因 |
| 自动投递 | `npm run worker`（常驻，每 60 秒一轮）；或 compose 的 `worker` 服务；手动补发 `OUTBOX_ONCE=1 node scripts/outbox-worker.mjs` |
| 到期摘要 | compose 的 `scheduler` 服务（`scripts/weekly-cron.mjs`）每天 08:00 后按用户生成一条 `due` 摘要；同一用户同一自然日去重 |
| 查看 | 平台设置 → 通知发件箱（最近 10 条 + 待投递数） |

## 6.6 会话与登录安全

- **会话令牌**：登录下发 32 字节随机令牌（43 位 base64url），库中只存 `sha256`（`UserSession.tokenHash`）。
  历史上的「自增数字 id 当 Cookie」已被移除——那种设计下改个数字即可冒用任意账号。
- **格式校验**：非 43 位令牌（含旧版数字 id、畸形值）一律按未登录处理，不查询数据库。
- **失效路径**：退出登录、改密、重置密码、管理员停用都会写 `revokedAt`，令牌立即失效。
- **登录限流**（`lib/domain/rate-limit.ts`，进程内滑动窗口）：
  - 同一「IP + 账号」连续失败 8 次 → 锁 10 分钟（`LOGIN_MAX_FAILURES`）
  - 同一 IP 连续失败 30 次 → 锁 10 分钟（`LOGIN_MAX_FAILURES_IP`）
  - 登录成功清空该账号与 IP 的计数
- **回归探针**：`node scripts/probe-security.mjs`（需先起服务），验证数字 id 全部被拒、畸形令牌被拒、合法令牌可用、撤销后立即失效、库中无明文。

## 7. 已知限制

1. **单实例**：SQLite 单写，不能多副本；需要多实例时按 `docs/09 §8` 迁 PostgreSQL。
2. **通知通道需配置**：站内通知必达；配置 Webhook / Resend 后真实投递，未配置时消息保留在 Outbox（不模拟发送）。投递失败会给管理员发 `delivery` 通知（30 分钟节流）。
3. **登录限流是进程内计数**：见 §6.6；多副本部署需换成 Redis / 数据库共享计数。
4. **会话不滑动续期**：令牌有效期 7 天，到期需重新登录（`lastActiveAt` 每 5 分钟节流更新，供设备列表与过期清理使用）。
5. **旧会话已作废**：2026-12-11 起会话令牌改为随机串，升级后所有旧 Cookie（纯数字 id）一律失效，需重新登录一次。

> 注：附件上传、CSV/XLSX 双向导入、审计日志筛选与导出、附件版本链、详情浮层（`?peek=`）均已实现，不再列为限制。

## 8. 目录结构

```
platform/
├─ app/                 Next App Router（页面 + API + Server Actions）
│  ├─ (auth)/login/     登录、退出
│  ├─ (app)/            应用内 19 个页面
│  └─ api/              health / search / export / import-template
├─ components/          shell、命令面板、图标 sprite、导出菜单
├─ lib/
│  ├─ auth.ts           会话与当前用户
│  ├─ db.ts             Prisma 单例
│  ├─ data/             查询层（列表/详情/聚合）
│  └─ domain/           权限矩阵、提醒聚合、周报、CSV
├─ prisma/              schema + seed
├─ styles/              app.css（原型样式复用）+ skins.css（9 套皮肤）
├─ tests/               单测 + tests/e2e
├─ screenshots/         页面截图
├─ Dockerfile
└─ docker-compose.yml
```

## 9. 下一步

1. 附件上传（`Attachment` + 本地/对象存储）
2. 邮件与 IM 通知（`outbox` + 15 键偏好）
3. 导入支持 xlsx、导出支持 xlsx
4. 审计日志筛选与导出
5. 多实例部署前的 PostgreSQL 迁移演练
