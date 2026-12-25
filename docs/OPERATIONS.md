# 生产模式与运维手册

> TEDxZizhuPark Team Hub · V1.0 · 最后更新 2026-11-10

## 1. 工作盘结构

```
tedxzizhupark/
├── index.html            单页入口
├── package.json          依赖与脚本
├── src/
│   ├── App.jsx           全部页面、登录门禁、角色导航、问候语与业务交互
│   ├── api.js            Appwrite TablesDB 数据层（表结构映射、读写、组织配置）
│   ├── auth.js           Appwrite Auth 登录 / 会话 / 偏好
│   ├── data.js           演示种子数据（云端为空时用于初始化）
│   ├── styles.css        设计系统 + 字号放大覆盖 + 登录页样式
│   └── main.jsx          React 挂载
├── public/assets/        官方黑白 Logo、侧边栏品牌锁定组合 SVG 与原始海报源文件
│                        （logo-black.png / logo-white.png / brand-lockup.svg / brand-carousel-source.svg）
├── docs/PRD.md           产品需求文档 V1.0（与第一轮 PRD 一致）
├── docs/OPERATIONS.md    本手册
└── README.md             项目说明
```

不纳入版本控制：`node_modules/`、`dist/`、`.env*`、`.vercel/`、`.workbuddy/`（项目工作数据，**不要删除**）。

## 2. 标准生产流程（每次任务结束时执行）

1. **本地构建验证**：`npm run build`，确认无错误。
2. **浏览器验证**：本地 `npm run dev`，检查登录、关键流程、桌面与移动端布局。
3. **后端变更**：数据库结构 / 账号 / 平台配置通过 Appwrite MCP 直接操作云端，即时生效（无需部署）。
4. **提交代码**：`git add` → `git commit` → `git push origin main`。
5. **前端部署**：GitHub 仓库已连接 Vercel 项目 `tedxzizhupark-team-hub`，push 到 `main` 会**自动触发生产部署**。
6. **上线验证**：检查 Vercel 最新 deployment 为 `READY` 且 SHA 与本次提交一致；访问 https://tedxzizhupark-team-hub.vercel.app 确认页面可打开。

> 手动补部署（仅应急）：`vercel --prod`。日常不需要，避免与 Git 自动部署重复。

## 3. MCP 连接与健康检查

| 连接器 | 用途 | 快速验证 |
|---|---|---|
| Appwrite（OAuth Console） | 建表、账号、平台、数据查询 | `appwrite_get_context` 返回项目 `status: active`；`tables_db_list_tables` 返回 20 张表 |
| Vercel | 部署、环境变量、域名、日志 | `get_project` / `list_deployments` 返回项目与 READY 部署 |
| GitHub | 读取 PRD、提交与发布 | `get_file_contents` 可读取 `docs/PRD.md` |

配置位于 `~/.workbuddy/mcp.json`（`vercel`、`appwrite` 两项）。MCP 工具在**新会话启动时加载**，新增或重新授权后需要重启 WorkBuddy 并新开对话。

## 4. Appwrite 后端

| 项 | 值 |
|---|---|
| Project ID | `6af1211f00086491c07c` |
| 区域 / 端点 | `sgp` → `https://sgp.cloud.appwrite.io/v1` |
| 数据库 | `tedx_team_hub` |
| 表（25） | `teams`、`members`、`team_members`、`users`、`tasks`、`task_members`、`reports`、`monthly_member_records`、`points_rules`、`points_transactions`、`report_reviews`、`audit_logs`、`app_settings`、`reserve_volunteers`、`terms`、`term_teams`、`member_terms`、`historical_sources`、`legacy_assets`、`member_stories`、`departments`、`feishu_integrations`、`feishu_sync_logs`、`feishu_event_logs`、`notification_logs` |
| Web 平台 | `localhost`、`127.0.0.1`、`*.vercel.app`（免费档上限 3 个） |
| 认证 | 双通道：飞书 OAuth（服务端 JWT Cookie）+ Appwrite 邮箱密码；角色存 `users` 表与账号 prefs |

