# CopyBoss Global 第一阶段技术审计报告

- 审计日期：2026-12-17
- 审计对象：mtboss.cn（本地仓库 `copyboss/`，commit `73a17b6` + 未提交改动）
- 审计方式：**只读**代码审查 + 生产只读探测（`/api/admin/stats`、`/api/trial`、`/api/ext/generate` 实际调用）。未修改生产环境、未重建项目、未写入生产数据库。
- 实测限制说明：本地 `.env.local` 的 `DEEPSEEK_API_KEY` 已失效（实测 401），故多语言实测走**生产 trial 接口**（走同一份 `lib/ai.ts` 提示词与 DeepSeek）。生产 trial 按 IP 限 3 次/天，测完 3 次（英/中/泰）后第 4、5 次被 429 拦，马来语/印尼语改用扩展接口验证。

---

## 审计结论（先看这 6 条）

1. **技术底座健康、结构清楚**：Next.js 全栈（App Router + Server Actions + Route Handlers）+ Prisma/PostgreSQL 三张表 + DeepSeek 单点适配器 + NextAuth + Creem + 统一额度系统。规模小、耦合低、好改。
2. **和 Global 目标之间的核心缺口不是"模型不行"，而是"输入太浅、场景太窄"**：产品资料只有一个 500 字符的 textarea；平台只有 5 个社媒，没有 Amazon / Shopify；没有质检；人工服务页只是 mailto 表单。
3. **已有 60% 可复用资产**：Chrome 扩展里那份 Amazon/Etsy listing 改写 prompt（title / bullets / description 三档、带硬规则）可以直接升级为网页版 Amazon 生成器；`/service` 页面和三档套餐可升级为真实下单；`brandVoice`、`credits`、收藏/复制/导出、历史页、SEO 落地页模板全部可复用。**不要重复开发**。
4. **三个必须先处理的隐患**：
   - 无测试/预发环境：本地 DeepSeek key 失效，改 AI 相关代码只能直接上线试错；
   - 代码备份不完整：`app/ext/`、`public/downloads/`、`public/media/ext/`、`app/sitemap.ts` 的改动**还没 commit**，且 git push 当前不可用 → 新版 /ext 页不在 GitHub 备份里；
   - 多语言 `auto` 模式行为与提示词/FAQ 不一致（实测中文、泰语输入 `auto` 都输出英文），不能把 `auto` 当翻译器依赖。
5. **多语言实测**：中文/泰语输入 → 英文输出**实测通过**（IPX7/20h/180g/TF/AUX 等参数全部保留、未发现虚构卖点、英文表达自然）；马来语/印尼语在扩展接口上语言识别正确、规格保留，主生成链路补测需等限流重置。
6. **改造成本估算**：9 项改造合计约 **28–45 人日**（一人全职 6–9 周；AI 辅助兼职按比例）。建议分 4 期做，第一期 5–7 人日就能跑通"欧美市场 → 多语言产品资料 → Amazon 生成"的最小商业闭环。

---

## 一、技术架构检查

### 1. 前端技术

| 项 | 现状 |
|---|---|
| 框架 | **Next.js 16.3.5（App Router）**，React 19.2.8，TypeScript 5 |
| 样式 | Tailwind CSS v4（PostCSS 插件），无 UI 组件库，全手写组件（`components/` 10 个） |
| 渲染模式 | 服务端组件为主（`app/generate/page.tsx` 直接查库）；交互用客户端组件（`GenerateForm.tsx`、`CopyCard.tsx`、`TrialBox.tsx` 等） |
| 表单 | **Server Actions**（`app/generate/actions.ts`，`"use server"`）+ 原生 checkbox/select 的渐进增强——专门兼容 iOS 微信 WebView 无 JS 的情况 |
| 埋点/监控 | PostHog（`posthog-js` + 服务端 capture）、Sentry（client/server/edge 三处配置）、`@vercel/analytics` |

### 2. 后端技术

- 同一 Next.js 应用里的 **Route Handlers**（`app/api/**/route.ts`，共 14 个路由文件）+ **Server Actions**；部署到 Vercel 后就是 Serverless Functions。
- 现有接口一览：
  - 生成：`POST /api/generate`（登录）、`POST /api/trial`（免登录试用，3/IP/天 + 全站 300/天）、`POST /api/ext/generate`（Chrome 扩展 listing 改写，CORS `*`，3/IP/天 + 全站 400/天）
  - 文案管理：`PUT/DELETE /api/copies/[id]`、`POST /api/copies/[id]/favorite`
  - 认证：`/api/auth/[...nextauth]`、注册在 `app/register/actions.ts`
  - 支付：`GET /api/checkout/creem`、`POST /api/webhooks/creem`、`GET /api/portal/creem`
  - 管理：`/api/admin/stats`（只读统计）、`/api/admin/upgrade`（手动升降级）、`/api/admin/migrate`（白名单 SQL 迁移），全部用 `x-admin-secret` 头校验
  - 其他：`/api/diag`（前端错误收集）、`/api/sentry-test`

