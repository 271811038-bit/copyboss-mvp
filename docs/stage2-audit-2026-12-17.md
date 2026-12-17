# CopyBoss Global 第二阶段核查报告（生产安全 · 代码备份 · 数据库备份 · 支付核查）

- 项目网站：https://mtboss.cn
- 核查基线：第一阶段改造版本 `c9c4685`（含此前追加的 `a0ec2a6`、`f4951ac`）
- 报告日期：2026-12-17
- 核查性质：只读检查为主；为完成数据库备份新增 1 个受控只读接口与 1 个恢复脚本，未改表结构、未删生产用户、未改套餐权益、未改支付逻辑、未动 Global 生成引擎
- 结论摘要：GitHub 备份已恢复并推进到 `98d32f9`；生产库已完成整库 JSON 快照并做了恢复演练（6 用户 / 305 文案 / 12 生成）；Creem 三个新产品、环境变量、结账跳转全部正确；**但 webhook 逻辑实测发现 3 个必须修的问题（重复事件重复加额度、Starter 退款会把付费套餐打成 FREE、订阅事件缺少商品 ID 时降级成 Classic PRO）**，详见第 8 节

---

## 0. 执行边界与本次产生的变更

| 类型 | 内容 | 是否改动生产数据/结构 |
|---|---|---|
| 只读检查 | Git、GitHub、Vercel 环境变量清单、Creem 商品与 webhook 配置、管理接口鉴权、Global 接口鉴权、前端包泄露扫描 | 否 |
| 新增代码 | `app/api/admin/backup/route.ts`（GET，只读导出整库 JSON，`x-admin-secret` 不对返回 404，`Cache-Control: no-store`） | 否（纯新增接口） |
| 新增脚本 | `scripts/restore-backup.mjs`（校验 sha256 + 按外键顺序 upsert 恢复，默认仅校验，加 `--apply` 才写库） | 否 |
| 部署 | 上述代码已推送到 GitHub（`98d32f9`）并部署到生产（当前生产部署 `dpl_2h32pYTH4CcQM5zHnzwSmSSpM8YV`，别名 `mtboss.cn`） | 生产运行时新增一个受 ADMIN_SECRET 保护的只读导出接口 |
| 数据写入 | 为验证结账跳转注册了 1 个临时账号 `verify-pay-1797507663470@mtboss.cn`，验证后立即删除；用户数 6→7→6，其余统计回到基线 | 临时、已回滚 |
| 未执行 | 真实支付/订阅/退款（Creem 线上模式不产生真实收费）；生产 webhook 的“合法签名”回调（需要生产 webhook secret，且会改生产数据） | — |

> 说明：生产 `DATABASE_URL` 在 Vercel 是 `sensitive` 类型（平台设计为不可读出），本机拿不到连接串；同时预览部署域名 `*.vercel.app` 在当前网络被 DNS 污染、代理拒绝 CONNECT，无法访问。因此“生产库备份”只能通过应用内受控导出接口完成——这是本阶段唯一一处对生产代码的加法变更，已在报告与提交信息中注明。接口验收：匿名 404、错误密钥 404、正确密钥 200。

---

## 1. GitHub 备份结果

### 1.1 当前 Git 状态

| 检查项 | 结果 |
|---|---|
| 当前分支 | `main`，跟踪 `origin/main` |
| 当前 commit（核查时） | `98d32f9e78891395678c04a52a8d30a0726253d4`（`Add admin-only DB backup export endpoint + restore script`）；本报告随后以 `23ff248` 提交（只新增 docs 两份报告，业务代码无变化） |
| 与远端关系 | `git status -sb` 显示 `## main...origin/main`，无 ahead/behind |
| 未提交文件 | 无（`git status --porcelain` 为空；该提交之后工作区干净） |
| 远程仓库 | `origin = git@github.com:271811038-bit/copyboss-mvp.git`（fetch/push 均为 SSH） |
| 仓库可见性 | GitHub API 返回 `private: false`（公开仓库），默认分支 `main`，`pushed_at` 为 2026-12-17T11:24:45Z 之后随推送更新 |
| 远端 HEAD | GitHub API `commits/main` = `98d32f9e7889...`，与本地一致 |

### 1.2 git push 失败原因（已解决）与处理

- 历史原因：HTTPS 方式无凭据（本机钥匙串为空）且 SSL 超时；SSH 方式本机有密钥但未加到 GitHub 账号（`Permission denied (publickey)`）。
- 处理：2026-12-17 在用户已登录的 Chrome 里，经 GitHub 设置页添加了本机公钥（标题 `copyboss-mbp`），`ssh -T git@github.com` 返回 `Hi 271811038-bit! You've successfully authenticated`；随后把 `origin` 从 HTTPS 改为 SSH。
- 结果：`467e824..f4951ac`、`f4951ac..98d32f9` 两次推送成功；`git ls-remote` 与 GitHub API 均确认远端 `main = 98d32f9e7889`。
- 本次没有为修网络改动任何生产业务代码。

### 1.3 敏感文件与密钥扫描

| 检查项 | 结果 |
|---|---|
| `.env` / `.env.local` 是否被跟踪 | 否。`.gitignore` 第 35 行 `.env*` 生效，`git check-ignore` 确认 |
| 本地数据库 `prisma/dev.db` | 未被跟踪（`.gitignore` 规则 `/prisma/*.db`） |
| 已跟踪文件里的环境/密钥类文件 | 仅 `.env.example`（全部为空值或占位符） |
| 密钥字面量扫描 | 全仓扫描 `sk-…`、`vcp_…`、`ghp_…`、`creem_…`、带密码的 Postgres 连接串、私钥头：**命中 1 处**——`DEPLOY.md` 第 98 行表格里有一条历史 DeepSeek key（`sk-25bb…`，前缀脱敏），自提交 `5b4b856` 起就在仓库里，且仓库为公开。该 key 在第一阶段已实测为 401 失效，但仍属于暴露过的凭据，见风险 R5 |
| 文档中的 ADMIN_SECRET / 连接串 | 文档只写占位符（`$ADMIN_SECRET`）或本地示例 `postgresql://user:pass@localhost`，无真实值 |
| 备份文件是否进仓库 | 否。数据库备份放在仓库外的 `backups/` 目录，且权限 600 |