**区域端点是关键**：项目在 sgp，用全局端点 `https://cloud.appwrite.io/v1` 会得到 `401 Project is not accessible in this region`。

### 数据权限与登录身份（2026-11-13 起）

表权限已从 `Any` 全部收敛为 `Users`（纪念馆公开页依赖的 7 张表保留 `read("any")`）。

- **飞书登录**：浏览器在 Appwrite 侧原本是匿名身份，收紧权限后会读不到数据。现在 `api/_lib/appwrite-identity.js` 会用服务端 API Key 为每位成员开通 Appwrite 账号（无邮箱者使用 `feishu.<openid>@teamhub.local` 占位），签发会话密钥，随 `/api/session` 下发，前端 `Client.setSession()` 后即具备 `users` 角色。密钥存在 HttpOnly Cookie `th_aws`（30 天），每次启动校验，失效自动重签。
- **新增成员无需手工建账号**：首次登录时自动开通，Appwrite 控制台 Users 里会出现 `u_<成员ID>`。
- **批量调整权限**：`node --env-file=.env.local scripts/tighten-permissions.mjs`（预览）/ `--apply`（执行）。改完务必用匿名请求复测，确认返回 401。
- **纪念馆寄语**：公开页无账号，投稿走 `POST /api/hall/story`（服务端代写、10–2000 字、单 IP 每小时 5 条、待审核入库），不要再改回浏览器直写。

### 开通新成员账号（管理员）

1. Appwrite MCP 调用 `users_create`（`user_id`、`email`、`password`、`name`）。
2. 调用 `users_update_prefs` 写入 `role`（`admin` / `leader` / `member`）、`team`、`displayName`。
3. 可选：在 `users` 表写入同名档案行，便于成员管理页检索。
4. 成员用邮箱 + 初始密码登录即可，**无需额外配置**：默认按角色显示菜单，首页自动显示其姓名。

### 自定义问候语

- **组织默认**：`app_settings` 表 `org_greeting` 行的 `value_zh` / `value_en`；管理员在「系统设置 → 个性化问候语」编辑并保存。
- **个人专属**：存在账号 prefs 的 `greeting` / `greetingEn`，优先级高于组织默认。
- **变量**：`{name}` = 账号显示名，`{time}` = 按时段的 早上好 / 下午好 / 晚上好（English: Good morning / afternoon / evening）；不写变量时系统自动补上姓名。
- 留空则回退到内置的按时段问候。

### 系统设置五大模块与存储位置

| 模块 | 内容 | 存储 |
|---|---|---|
| 通用设置 | 问候语、账号信息、年度与功能偏好 | `app_settings`：`org_greeting`、`feature_prefs`；个人问候语在账号 prefs |
| 积分规则 | 8 条默认规则，可编辑行为/类型/分值/单位/启停、新增与删除，管理员保存 | `points_rules` 表 |
| 通知设置 | 7 类通知场景开关、截止提醒提前天数、渠道状态 | `app_settings`：`notification_prefs`（JSON） |
| 角色与权限 | 角色定义、权限矩阵、已开通账号清单（只读） | 角色在 Auth prefs；账号清单读 `users` 表 |
| 数据与备份 | 云端连接自检、9 张主要表记录数、6 类 CSV 导出、最近导出时间 | 实时读取云端；导出时间存浏览器 localStorage |

CSV 导出支持：成员名单、积分流水、月度团队报告、任务清单、年度团队统计、后备现场志愿者名录；单元格已做逗号/引号转义。

## 5. 前端环境变量（Vercel）

已在 Vercel 项目配置，覆盖 production / preview / development：

| 变量 | 值 |
|---|---|
| `VITE_APPWRITE_ENDPOINT` | `https://sgp.cloud.appwrite.io/v1` |
| `VITE_APPWRITE_PROJECT_ID` | `6af1211f00086491c07c` |

## 6. 已知限制 / 上线前待办

