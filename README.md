# 筑序 ZHUXU · 精简版 OpenProject

> **设计已冻结 · v1.0（2026-11-12）**：结构、口径、数据与视觉不再主动变更，只修缺陷。
> 基线见 [docs/07-设计冻结说明.md](docs/07-设计冻结说明.md)；变更走该文件 §7 流程。


> 只做**项目管理**的一体化工作台：范围、计划、进度、资源、风险、交付全程可见。
> 本仓库交付的是**产品设计 + 可点击静态原型**，用于对齐需求与视觉，尚未进入功能开发。

---


## 快速启动（Docker Compose）

```bash
cp .env.example .env          # 至少设置 SESSION_SECRET
docker compose up -d --build  # app + worker + cleanup + backup
open http://127.0.0.1:3000    # 演示账号 zhou.wei@zhuxu.cn / zhuxu@2026
```

| 服务 | 作用 |
|---|---|
| `migrate` | 建表 + 首次灌种子，一次性任务，成功后退出 |
| `app` | Next.js 应用（3000），等 migrate 完成 |
| `worker` | 发件箱投递，每 60 秒一轮 |
| `cleanup` | 保留期清理，每天一次（`RETENTION_DAYS`） |
| `backup` | SQLite `VACUUM INTO` 快照，每天一次，保留 14 天 |

更新代码后必须显式重建或拉取：`docker compose build app && docker compose up -d`，或 `docker compose pull && docker compose up -d`（`up` 本身不会拉新镜像）。

数据在宿主机 `platform/data`（容器按 `PUID/PGID` 降权后写入，首次启动自动建表并灌演示数据），备份落到 `platform/backups`。

## 1. 交付物

| 交付物 | 位置 | 说明 |
|---|---|---|
| 产品设计文档（11 篇） | [`docs/`](docs/) | 定位取舍、模块清单、信息架构与数据模型、权限矩阵、页面说明、技术架构、冻结基线、架构选型、数据库设计、实现进度 |
| 可点击原型（19 个页面） | [`prototype/index.html`](prototype/index.html) | 单文件外壳 + 页面片段，纯 HTML/CSS/少量原生 JS，无外部依赖 |
| **实现（platform/）** | [`platform/`](platform/) | Next.js 15 全量重写，46 个路由页、43 个 Prisma 模型 |
| 页面截图 | [`prototype/screenshots/`](prototype/screenshots/) | 1440×900 首屏，可直接放进汇报材料 |
| 构建脚本 | [`prototype/build.mjs`](prototype/build.mjs) | 把 `app/pages/*.html` 合成 `index.html` |

## 2. 快速预览

```bash
cd prototype
python3 -m http.server 4321          # 任意静态服务器均可
# 打开 http://127.0.0.1:4321/index.html
```

也可以直接用浏览器打开 `prototype/index.html`。原型是**单文件 + hash 路由**（`index.html#gantt`），点左侧菜单切换页面——需要浏览器启用 JavaScript；如果你的预览环境禁用了 JS，菜单会点不动，请用普通浏览器标签页打开。


**标签页与详情深链**：`#members/tab/roles`、`#settings/tab/dict`、`#work-packages/wp/WP-0112`、`#risks/risk/R-01`。

### 原型里哪些东西点得动