**结论**：代码已安全推送到 GitHub；仓库干净、远端与本地一致。唯一遗留是公开仓库历史里的一条已失效 DeepSeek key（建议本阶段批准后从 `DEPLOY.md` 删掉，是否改写历史另行决定）。

---

## 2. 数据库备份结果

### 2.1 生产数据库类型与现有备份机制

| 项 | 结论 | 依据 |
|---|---|---|
| 类型 | PostgreSQL（Neon，经 Vercel Marketplace 集成注入） | `prisma/schema.prisma` `provider = "postgresql"`；Vercel 环境变量中存在 Neon 集成变量组：`DATABASE_PGHOST / DATABASE_PGUSER / DATABASE_PGPASSWORD / DATABASE_PGDATABASE / DATABASE_URL / DATABASE_URL_UNPOOLED / DATABASE_NEON_PROJECT_ID / DATABASE_NEON_AUTH_BASE_URL` 等 17 个，均 target 含 production |
| 表 | `User`、`Copy`、`Generation`、`GlobalProject`、`GlobalAsset`、`GlobalCheck` 共 6 张 | `prisma/schema.prisma`；生产统计核对一致 |
| 现有自动备份 | 项目内**未发现**任何定时备份任务或备份脚本；此前只依赖 Neon 平台自身的历史保留（具体保留窗口取决于套餐，控制台本次不可访问，未能确认） | 全仓搜索 backup/pg_dump 无实现；`docs/tech-audit-2026-12-17.md` 亦记录“未见自动备份配置证据” |
| 迁移方式 | `/api/admin/migrate` 白名单幂等 SQL（不依赖本地连接串） | 代码与生产响应 |

### 2.2 本次生产库备份

| 项 | 值 |
|---|---|
| 导出方式 | `GET https://mtboss.cn/api/admin/backup`，请求头 `x-admin-secret: <ADMIN_SECRET>`（只读，不写库） |
| 导出时间（服务端 `exportedAt`） | 2026-12-17T11:40:12.465Z（北京时间 19:40:12） |
| 本地文件 | `/Users/zhuruipeng/WorkBuddy/2026-09-10-22-00-49/backups/copyboss-prod-20261217-1937.json`（仓库外） |
| 文件大小 | 264,833 字节（gzip 传输 81,540 字节；第一次下载被 60 秒超时截断，第二次加 `--compressed` 与 400 秒超时后完整） |
| 文件权限 | `-rw-------`（600） |
| 文件 SHA-256 | `d0c2407986c089bfc65707231897a9d31e165db6ea088ad7dd6f8481847d1e06`（另存 `.sha256` 同目录） |
| 内容校验字段 | JSON 内 `format=copyboss-backup`、`schemaVersion=1`、`sha256` 为 `data` 的 SHA-256（Node `crypto` 计算），Python 独立重算一致 |
| 行数 | `user=6`、`copy=305`、`generation=12`、`globalProject=0`、`globalAsset=0`、`globalCheck=0` |
| 用户构成 | 1 个 PRO + 5 个 FREE；`extraCredits` 均为 0；与生产 `/api/admin/stats` 完全一致 |
| 响应头 | `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Content-Disposition: attachment; filename="copyboss-backup-2026-12-17.json"` |
| 接口鉴权 | 匿名 → 404 `{"error":"Not Found"}`；错误密钥 → 404；正确密钥 → 200 |

> 备份包含用户邮箱与 bcrypt 密码哈希，属于机密文件：未提交 Git、未上传任何云盘，仅保存在本机 600 权限文件里。建议再复制一份到加密移动盘或密码管理器附件，避免与硬盘同毁。

### 2.3 可读性验证与恢复演练

- 校验模式：`node scripts/restore-backup.mjs <备份文件>` 输出“✓ 备份文件校验通过 / 表行数: user=6, copy=305, generation=12, globalProject=0, globalAsset=0, globalCheck=0”。
- 真实恢复演练：在临时 SQLite 库 `/tmp/restore-test.db` 上 `prisma db push` 建表后执行 `--apply`，恢复后行数与备份完全一致；**再次执行同一份备份，行数仍为 6/305/12/0/0/0**（按主键 upsert，幂等，无重复）。演练后已删除临时库并重新生成 PostgreSQL 客户端。

### 2.4 恢复步骤（记录）

1. 准备目标库：新建空 PostgreSQL（或 SQLite 验证用），设置 `DATABASE_URL`。
2. 建表：`npx prisma db push`（PostgreSQL，使用 `prisma/schema.prisma`）；SQLite 演练用 `npx prisma db push --schema=prisma/schema.sqlite.prisma`。
3. 校验备份：`node scripts/restore-backup.mjs backups/copyboss-prod-20261217-1937.json`（这一步会核对 `format/schemaVersion` 与 `sha256`，不写库）。
4. 写入：`DATABASE_URL="<目标库连接串>" node scripts/restore-backup.mjs backups/copyboss-prod-20261217-1937.json --apply`（事务内按 user → copy/generation/globalProject → globalAsset/globalCheck 顺序 upsert；不删除目标库中已有行）。
5. 核对：查询 6 张表行数；在生产验证 `GET /api/admin/stats` 的“用户总数/文案总数/生成总数/全球项目数”与备份 `tables` 字段一致。
6. 若目标为全新库且要完全还原线上：恢复后重新在 Vercel 配置环境变量并部署即可（备份含 `hashedPassword`，原密码可继续登录）。