1. **权限隔离**：表权限目前为 `any`，登录是前端门禁。正式对外前改为 `users` 角色权限并启用 row security，配合后端审计。
2. **会话安全**：非自定义域名下 Appwrite Web SDK 使用 localStorage 会话回退；建议绑定自定义 API 域名以启用安全 Cookie。
3. **数据真实性**：部分统计卡片 / 趋势图仍为演示数值，未全部由云端聚合。
4. **PRD 未完成项**：月报版本历史、成员异议流程、审计日志落库、飞书通知、个人年度贡献报告导出。
5. **并发**：数据层采用增量 upsert、不删除云端其他行，但同一条记录被多人同时编辑时仍是「后写覆盖」，正式版需要版本字段或事务。

## 7. 组织编制与后备现场志愿者（2026-11-10 调整）

- 组织当前只有 **4 个职能组**：`团队组`、`媒体组`、`内容组`、`伙伴关系组`。旧 8 个组及其成员、任务、月报、积分流水、归属关系已全部清空重建，业务数据从零开始。
- **后备现场志愿者**：独立表 `reserve_volunteers`，字段 `name` / `english` / `email` / `phone` / `previous_team` / `years` / `availability` / `skills` / `note` / `created`。成员管理页提供「在编策展成员 / 后备现场志愿者」分区切换，支持搜索、筛选、添加、移除与 CSV 导出。该库与在编成员表分离，**不计入**本年度活跃成员、团队编制与积分排名，仅作现场支援储备。
- `email` 列是邮箱格式，空字符串会被 Appwrite 拒绝；`src/api.js` 的 `encodeRow` 已统一跳过空邮箱字段。

## 8. 缓存与数据一致性

- 浏览器缓存键已版本化为 `tedx-hub-v2-*`（`usePersistentState` / `useCloudState`）。清空重建数据后不会再读到旧缓存。
- `useCloudState` 只有**云端读取成功**才启用写回（`syncEnabled`）；离线或请求失败时保留本地缓存但**禁止回写**，避免陈旧数据污染云端。
- 云端表为空且本地种子为空数组时，前端会用空数组覆盖本地缓存；只有定义了非空种子时才会播种。
- 统计卡片、月报进度、团队汇总、排行榜、积分构成等已改为基于云端数据实时计算；每组 `tasks=0` 时完成率显示 0% 而非 NaN。


## 9. 十周年数字纪念馆（Hall of Honor）

- 公开路由：`/hall-of-honor`（首页）、`/timeline`、`/terms/:id`、`/teams`、`/members`、`/members/:id`、`/archive`。`vercel.json` 已配置 SPA rewrite，深链接可直接访问。
- 内部入口：侧边栏「十周年」分组 →「纪念馆首页」（新标签打开公开页）、「纪念馆管理」（仅管理员，维护届次/核验状态/来源/成员公开授权）。
- 数据表：`terms`（届次与主题）、`term_teams`（当届团队）、`member_terms`（成员跨届任职，含团队与角色）、`historical_sources`（来源与摘录）、`legacy_assets`（影像，默认 internal）、`member_stories`（寄语投稿，默认 private）。
- 研究结论与口径冲突见 `docs/anniversary-research.md`：可核验 9 届（2018—2026），2017 为筹备年标记 pending。
- 隐私：公开页仅展示 `members.public_visibility = "public"` 的成员；影像与故事需 `visibility = "public"` 且授权状态通过。默认不公开。
- 数据导入脚本：`scripts/seed-hall.mjs`（从 `APPWRITE_KEY` 环境变量读取密钥，不在仓库保存）。运行方式：

```bash
APPWRITE_KEY=<your-key> node scripts/seed-hall.mjs
```

- 已知限制：2020—2025 的成员名单未在公开资料中完整披露，组织架构页对缺口届次显示「名单待补充」；历届总负责人字段为空，待管理端补录。

## 10. 飞书集成运维