### 3. 数据库

- **Prisma 5.22**，两份 schema 并行维护：`prisma/schema.prisma`（PostgreSQL，生产）与 `prisma/schema.sqlite.prisma`（SQLite，本地 `prisma/dev.db`）。
- 生产库为 PostgreSQL（`DATABASE_URL` 由 Vercel 环境变量注入，本地不可见）；本地 `.env.local` 指向 `file:./dev.db`。
- **三张表**：`User`、`Copy`、`Generation`（详见第五节"数据库结构"）。
- 迁移：`prisma/migrations/` 两个迁移 + 运行期 `/api/admin/migrate`（只允许白名单里的 `ALTER TABLE ... IF NOT EXISTS`，因本地拿不到生产连接串）。
- 生产只读数据快照：**用户 6 / PRO 1 / 生成过的用户 3 / 文案 305 / 生成 12 次**。

### 4. AI 模型与 API

- **唯一适配器 `lib/ai.ts`**：调用 **DeepSeek `deepseek-chat`**（`https://api.deepseek.com/chat/completions`），温度 1.0（社媒文案）/ 0.9（listing 改写），非流式。
- 两套提示词：
  1. **社媒文案**：`岗位说明书`（system）+ `拼任务单`（user）。内置 `平台规矩`（Instagram / TikTok / LinkedIn / X / YouTube）与 `风格规矩`（Friendly / Professional / Witty / Story）；要求严格输出 JSON 字符串数组，`解析JSON数组()` 有多级容错（剥代码块、抠数组、宽松转义、按 `---` 兜底拆）。
  2. **Listing 改写**（扩展专用）：`listing岗位说明书` — Amazon/Etsy 标题（前置关键词、≤200/≤140 字符）、5 条五点（CAPS 卖点开头）、描述（120–180 词），硬规则「不得编造原文没有的参数」。> 这份 prompt 就是未来网页版 Amazon 生成器的现成资产。
- 无多模型兜底、无流式输出；没配 key 时降级为 `mock` 文案。
- **输出语言**：下拉 6 个（English / Spanish / Portuguese / German / French / Japanese）+ Auto；`Auto` = 提示词里要求"跟随产品资料语言（有歧义用英文）"。

### 5. 用户登录系统

- **NextAuth v5（Auth.js 5.0 beta）** + **Credentials**（邮箱 + 密码），`bcryptjs` 哈希（cost 10），**JWT session**（cookie 加密，不存服务端），自定义登录页 `/login`。
- 注册：自定义 Server Action（`app/register/actions.ts`）写 `User` 后用 `signIn("credentials")` 自动登录。**无邮箱验证、无找回密码、无 OAuth/微信登录**。
- 路由保护：`proxy.ts` 只拦 `/generate`、`/history` 跳登录；所有 API 内部各自 `auth()` 校验。`User` 无 role 字段（管理员靠 `ADMIN_SECRET` header）。

### 6. 支付系统

- **Creem**（Merchant of Record，支持中国开发者）。
- 下单：`/api/checkout/creem?type=pro|year|pack` → 服务端用 `CREEM_API_KEY` 创建 checkout，带 `metadata.userId / type / planType`、预填邮箱、`success_url=/generate?paid=...`。
- 回调：`POST /api/webhooks/creem` — **HMAC-SHA256 验签**（`creem-signature` 头，`timingSafeEqual`）；`subscription.paid/active/trialing/scheduled_cancel` → PRO 或 PRO_YEARLY；`canceled/expired/paused/unpaid/past_due/refund` → FREE；`checkout.completed` 且带 pack 元数据 → `extraCredits += 10 或 20`。
- 订阅管理：`/api/portal/creem` 跳 Creem 客户门户；人工补单兜底：`POST /api/admin/upgrade`。
- 产品 ID 全部走环境变量：`CREEM_PRODUCT_ID`、`CREEM_YEARLY_PRODUCT_ID`、`CREEM_PACK_PRODUCT_ID`、`CREEM_PACK20_PRODUCT_ID`。

### 7. 额度与订阅系统

- 全部在 `lib/limits.ts`（唯一改额度的地方）：
  - 日额度：**FREE 1 / PRO 10 / PRO_YEARLY 15 credits/天**（UTC 0 点重置）
  - **1 credit = 1 平台 × 1 风格 = 3 条文案**；一次勾选 N 平台 × M 风格 = N×M credits
  - 日额度用尽后扣 **`User.extraCredits` 加油包**（$1/10 次或 $1/20 次，不随日重置），`结算加油包()` 按"新增超出部分"增量扣
  - 今日已用 = 当日 `Generation.creditCount` 求和；`查额度()` 统一给前端展示
  - 生成成功才计费（失败组合不计费）；收藏/删除/复制/查看历史不计费
  - `brandVoice`（≤2000 字）在每次生成时注入 `拼任务单`