---

## 3. Creem 产品核查结果

### 3.1 产品核对（Creem API `GET /v1/products` 实读，2026-12-17）

| 套餐 | Creem Product ID | 价格 | 计费 | 状态 / 模式 | external_id | 核查结论 |
|---|---|---|---|---|---|---|
| Starter Pack | `prod_6SEQ9gR3W6BFLkbkloxmeU` | $19.00（1900 美分） | one-time，period `once` | active / prod | `copyboss-global-starter` | 正确：一次性、$19、40 credits（`一次性包额度.starter=40`） |
| Pro Global | `prod_52zNvKxIdSSFHo8jLb2bN5` | $29.00（2900 美分） | recurring，`every-month` | active / prod | `copyboss-global-pro` | 正确：$29/月，套餐 `PRO_GLOBAL` 每日 40 credits |
| Business | `prod_3PZLZ55PSubY6q4nAXyjDA` | $59.00（5900 美分） | recurring，`every-month` | active / prod | `copyboss-global-business` | 正确：$59/月，套餐 `BUSINESS` 每日 120 credits |

同店其他商品（用于确认“没有被新档位覆盖/混淆”）：

| 商品 | Product ID | 价格 | 计费 |
|---|---|---|---|
| CopyBoss Pro (Monthly)（Classic） | `prod_6IOqccgPlmrHC66224BHj2` | $9.99 | 每月 |
| CopyBoss Pro Yearly（Classic） | `prod_T0qqSGc6bs9Qa156vKzpt` | $99.00 | 每年 |
| CopyBoss 加油包（10次） | `prod_LZFnbtHlIGDCJxtbTrcnf` | $1.00 | 一次性 |
| CopyBoss Top-up Pack (20) | `prod_7MszkgtpOxhSfxlINBjwtr` | $1.00 | 一次性 |
| CopyBoss Pro（$2.99/月，旧遗留商品） | `prod_60DcPo0cb3zXCb8bEVmfRR` | $2.99 | 每月；未被当前 checkout 映射引用 |

### 3.2 Webhook 端点配置（Creem API `GET /v1/webhooks` 实读）

| 项 | 值 |
|---|---|
| ID | `wh_6GFasxeBNJF5EkQFsKOpPW` |
| 名称 | CopyBoss production billing events |
| URL | `https://mtboss.cn/api/webhooks/creem` |
| 状态 | enabled |
| 订阅事件 | `checkout.completed`、`refund.created`、`subscription.active`、`subscription.trialing`、`subscription.canceled`、`subscription.scheduled_cancel`、`subscription.paid`、`subscription.expired`、`subscription.unpaid`、`subscription.past_due`、`subscription.paused`、`subscription.update` |

---

## 4. Vercel 环境变量配置状态（只报告是否存在，不输出值）

查询方式：Vercel API `GET /v9/projects/{id}/env?decrypt=false`（团队 `team_0SAYOxP3BPEF5SKG8z9tDdu8`，项目 `prj_BGO0sgP9OrfuDYIgITVI9kws20Mq`），返回 37 条变量；所有密钥类均为 `type=sensitive`，平台不回显值（`decrypt=true` 也为空），因此下表只能确认“存在性与目标环境”，并用功能测试间接验证映射正确。

| 变量 | 存在 | target | 类型 | 最近更新 | 功能验证 |
|---|---|---|---|---|---|
| `CREEM_API_KEY` | 是 | production | sensitive | 2026-09-27 | 结账跳转全部 307 成功 → 可用 |
| `CREEM_STARTER_PRODUCT_ID` | 是 | production | sensitive | 2026-12-17 | 登录态 checkout `type=starter` → `prod_6SEQ9gR3W6…` |
| `CREEM_PRO_GLOBAL_PRODUCT_ID` | 是 | production | sensitive | 2026-12-17 | `type=globalpro` → `prod_52zNvKxIdS…` |
| `CREEM_BUSINESS_PRODUCT_ID` | 是 | production | sensitive | 2026-12-17 | `type=business` → `prod_3PZLZ55PSub…` |
| `CREEM_WEBHOOK_SECRET` | 是 | production | sensitive | 2026-09-27 | 生产 webhook 对伪造签名返回 401；合法签名路径无法在不持有密钥的情况下验证（见 5.4） |
| `CREEM_PRODUCT_ID` | 是 | production | sensitive | 2026-09-27 | `type=pro` → `prod_6IOqccgPlmr…`（Classic Pro 月付） |
| `CREEM_YEARLY_PRODUCT_ID` | 是 | production | sensitive | 2026-09-27 | `type=year` → `prod_T0qqSGc6bs9…`（Classic Pro 年付） |
| `CREEM_PACK_PRODUCT_ID` | 是 | production | sensitive | 2026-09-27 | `type=pack`（FREE 用户）→ `prod_LZFnbtHlIG…`（$1 加油包 10 次） |
| `CREEM_PACK20_PRODUCT_ID` | 是 | production | sensitive | 2026-09-27 | 代码里用于 PRO_YEARLY 用户；本次无年付测试账号，未做线上跳转验证（代码路径：plan=PRO_YEARLY 时选它） |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` / `DATABASE_PG*` 等 17 项 | 是 | preview, production | sensitive | 2026-09-24 | Neon 集成注入；生产查询正常 |
| `ADMIN_SECRET` | 是 | production | sensitive | 2026-09-24 | 管理接口带正确值 200、错误值 404 |
| `DEEPSEEK_API_KEY` | 是（production 与 preview 各一条） | production / preview | sensitive | 2026-09-27 | 生产生成接口调用成功（第一阶段实测） |
| `AUTH_SECRET` / `AUTH_TRUST_HOST` / `NEXTAUTH_SECRET` / `NEXTAUTH_URL` | 是 | production（前三个还含 preview） | sensitive | 2026-09-24 | 登录态正常 |
| `NEXT_PUBLIC_POSTHOG_HOST` / `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_SENTRY_DSN` | 是 | 全环境 | encrypted（可解密，属公开前端变量） | 2026-11-12 | 仅前端分析/监控键，非机密 |

**结论**：三个新套餐的商品 ID 变量都存在、时间戳为 2026-12-17（与创建商品同一分钟），且登录态 checkout 的三个跳转目标与 Creem 产品一一对应，Vercel 环境变量配置正确。

---

## 5. 支付流程测试结果

### 5.1 已完成的安全测试（未产生真实收费）

| 编号 | 测试 | 方式 | 结果 |
|---|---|---|---|
| 5.1.1 | 定价页三个新套餐按钮出现且无降级文案 | 临时账号登录后 `GET /pricing` | 200，“Payments coming soon” 出现 0 次；starter/globalpro/business（以及 year）链接都在页面上 |
| 5.1.2 | 结账会话能否创建（不付款） | 临时账号 `GET /api/checkout/creem?type=…`（`redirect: manual`） | 6 个类型全部 307 跳 `creem.io/checkout/…`：starter→`prod_6SEQ…`、globalpro→`prod_52z…`、business→`prod_3PZL…`、pro→`prod_6IOq…`、year→`prod_T0qq…`、pack→`prod_LZFn…`；映射与预期完全一致；未进入支付页，不产生扣款 |
| 5.1.3 | 未登录创建结账 | 匿名请求 6 个类型 | 全部 307 跳 `https://mtboss.cn/register`，不会创建 checkout |
| 5.1.4 | 生产 webhook 拒绝伪造签名 | `POST https://mtboss.cn/api/webhooks/creem`，`creem-signature: deadbeef` 与不带签名各一次 | 均 401 `{"error":"签名校验失败"}`，生产数据无变化 |
| 5.1.5 | 临时验证账号回滚 | 注册 `verify-pay-1797507663470@mtboss.cn`，测完 DELETE | 删除 1 个 User（关联 0）；统计回到 6 用户 / 12 生成 / 305 文案 / 0 全球项目 |