- 代码位置：`api/_lib/`（feishu / store / sync / notify / session）+ `api/feishu/**`（端点）+ `src/feishu.js`、`src/FeishuSettings.jsx`。
- 数据表：`feishu_integrations`、`feishu_sync_logs`、`feishu_event_logs`、`notification_logs`、`departments`、`member_departments`（数据库共 26 张表）。结构脚本：`APPWRITE_KEY=<key> node scripts/provision-feishu.mjs`（幂等）。
- 环境变量（Vercel，服务端专用，均不入库）：`FEISHU_APP_ID`、`FEISHU_APP_SECRET`、`FEISHU_REDIRECT_URI`、`FEISHU_SYNC_INTERVAL`、`TEAM_HUB_SESSION_SECRET`、`FEISHU_CRON_SECRET`、`APPWRITE_KEY`、`APPWRITE_ENDPOINT/PROJECT_ID/DB`；待补 `FEISHU_VERIFICATION_TOKEN`、`FEISHU_ENCRYPT_KEY`、`FEISHU_NOTIFICATION_CHAT_ID`。
- 会话：飞书 OAuth 成功后签发 HS256 JWT，写入 HttpOnly Cookie `th_session`（12h）。`/api/session` 每次读取都复核 `member_status` 与 `is_login_enabled`，转为 Alumni 后立即失效。
- 同步安全边界：飞书通讯录消失 **只标记** `sync_state=pending_leave`，不删除成员、不动积分与历史；管理员在成员管理里确认后才转 `alumni/inactive`。
- 排障顺序：设置页「飞书集成 → 重新检查连接」→ 看 `feishu_sync_logs.error` → 看 `feishu_event_logs`（回调）→ 看 `notification_logs`（消息）。
- 定时：Vercel Hobby 的 Cron 为每日一次；30 分钟级由 `.github/workflows/feishu-sync.yml` 触发 `/api/cron/feishu-sync`，需仓库 Secrets `FEISHU_SYNC_URL`、`FEISHU_CRON_SECRET`。
- 已知限制：通讯录权限范围未扩大前只能同步 1 人、部门接口 40004；OAuth 需在飞书后台登记重定向 URL；机器人未入群时消息发送会 `failed` 并记录日志（不影响业务）。

### 11.1 飞书事件接入方式（Webhook / 长连接）

- Webhook：`api/feishu/events.js`，部署在 Vercel，需公网地址、3 秒内响应、可配加密策略。
- 长连接：`scripts/feishu-ws-client.mjs`（`npm run feishu:ws`），必须常驻；本机可用 `bash scripts/install-feishu-ws.sh` 装成 launchd 服务，云上可用 pm2/systemd。
- 两者共用 `api/_lib/event-handler.js`，事件日志与幂等逻辑一致；设置页会显示长连接在线状态（依据 `ws.heartbeat`，5 分钟一次）。
- 长连接不排队：进程停止期间的事件不会补推，靠每日全量同步兜底。

## 12. 登录页与十周年影像档案库（2026-11-13）

### 12.1 一处上传，两处生效

`纪念馆管理 → 十周年影像档案`（`/hall-admin` 顶部面板）上传照片后：

| 去处 | 条件 | 读取方式 |
|---|---|---|
| 登录页瀑布流 | `visibility = public` 且公开照片 ≥ 3 张 | `GET /api/hall/media`（公开） |
| 纪念馆「十年记忆馆 → 活动影像」 | `visibility = public` | `legacy_assets` 直读（已有逻辑） |
| 后台影像列表 | 全部 | `GET /api/hall/media?scope=all`（需管理员会话，`no-store`） |

- 存储：Appwrite Storage 桶 **`hall_media`**（`read("any")`，写 `users`，单文件上限 12MB，白名单 jpg/png/webp/avif）。
- 每张照片两个文件：`photo_xxx`（原图 1600px）与 `photo_xxx_s`（720px 小图，供瀑布流）。
  免费档不支持服务端图片转换，压缩在浏览器完成（canvas）。
- 元数据写在 `legacy_assets`：`asset_type=photo`、`file_url`、`visibility`、`created_at`，行 ID 与文件名一致，删除时一并清理。

### 12.2 登录页样式切换（可回退）

- `app_settings` 表 `login_style` 行：`waterfall`（默认）/ `classic`。
- 后台面板顶部「登录页样式」直接切换；也可用 URL 临时预览：`/?login=classic`。
- **自动兜底**：公开照片不足 3 张、接口不可用、或 `prefers-reduced-motion` 之外的其他异常，均回落到经典两栏版，不会白屏。
- 经典版代码保留在 `LoginPage` 的 return 分支，样式在 `styles.css`，未删除。