- 试用/扩展另有两套**内存 Map** 限流（每 IP 3 次/天 + 全站日上限），不落库、实例重启即清零。

### 8. 部署位置

- **Vercel**：项目 `copyboss-mvp`（project `prj_BGO0sgP9OrfuDYIgITVI9kws20Mq`，team `team_0SAYOxP3BPEF5SKG8z9tDdu8`），绑定域名 **mtboss.cn**。
- 部署方式：**本地 CLI 上传**（`vercel --prod --yes`，用环境变量传 token/org/project），不是 GitHub 自动部署（git push 当前不可用）。
- 环境变量（生产）：`DATABASE_URL`、`AUTH_SECRET`、`CREEM_*`（5 个）、`DEEPSEEK_API_KEY`、`ADMIN_SECRET`、`NEXT_PUBLIC_POSTHOG_*`、`NEXT_PUBLIC_SENTRY_DSN` 等。

### 9. 测试环境与代码备份

| 项目 | 现状 | 风险 |
|---|---|---|
| 本地开发环境 | 有：`npm run dev` + SQLite `prisma/dev.db`；但 **`.env.local` 的 DeepSeek key 已失效（实测 401）** | 本地无法真实跑 AI，等于「改了只能上生产看效果」 |
| 预发/测试环境 | **无**（没有 staging 分支/独立 Vercel 项目） | 同上 |
| 自动化测试 / CI | **无**：无 `.github/`、无 `*.test.*`、无 lint/test 流水线 | 改错无拦网 |
| 代码仓库 | GitHub `271811038-bit/copyboss-mvp`，最后 commit `73a17b6`（2026-11-14）；**但 `app/ext/`、`public/downloads/`、`public/media/ext/`、`app/sitemap.ts` 改动尚未提交**；git push 不可用（无凭据 + SSL 超时） | **扩展下载页、扩展 zip、商店截图不在任何备份里**——本地硬盘一坏就没了 |
| 数据库备份 | 未见自动备份配置证据；迁移靠 `/api/admin/migrate` 手写白名单 SQL | 大改表前无快照回滚路径 |

---

## 二、多语言能力检查（实测）

### 2.1 测试方法

- 测试对象：生产环境 `https://mtboss.cn/api/trial`（免登录，内部调用 `lib/ai.ts` 的 `生成文案`，`语言:"auto"`，Instagram × friendly × 3 条）。这是同一份生产提示词、同一个 DeepSeek。
- 每条输入都带 5 个硬参数（IPX7 防水 / 20 小时续航 / 180g / TF 卡 + AUX 输入 / $39.99）用于检查「参数丢失」和「虚构卖点」。
- 因 trial 每 IP 每天限 3 次，只跑完 **中文、泰语、英文** 三条主链路；马来语、印尼语改用生产 `POST /api/ext/generate`（Chrome 扩展 listing 改写，同模型）验证语言识别与改写质量。

### 2.2 实测结果表

| # | 输入语言 | 测试通道 | 输出语言 | 参数保留（5 项） | 虚构卖点 | 营销表达 | 结论 |
|---|---|---|---|---|---|---|---|
| 1 | 中文 | `/api/trial`（auto） | **英文** | 全部保留（IPX7/20h/180g/TF/AUX 均出现） | 未见 | 自然，hook 式开头 + emoji + 分段 | ⚠️ auto 未按"跟随输入语言"走，输出英文 |
| 2 | 泰语 | `/api/trial`（auto） | **英文** | 全部保留 | 未见 | 自然，无明显翻译腔 | ⚠️ 同上 |
| 3 | 马来语 | `/api/ext/generate`（listing 改写） | 马来语（保持原语言） | 全部保留（IPX7/20j/180g/TF/AUX） | 未见 | 表达通顺 | 语言识别 ✅；"主链路→英文"因限流未测到，待补测 |
| 4 | 印尼语 | `/api/ext/generate`（listing 改写） | 印尼语（保持原语言） | 全部保留 | 未见 | 表达通顺 | 同上 |
| 5 | 英文 | `/api/trial`（auto） | 英文 | 全部保留 | 未见 | 自然 | ✅ |

> 样本量说明：主链路每语言只测了 1 次请求（每次返回 3 条文案）。结论是"合格但不稳定"——DeepSeek 温度 1.0，输出不可复现，所以需要后续的「AI 营销质量检查」模块做自动兜底。

### 2.3 发现的问题（按严重度）