| 操作 | 结果 |
|---|---|
| 点左侧导航 | 19 个页面互相切换 |
| 点工作包行 / 看板卡片 / 甘特行 / 概览里程碑 | 右侧滑出工作包抽屉（状态、计划、预估投入、完成度、说明、动态、评论框） |
| 点项目总览里的项目行 | 项目抽屉（状态、健康度、进度、逾期/风险、质保，可跳到质保详情） |
| 点到期提醒任一条 | 按来源打开对应抽屉（工作包 / 风险 / 维保 / 项目） |
| 点交付物行 | 交付物抽屉：待验收/待提交的可在抽屉里**录入验收结果**（结论 + 日期 + 备注）→ 点「确认验收」即变已验收，KPI 同步；竣工验收单通过后显示「已进入维保流程」与质保起止 |
| 点「录入验收结果」 | 直接打开待验收交付物的抽屉（无需甲方账号，甲方线下验收、我方代录） |
| 甘特点「显示基线」 | 显示/隐藏基线细条 |
| 点概览「查看规则与历史评分」 | 占位提示（规则卡本身已展开四条扣分） |
| 点风险行 | 风险抽屉（概率 × 影响、应对措施、关联工作包、登记记录） |
| 时间线「显示范围」切换 | 全部 / 工作包 / 登记事项；登记事项与工作包行结构一致，泳道里是到期菱形，可点开抽屉 |
| 看板「工作包 / 登记事项」切换 | 两个视图同一套卡片；登记事项按台账状态分四列（待处理/进行中/待验证/已关闭），点击开抽屉 |
| 点文档行 / 概览交付物 | 文档抽屉（版本历史、关联工作包、预览占位） |
| 点维保台账行 | 维保抽屉（质保期、剩余天数、SLA、质保范围、工单记录） |
| 点项目总览行的 ⋯ | 弹出项目操作菜单：编辑项目信息（抽屉表单）/ 归档 / 导出 / 删除（二次确认），不会打开详情抽屉 |
| 点顶栏的平台图标 | 打开平台设置（仅平台管理员；非管理员看不到该图标，直连会被弹回工作台） |
| 点左下角头像 | 打开「我的账户」抽屉：账号与安全（改密码 / 登录设备 / 退出登录）、外观（9 套）、通知、快捷键 |
| 点讨论区帖子 | 右侧切换为该帖详情（正文、附件、回复、引用），置顶/精华标记随帖变化 |
| 点会议卡 | 会议抽屉（议程、纪要、决议、参与人） |
| 点成员行 / 团队负载成员列 | 成员抽屉（角色、本周登记、负责工作包，可继续点进工作包） |
| 点抽屉里的 `WP-01xx` | 在同一抽屉内切换到该工作包，不跳页 |
| 点成员/设置页签、筛选 chip、分段控件 | 切换选中态 |
| 点尚未实现的按钮（新建、导出、上传、保存…） | 底部轻提示「原型示意：该操作在实现阶段接入」，不会再毫无反应 |

抽屉深链：`#work-packages/wp/WP-0112`、`#risks/risk/R-01`、`#docs/doc/DOC-2`、`#meetings/meeting/M-1`、`#members/member/lin`；`Esc` 或点遮罩关闭。

修改页面后重新生成：

```bash
cd prototype && node build.mjs
```

## 3. 范围：保留了什么、砍掉了什么

**保留（项目管理闭环）**：工作台 · **项目总览（跨项目组合）** · **到期提醒（跨项目聚合）** · 项目概览 · **项目周报（自动生成）** · 工作包（阶段/任务/里程碑）· 时间线（甘特）· 看板 · 团队负载 · **风险登记** · **漏洞登记（等保 / 渗透测试整改）** · **需求登记（需求 + bug）** · **维保管理（质保台账/到期预警/工单）** · 文档 · **讨论区（论坛）** · 会议 · 成员与权限 · **平台设置（组织级，仅管理员）**；项目级操作（编辑/归档/导出/删除）在项目总览行内 ⋯ 菜单。

**移除（你的要求）**：

| 移除项 | 原因 |
|---|---|
| Scrum/敏捷：Backlog、Sprint、燃尽图、故事点、Velocity | 用「阶段 + 里程碑 + 甘特」表达进度，不做研发迭代管理 |
| 版本/发布（Version、Roadmap、Release） | 由里程碑承担对外承诺节点 |
| 代码管理：Git/SVN 仓库、提交关联、Pull Request、CI | 与项目管理无关，不设任何代码字段 |
| 缺陷/研发流程：Bug 跟踪器、测试用例、缺陷看板 | 风险登记只记录**项目层面**风险与阻塞，不是缺陷库 |
| 预算与成本核算（费率、成本类型） | 本版不做工时登记，也不记金额 |
| BCF/BIM、Idea、论坛、新闻、Wiki、项目组合 | 精简为「文档 + 会议纪要 + 评论」 |
| 多租户、多级项目组合 | 单组织、扁平项目列表 |