### 12.3 品牌图标

`index.html` 声明 `/favicon.svg`（红底白 x）、`/assets/icons/favicon-32.png`、`/assets/icons/apple-touch-icon.png`、`/manifest.webmanifest`。
换标只需替换 `public/assets/icons/` 下同名文件与 `public/favicon.svg`。

## 13. 七项功能扩展（2026-11-22）

| 功能 | 入口 | 数据/接口 | 说明 |
|---|---|---|---|
| 活动报名 + 扫码签到 | 侧栏「活动与签到」 | `events`、`event_signups` 两张新表；`/checkin/:id` 公开页 | 报名→现场扫码→一键签到；签到按规则记「基础参与」积分；二维码由 `qrcode` 包本地生成（懒加载） |
| 循环活动 + 会议 + 日历 | 活动表单 / 卡片 / 详情 | `events` 新增 `recurrence`/`recurrence_end`/`series_id`/`occurrence_index`/`meeting_provider`/`meeting_url`/`meeting_code`/`meeting_password`/`duration_min`/`timezone`；`src/ics.js` | 重复规则展开为独立场次（默认最多 12 场、硬上限 52）；会议方式支持线下/腾讯会议/飞书会议/其他线上；导出 .ics 单场或整系列（RRULE+UNTIL，UTC 时间，LOCATION 用入会链接，含 30 分钟提醒） |
| 积分规则引擎 | 系统设置 → 积分规则 | `points_rules`（新增 `condition` 列） | 任务完成时按 `action/条件/单位` 自动算分，结果进「待审核」队列；手填积分仍直接入账 |
| CSV 导入 | 系统设置 → 数据与备份 | `src/csv.js` + `CsvImportPanel` | 成员/任务/积分/团队四类模板；先预览校验再写入，逐行报告失败原因 |
| 操作审计 | 系统设置 → 操作审计 | `audit_logs` | 成员公开授权、影像上传/公开/删除/归档、积分调整、创建活动均留痕 |
| 看板拖拽 + 工时 | 任务管理 → 看板 / 任务详情 | `tasks.hours` | HTML5 拖拽跨列改状态；详情新增工时字段，计入团队工作量 |
| 纪念馆影像增强 | 纪念馆管理 → 影像档案 | `legacy_assets.term_id` | 每张照片可归档到届次；公开影像墙按届次筛选、每次加载 12 张 |
| 飞书深度集成 | 系统设置 → 飞书集成 | `/api/notify` 新增 `task-assigned`、`digest` | 任务指派给负责人发单聊；一键推送进度摘要到群 |

**注意**：飞书两项功能依赖 `feishu_integrations.chat_id` 与成员 `feishu_open_id`；未配置时接口返回 `skipped`，不会报错也不阻塞业务。

## 14. 腾讯会议 / 飞书会议（手动填写）

个人专业版腾讯会议不支持开放平台 API，因此**不做自动建会**：在会议客户端里建好会议后，把会议号、入会密码、入会链接粘贴到活动表单即可。

- 会议方式：线下 / 腾讯会议 / 飞书会议 / 其他线上；选线上才显示会议号、密码、链接三个字段。
- 导出的 .ics 会把入会链接写进 `LOCATION` 与 `URL`，手机日历点开可一键入会。
- 删除活动不会联动取消会议，需在会议客户端里自行取消。

## 15. 更新说明（系统设置顶部）

位置：系统设置页最上方 `Changelog` 卡片，含版本/日期、更新条目、对应提交链接、核心贡献者与 GitHub 仓库入口。

**维护方式**：每次上线后在 `src/changelogData.js` 的 `RELEASES` 数组头部追加一条：

```js
{
  version: 'v1.6',
  date: 'YYYY-MM-DD',
  title: '一句话主题',
  commits: 提交数,
  items: ['面向用户的改动，一条一句'],
  link: `${REPO_URL}/commits/main?since=YYYY-MM-DD&until=次日`,
}
```