| # | 问题 | 证据 | 影响 |
|---|---|---|---|
| M1 | **`auto` 语言识别与提示词/FAQ 不一致**：`岗位说明书`第 4 条要求"非英语描述就跟随原语言"，`拼任务单`的 auto 也写"same language as product info"，但实测中文、泰语输入都输出英文 | 实测 + `lib/ai.ts` 两处规则互相打架 | 对"非英语→英文"恰好是我们想要的结果，但不可靠；若用户想保留母语输出会失败。**不能把 auto 当翻译器承诺** |
| M2 | 输出语言下拉**只有 6 种**（English/Spanish/Portuguese/German/French/Japanese），没有泰语/马来语/印尼语 | `GenerateForm.tsx` select | 不影响"输出英文"；但要做本地化多语输出需扩展，且缺"目标市场"概念 |
| M3 | `/api/trial` 把风格写死为小写 `"friendly"`，而 `风格规矩` 的 key 是 `Friendly` → 命中 fallback「Natural and authentic.」 | `app/api/trial/route.ts` | 试用接口的语气指令实际没生效（小 bug） |
| M4 | `/api/trial` 写死 `语言:"auto"` | 同上 | 落地页免登录体验无法测试/选择"英文输出"，多语言验证只能到主生成接口 |
| M5 | 产品资料上限 **500 字符**（前端 `maxLength` + 服务端 `slice(0,500)`）；`Generation.product` 只存前 **200** 字 | `actions.ts` | 泰语/印尼语字符膨胀，500 字符装不下完整资料；日志丢掉后半段，以后做多语言资料分析没有原始数据 |
| M6 | 主生成接口/Server Action **未对平台、风格做白名单校验**（`/api/generate` 直接信任 JSON 数组） | `app/api/generate/route.ts` | 外部可传任意字符串进 prompt；上新平台（Amazon/Shopify）前必须加白名单 |
| M7 | 翻译准确度、营销自然度**未发现明显问题**，但「虚构卖点」只靠 system prompt 约束 | 实测中文/泰语样本 | 一次样本不能证明稳定，建议上线「质检模块 + 禁词/承诺词扫描」 |

---

## 三、现有产品功能检查

| 功能 | 状态 | 实现位置 | 说明 |
|---|---|---|---|
| Instagram 内容生成 | ✅ | `lib/ai.ts` `平台规矩.Instagram` | 100–220 词、hook、emoji、8–12 个 hashtag |
| TikTok 脚本生成 | ✅ | `平台规矩.TikTok` | 60–140 词口播视频脚本（0–3 秒 hook、3–5 个 tag） |
| LinkedIn 内容生成 | ✅ | `平台规矩.LinkedIn` | 120–250 词、专业但有人味、结尾提问 |
| X 内容生成 | ✅ | `平台规矩.X` | ≤280 字符、一个观点、最多 2 个 tag |
| YouTube 内容生成 | ✅ | `平台规矩.YouTube` | 120–250 词视频脚本 + 2–3 个 tag（注意：是脚本，不是 description） |
| 品牌声音记忆 | ✅ | `User.brandVoice` + `GenerateForm` 折叠面板 + `保存品牌声音Action` | ≤2000 字，保存后每次生成自动注入 prompt；不计额度 |
| 历史记录 | ✅ | `app/history/page.tsx` + `components/CopyCard.tsx` | 分平台筛选、收藏筛选、分页、复制、编辑、删除、收藏 |
| 复制及导出 | ✅ | `GenerateForm.tsx`（单条复制 / Copy all / Export .txt）、`CopyCard.tsx` | 纯前端，不耗额度 |
| 用户额度 | ✅ | `lib/limits.ts` + `查额度` | 日额度 + 加油包 + UTC 重置 + 实时显示剩余 |
| 免费及付费套餐 | ✅ | `app/pricing/page.tsx` + Creem | FREE / PRO $9.99/月 / PRO_YEARLY $99/年（15 credits/天）；加油包 $1/10 或 $1/20；订阅门户 |
| 免登录试用 | ✅ | `components/TrialBox.tsx` + `/api/trial` | 5 个 SEO 落地页上的试用框，3/IP/天 |
| Chrome 扩展 listing 改写 | ✅ | `../chrome-extension/` + `/api/ext/generate` + `/ext` 页 | Amazon/Etsy 标题/五点/描述三档；3/IP/天；商店审核中 |
| 人工文案服务页 | ✅（初级） | `app/service/page.tsx` + `components/ServiceInquiry.tsx` | 3 档套餐（99/399/1200 元）+ **mailto** 询单，无数据库、无支付、无订单状态 |
| 管理接口 | ✅（仅 API） | `/api/admin/stats`、`/api/admin/upgrade`、`/api/admin/migrate` | 只有 JSON 接口，**无后台页面**；`stats` 统计 PRO 时漏掉 `PRO_YEARLY`（小 bug） |
| 监控/埋点 | ✅ | PostHog + Sentry | 前端事件 + 服务端抓错 |

---

## 四、商业改造可行性（9 项，逐项到文件）