### 5.2 Webhook 业务逻辑实测（本地隔离环境）

- 环境：`npx next dev -p 3200`，`DATABASE_URL` 指向本地 `prisma/dev.db` 的临时副本 `/tmp/wh-test.db`；`CREEM_WEBHOOK_SECRET` 用本地测试值；三个新产品 ID 与生产一致；未接触生产库、未接触真实 Creem。
- 方法：Node 用测试 secret 对请求体算 `HMAC-SHA256` 签名，按 Creem 事件的 `{ id, eventType, object }` 结构回放给**生产同款 handler 代码**，每步后用管理接口读取该测试用户的 `plan` 与 `extraCredits`。

| 编号 | 事件（签名合法） | 预期 | 实测结果 | 判定 |
|---|---|---|---|---|
| 1 | 伪造签名 `checkout.completed` starter | 401 且状态不变 | 401；plan=FREE extra=0 | 通过 |
| 2 | `checkout.completed` Starter（metadata.type=starter，product=starter ID） | 不改 plan，extraCredits +40 | FREE，extra 0→40 | 通过 |
| 3 | 同一条 Starter 事件**重复投递** | 应幂等（仍 40） | extra 40→80（又加 40） | **不通过（R1）** |
| 4 | `checkout.completed` 只有 product=starter ID、无 metadata.type | 兜底识别并 +40 | extra 80→120 | 通过（但同样不幂等） |
| 5 | `checkout.completed` Classic 加油包（type=pack，product=pack ID） | +10，不按 Starter +40 | extra 120→130 | 通过（与 Starter 正确区分） |
| 6 | `subscription.paid` Global Pro（product=pro_global ID，metadata.planType=globalpro） | plan=PRO_GLOBAL | PRO_GLOBAL | 通过 |
| 7 | `subscription.scheduled_cancel` Global Pro | 当期保持 PRO_GLOBAL | PRO_GLOBAL | 通过 |
| 8 | `subscription.canceled` Global Pro | 变 FREE | FREE | 通过 |
| 9 | `checkout.completed` Business（订阅对象嵌套结构） | plan=BUSINESS | BUSINESS | 通过 |
| 10 | `refund.created` Business 订阅 | 变 FREE | FREE | 通过 |
| 11 | **场景**：用户当前 PRO_GLOBAL，随后退款一次 Starter Pack | 只撤销 Starter，不应动订阅 | 事件返回 200，plan 从 PRO_GLOBAL **变 FREE**，extraCredits 仍 130（未扣回） | **不通过（R2）** |
| 12 | **场景**：`subscription.paid` 只带 metadata.userId，无 product.id / planType | — | plan 变成 **PRO（Classic）**（每日 10 credits），不是 PRO_GLOBAL | **不通过（R3，需结合真实载荷确认触发概率）** |

### 5.3 逐项回答任务书 10 个问题