- 条目只写用户能感知的变化，技术细节合并成一条。
- 核心贡献者取自成员名册中「在编 + 组长/负责人」，自动更新，无需手填。
- 默认展示最近 3 个版本，其余折叠。

## 16. 通知中心 / 申诉 / 活跃度 / 年度报告 / 更新说明页

| 模块 | 位置 | 数据表 | 说明 |
|---|---|---|---|
| 站内通知 | 顶栏铃铛 | `inbox_messages` | 任务指派、积分入账/待审核、活动邀请、申诉结果；同时调 `/api/notify` 的 `action=dm` 给本人发飞书单聊（未绑定 open_id 自动跳过） |
| 积分申诉 | 我的积分 → 每条流水「申诉」 | `point_appeals` | 处理人固定 `Bryan FU 付天一`；积分管理页顶部有处理队列，受理/驳回会回写通知 |
| 活跃度分层 | 成员管理 → 活跃度列 + 筛选 | 无（实时计算） | 完成任务×2 + 活动签到×2 + 月报×3；≥8 活跃，≥3 一般，有历史但为 0 记为沉睡，完全无数据记「未记录」 |
| 年度报告 | 我的积分 → 年度报告 | 无（实时计算） | 积分/任务/工时/出席/月报/协作伙伴，可导出 1080×1500 长图 |
| 更新说明 | 侧栏（系统设置上方） | `feature_votes` | 独立页，含版本列表、GitHub 入口、核心贡献者（仅 Bryan FU）、新功能投票 |

**注意**：新增数据表必须同时加到 `src/api.js` 的 `TABLE_COLUMNS`，否则 `saveRow` 会因字段白名单为空而失败（且错误容易被 catch 吞掉）。

## 17. 开放麦（Open Mic，2026-12-25 上线）

面向每年数十位学生参与者的五分钟演讲展示与 2027 年讲者库筛选，三端共用一套服务端接口与数据。

| 端 | 入口 | 权限 | 说明 |
|---|---|---|---|
| 参与者自助签到 | 公开路由 `/openmic/checkin[?event=<id>]` | 无需登录 | 多端适配；搜索/选择姓名 → 勾选「已到达现场」→ 提示到旁边领取《温馨提示》和《开放麦个人授权协议》；仅返回姓名、序号、是否已签到 |
| 评委台 | 侧栏「开放麦 → 评委台」（`/openmic-judge`） | 管理员；或飞书登录且命中 `openmic_judges`（open_id / 邮箱 / 关联成员 id 且启用）；外部评委命中名单也可直接飞书登录进入独立评委台 | 查看学生信息、背景资料、实时签到状态（10 秒轮询）；按当前评分标准在线打分、保存草稿、提交/更新；只能看到自己的评分 |
| 管理后台 | 侧栏「开放麦 → 开放麦管理」（`/openmic-admin`） | 仅管理员 | 活动设置、名单（逐个/批量粘贴导入/CSV 导出）、签到状态、评委名单、评分标准编辑/JSON 替换/恢复默认、评分汇总与 CSV 导出 |

- 数据表（均为服务端 API Key 独占，表级权限为空，行权限为空，浏览器不直连）：`openmic_events`、`openmic_participants`、`openmic_checkins`、`openmic_judges`、`openmic_scores`、`openmic_rubrics`（`current` 行存 JSON）。
- 接口：`/api/openmic/me`、`/api/openmic/checkin`（公开 GET/POST，签到幂等）、`/api/openmic/judge`（GET/POST）、`/api/openmic/admin`（GET/POST 多 action）。服务端统一校验分数范围、总分与权限，不信任前端传值。
- 初始评分标准 v1（满分 100）：内容立意 0–25、表达呈现 0–25、结构逻辑 0–20、舞台感染力 0–15、时间管理 0–15；备注独立保存。管理员可在后台替换评分标准，保存后立即生效；已保存评分保留当时总分与 `rubric_version`。
- 签到记录行 id 固定为 `ci_<participantId>`，同一学生重复提交只返回首次签到时间；评分记录行 id 为 `sc_<md5(judgeId|participantId)>`，同一评委对同一学生只保留一条。
- 飞书 OAuth 回调：未匹配成员库时额外按 `openmic_judges` 启用名单匹配，匹配则签发 `role=judge` 会话（`sub=judge_<id>`）；`/api/session` 每次复核该评委仍在启用名单，停用/移除后会话立即失效。
- 初始化/演示脚本：`node --env-file=.env.local scripts/setup-openmic.mjs`（建表 + 默认评分标准，已执行）；`--demo` 写入演示活动，`--clean-demo` 清理演示数据。
- 本地联调登录助手：`scripts/dev-api-server.mjs` 提供 `/api/dev/login?role=admin|judge|member&email=...&next=/...`（仅本地脚本，不部署）。
- 当前初始状态：保留 1 场「开放麦 · 2027 讲者选拔」草稿活动（无学生、无评委），管理员补全后把状态改为「进行中」即开放签到与评分。