> 原则：**复用优先**。凡是已有模块能承载的（listing prompt、brandVoice、credits、CopyCard、service 页、SeoLanding），都不新建。

| # | 功能 | 要改的代码（文件级） | 复用 | 难度 |
|---|---|---|---|---|
| 1 | **多语言产品资料输入** | `app/generate/GenerateForm.tsx`（textarea 500→2000+，或改结构化表单：品名/类目/卖点/规格/价格/受众/原文语言）；`actions.ts`（限长、解析字段）；`lib/ai.ts` `拼任务单`（把结构化 brief 拼进 prompt）；`prisma/*.prisma` 新增 `ProductBrief` 表或 `Generation` 加 `briefJson` | 现有 `product` 字段与 Server Action 渐进增强机制；brandVoice 注入方式 | **M**（3–5 人日） |
| 2 | **欧美目标市场选择** | `GenerateForm.tsx` 加 `market` 下拉（US/UK/DE/FR/CA/AU…）；`actions.ts` + `/api/generate` 接收并传给 `生成文案`；`lib/ai.ts` `拼任务单` 加 "Target market: … use local spelling/currency/units/cultural references"；`Generation`/`Copy` 加 `market` 列便于统计 | 复用 language 参数链路（完全同构） | **S**（1–2 人日） |
| 3 | **Amazon 产品内容生成** | `lib/ai.ts` 新增 `生成Listing`（复用扩展的 `listing岗位说明书` 与 `优化Listing`，输出结构化 JSON：3 标题 / 5 五点 / 描述 / 后台关键词）；`prisma`：`Copy` 加 `kind`/`meta` 或新建 `ListingCopy`；新页面/新 Tab（`app/listing/` 或 `generate` 内切换）；`/api/generate` 或新 `/api/listing`；`lib/limits.ts` 定义计价 | **扩展里的 listing prompt 已是半成品**；`CopyCard` 渲染、历史页、额度系统 | **M–H**（5–8 人日） |
| 4 | **Shopify 产品内容生成** | `lib/ai.ts` 新增 `Shopify岗位说明书`（商品标题、HTML 描述、SEO meta title/description、collection 描述）；与 Amazon 共用 UI 外壳与输出模型 | 与 #3 共用页面、模型、额度、历史 | **M**（3–5 人日，含在 #3 框架内边际 2–3） |
| 5 | **TikTok 营销脚本** | `lib/ai.ts`：把 `平台规矩.TikTok` 升级/新增为结构化脚本（0–3 秒 hook、分镜/画面、口播、屏显文字、CTA、hashtag、拍摄提示） | 现有 TikTok 模块、输出解析器 | **S–M**（2–4 人日） |
| 6 | **Instagram 营销内容** | 已有；补 `market`+`language` 指令，可选加 carousel/Reels 角度 | 基本不动 | **S**（0.5–1 人日） |
| 7 | **AI 营销质量检查** | `lib/ai.ts` 新增 `质检文案`（输入：平台+市场+文案 → 输出 JSON：总分、hook/清晰度/卖点/合规/CTA 分项、问题列表、改写建议）；新 `/api/quality-check`；新 `QualityCheck` 表（或存 `Copy.meta`）；`CopyCard`/结果区加「Check quality」按钮与报告卡 | 复用 `生成文案` 的 JSON 解析器与 auth；新增「先质检后发布」的信任环节 | **M**（3–5 人日） |
| 8 | **人工营销服务订单入口** | `app/service/page.tsx`（三档套餐保留）；`components/ServiceInquiry.tsx` 从 mailto 改为提交到新 `POST /api/service-orders`；新 `ServiceOrder` 表；如需在线收款：Creem 一次性产品 + webhook 按 `metadata.type="service"` 分流；通知（邮件/企业微信） | 已有 `/service` 文案、套餐、PostHog 事件；admin secret 模式 | **M–H**（4–6 人日） |
| 9 | **管理员客户交付后台** | 新 `/admin` 页面组（`app/admin/orders/`、`orders/[id]`）：登录态 + 管理员校验（`User.role` 或 `ADMIN_EMAILS`）；订单列表/详情/状态流转（new→paid→in_progress→delivered）；交付物上传（Vercel Blob）或链接；备注；对应 `/api/admin/orders*` | 复用现有 `ADMIN_SECRET` 思路（页面需改成 session+role）；订单表来自 #8 | **M–H**（5–8 人日） |

---

## 五、最终输出

### 5.1 当前技术架构图