边界细节见 [`docs/01-产品定位与取舍.md`](docs/01-产品定位与取舍.md)。

## 4. 文档目录

| 文件 | 内容 |
|---|---|
| [`00-设计基调与决策.md`](docs/00-设计基调与决策.md) | **唯一事实源**：范围、演示数据、视觉规范、页面契约、时间轴基准 |
| [`01-产品定位与取舍.md`](docs/01-产品定位与取舍.md) | 定位、目标用户、OpenProject 逐模块对照与非目标 |
| [`02-模块清单与优先级.md`](docs/02-模块清单与优先级.md) | P0/P1/P2 模块矩阵与验收标准 |
| [`03-信息架构与数据模型.md`](docs/03-信息架构与数据模型.md) | 导航树、ER 图、字段表、枚举字典、索引约定 |
| [`04-权限矩阵.md`](docs/04-权限矩阵.md) | 3 角色 × 操作矩阵、行级与字段级规则（实现为两档模型，见文首「实现口径」） |
| [`05-页面清单与交互说明.md`](docs/05-页面清单与交互说明.md) | 每个页面的区域拆解、交互、空状态与边界 |
| [`06-技术架构与实施计划.md`](docs/06-技术架构与实施计划.md) | Next.js 15 + TS + SQLite 架构、API 约定、M0–M5 排期 |
| [`07-设计冻结说明.md`](docs/07-设计冻结说明.md) | v1.0 冻结基线、进实现待补 10 项、验收主链路、变更流程 |
| [`08-架构分析与技术选型.md`](docs/08-架构分析与技术选型.md) | 约束规模、技术栈与否决理由、分层架构、六条数据流、部署与备份 |
| [`09-数据库设计.md`](docs/09-数据库设计.md) | ER 图、表清单、关键决策（基线两表 / 提醒不落表）、索引与迁移 |
| [`10-实现进度与路线图.md`](docs/10-实现进度与路线图.md) | **实现现状**：21 个模块状态、横切能力、与原型差异、已知限制、M8–M10 路线图 |

## 5. 原型页面

| # | 页面 | 路由 | 关键内容 |
|---|---|---|---|
| 1 | 工作台 | `#dashboard` | 即将到期摘要条、个人待办、近期里程碑、我的项目、今日动态 |
| 2 | 项目总览 | `#portfolio` | 8 个项目一屏：状态、健康度、进度、逾期/风险、质保；组合分布与关注清单 |
| 3 | **到期提醒** | `#reminders` | 21 条跨项目提醒，按逾期／今天／7 天／30 天／90 天／更晚分桶，可筛类别、点开对象、标记处理 |
| 4 | 项目概览 | `#overview` | 单项目健康度（人工状态）、阶段进度、里程碑、风险、交付物、质保状态 |
| 5 | **项目周报** | `#weekly` | 7 区块周报（总体/本周完成/下周计划/风险/需甲方支持/进度与偏差/基线变更），可预览、导出、发送 |
**页面路由**：`#dashboard`、`#overview`、`#work-packages`、`#gantt`、`#board`、`#workload`、`#risks`、`#time`、`#docs`、`#meetings`、`#members`、`#settings`
| 6 | **交付物与验收** | `#deliverables` | 10 项交付物按阶段挂在工作包上：待提交/待验收/已验收；验收单签署后自动起算 12 个月质保 |
| 7 | 工作包 | `#work-packages` | 分组表格、筛选条、批量操作、抽屉详情 |
| 8 | 时间线 | `#gantt` | 153 天时间轴、19 条工作包、**基线与实际双条**、偏差天数、依赖箭头、今日线 |
| 9 | 看板 | `#board` | 未开始/进行中/阻塞/已完成四列卡片流 |
| 10 | 团队负载 | `#workload` | 成员 × 4 周利用率、超载标记、按工作包分配 |
| 11 | **风险登记** | `#risks` | 风险与问题登记册、概率×影响矩阵、处理建议 |
| 12 | **漏洞登记** | `#vulns` | 等保 / 渗透漏洞台账：等级、来源、整改期限、复测、逾期提醒 |
| 13 | **需求登记** | `#reqbug` | 需求 + 缺陷（bug）共用台账：类型/级别/状态/计划版本/期望日期/处理记录 |
| 14 | 维保管理 | `#warranty` | 6 条质保台账（在保/临期/已过保）、剩余天数、SLA、到期预警、维保工单 |
| 15 | 文档 | `#docs` | 分类树、文档列表、上传区、版本 |
| 16 | **讨论区** | `#forum` | 项目内论坛：公告 / 问题讨论 / 经验分享，左列表右详情、置顶、精华、回复与引用 |
| 17 | 会议 | `#meetings` | 会议列表、议程/纪要、决议转工作包 |
| 18 | 成员与权限 | `#members` | 成员表、角色卡片、操作权限矩阵 |
| 19 | **平台设置** | `#admin`（**不在侧栏**） | 组织信息、成员目录、全局字典、审计日志；顶栏图标进入，仅平台管理员 |