| # | 核查问题 | 结论 |
|---|---|---|
| 1 | Creem 是否存在对应产品 | 是：三个产品均 active（见 3.1） |
| 2 | Product ID 是否正确 | 是：三个 ID 与 Vercel 变量、checkout 跳转、webhook 匹配环境变量三处一致 |
| 3 | Vercel 环境变量是否配置 | 是：3 个新变量存在（2026-12-17 更新），另 5 个旧 Creem 变量存在（见第 4 节） |
| 4 | Checkout 是否能正确创建 | 是：6 个类型均 307 到对应 `creem.io/checkout/prod_…`；未登录则跳注册 |
| 5 | Webhook 能否正确验证签名 | 验签实现为标准 HMAC-SHA256 + `timingSafeEqual`；生产对伪造/缺失签名 401；合法签名本地实测通过（生产合法签名需真付或真实 webhook secret，本阶段未在线上发） |
| 6 | 付款成功是否正确增加额度 | Starter：实测 `extraCredits +40`、plan 不变（通过，但存在重复投递重复加的问题 R1）；订阅：plan 变为 PRO_GLOBAL/BUSINESS 后 `每日额度表` 自动给 40/120（通过） |
| 7 | 订阅成功是否正确更新套餐 | 常规事件（带 product.id + planType）通过；缺 product.id / metadata 时会降级成 Classic PRO（R3） |
| 8 | 取消订阅是否正确处理 | `subscription.canceled` / `expired` / `paused` / `unpaid` / `past_due` 均置 FREE；`scheduled_cancel` 保持当前套餐：实测通过 |
| 9 | 退款是否正确处理 | 仅对“订阅退款”正确（置 FREE）；对 Starter/加油包退款错误（会把其他付费套餐打回 FREE 且不扣回 credits，见 R2） |
| 10 | Starter Pack 与 Classic 加油包是否正确区分 | 是：`pack` 事件 +10（月付）/ +20（年付）；`starter` 事件 +40 且不改 plan；两条分支在 `checkout.completed` 上按 metadata.type / 商品 ID 区分，实测 +40 / +10 不串 |

### 5.4 未能在线上完成的部分（明确说明）

- **未在 Creem 测试模式走真实支付**：本地 `.env.local` 只有 `creem_4W5KmA…` 这一把线上模式 key（产品返回 `mode: "prod"`），没有 `creem_test_…` 测试 key；按要求不制造真实收费，因此没有创建真实订单，也没有触发真实订阅/退款事件。上述 webhook 结论来自“生产同款 handler + 合法签名回放 + 隔离数据库”，不是来自 Creem 真实回调。
- **未向生产 webhook 发送合法签名事件**：`CREEM_WEBHOOK_SECRET` 在生产为 sensitive 不可读；即使知道，向生产发合法事件会真实改用户套餐/额度，属于改生产数据，本阶段不做。
- 建议下一阶段（经确认后）：在 Creem 开通测试模式（test API key + 测试商品 + 指向测试部署/staging 的 webhook），用测试卡跑完 6 条真实链路。

---

## 6. 管理员接口与生产安全检查结果

### 6.1 管理员接口鉴权（生产实测，2026-12-17）

| 接口 | 鉴权实现 | 匿名 | 错误密钥 | 正确密钥 |
|---|---|---|---|---|
| `GET /api/admin/stats` | `x-admin-secret` 严格等于 `ADMIN_SECRET`，否则 404 | 404 `{"error":"Not Found"}` | 404 | 200（已用于读取统计） |
| `POST /api/admin/migrate` | 同上 | 404 | 404 | （本阶段未调用，避免任何结构变更） |
| `POST /api/admin/upgrade` | 同上 | 404 | 404（带 `{}` 体） | （本阶段未调用，避免改套餐） |
| `GET/DELETE /api/admin/user` | 同上（DELETE 还需 body `confirm:"DELETE"`） | 404 | 404 | 已用于查询/清理临时验证账号 |
| `GET /api/admin/backup`（本次新增） | 同上 | 404 | 404 | 200（本次导出备份） |

- 代码核对：四个原有接口全部在函数体第一行做 `if (!密钥 || !提交 || 提交 !== 密钥) return 404`，没有任何先执行业务再校验的路径；`/api/admin/upgrade` 只在校验通过后 `await 请求.json()`。
- 管理员身份不依赖登录 cookie：任何已登录普通用户不带正确 `x-admin-secret` 同样 404（鉴权只认环境变量）。管理接口不存在页面入口，也不在 sitemap/robots 链接里。
- 小改进项：`ADMIN_SECRET` 比较用的是普通 `!==`，不是 `timingSafeEqual`；且所有管理员能力（含删除用户、备份导出、改套餐）共用同一把静态密钥，没有 IP 白名单与速率限制（风险 R8，不阻塞使用）。

### 6.2 Global 接口登录与数据隔离（生产实测 + 代码）

| 接口 | 未登录实测 | 归属校验代码 |
|---|---|---|
| `POST /api/global/generate` | 401 `{"error":"Please log in first."}` | 复用 `projectId` 时 `findFirst({ id, userId })`，不是本人的项目视同不存在；新建项目强制写入 `userId` |
| `POST /api/global/regenerate` | 401 | `findFirst({ id: 项目ID, userId: 用户ID })` 否则 404 |
| `POST /api/global/check` | 401 | 同上，找不到项目 404 |
| `PATCH /api/global/assets/[id]` | 401 | `findFirst({ id, userId: 会话.user.id })` 否则 404 |
| `GET /api/global/export` | 401 | `findFirst({ id: 项目ID, userId })` 否则 404 |
| 页面 `/global`、`/global/[id]` | 307 到 `/login?callbackUrl=/global`（proxy.ts + 服务端二次校验） | `/global/[id]` 额外 `findFirst({ id, userId })`，非本人 `notFound()` |
| 旧接口 `POST /api/generate` | 401 `{"error":"Please log in first"}` | 旧逻辑未改 |

- 跨用户访问（A 用 B 的 projectId）在第一阶段本地 E2E 已测返回 404；本次复核代码路径未变。
- 仅 `GET /api/global/generate` 返回 405（该路径只有 POST），属正常。

### 6.3 密钥暴露面