```mermaid
flowchart TB
  subgraph Client["客户端"]
    WEB["浏览器<br/>Next.js App Router 页面<br/>SSR + Client Components"]
    EXT["Chrome 扩展 MV3<br/>content.js / popup / background"]
  end

  subgraph Vercel["Vercel Serverless（Next.js 16）"]
    SA["Server Actions<br/>app/generate/actions.ts"]
    API["Route Handlers<br/>/api/generate · /api/trial · /api/ext/generate<br/>/api/copies · /api/checkout · /api/webhooks/creem<br/>/api/admin/*"]
    AUTH["NextAuth v5<br/>Credentials + JWT"]
    LIM["lib/limits.ts<br/>credits / 加油包 / 重置"]
    AI["lib/ai.ts（唯一 AI 适配器）<br/>岗位说明书 + 平台/风格规矩<br/>listing岗位说明书"]
  end

  DB[("PostgreSQL（Prisma 5）<br/>User / Copy / Generation")]
  DS["DeepSeek API<br/>deepseek-chat"]
  CREEM["Creem（MoR）<br/>Checkout · Webhook · Portal"]
  OBS["PostHog / Sentry / Vercel Analytics"]

  WEB --> SA
  WEB --> API
  EXT -->|CORS| API
  SA --> AUTH
  SA --> LIM
  API --> AUTH
  API --> LIM
  LIM --> DB
  SA --> DB
  API --> DB
  SA --> AI
  API --> AI
  AI --> DS
  WEB -->|/api/checkout/creem| CREEM
  CREEM -->|webhook HMAC| API
  WEB --> OBS
```

**数据流（一次付费用户生成）**：浏览器表单 → Server Action `生成文案Action` → `auth()` 校验 → `查额度()`（`Generation.creditCount` 今日求和 + `extraCredits`）→ 并发 4 个「平台×风格」任务 → `生成文案()` 调 DeepSeek → 解析 JSON 数组 → `Copy.createMany` + `Generation.create` → `结算加油包()` → 返回最新额度 + 文案卡片。

### 5.2 现有功能清单

见第三节（14 项：5 个平台生成、品牌声音、历史、复制导出、额度、套餐、试用、扩展、服务页、管理 API、监控）。

### 5.3 多语言实际测试结果

见第二节表格。一句话总结：**非英语输入 → 英文输出可用（中文、泰语实测通过，参数 5/5 保留、无虚构卖点）；马来语/印尼语在扩展接口上语言识别正确；`auto` 的语言跟随不可靠，建议前端显式选择 English 并用「目标市场」驱动文案语言。**

### 5.4 数据库结构及需要新增的字段

**现状（生产 PostgreSQL）**

```
User
  id cuid PK · email unique · name? · hashedPassword · createdAt
  plan "FREE"|"PRO"|"PRO_YEARLY" · lsCustomerId? · lsSubscriptionId? unique
  lsSubscriptionStatus? · extraCredits Int default 0 · brandVoice? Text

Copy
  id cuid PK · userId FK→User(删除级联) · platform · style · content Text
  isFavorite Bool default false · createdAt    @@index([userId, createdAt])

Generation
  id cuid PK · userId FK→User · platforms(JSON 字符串) · styles(JSON 字符串)
  product Text(实际只存前200字) · copyCount Int · creditCount Int default 1 · createdAt
                                                @@index([userId, createdAt])
```

**建议新增（全部可空/带默认值，不改老数据）**

| 表 | 新增字段 | 用途 |
|---|---|---|
| User | `role String @default("USER")`（或 `isAdmin Boolean @default(false)`） | 管理后台鉴权 |
| User | `targetMarket String?`（可选，记住上次市场） | 体验优化 |
| Generation | `language String?`、`market String?`、`kind String @default("social")`、`briefId String?` | 记录本次语言/市场/内容类型（social/listing/shopify），可按市场统计 |
| Copy | `language String?`、`market String?`、`kind String @default("social")`、`meta Json?`（listings 存标题/五点/关键词结构化结果） | 历史页按语言/市场筛选；结构化 listing 渲染 |
| **ProductBrief（新表）** | `id, userId, name, category, sourceLang, targetMarket, features Json, specs Json, price, audience, briefText Text, createdAt, updatedAt` | 多语言产品资料的持久化与复用（替代 500 字 textarea） |
| **QualityCheck（新表）** | `id, userId, targetType(social|listing), targetId, score Int, dimensions Json, issues Json, suggestions Json, createdAt` | AI 营销质检结果留痕 |
| **ServiceOrder（新表）** | `id, userId?, contactName, contactEmail, contactWechat?, package, targetMarket?, productInfo Text, briefJson?, status String default "new", amountCents Int?, currency?, paymentRef?, deliverableUrl?, adminNote?, createdAt, updatedAt, deliveredAt?` | 人工营销服务订单 + 客户交付后台 |

> 注意：项目同时维护 `schema.prisma`（PG）与 `schema.sqlite.prisma`（SQLite），**两份都要改**；生产变更沿用 `/api/admin/migrate` 白名单（新增 `CREATE TABLE IF NOT EXISTS ...`、`ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...`），SQLite 的 `Json` 用 `String` 存 JSON 文本。