## 5.4 认证页（登录 / 激活 / 找回）

独立于 18 个业务页面，不参与构建、不进侧栏，入口是邮件链接或直接访问：

| 页面 | 文件 | 用途 |
|---|---|---|
| 登录 | [auth/login.html](prototype/auth/login.html) | 邮箱 + 密码 + 记住我 + 忘记密码 |
| 首次激活 | [auth/activate.html](prototype/auth/activate.html) | 邀请链接设密码（强度条 + 同意规范），完成即登录 |
| 忘记密码 | [auth/forgot.html](prototype/auth/forgot.html) | 防枚举提示 + 60 秒重发倒计时 |
| 重置密码 | [auth/reset.html](prototype/auth/reset.html) | 30 分钟一次性链接，重置后所有设备退出 |

预览：http://127.0.0.1:4321/auth/login.html

## 5.45 设计规范页（styleguide.html）

给开发对照用，不是产品页面：**token 色板 / 字号间距刻度 / 三态（加载·空·错误）/ 表单校验 / 组件（按钮·弹窗·通知·分页·骨架）/ 响应式断点 / 无障碍验收项**。

预览：http://127.0.0.1:4321/styleguide.html

![设计规范](prototype/screenshots/ds/styleguide-1440.png)

## 5.5 导航结构（方案 A · 四段式）

```
全部项目        工作台 / 项目总览 / 到期提醒 ③ / 维保管理 ② / 团队负载
当前项目 ▾      概览 / 工作包 ⑲ / 时间线 / 看板 / 风险登记 ⑥ /
               漏洞登记 ⑥ / 需求登记 ⑪ / 交付物验收 ① / 周报 / 成员与权限
协作（可折叠）   文档 / 讨论区 ② / 会议

平台设置不进侧栏：顶栏通知铃铛左侧的图标（仅平台管理员可见）

项目级操作不进侧栏：在「项目总览」行末 ⋯ 里（编辑项目信息 / 归档 / 导出 / 删除）
```

- 三段按「跨项目 / 当前项目 / 协作」划分；平台设置走顶栏图标，不占侧栏；项目级操作不是侧栏入口，而是项目总览行末 ⋯ 菜单里的四项，**项目切换器嵌在「当前项目」标题下**，切换项目只影响这一段
- 分组标题可点击折叠，状态记在 `localStorage`；进入某个分组下的页面时会自动展开该组
- 角标显示待处理数：到期提醒 3、维保 2、工作包 19、风险 6、交付物 1、讨论 2
- **团队负载仅项目经理可见**：PM 17 项 / 成员与观察者 16 项；原型可在「我的账户 → 预览身份」切换三种角色看侧栏过滤效果
- 900px 高度下默认一屏放得下，不需要滚动

## 5.6 外观：9 套皮肤（5 常规 + 像素风 4 配色）

外观是**一维选择**：9 套皮肤并列，不收敛、不叠加开关（入口：头像 → 我的账户 → 外观，或平台设置设为组织默认）：

| 皮肤 | 取值 | 说明 |
|---|---|---|
| 常规 / 霓虹 / 糖果 / 新粗野 / 指挥舱 | `data-skin="default\|neon\|candy\|pop\|hud"` | 5 套独立配色 |
| 像素风 × 4 配色 | `data-skin="pixel"` + `data-pxtheme="matrix\|famicom\|paper\|snes"` | 像素字体 + 直角 + 点阵底 + 分段进度 |