| 检查 | 结果 |
|---|---|
| 前端是否引用服务端变量 | 源码中 `NEXT_PUBLIC_*` 仅 PostHog / Sentry 三项；`use client` 组件里出现的 `process.env` 也只读这三个公开变量 |
| 生产首页 HTML | 未命中 `sk-…`、`creem_…`、`vcp_…`、`postgres://` |
| 首页引用的 8 个前端 JS 包 | 全部下载扫描：未命中 `DEEPSEEK_API_KEY`、`CREEM_API_KEY`、`CREEM_WEBHOOK_SECRET`、`ADMIN_SECRET`、`DATABASE_URL` 及 `sk-…`/`creem_…` 字面量 |
| Vercel 变量可见性 | 所有密钥类均为 `sensitive`（写入后不可回读），API key 仅在服务端 route 里使用；Creem checkout 由服务端创建，浏览器只拿到跳转地址 |
| 历史遗留 | `DEPLOY.md` 那条 DeepSeek key 在公开 GitHub 仓库（见 1.3 与 R5）；`ADMIN_SECRET` 曾出现在本地会话记录中，但未进 Git |

### 6.4 用户产品资料隐私说明

| 项 | 现状 |
|---|---|
| 隐私政策页面 | 存在：`/privacy`，生效/更新日期 2026-10-25；第 2 节列明收集“Content you submit: the product descriptions you enter and the copy the AI generates for you”；第 5 节列明处理方 Creem、Vercel、Neon、DeepSeek，并写明“Your product descriptions are sent to the AI provider solely to generate your copy”；第 6 节：可发邮件 hi@mtboss.cn 删除账号及全部内容，7 天内完成 |
| 条款页 | 存在：`/terms`；Footer 有 Privacy Policy 与 Terms of Service 链接 |
| Global 输入表单旁 | **没有**独立的隐私提示（“你的产品资料将发送给 AI 模型用于生成本次文案”之类）；`/global` 页面与 `GlobalStudio` 组件内均无 privacy 字样 |
| 结论 | “有隐私政策且覆盖”，但写于 Global 上线前，未明确提“四渠道营销内容生成 / 质量检查 / 产品资料保存位置与期限”，且用户在输入资料时看不到提示（风险 R7，建议补充，不阻塞） |

### 6.5 可被滥用的免费 AI 接口

| 接口 | 是否扣额度 | 频控 | 风险评估 |
|---|---|---|---|
| `POST /api/global/generate` | 扣（每渠道 1 credit，先过额度闸） | 无独立频控，但有额度闸（实测用尽后 429） | 低 |
| `POST /api/global/regenerate` | **不扣** | **无任何次数/频率限制**；有登录 + 归属校验 + 渠道字段白名单 + 指令 ≤300 字 | **中**：任何登录用户只要成功生成过 1 个项目（FREE 每日 1 credit 即可建 1 个单渠道项目），之后可无限次调用单字段重写，每次都是一次 DeepSeek 调用 |
| `POST /api/global/check` | **不扣** | **无限制**；每次调用都会新增一条 `GlobalCheck` 记录并调一次 DeepSeek | **中**：同上，可无限刷质检；同时会让 `GlobalCheck` 表无限增长 |
| `POST /api/generate`（旧） | 扣 | 额度闸 | 低 |
| 注册接口 | — | 无验证码/邮箱验证（现状） | 中低：可批量注册拿每日免费额度，叠加 regenerate/check 无限制放大成本 |

粗算：单次 regenerate/check 约 1k tokens ≈ ¥0.006–0.01（第一阶段实测口径），一个账号循环调用 1 万次成本约 ¥60–100，且没有触发任何拦截。建议下一阶段加每用户每日免费 AI 调用上限（例如 regenerate 20 次/天、check 10 次/天）与简单频控（风险 R4）。

---

## 7. 测试账号核查与清理建议

| 项 | 结果 |
|---|---|
| `smoke-global-1797500910042@mtboss.cn` | **当前生产库已不存在**：`GET /api/admin/user?email=smoke-global-1797500910042@mtboss.cn` 返回 404 `{"error":"用户不存在"}` |
| 它是什么 | 确认是开发冒烟测试账号：2026-12-17 第一阶段改造上线后由 `/tmp/prod-smoke.mjs` 临时注册（时间戳 1797500910042 即 2026-12-17 11:08 左右），非真实用户 |
| 原关联数据（删除时的返回） | 删除该账号时事务返回：`User:1`、`GlobalProject:1`、`GlobalAsset:3`、`GlobalCheck:1`、`Generation:1`、`Copy:0`。内容为“中文蓝牙音箱 → Amazon US”的测试生成（含 1 条质检 overall 88、3 条 unsupported 场景的测试记录），无支付、无订阅 |
| 当前是否还有遗留 | 无。生产统计 `用户 6（PRO 1 / FREE 5）、全球项目 0 / 资产 0 / 检查 0、生成 12、文案 305` 与改造前基线一致 |
| 其他疑似测试账号（未动，仅报告） | `smoketest_probe@copyboss.test`（FREE，extra 0）、`nojs-test@copyboss.test`（FREE，extra 0）。两者均为 `.test` 保留域名，显然是早期无 JS / 冒烟探测注册的测试账号；无任何 Global 数据、无付费。**清理建议**：在用户确认后，用现有受控接口 `DELETE /api/admin/user`（需 `confirm:"DELETE"`）一并删除，可让用户总数回到 4 个真实用户（1 PRO + 3 FREE）；本阶段遵守“未经确认不得删除”，未执行 |

---

## 8. 发现的风险（按优先级）