### 5.5 需要修改的页面

| 类型 | 页面 / 文件 |
|---|---|
| 改 | `app/generate/page.tsx`、`GenerateForm.tsx`（市场下拉、产品资料结构化、内容类型/平台 Tab、质检按钮）、`actions.ts`、`types.ts` |
| 改 | `app/history/page.tsx`、`components/CopyCard.tsx`（按 kind 渲染 listing 结构化结果、筛选 market/language） |
| 改 | `app/api/generate/route.ts`（加 `market/brief/kind` 参数 + **平台/风格白名单**）、`app/api/trial/route.ts`（修风格大小写、支持指定语言/市场） |
| 改 | `app/pricing/page.tsx`（若新增功能/计价变化需同步文案）、`app/page.tsx`（首页卖点与 FAQ）、`components/Nav.tsx`（入口）、`app/ext/page.tsx`（指向网页版 Amazon 工具） |
| 改 | `app/service/page.tsx`、`components/ServiceInquiry.tsx`（mailto → 真实下单） |
| 改 | `lib/ai.ts`（新提示词模块）、`lib/limits.ts`（新功能计价规则）、`prisma/schema.prisma`、`prisma/schema.sqlite.prisma` |
| 新 | `app/listing/page.tsx`（Amazon/Shopify 生成器，或作为 `/generate` 内 Tab）、`app/admin/`（订单列表/详情）、`app/api/quality-check/route.ts`、`app/api/service-orders/route.ts`、`app/api/admin/orders/*` |
| 新 | 2 个 SEO 落地页：`/amazon-listing-generator`、`/shopify-product-description-generator`（用 `components/SeoLanding.tsx` 模板） |

### 5.6 需要新增的 AI 提示词模块

| 模块 | 输入 → 输出 | 说明 |
|---|---|---|
| ① 产品资料规范化 | 任意语言 brief → 规范英文 brief + 原文关键信息保真表 | 先"读懂再写"，解决多语言输入理解不稳定；也可直接做语言检测 |
| ② 目标市场本地化指令 | market=US/UK/DE/FR… → 拼进 `拼任务单` 的一段规则 | 拼写（color/colour）、货币、尺码/单位、文化禁忌、合规提示 |
| ③ Amazon listing 生成 | 产品资料 → JSON：`titles[3], bullets[5], description, searchTerms` | **改造现有 `listing岗位说明书`**：补关键词前置、字符上限校验、后台 search terms（≤250 字节） |
| ④ Shopify 产品页生成 | 产品资料 → JSON：`title, descriptionHtml, metaTitle, metaDescription, collectionCopy` | 新建 |
| ⑤ TikTok 营销脚本 | 产品资料 → JSON：`hook(0-3s), scenes[{visual, voiceover, onScreenText}], cta, hashtags` | 升级现有 TikTok 规则为结构化脚本 |
| ⑥ Instagram 营销内容 | 已有 caption 规则 + market/language 指令 | 小改 |
| ⑦ 营销质量检查 | 平台+市场+文案 → JSON：`{score, dimensions:{hook, clarity, benefit, compliance, cta}, issues[], suggestions[]}` | 新建；作为"发布前体检"，也是人工服务的卖点 |
| ⑧ 人工服务交付助手（P3） | 订单 brief → 初稿 + 中文逐条说明 | 给后台提效，可选 |

### 5.7 开发难度和成本估算

| 模块 | 难度 | 人日 |
|---|---|---|
| P0 地基（staging + 本地 key + 备份提交 + 白名单 + 两个小 bug） | S | 2–3 |
| 欧美目标市场选择 | S | 1–2 |
| 多语言产品资料输入（含 ProductBrief） | M | 3–5 |
| Amazon 产品内容生成（复用扩展 prompt） | M–H | 5–8 |
| Shopify 产品内容生成 | M | 3–5 |
| TikTok 营销脚本升级 | S–M | 2–4 |
| Instagram 营销内容增强 | S | 0.5–1 |
| AI 营销质量检查 | M | 3–5 |
| 人工营销服务订单入口 | M–H | 4–6 |
| 管理员客户交付后台 | M–H | 5–8 |
| **合计** | | **约 29–47 人日** |

- 折算：一人全职 **6–9 周**；AI 辅助兼职（每周 10–15 小时）约 **2–3 个月**。
- 外包参考价（国内 Next.js 兼职/工作室）：800–1,500 元/人日 → **约 2.3 万–7 万元**（如果只做 P1 最小闭环：约 9–15 人日，**7 千–2.2 万元**）。
- AI 调用成本：DeepSeek 按量计费，单次生成约 600–1,000 输入 token + 500–1,000 输出 token，量级在 **< ¥0.01/次**；即使日增 1,000 次生成，月成本也可忽略。泰语/印尼语 token 密度略高（约 1.5–2 倍），不影响预算。