```
http://127.0.0.1:4321/index.html?skin=pixel&pxtheme=paper
```

实现（`platform/`）：`styles/skins.css` 只覆盖 token 三层（基础 / `--shell-*` 外壳 / `--c-*` 图表），组件规则里不出现硬编码颜色；个人偏好存 `UserPreference.skin/pxtheme`，未自定义时继承 `Organization.defaultSkin`，首屏由 `app/layout.tsx` 直出 `data-skin`，无闪切。已下线的皮肤（如圣诞限定）会回退到组织默认，不留无样式的 `data-skin`。组合示例截图在 `prototype/screenshots/looks/`。

## 6. 设计基调

- **命名**：筑序（ZHUXU），「让每个项目按序落地」。
- **模式**：Operate（任务型界面）——高密度、可扫读、克制表达；不做营销页式装饰。
- **视觉**：画布 `#f4f5f7`｜卡片纯白 + 1px 边｜主色墨绿 `#1e5c4c`｜警示 琥珀 `#9a5b0c`｜风险 红 `#ac2c22`｜深墨侧栏 `#171a21`。
- **字体**：Noto Sans CJK SC，正文 13.5px / 行高 1.65，表格 12.5px，数字等宽。
- **图标**：内置 SVG sprite（`i-*`），无外部依赖。

## 7. 目录结构

```
.
├── README.md
├── docs/                       # 产品设计文档
├── prototype/
│   ├── index.html              # 构建产物（19 个页面合成在一个文件里，勿手改）
│   ├── build.mjs               # 合成脚本
│   ├── app/
│   │   ├── shell.html          # 外壳：侧栏/顶栏/图标 sprite
│   │   ├── styles.css          # 设计系统（tokens + 组件）
│   │   ├── app.js              # 路由/标签页/抽屉外壳/菜单
│   │   ├── data.js             # 演示数据（19 工作包 / 6 风险 / 6 文档 / 3 会议）
│   │   ├── drawer.js           # 点开详情：工作包/风险/文档/会议/成员抽屉
│   │   └── pages/              # 每个页面一个片段，首行带元数据注释
│   └── screenshots/            # 页面截图
```

## 8. 截图索引

| 页面 | 截图 |
|---|---|
| 工作台 | [01-dashboard.png](prototype/screenshots/01-dashboard.png) |
| 项目总览（跨项目） | [02b-portfolio.png](prototype/screenshots/02b-portfolio.png) |
| 到期提醒 | [02c-reminders.png](prototype/screenshots/02c-reminders.png) |
| 项目概览 | [02-overview.png](prototype/screenshots/02-overview.png) |
| 项目周报 | [02d-weekly.png](prototype/screenshots/02d-weekly.png) |
| 交付物与验收 | [03b-deliverables.png](prototype/screenshots/03b-deliverables.png) |
| 录入验收结果（抽屉） | [18-drawer-acceptance.png](prototype/screenshots/18-drawer-acceptance.png) |
| 平台设置 | [12e-admin.png](prototype/screenshots/12e-admin.png) |
| 项目行操作菜单（⋯） | [02c-portfolio-menu.png](prototype/screenshots/02c-portfolio-menu.png) |
| 编辑项目信息（抽屉） | [21-drawer-project-edit.png](prototype/screenshots/21-drawer-project-edit.png) |
| 成员目录 / 审计日志 | [12f-admin-directory.png](prototype/screenshots/12f-admin-directory.png) · [12g-admin-audit.png](prototype/screenshots/12g-admin-audit.png) |
| 我的账户（抽屉） | [20-drawer-account.png](prototype/screenshots/20-drawer-account.png) |
| 工作包（19 条，按阶段分组） | [03-work-packages.png](prototype/screenshots/03-work-packages.png) |
| 时间线（153 天，含今日线与依赖） | [04-gantt.png](prototype/screenshots/04-gantt.png) |
| 看板（5/2/1/6） | [05-board.png](prototype/screenshots/05-board.png) |
| 团队负载（6 人 × 4 周） | [06-workload.png](prototype/screenshots/06-workload.png) |
| 风险登记（含概率×影响矩阵） | [07-risks.png](prototype/screenshots/07-risks.png) |
| 维保管理 | [08b-warranty.png](prototype/screenshots/08b-warranty.png) |
| 文档 | [09-docs.png](prototype/screenshots/09-docs.png) |
| 讨论区 | [09b-forum.png](prototype/screenshots/09b-forum.png) |
| 会议 | [10-meetings.png](prototype/screenshots/10-meetings.png) |
| 成员与权限 | [11-members.png](prototype/screenshots/11-members.png) · [角色矩阵 11b](prototype/screenshots/11b-members-roles.png) |
| 工作包抽屉 | [13-drawer-wp.png](prototype/screenshots/13-drawer-wp.png) |
| 风险抽屉 | [14-drawer-risk.png](prototype/screenshots/14-drawer-risk.png) |
| 项目抽屉 | [16-drawer-project.png](prototype/screenshots/16-drawer-project.png) |
| 维保抽屉 | [17-drawer-warranty.png](prototype/screenshots/17-drawer-warranty.png) |

