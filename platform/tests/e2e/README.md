# E2E 测试（Playwright）

## 运行

```bash
npm run test:e2e          # 全部
npx playwright test tests/e2e/ledgers.spec.ts
```

测试会自建 `data/test.sqlite`（清库 → `prisma db push` → `seed`），不污染开发库；服务在 3200 端口临时启动。

浏览器复用系统 Chrome：默认 `/usr/local/bin/google-chrome`，可用 `CHROME_PATH` 覆盖（CI 里安装 Playwright 自带 Chromium 后可删掉 `executablePath`）。

## 覆盖（69 条，对应 docs/07 §5 的 8 条主链路）

| 文件 | 覆盖 |
|---|---|
| `auth.spec.ts` | 未登录跳转带 `next`、错误密码提示、登录成功、退出后失效 |
| `guards.spec.ts` | 成员访问团队负载/平台设置被弹回、管理员与 PM 可进入 |
| `work-packages.spec.ts` | 列表 19 条、状态筛选、空状态、乐观锁保存、**冲突 → 覆盖保存**、风险编号被过滤 |
| `ledgers.spec.ts` | 漏洞关闭（PM，必填复测结论）、成员关闭被拒、需求筛选、需求关闭（版本+理由）、理由不足被拦、风险 6 条与矩阵 |
| `reminders.spec.ts` | 九类来源聚合与分桶渲染、提醒项跳转 |
| `views-bulk.spec.ts` | 保存视图（刷新保留、同名拦截）、批量改状态 + 撤销恢复 |
| `deliverables.spec.ts` | 交付物列表、提交验收、录入验收并通过（写质保期）、成员不能提交他人交付物 |
| `account-admin.spec.ts` | 改密校验（弱密码/旧密码错）、皮肤切换持久化、通知偏好回显；审计日志可见、回收站恢复 |
| `import.spec.ts` | 模板下载、预览（可导入/修正/失败/表头缺列）、确认导入并留痕、观察者 403 |
| `portfolio-overview.spec.ts` | 项目总览 8 项与聚合、质保推导、概览 KPI 与动态、成员矩阵、文档分组、维保工单 |
| `search-export.spec.ts` | ⌘K 检索跳转、空态；导出接口 CSV 内容、字段勾选、三类台账、观察者 403、导出弹层 |
| `collab.spec.ts` | 讨论区列表/分类/发帖/回复/观察者拦截；会议列表与决议 |
| `weekly-columns.spec.ts` | 周报六节与数字、生成快照；列设置隐藏列刷新保持 |
| `board-gantt.spec.ts` | 看板四列与卡片数、登记事项视图、卡片推进状态、时间线条形与月份、登记事项视图 |
| `screenshots.spec.ts` | 仅 `SHOTS=1` 时运行，生成页面截图 |

## 约定

- 断言用可见文本或语义角色，避免依赖 CSS 类名（类名会随视觉调整）。
- 写操作后 `waitForTimeout(900)` 再 reload：Server Action 的 DOM 更新是异步的，直接 reload 会读到旧状态。
- 同一 worker 串行执行（`workers: 1`），因为用例会改测试库。