| 编号 | 级别 | 风险 | 证据 | 建议修复 |
|---|---|---|---|---|
| R1 | **高** | Webhook 对“加额度”类事件不幂等：同一条 `checkout.completed`（Starter / 加油包）重复投递会重复 `increment extraCredits`；代码没有记录已处理的 event id，也没有去重表 | 5.2 第 3 步：同一 Starter 事件投递两次，extraCredits 40→80；按此逻辑多次重投/并发重投会放大 | 下一阶段加 `WebhookEvent(id primary key)` 去重表 + 事务内先插入 event id 成功才加额度（需改库结构，须你确认）；或先做最小修复：把已处理 event id 写进 `GlobalCheck` 以外的独立表 |
| R2 | **高** | `refund.created` 不分商品一律把用户置 FREE：PRO_GLOBAL/BUSINESS/PRO 用户若退款的是 Starter Pack 或加油包，订阅仍在却被降为 FREE；且 Starter 退款不扣回赠送的 40 credits | 5.2 第 11/12 步：PRO_GLOBAL 用户退 Starter → plan=FREE，extraCredits 130 不变 | 下一阶段按退款对象的 product.id 分流：订阅商品才动 plan；一次性包退款只扣回对应 credits（且不动 plan）；需加退款去重与人工复核日志 |
| R3 | **中高** | 订阅类事件若缺 `product.id` 且 metadata 无 `planType/type`，`事件转套餐` 回落成 Classic `PRO`（每日 10 credits）——Global Pro 用户续费若缺少这两项会被降额；`subscription.update` 事件也未处理 | 5.2 第 12 步：仅带 userId 的 `subscription.paid` → plan=PRO | 先在 Vercel 日志里抽样确认真实 `subscription.*` 载荷是否恒含 product.id / metadata；若不完全，改用 `lsSubscriptionId` 回查已有用户套餐（例如已是 PRO_GLOBAL/BUSINESS 的不要因 `subscription.paid` 降级）；补 `subscription.update` 处理 |
| R4 | **中** | `regenerate` 与 `check` 不扣额度且无频控，登录用户可无限刷 DeepSeek；注册无邮箱验证，可批量注册 | 6.5 代码与接口实测 | 加每日次数上限 + 按用户/IP 的滑动窗口频控 + 对 `GlobalCheck` 每项目每渠道保留最近 N 条；注册加 Turnstile 或邮箱验证 |
| R5 | **中低** | 公开 GitHub 仓库的 `DEPLOY.md` 第 98 行含历史 DeepSeek key（已 401 失效，但曾经有效且已公开） | 1.3 扫描；该 key 本地复核为 401 | 删除该行（本阶段未改，避免额外变更）；如担心可轮换 DeepSeek key（生产 key 与历史 key 不同则轮换非必须）；是否用 `git filter-repo` 清历史由你决定 |
| R6 | **中低** | 无自动数据库备份：目前只有本次这一份手工快照存在本机 600 文件；Neon 平台自带历史保留窗口未确认 | 2.1 | 下一阶段加定时导出（如 Vercel Cron 每周调用受控导出并把结果放加密对象存储），或升级 Neon 备份策略；同时在另一台设备/加密盘存一份副本 |
| R7 | **低** | 隐私政策更新于 Global 上线前，未提 Global 四渠道生成、质检、产品资料保存与删除范围；`/global` 输入表单无隐私提示 | 6.4 | 更新 `/privacy`（生效日期 + Global 段落）并在 GlobalStudio 输入区加一行 “Your product info is sent to our AI provider only to generate this content. See Privacy Policy.” |
| R8 | **低** | 管理员鉴权：静态单密钥 + 非恒定时间比较 + 无 IP 白名单/频控；同一把密钥可执行删除用户、改套餐、迁移、导出整库 | 6.1 | 管理员操作改 session + 角色；或至少增加 IP 白名单/Cloudflare Access；`timingSafeEqual` 比较；把“只读统计”和“写操作/导出”分成两把密钥 |
| R9 | **低** | 线上未做真实 Creem 测试模式支付验证（只有本地签名回放） | 5.4 | 开 Creem 测试模式 / staging 环境跑真实测试订单 |
| R10 | **提示** | 本次为拿备份在生产新增了 `/api/admin/backup` 接口；生产别名当前指向包含该接口的部署 `dpl_2h32…`；另有一个预览部署 `dpl_DcWgBiJrc7oT51QRjJhnZit48ynZ` 仍在（同代码、受保护） | 第 0 节、Vercel API | 若你不想保留备份接口，可确认后回滚或删除该 route 再部署；预览部署可忽略或由你确认后清理 |
| R11 | **提示** | 仓库名/内容为公开；`app/ext` 等早期改动已在 GitHub。如商业上不希望公开源码，可切私有仓库 | 1.1 | 由你决定：GitHub Settings 改 Private（不影响现有 SSH push） |

---

## 9. 下一阶段建议（等待你确认，不自动执行）

1. **P0 支付修复（必须，建议下一阶段第一件事）**：
   - R1：给 webhook 加事件去重表（新表，需你确认改结构），Starter/加油包按 event id 幂等；上线前先本地回放本次 12 条用例复测。
   - R2：退款按商品分流——订阅商品才改 plan；Starter/加油包退款只扣回对应 `extraCredits`，并记录退款日志。
   - R3：确认 Creem 真实 `subscription.*` 载荷；给 `subscription.paid` 加“已是 PRO_GLOBAL/BUSINESS 不降级”的保护，并处理 `subscription.update`。
2. **P1 安全与成本**：R4 给 regenerate/check 加每日配额与频控；R5 清理 `DEPLOY.md` 密钥行；R8 管理员接口分权/加白名单。
3. **P1 备份常态化**：R6 定时导出 + 异地保存；把 `backups/` 目录加入 `.gitignore` 以外的地方并加密（目前目录在仓库外，但建议显式排除）。
4. **P2 合规与文案**：R7 更新隐私政策与 Global 表单提示；核实两个 `.test` 测试账号是否删除；评估仓库改私有。
5. **支付实测**：开 Creem 测试模式，真实走一遍 Starter（一次性）/ Pro Global / Business 的付款成功、取消、退款，并核对订阅 ID、`lsSubscriptionStatus` 落库与额度上限。