![工作包](prototype/screenshots/03-work-packages.png)

![时间线](prototype/screenshots/04-gantt.png)

## 9. 开发状态（已进入实现）

原型阶段的四步「下一步」已全部完成：Prisma schema 已建并可执行、工作包列表/详情/权限已接真数据、甘特与看板复用同一套时间轴与状态口径、每页以原型截图为视觉验收基线。当前进度见第 12 节与 [docs/10](docs/10-实现进度与路线图.md)。

## 10. 设计冻结（v1.0）

- 基线文件：[docs/07-设计冻结说明.md](docs/07-设计冻结说明.md)
- 内容：交付物清单、已定口径（19 页 / 36 行矩阵 / 数据与状态机 / 提醒 / 组件 / 视觉 / 断点）、已知简化、进实现待补 10 项、验收基线 8 条主链路、变更流程
- 冻结后允许：修 bug、补文案、修截图、补文档错漏；不允许：加页面、改架构/数据/权限/视觉

## 11. 架构与数据库（实现前基线）

- [docs/08-架构分析与技术选型.md](docs/08-架构分析与技术选型.md)：约束与规模、技术栈与否决理由、分层架构、六条数据流（读/写/导入/导出/提醒/通知）、横切关注点、部署与备份、性能预算、风险、里程碑映射
- [docs/09-数据库设计.md](docs/09-数据库设计.md)：设计原则、ER 图、38 张表清单、关键决策（为什么基线两张表、为什么提醒不落表）、索引与约束、迁移与种子、典型查询、容量与演进
- [platform/prisma/schema.prisma](platform/prisma/schema.prisma)：**唯一**的 Prisma schema（43 个模型）。原 `db/prisma/schema.prisma` 副本因缺 `DeliverableDocument` 等后加模型已于 2026-12-11 移除，避免误读

选型结论：**Next.js 15 + Prisma 6 + SQLite(WAL) + 本地文件存储，单容器部署**，不引入 Redis / 消息队列 / 对象存储。

## 12. 实现进度（platform/）

- [docs/10-实现进度与路线图.md](docs/10-实现进度与路线图.md)：页面实现状态、横切能力、与原型差异、已知限制、M8–M10 路线图
- [platform/RUNBOOK.md](platform/RUNBOOK.md)：运行手册（启动 / 数据库 / 测试 / Docker 部署 / 运维 / 已知限制）
- [platform/README.md](platform/README.md)：M1–M3 阶段记录（工作包、台账三页、提醒聚合、保存视图、批量与撤销、交付物验收写质保期、看板与时间线双视图）；后续 M4–M29 见 docs/10
- 测试现状：单测 **57**（6 文件）+ E2E **275**（51 文件），实测全绿
- 生产首次部署后用 `node scripts/init-production.mjs --username liuzeman --name 刘泽曼 --yes` 建管理员；开发演示数据用 `SEED_DEMO=1 npm run db:seed`
- 原型仍冻结在 `prototype/`，作为视觉与交互参照