### 5.8 可能影响现有用户的风险

| 风险 | 说明 | 缓解 |
|---|---|---|
| 改 prompt 影响现有生成质量 | `岗位说明书`/`平台规矩` 被改动后，现有 6 个用户的历史体验可能变化 | **冻结旧 prompt**；新功能全部走新模块新参数；用老输出做回归对比 |
| 数据库迁移失败 | 生产 PG 迁移出错可能锁表/丢字段 | 先确认 PG 服务商的 PITR/手动快照；新增字段一律 nullable + default；先建新表、后接 UI |
| 额度/套餐规则变化 | 新功能如果消耗 credits，可能让老 PRO 用户觉得"缩水" | FREE 1 credit 不变；新功能单独定价且明示；PRO 老用户不降额 |
| 无 JS 兜底被破坏 | `GenerateForm` 依赖原生 checkbox + form action 兼容 iOS 微信 | 新控件仍用原生元素 + Server Action，不做纯 JS 交互 |
| Creem webhook 冲突 | 服务订单若走 Creem 一次性付款，`checkout.completed` 会与加油包/订阅逻辑交叉 | 显式加 `metadata.type="service"` 分支；写幂等测试；先人工收款跑通再加在线支付 |
| 试用/扩展接口被薅 | 内存 Map 限流重启即清零、多实例不共享 | 改持久化限流（DB 计数表即可）或加全局预算告警；新功能复用同一限流层 |
| 备份缺失 | 未提交文件 + git push 不可用 | 改代码前先 commit 全部未跟踪文件并修复推送；数据库先导出快照 |
| 多语言字符膨胀 | 泰语/印尼语 500 字符上限不够 | 产品资料上限提到 2000–3000 字符；`Generation.product` 截断改存全文或存 briefId |
| SEO 文案与实际能力不一致 | 首页 FAQ、定价页写的是社媒文案，改造后要同步更新，否则误导 | 改功能时同步改文案；落地页新增后再提交 sitemap |

### 5.9 推荐开发顺序

1. **P0｜先止血（1–2 天）**：把 `app/ext`、`public/downloads`、`public/media/ext`、`app/sitemap.ts` 提交进 git 并修复 push；生产数据库导出快照；给本地换有效 DeepSeek key；建 staging（Vercel preview 或独立项目）；补平台/风格白名单；修 `trial` 的风格大小写 & `admin/stats` 漏计 `PRO_YEARLY`。
2. **P1｜最小商业闭环（第 1–2 周，约 9–15 人日）**：② 目标市场选择 → ① 多语言产品资料输入（ProductBrief）→ ③ Amazon 产品内容生成（复用扩展 listing prompt 升级 + 新页面/新 Tab + 新表）→ 首页/定价/`/ext` 文案同步。做完这条线，"非英语产品资料 → 欧美市场 Amazon 文案"就是可卖的产品。
3. **P2｜深度体验（第 3–4 周，约 9–15 人日）**：④ Shopify 产品页 → ⑤ TikTok 营销脚本升级 → ⑥ Instagram 增强 → ⑦ AI 营销质量检查（先覆盖 Amazon listing，再覆盖社媒文案）。
4. **P3｜人工与服务闭环（第 5–7 周，约 9–14 人日）**：⑧ 人工营销服务订单入口（先 DB 表单 + 人工确认，再考虑 Creem 一次性付款）→ ⑨ 管理员客户交付后台（订单列表 / 状态流转 / 交付物上传 / 备注）。
5. **P4｜增长（持续）**：`/amazon-listing-generator`、`/shopify-product-description-generator` 两个 SEO 落地页（用 `SeoLanding` 模板 + `TrialBox`），`sitemap.ts` 登记，GSC 提交；把多语言市场选项扩展到更多目标国。

---

### 附：审计证据与命令（可复现）

- 静态检查：`copyboss/package.json`、`app/**/route.ts`、`lib/ai.ts`、`lib/limits.ts`、`auth.ts`、`prisma/*.prisma`、`proxy.ts`
- 生产只读统计：`GET https://mtboss.cn/api/admin/stats`（`x-admin-secret`）→ 用户 6 / PRO 1 / 生成过 3 / 文案 305 / 生成 12
- 多语言实测：`POST https://mtboss.cn/api/trial`（中文、泰语、英文各 1 次 × 3 条）→ 输出均英文、参数保留；`POST https://mtboss.cn/api/ext/generate`（马来语、印尼语各 1 次）→ 保持原语言、参数保留
- 本地 key 探测：`GET https://api.deepseek.com/user/balance` → 401 `Authentication Fails, api key ****b40a is invalid`
- 本地仓库状态：`git log -1` = `73a17b6 2026-11-14`；`git status --short` 显示 4 项未提交（`app/ext/`、`public/downloads/`、`public/media/ext/`、`app/sitemap.ts`）