> 部署备注：Hobby 计划每个 Deployment 最多 12 个 Serverless Function，项目原有 12 个接口已占满。开放麦 4 个接口不再单独建函数，而是由 `api/_lib/openmic-api.js` 实现，经 `vercel.json` 把 `/api/openmic/{me,checkin,judge,admin}` 重写到已有 `/api/session?__om=<route>`（`api/session.js` 检测到 `__om` 即分发）。本地 `scripts/dev-api-server.mjs` 用同一分发逻辑，行为与线上一致；新增接口时不要直接往 `api/` 加函数文件。

### 开放麦名单字段补充（2026-12-25）

- `openmic_participants` 新增 `batch`（活动环节/批次，如「第1批 · 9:50 签到」），`school` 列扩大到 600 字符以容纳报名表中的城市/身份背景；管理后台名单、学生编辑弹窗、评委台、结果导出 CSV 均展示/导出该字段。
- 批量导入列顺序：`姓名 | 英文名 | 学校 | 组别 | 演讲主题 | 背景资料 | 出场序号 | 活动环节（可选）`。
- 2026-12 开放麦真实名单导入口径：签到表 40 人 → 2027 报名表匹配 40 人（0 未匹配），主题取「演讲暂定标题」，背景资料由「身份背景 + 核心论点 + 为什么想分享 + 能给听众带来的新视角 + 语言/组别/报名序号」分段组成；同名重复报名取最早报名序号（李巍 A4、王可可 A13、陈婳祎 A34）。

## 18. 体验修复批次（2026-12-25 晚）

- **签到安全（联系电话后四位）**：`openmic_participants` 新增 `phone`（仅管理员可见，评委台/公开签到接口不返回），签到 POST 必须携带 `phoneLast4` 且与该学生登记手机号末四位一致；未登记或错误分别返回 `PHONE_NOT_REGISTERED` / `PHONE_MISMATCH`，同 IP+学生 10 分钟失败 8 次限流。40 条导入名单已从 2027 报名表 J 列回填手机号。
- **签到页精简**：移除英雄区、序号、统计、长段说明；选姓名 → 输入后四位 → 勾选到达确认 → 成功页仅保留姓名、时间、领取《温馨提示》与《开放麦个人授权协议》提示。公开 GET 仅返回 `id/name/checked_in`。
- **现场代签/撤销**：管理后台「名单与签到」新增现场代签（记录 channel=staff、operator、note，新增 `openmic_checkins.note` 列）与撤销签到；确认弹窗避免误操作。重号不做额外逻辑（历史重号为测试数据，已移除）。
- **发布确认与二维码**：活动从非「进行中」切到「进行中」前弹出影响确认；管理后台新增签到二维码弹窗（生成/复制链接/下载 PNG）。
- **反馈与异常（S2）**：`src/api.js` 新增事件总线（`subscribeApiEvents`/`reportApiError`）；云端读/写失败在顶栏显示可重试错误横幅，断网/恢复提示，同步中顶部进度条；`removeRow` 不再吞错。
- **无障碍（S4）**：`src/a11y.js` 统一弹窗焦点陷阱/Esc/焦点归还（App Modal、OpenMic OmModal、事件 Sheet、签到弹窗、二维码弹窗）；图标按钮补 aria-label，导航 aria-current，Toast role=status，错误 role=alert，跳过导航链接，移动端触控目标≥44px，`prefers-reduced-motion` 降级。
- **性能体感（S6）**：评委台/管理后台/签到页骨架屏（shimmer），顶部同步进度条，缓存/失败横幅说明。
- **文案一致性（S5）**：角色统一为「管理员」（不再用「超级管理员」）；年度大会中文口径统一「第 10 届年度大会」；`html lang` 随语言切换；新增 `docs/CONTENT-GLOSSARY.md` 术语表；开放麦全流程双语文案补齐。历史管理类弹窗的英文长尾见术语表说明。