---

## 10. 可复现验证证据（命令清单）

以下命令均在 2026-12-17 实际执行并通过；`$S` 代表 `ADMIN_SECRET`（不写入报告）。

```bash
# 1) Git 状态与备份（本地仓库）
git branch -vv
git status --porcelain=v1 -b
git log --oneline -3
git remote -v
git ls-remote origin refs/heads/main
curl -s https://api.github.com/repos/271811038-bit/copyboss-mvp/commits/main

# 2) 密钥扫描（已跟踪文件）
git grep -n -I -E "(sk-[A-Za-z0-9]{20,}|vcp_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|postgres(ql)?://[^\"' ]*:[^\"' @]{4,}@)" HEAD

# 3) 管理员接口鉴权（匿名/错误密钥应 404）
curl -s -o /dev/null -w "%{http_code}\n" https://mtboss.cn/api/admin/stats
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://mtboss.cn/api/admin/migrate -H "x-admin-secret: wrong"
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://mtboss.cn/api/admin/upgrade -H "x-admin-secret: wrong" -H "Content-Type: application/json" -d '{}'
curl -s -o /dev/null -w "%{http_code}\n" "https://mtboss.cn/api/admin/user?email=smoke-global-1797500910042@mtboss.cn"
curl -s -o /dev/null -w "%{http_code}\n" https://mtboss.cn/api/admin/backup

# 4) Global 接口未登录应 401，页面 307
for p in /api/global/generate /api/global/regenerate /api/global/check /api/global/export?projectId=x\&format=txt; do
  curl -s -o /dev/null -w "$p -> %{http_code}\n" -X POST "https://mtboss.cn$p" -H "Content-Type: application/json" -d '{}'
done
curl -s -o /dev/null -w "/global -> %{http_code}\n" https://mtboss.cn/global

# 5) 生产结账：未登录应 307 到 /register；登录态测试见报告 5.1.2
for t in starter globalpro business pro year pack; do
  curl -s -o /dev/null -w "$t -> %{http_code} %{redirect_url}\n" "https://mtboss.cn/api/checkout/creem?type=$t"
done

# 6) 生产 webhook 伪造签名应 401
curl -s -w "\nhttp=%{http_code}\n" -X POST https://mtboss.cn/api/webhooks/creem \
  -H "Content-Type: application/json" -H "creem-signature: deadbeef" \
  -d '{"eventType":"subscription.paid","object":{"metadata":{"userId":"x","type":"business"}}}'

# 7) 生产数据库备份下载与校验（$S = ADMIN_SECRET）
curl -sS -m 400 --compressed -o backups/copyboss-prod-20261217-1937.json \
  https://mtboss.cn/api/admin/backup -H "x-admin-secret: $S"
shasum -a 256 backups/copyboss-prod-20261217-1937.json
# 期望 d0c2407986c089bfc65707231897a9d31e165db6ea088ad7dd6f8481847d1e06
node scripts/restore-backup.mjs backups/copyboss-prod-20261217-1937.json
# 期望：✓ 备份文件校验通过；表行数 user=6, copy=305, generation=12

# 8) 恢复演练（临时 SQLite，不接触生产）
npx prisma generate --schema=prisma/schema.sqlite.prisma
npx prisma db push --schema=prisma/schema.sqlite.prisma --skip-generate
DATABASE_URL="file:/tmp/restore-test.db" node scripts/restore-backup.mjs backups/copyboss-prod-20261217-1937.json --apply
# 期望：恢复完成 {user:6, copy:305, generation:12, globalProject:0, globalAsset:0, globalCheck:0}

# 9) 生产统计基线
curl -s https://mtboss.cn/api/admin/stats -H "x-admin-secret: $S"
# 期望：用户总数 6（PRO 1 / FREE 5）、全球项目 0、资产 0、检查 0、生成 12、文案 305

# 10) Creem 商品与 webhook 配置（$K = CREEM_API_KEY）
curl -s https://api.creem.io/v1/products/prod_6SEQ9gR3W6BFLkbkloxmeU -H "x-api-key: $K"
curl -s https://api.creem.io/v1/products/prod_52zNvKxIdSSFHo8jLb2bN5 -H "x-api-key: $K"
curl -s https://api.creem.io/v1/products/prod_3PZLZ55PSubY6q4nAXyjDA -H "x-api-key: $K"
curl -s https://api.creem.io/v1/webhooks -H "x-api-key: $K"
```

Webhook 本地回放（5.2 表格 12 条）用一个 Node 脚本完成：对每个事件体 `createHmac("sha256", "whtestsecret").update(body).digest("hex")` 作为 `creem-signature` POST 到 `http://localhost:3200/api/webhooks/creem`，再用 `GET /api/admin/user?email=…`（本地 `ADMIN_SECRET=whadmin`）读取 `plan` 与 `extraCredits`；测试库是 `prisma/dev.db` 的临时副本，未接触生产。

---

## 11. 待你确认的事项

1. 是否保留生产上的 `/api/admin/backup` 只读备份接口（保留便于以后随时导出；不保留我可移除后重新部署）。
2. 是否批准下一阶段修复 R1/R2/R3（其中去重表需要新增一张数据库表，需要你点头改结构）。
3. 是否删除两个疑似测试账号 `smoketest_probe@copyboss.test`、`nojs-test@copyboss.test`（当前 6 用户中 2 个是 `.test` 域名）。
4. 是否现在就把 `DEPLOY.md` 第 98 行的历史 key 删除并推送（是否需要清洗 Git 历史）。
5. 是否安排 Creem 测试模式做一次真实测试订单（需要你提供测试 key 或在 Creem 后台开启 Test Mode）。
6. 备份文件当前只在本机（`backups/`，权限 600）；是否需要我给出加密后异地副本的方案。