## 19. 无障碍入口与设置页（2026-12-25 晚）

- 顶部栏语言切换右侧新增**圆形无障碍按钮**（`Accessibility` 图标，`src/accessibility.jsx` 的 `A11yButton`），同时出现在登录页右上角与外部评委外壳；点击进入 `/accessibility?from=<来源路径>`，返回时回到来源页。
- `/accessibility` 为公开路由（无需登录），页面提供：文字大小（标准 100% / 大 112% / 特大 125%）、高对比度、减弱动效、链接下划线四个开关；偏好存 `localStorage` 键 `tedx-hub-a11y-prefs`，`main.jsx` 在首屏渲染前调用 `initA11yPrefs()` 应用，避免闪烁。
- 页面同时给出键盘快捷键说明与无障碍声明（目标 WCAG 2.1 AA、已知限制、反馈途径），并支持中英文切换与「恢复默认设置」。
- 实现方式：偏好写入 `<html data-a11y-font / data-a11y-contrast / data-a11y-motion / data-a11y-links>`，样式在 `src/accessibility.css`（字号通过 `#root { zoom }` 整页缩放，高对比度覆盖 CSS 变量与边框）。
- 「更新说明」新增 v1.6「开放麦与无障碍体验」条目。

## 20. 首次使用与角色化引导（2026-12-25 晚）

- **侧栏入口**：原「需要帮助？查看 Team Hub 使用指南」卡片改为紧凑单行按钮「开启新手指导」（`GuideButton`，`src/onboarding.jsx`，高 32px），位于侧栏底部「更新说明 / 系统设置」下方；收起态仅显示图标并保留 title / aria-label。
- **侧栏收起**：桌面端（≥1021px）侧栏顶部新增收起按钮，收起为 72px 图标栏并释放主区域宽度；状态存 `localStorage` 键 `tedx-hub-sidebar-collapsed`；收起后顶栏左侧显示「展开侧栏」按钮，侧栏顶部保留展开按钮，两个入口均可恢复。主应用与外部评委壳（`OpenMicJudgeShell`）共用同一逻辑与样式；移动端抽屉不受影响。
- **新手指导弹窗**：按角色（admin / leader / member / judge）提供 4 步图文指引，支持左侧步骤切换、上一步/下一步、「前往对应页面」、Esc / 遮罩关闭与焦点陷阱（`useDialogA11y`）。首次登录（同一账号每浏览器一次，键 `tedx-hub-guide-seen:<email>`）自动弹出；之后可随时从侧栏「开启新手指导」或空状态卡片重新打开。页面内可用 `openGuide(topic)` 派发 `tedx:open-guide` 事件指定起始步骤。
- **角色化空状态**：
  - 新管理员：工作台完全无数据时显示「先把组织搭起来」三步引导（成员与团队 → 发布任务 → 开放麦与规则）；开放麦管理无活动时显示「三步开启第一场开放麦」。
  - 新成员 / 新组长：工作台无任务、无积分、无团队任务时显示「欢迎加入…」三步引导（报名活动 → 认识团队 → 积分说明），保留对应页面跳转；我的积分、活动等空状态补充下一步按钮与角色化文案。
  - 新评委：评委台无活动 / 名单未导入 / 未选择学生分别给出等待管理员、刷新重试、先看签到再读背景再打分等轻量提示。
- 更新说明新增上述条目（v1.6）。
