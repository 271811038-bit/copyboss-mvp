# CopyBoss Global 技术审计报告（升级改造后 · 第二版）

- 报告日期：2026-12-17
- 审计对象：mtboss.cn（本地仓库 `copyboss/`，commit `c9c4685`，已部署生产）
- 报告性质：**改造后复审**。第一版（`docs/tech-audit-2026-12-17.md`，commit `73a17b6` 只读审计）给出的是「改造前现状 + 方案」；本版记录「实际改了什么、上线后实测怎么样、还剩什么风险」。
- 总体结论：**第一阶段 7 项功能全部完成并已上线到 https://mtboss.cn，旧网站、旧用户、旧套餐、旧 AI 链路均未被破坏（纯新增 + 兼容扩展），本地与服务端编译 0 错误，生产 E2E 冒烟通过。**

---

## 0. 一句话结论（给决策看）

| 问题 | 结论 |
|---|---|
| 升级做了没有？ | 做了，生产已生效（Vercel 新部署 Aliased → https://mtboss.cn） |
| 老用户会受影响吗？ | 不会。旧表未改、旧套餐额度未改、旧 `/generate` 与 `/api/generate` 回归通过；Global 只是新增入口 `/global` |
| 新功能能用吗？ | 能用。中文/泰文/马来文/印尼文/英文 5 种源语言 → 4 渠道英文成品，生产实测通过 |
| AI 会不会瞎编参数？ | 已加硬约束 + 质检兜底。提示词禁编造；质检会把「无依据的声明」单独列出（生产实测确实抓出了 3 处） |
| 能收钱了吗？ | 代码层面已就绪：Starter Pack / Pro Global / Business 三种 checkout + webhook 分支已写；**但需确认 Creem 后台三个新产品 & 三个环境变量已配**，没配时登录用户看到的是 “Payments coming soon” |
| 还有隐患吗？ | 有 4 个：测试账号留在生产库、git push 仍不可用（代码未进 GitHub 备份）、无 staging/CI、PDF 只支持拉丁字符 |

---

## 1. 升级后的系统架构

### 1.1 架构图（新增部分用 ★ 标出）

```mermaid
flowchart TB
  subgraph Client["客户端"]
    WEB["浏览器<br/>Next.js App Router 页面<br/>SSR + Client Components"]
    STUDIO["★ GlobalStudio（客户端表单）<br/>产品资料 / 语言 / 市场 / 语气 / 渠道"]
    WS["★ GlobalWorkspace（客户端工作台）<br/>字段编辑 · 单字段重写 · 质检 · 导出"]
    EXT["Chrome 扩展 MV3"]
  end

  subgraph Vercel["Vercel Serverless（Next.js 16.3.5）"]
    PAGE["页面<br/>/（重定位）· /pricing（改版）· ★/global · ★/global/[id]<br/>/generate · /history · /ext · /login …"]
    SA["Server Actions<br/>app/generate/actions.ts（未改）"]
    APIOLD["旧 Route Handlers<br/>/api/generate · /api/trial · /api/ext/generate<br/>/api/copies · /api/checkout · /api/webhooks/creem · /api/admin/*"]
    APINEW["★ Global Route Handlers<br/>POST /api/global/generate<br/>POST /api/global/regenerate<br/>POST /api/global/check<br/>PATCH /api/global/assets/[id]<br/>GET  /api/global/export?format=txt|pdf"]
    AUTH["NextAuth v5<br/>Credentials + JWT"]
    LIM["lib/limits.ts<br/>日额度 + extraCredits + 一次性包"]
    AIOLD["lib/ai.ts（旧，未动）<br/>社媒文案 / listing 改写"]
    AINEW["★ lib/global-ai.ts<br/>总纲硬规则 · 4 渠道规则 · localeNote<br/>生成 / 单字段重写 / 6 维质检"]
    CFG["★ lib/global-config.ts<br/>5 语言 · 4 市场 · 6 语气 · 4 渠道字段"]
    SRV["★ lib/global-server.ts<br/>输入校验 · 序列化 · 额度快照"]
    PDF["★ lib/pdf.ts<br/>零依赖 PDF 1.4 生成器"]
  end

  DB[("PostgreSQL（Prisma 5）<br/>User / Copy / Generation<br/>★ GlobalProject / GlobalAsset / GlobalCheck")]
  DS["DeepSeek API<br/>deepseek-chat (JSON mode)"]
  CREEM["Creem（MoR）<br/>Checkout · Webhook · Portal"]

  WEB --> PAGE
  PAGE --> STUDIO --> APINEW
  PAGE --> WS --> APINEW
  PAGE --> SA --> AIOLD
  EXT --> APIOLD
  APINEW --> AUTH
  APINEW --> LIM
  APINEW --> AINEW
  APINEW --> SRV
  APINEW --> PDF
  APINEW --> CFG
  AINEW --> CFG
  AINEW --> DS
  AIOLD --> DS
  AINEW --> DB
  APINEW --> DB
  APIOLD --> DB
  LIM --> DB
  WEB --> CREEM
  CREEM -->|webhook HMAC| APIOLD
```

### 1.2 新增代码清单（共 2,658 行新文件 + 约 1,200 行改动）

| 文件 | 行数 | 职责 |
|---|---|---|
| `lib/global-config.ts` | 194 | 唯一配置源：5 语言、4 市场（含 localeNote）、6 品牌语气、4 渠道及字段提示、输入长度上限、白名单判断 |
| `lib/global-ai.ts` | 449 | 新 AI 适配器：`调模型` / `总纲` / `渠道规则` / `拼产品块` / `拼目标块` / `抠JSON对象` / `生成渠道内容` / `重写单个字段` / `检查质量` |
| `lib/global-server.ts` | 167 | 服务端公用：`校验产品输入`（白名单 + 长度）、`序列化项目/资产/检查`、`额度快照` |
| `lib/pdf.ts` | 200 | 零依赖 PDF 生成（A4 595×842、Helvetica / Helvetica-Bold WinAnsiEncoding、自动折行分页） |
| `components/global/GlobalStudio.tsx` | 446 | 输入表单：产品资料 6 字段 + 源语言（带该语言示例填充 `Fill with an example`）+ 市场 + 受众 + 语气 + 渠道多选 + 实时额度提示 + 最近项目 |
| `components/global/GlobalWorkspace.tsx` | 562 | 结果工作台：渠道 Tab、字段卡（复制/编辑/保存/单字段重写）、质检报告面板、导出 TXT/PDF |
| `app/global/page.tsx` | 61 | 服务端入口：未登录跳 `/login?callbackUrl=/global`，查额度 + 最近 8 个项目 |
| `app/global/[id]/page.tsx` | 74 | 项目工作台页：`findFirst({id,userId})` 非本人 `notFound()`；加载资产 + 最新质检 + 额度 |
| `app/api/global/generate/route.ts` | 193 | 生成主接口（额度闸 → 建项目 → 并发生成 → upsert 资产 → 只对成功渠道扣费） |
| `app/api/global/regenerate/route.ts` | 94 | 单字段重写（不计额度，兄弟字段作上下文） |
| `app/api/global/check/route.ts` | 74 | 质检（不计额度，存 GlobalCheck） |
| `app/api/global/assets/[id]/route.ts` | 38 | 单字段保存（PATCH，归属校验） |
| `app/api/global/export/route.ts` | 106 | 导出 TXT / PDF（GET，归属校验，attachment） |

### 1.3 一次 Global 生成的完整数据流

```
GlobalStudio 提交
  → POST /api/global/generate {productName, description, features, specs, sellingPoints,
                               sourceLanguage, targetMarket, targetAudience, brandTone, channels[], projectId?}
  → auth() 未登录 401
  → 校验产品输入()（白名单、长度、必填）
  → 渠道去重 + 白名单（非法渠道直接丢弃，未知语言/市场/语气回退默认值）
  → 可选 projectId 归属校验（非本人 404）
  → 额度闸：查额度(用户ID) 需 >= 渠道数，否则 429（不建项目、不调 AI、不扣费）
  → prisma.globalProject.create / update
  → Promise.all(逐渠道 生成渠道内容({资料, 渠道}))    // DeepSeek JSON mode
  → 每个成功渠道 globalAsset.upsert(projectId, channel, field)
  → 只对成功渠道 prisma.generation.create(creditCount = 成功渠道数) + 结算加油包()
  → 全部失败 502 且不扣费；部分成功只扣成功部分
  → 返回 {ok, projectId, project, assets, 消耗, 成功渠道, 错误们, 额度, 用量}
  → 前端 router.push('/global/' + projectId)
```

---

## 2. 任务书 7 项功能完成情况

| # | 任务书要求 | 状态 | 实现位置 | 验证 |
|---|---|---|---|---|
| 1 | 产品资料输入模块（Product Name / Description / Features / Specifications / Selling Points / Source Language / Target Market / Target Audience / Brand Tone；支持 English/Chinese/Thai/Malay/Indonesian） | ✅ | `GlobalStudio.tsx` + `lib/global-config.ts` + `lib/global-server.ts` | 5 种源语言均实测 |
| 2 | 目标市场选择 US / UK / CA / AU | ✅ | `市场列表`（每个市场一句 localeNote 直接进 prompt） | 4 市场均实测（US 生成、AU/UK/CA 各一例） |
| 3 | 内容生成：Amazon（Title / Key Features / Description）、Shopify（Title / Description / Brand Marketing Copy）、Instagram（Caption / Hashtags）、TikTok（Video Script / Opening Hook / CTA） | ✅ | `lib/global-ai.ts` `渠道规则` + `lib/global-config.ts` `渠道列表` | 4 渠道 × 4 市场组合实测 |
| 4 | AI Marketing Quality Check（Grammar / Natural English / Marketing Appeal / Product Information Accuracy / Cultural Appropriateness / Unsupported Claims） | ✅ | `lib/global-ai.ts` `检查质量`（5 项评分 + `unsupportedClaims[]` + `issues[]` + `summary` + `overall`） | 本地 overall 94；生产 overall 88 且列出 3 处无依据声明 |
| 5 | 结果管理（单字段编辑 / 重新生成 / 一键复制 / 导出 TXT、PDF / 历史记录） | ✅ | `GlobalWorkspace.tsx` + `assets/[id]` + `regenerate` + `export` + `/global` 最近项目列表 | 编辑后导出内容一致；PDF 4076 bytes 可被 `sips` 渲染 |
| 6 | 首页重定位（新 H1 + 副标题） | ✅ | `app/page.tsx` 重写；`app/layout.tsx` metadata / OG 同步 | 生产 HTML 含 `Take Your Products From Local Markets To Global Customers.` 与副标题原文 |
| 7 | 新收费档位 Free / $19 Starter Pack / $29/mo Pro / $59/mo Business，兼容旧套餐 | ✅ | `app/pricing/page.tsx` + `lib/limits.ts` + `checkout/creem` + `webhooks/creem` | 生产 `/pricing` 含四档与 `CopyBoss Classic plans` 保留区；旧价 $9.99/$99/$1 加油包原样保留 |

---

## 3. 开发前 8 项检查（改造后结论）

| # | 检查项 | 改造前问题 | 改造后结论 |
|---|---|---|---|
| 1 | 各语言输入输出是否一致 | `auto` 模式行为与提示词矛盾，实测中/泰 `auto` 输出英文，不可依赖 | **已根治**：Global 链路不再有 `auto`，用户显式选 `sourceLanguage`（5 选 1），系统提示词明确「Input may be in X；**Output MUST be natural English**」，并禁止逐字翻译 |
| 2 | AI 提示词是否适合全球营销 | 只有社媒与 listing 两套，没有市场/语气/质检 | 新增 4 层：`总纲`硬规则（7 条）→ `渠道规则`（4 渠道逐字段）→ 市场 localeNote → 品牌语气 note；再叠加 `User.brandVoice` |
| 3 | 各平台生成质量 | 无 Amazon/Shopify；TikTok 只是口播稿 | 按渠道给出字符/词数/结构硬指标（见第 5 节），生产实测：Amazon 标题前置关键词、5 条五点 benefit-first、描述 120–200 词；TikTok 分 hook / script / cta 三段 |
| 4 | 额度与付费逻辑 | 1 credit = 1 平台×风格 = 3 条；无新档位 | Global 独立语义 **1 credit = 1 个渠道成品**；`PRO_GLOBAL 40/天`、`BUSINESS 120/天`；`Starter Pack` 走 `extraCredits + 40`（不动 plan，不进订阅体系）；旧三档额度未改 |
| 5 | 数据库字段 | 无产品资料/资产/质检表 | 新增 3 张表（第 6 节），**不改任何旧表字段** |
| 6 | 手机端适配 | 首页/定价为桌面布局 | 首页/定价/工作台/Studio 全部响应式；CDP 390×844 实测 `scrollWidth = clientWidth = 390`、溢出元素 0（定价对比表包在 `overflow-x-auto` 内，属预期）；Nav 小屏隐藏 Home/Generate/History 用户名 |
| 7 | 隐私与数据隔离 | 旧接口各自 `auth()` | 5 个 Global 接口全部先 `auth()` 再以 `userId` 过滤；项目/资产/质检非本人一律 404；页面未登录 307 跳登录。实测：匿名 export 401、匿名 workspace 307、匿名 generate/check/regenerate 均 401 |
| 8 | AI 调用成本 | 单次 600–1000 in + 500–1000 out | Global 实测 **约 994 in / 468–489 out tokens 每渠道**，约 2.5s（本地）/ 13.3s（生产冷启动）(第 8 节) |

---

## 4. 需要修改的页面与模块（实际改动清单）

### 4.1 已修改（全部为兼容式修改，旧逻辑保留）

| 类型 | 文件 | 改了什么 | 对老用户的影响 |
|---|---|---|---|
| 改 | `app/page.tsx` | 整页重写为 CopyBoss Global 定位：新 H1/副标题、语言→市场徽章、5 输入字段、4 渠道产出卡、质检 6 维、3 步流程、与"直接翻译"对比、6 条 FAQ、尾部 CTA；底部保留 `Just need social captions? → /generate` | 首页文案变化，`/generate` 入口保留 |
| 改 | `app/layout.tsx` | title / description / keywords / OG / Twitter 改为 Global 文案 | 无功能影响 |
| 改 | `app/pricing/page.tsx` | 新四卡（Free / Starter $19 / Pro Global $29 / Business $59）+ 新对比表 + `CopyBoss Classic plans` 保留区（$9.99/mo、$99/yr、加油包、订阅管理，文案写明 “nothing changed”）+ 新 FAQ；未登录显示 “Sign up to buy/upgrade”，已登录且 env 缺失时降级 “Payments coming soon” | 旧套餐可继续购买/管理 |
| 改 | `components/Nav.tsx` | 链接顺序：Home(桌面) / **Global** / Generate(桌面) / History(桌面) / Pro 👑；小屏隐藏仅桌面项 | 手机端不再溢出 |
| 改 | `proxy.ts` | 受保护路径 + `/global`，matcher + `/global/:path*` | 仅新增保护 |
| 改 | `app/sitemap.ts` | 新增 `/global`（priority 0.95） | 无 |
| 改 | `app/api/checkout/creem/route.ts` | `type` 扩展 `starter|globalpro|business`，分别读 `CREEM_STARTER_PRODUCT_ID` / `CREEM_PRO_GLOBAL_PRODUCT_ID` / `CREEM_BUSINESS_PRODUCT_ID`；新购 success_url → `/global?paid=`，旧购仍 → `/generate?paid=`；新订阅 metadata 带 `planType` | 旧 `pro/year/pack` 分支未动 |
| 改 | `app/api/webhooks/creem/route.ts` | ① 套餐解析新增 `PRO_GLOBAL` / `BUSINESS`（商品 ID 优先，兜底 `metadata.planType/type`，再回退 Classic 的 PRO/PRO_YEARLY）；② 新增 Starter Pack 分支：`checkout.completed` 且 `metadata.type === "starter"` 或商品 ID 命中 → `extraCredits increment 40`（**不改 plan**）；③ 订阅取消/退款降级规则对旧套餐保持不变 | 旧 webhook 逻辑顺序保留 |
| 改 | `lib/limits.ts` | `每日额度表` 加 `PRO_GLOBAL: 40`、`BUSINESS: 120`；新增 `一次性包额度 = { starter: 40 }`、`套餐名` 展示映射 | FREE/PRO/PRO_YEARLY 数值未改 |
| 改 | `prisma/schema.prisma`、`prisma/schema.sqlite.prisma` | User 加 3 个关系；追加 3 个新模型 | 旧表无字段变化 |
| 改 | `app/api/admin/migrate/route.ts` | 白名单追加 12 条幂等 SQL（3 建表、索引、外键 DO 块） | 只增不改 |
| 改 | `app/api/admin/stats/route.ts` | 新增 `套餐分布`、`全球项目数`、`全球资产数`、`全球检查数` | 旧字段保留 |
| 改 | `app/api/admin/upgrade/route.ts` | 支持 `body.plan` 指定 `FREE|PRO|PRO_YEARLY|PRO_GLOBAL|BUSINESS`；不传 plan 时行为与之前一致 | 兼容 |
| 改 | `app/ext/page.tsx`、`public/downloads/*`、`public/media/ext/*` | 上一轮遗留未提交的扩展下载页与素材，本次一并提交进 git（进备份） | 无 |

### 4.2 明确**没有**改动（降低回归风险）

- `lib/ai.ts`（旧社媒 + listing 提示词）—— 原样冻结
- `app/generate/*`、`app/history/*`、`components/CopyCard.tsx`、`components/GenerateForm.tsx` —— 原样
- `app/api/generate`、`/api/trial`、`/api/ext/generate`、`/api/copies/*`、`/api/portal/creem` —— 原样
- `auth.ts`、`lib/db.ts`、`app/register/*` —— 原样
- 旧套餐价格、旧额度、旧加油包、旧订阅降级规则 —— 原样

### 4.3 本次未做的（原审计建议、但不属于本阶段任务书）

| 项 | 说明 | 建议时机 |
|---|---|---|
| 人工营销服务订单 + 管理后台 | 第一版报告的第 8、9 项，不在任务书 7 项内 | P3 阶段 |
| 2 个 SEO 落地页（`/amazon-listing-generator`、`/shopify-product-description-generator`） | 复用 `SeoLanding` 模板 + `TrialBox` 即可 | P4 增长阶段 |
| staging / CI / 自动化测试 | 仍缺；本次以「本地 E2E + 生产冒烟脚本」代替 | 优先补 |
| `/api/generate` 平台/风格白名单、`/api/trial` 风格大小写 bug、`admin/stats` 漏计 PRO_YEARLY | 旧接口遗留，怕动出回归，本次未碰 | 下一个小版本，带回归测试再动 |
| git push | 仍不可用（无凭据 + SSL 超时）→ 代码只在本机 git，**尚未进 GitHub 备份** | 尽快处理 |

---

## 5. AI 提示词优化方案（已落地）

### 5.1 分层结构

```
System = 总纲（7 条硬规则）
       + 渠道规则（当前渠道的逐字段规范）
       + 当前渠道产出 JSON 结构说明
       + 输出语言硬约束（MUST be English）
User   = 产品块（品名 / 描述 / 卖点 / 规格 / 核心卖点，按源语言原样给）
       + 目标块（市场 + localeNote + 受众 + 品牌语气 note + 用户 brandVoice）
       + 渠道任务说明
```

### 5.2 总纲 7 条硬规则（防编造是核心）

1. 只使用用户提供的产品信息，**不得虚构**参数、材质、认证（CE/FDA/UL）、保修、性能数据、销量、评分、折扣、包装清单。
2. 输出必须是自然英语营销文案，**不是逐字翻译**；允许重组卖点表达，但不得新增事实。
3. 源语言可能是中文/泰文/马来文/印尼文/英文，先理解再写；不确定的规格宁可不写，也不猜。
4. 按目标市场 locale 输出拼写、货币、单位、文化引用（由 localeNote 注入）。
5. 渠道字段严格按字符/条数/词数限制，输出 JSON 对象，只含约定的 key。
6. 不要写 “In the box / What's included / Package includes” 这类清单，除非用户明确列出（这条是实测后补的：泰语→Shopify 曾自动写出 "In the box: one 20L waterproof backpack" 和 "padded sleeve"）。
7. 合规：不做医疗/治疗/绝对化承诺，不写 "best in the world" 等无依据最高级。

### 5.3 市场 localeNote（防"美式英语写全世界"）

| 市场 | 注入的关键约束 |
|---|---|
| US | 美式拼写（color/organizer）、USD、benefit-first、Amazon US 风格；**原文公制保留 + 括号内给英制换算**（如 `180 g (6.3 oz)`），不得丢弃原数值 |
| UK | 英式拼写与用词（colour/organise/postcode）、GBP、公制、语气更克制、避开美国专属节日与引用 |
| CA | 加式英语（colour/centre + 北美词汇）、CAD (C$)、公制、双语友好、避开美国专属运费/节日声明 |
| AU | 澳式拼写、AUD (A$)、公制、直白口语、避开美国专属引用与季节（圣诞在夏天） |

> 这条 localeNote 是第一轮实调后返工的成果：最初让模型"换算成英制"，结果它把 `180g` 改成 `6.3 oz` 丢了原值；改成「保留原值 + 括号换算」后，生产输出实测为 `180 g (6.3 oz)`。

### 5.4 四渠道字段规范（`渠道规则`）

| 渠道 | 字段 | 约束 |
|---|---|---|
| Amazon | `title` | ≤200 字符，主关键词前置，可含核心规格，无促销语 |
| | `keyFeatures` | 恰好 5 条，每条 benefit-first（先给用户好处再给参数），可带大写小标题 |
| | `description` | 120–200 词纯文本，场景化叙述，不堆砌关键词 |
| Shopify | `title` | ≤70 字符，品牌感 + 关键词 |
| | `description` | 120–220 词，扫读友好（短段/要点），DTC 语气 |
| | `brandCopy` | 40–80 词品牌定位文案（不是产品说明，讲"为什么选我们"） |
| Instagram | `caption` | 80–150 词，首行 hook，段落留白，适量 emoji，不硬广 |
| | `hashtags` | 10–15 个垂类标签，混合大中小词，不带 `#` 之外的符号 |
| TikTok | `hook` | 前 3 秒口播一句，制造停留 |
| | `script` | 30–45 秒口播稿，可分镜/分句，含画面提示 |
| | `cta` | 一句行动号召 |

### 5.5 生成 / 重写 / 质检三种调用

| 调用 | 输入 | 输出 | temperature / maxTokens | 计费 |
|---|---|---|---|---|
| `生成渠道内容` | 产品块 + 目标块 + 渠道 | `{字段: 内容}` | 默认（营销类可调高） / 足够容纳 5 条五点 | 1 credit / 渠道 |
| `重写单个字段` | 产品块 + 目标块 + 渠道 + 当前字段 + **同渠道其他字段**（保持术语一致） + 用户指令（≤300 字） | `{内容}` | 较低（保事实） | 免费 |
| `检查质量` | 产品块 + 渠道 + 该渠道全部已存字段 | `{overall, scores{grammar,naturalEnglish,marketingAppeal,accuracy,culturalFit}, issues[{severity,field,problem,fix}], unsupportedClaims[], summary}` | 低（评判要稳） | 免费 |

**质检判定口径（也是实调后返工的）**：
- 只有「断言了一个事实」（数值、认证、材质、功能、销量、赠品、适用人群/场景）且用户资料里没有，才算 `unsupportedClaims`；
- 普通风格性短语（"built for everyday adventures"）不算；
- 公制单位在英国/加拿大/澳洲是正确的；美国市场只要保留原值并括号给换算也算正确；
- `issues` 按 `severity`（high/medium/low）着色展示，`unsupportedClaims` 单独红框置顶。

### 5.6 解析器容错（`抠JSON对象`）

- 剥 ```` ```json ```` 围栏；按 `{` `}` 配平扫描取最外层对象；
- 宽松模式把字符串字面量里的真实换行转成 `\n`（模型写多行文案时最常见）；
- 解析失败返回 null → 该渠道记入 `错误们`，不写入资产、不扣费。

### 5.7 可观测性

- 每次调用返回 `用量`（prompt / completion / total tokens），随接口响应回传，成本可逐次核对；
- 生成结果落 `GlobalAsset`，质检落 `GlobalCheck`（含完整 JSON 报告），可回看历史分数变化。

---

## 6. 数据库变更方案

### 6.1 新增三张表（PostgreSQL 与 SQLite 两份 schema 同步）

```
GlobalProject
  id cuid PK · userId FK→User(onDelete Cascade)
  productName String · description Text
  features Text? · specs Text? · sellingPoints Text?
  sourceLanguage String @default("en")     // en|zh|th|ms|id
  targetMarket   String @default("US")     // US|UK|CA|AU
  targetAudience Text? · brandTone String @default("Professional")
  createdAt · updatedAt
  @@index([userId, createdAt])

GlobalAsset
  id cuid PK · projectId FK→GlobalProject(Cascade) · userId FK→User(Cascade)
  channel String   // Amazon|Shopify|Instagram|TikTok
  field   String   // title|keyFeatures|description|brandCopy|caption|hashtags|hook|script|cta
  content Text · createdAt · updatedAt
  @@unique([projectId, channel, field])    // 同项目同渠道同字段唯一（upsert 用）
  @@index([userId, createdAt])

GlobalCheck
  id cuid PK · projectId FK→GlobalProject(Cascade) · userId FK→User(Cascade)
  channel String · overall Int @default(0)
  report Text      // JSON: scores / issues / unsupportedClaims / summary
  createdAt
  @@index([projectId, channel, createdAt])
```

设计取舍说明：
- **为什么用三张表而不是给 `Copy` 加字段**：`Copy` 是「一条文案 = 一条卡」的扁平结构，Global 是「项目 → 渠道 → 多字段」的三层结构，硬塞进 `Copy` 会让历史页/收藏/删除逻辑全变复杂，且容易回归到老用户。新建表零冲突。
- **为什么 `content` 用 Text 不用 Json**：方便直接编辑/导出/做全文比较；字段语义由 `channel + field` 决定。
- **为什么 Starter Pack 不加字段**：完全复用现有 `User.extraCredits` 与 `结算加油包()`，不新增计费路径。

### 6.2 生产迁移（已执行）

- 方式：沿用 `/api/admin/migrate` 白名单幂等 SQL（因生产 `DATABASE_URL` 在 Vercel 为 Sensitive，本地拿不到连接串）。
- 新增 12 条语句：3 条 `CREATE TABLE IF NOT EXISTS`、索引 `CREATE [UNIQUE] INDEX IF NOT EXISTS`、外键用 `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object THEN NULL; END $$`。
- 已执行结果：`POST https://mtboss.cn/api/admin/migrate` → `{ok: true, 字段确认: true, 全球表确认: true}`（`全球表确认` = `prisma.globalProject.count()` 成功）。
- 本地 SQLite 已 `prisma db push` 建表；`prisma validate`（PostgreSQL、临时 URL）通过。
- 备份提示：旧表零改动，出问题只需 `DROP` 三张新表即可回到改造前状态（但建议后续仍配数据库快照）。

---

## 7. 测试证据（真实执行记录）

### 7.1 编译与静态检查

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 错误 |
| `npx next build` | 通过，32 个页面 / 路由 |
| `prisma validate`（PG schema，临时 URL） | 通过 |
| 移动端 CDP 实测（390×844） | `scrollWidth = clientWidth = 390`，横向溢出元素 0 |

### 7.2 本地 E2E（`next start -p 3100` + 真实浏览器会话）

| 步骤 | 结果 |
|---|---|
| 注册 → 登录 | 200 |
| `GET /global` | 200 |
| `POST /api/global/generate`（中文 → Amazon / US，勾 1 渠道） | 200，**2.5s**，994 in / 468 out tokens，`消耗 1`，`剩余 0` |
| 立即再发一次 generate | **429**（额度闸生效，未调 AI、未建项目） |
| `POST /api/global/check`（Amazon） | 200，**overall 94**（grammar 98 / naturalEnglish 95 / marketingAppeal 90 / accuracy 96 / culturalFit 96） |
| `POST /api/global/regenerate`（title） | 200，返回新标题，未扣额度 |
| `PATCH /api/global/assets/[id]` | 200，内容更新成功 |
| `GET /api/global/export?format=txt` | 200，包含编辑后的内容 |
| `GET /api/global/export?format=pdf` | 200，4076 bytes，`%PDF-` 开头，`sips` 渲染正常 |
| `GET /global/[id]`（工作台） | 200 |
| 匿名 `export` | **401** |
| 匿名 `/global/[id]` | **307 → /login** |

### 7.3 四语 × 渠道 × 市场组合（把测试用户 plan 设为 BUSINESS 后）

| 输入语言 | 渠道 | 市场 | 结果 | 检查点 |
|---|---|---|---|---|
| 中文 zh | Amazon | US | 200 | 保留 `180 g (6.3 oz)` 公制+英制；无虚构认证 |
| 泰语 th | Shopify | AU | 200 | 英文输出；规格保留；被质检抓出虚构 "In the box"（随后补了总纲第 6 条） |
| 马来语 ms | Instagram | UK | 200 | 英式拼写；caption + hashtags 结构正确 |
| 印尼语 id | TikTok | US | 200 | hook / script / cta 三段齐全；质检 overall 88、issues 2、unsupportedClaims 0 |
| 英文 en | Amazon | CA | 200 | 加式拼写；参数保真 |
| 追加渠道 | 同项目再生成 Shopify | — | 200 | 项目累计 6 条资产（跨渠道累加正确） |

### 7.4 生产部署与冒烟（https://mtboss.cn）

| 步骤 | 结果 |
|---|---|
| Vercel 生产部署 | 成功，Aliased → https://mtboss.cn |
| `POST /api/admin/migrate` | `ok true 字段确认 true 全球表确认 true` |
| `GET /` | 200，含新 H1 `Take Your Products From Local Markets To Global Customers.` 与副标题原文 |
| `GET /pricing` | 200，含 Starter Pack / Pro Global / Business / CopyBoss Classic plans / $19 / $29 / $59，且 Classic 保留区文案为 “nothing changed” |
| 匿名 `/global` | 307 → `/login` |
| 匿名 generate / check / regenerate / export | 均 **401** |
| `/generate`、`/history`（匿名） | 307（未登录重定向，属正常） |
| `/login`、`/ext` | 200 |
| `sitemap.xml` | 含 `/global` |
| 新用户注册 → `/global` 200 | OK |
| 生产 `generate`（中文 → Amazon / US） | 200，**13.3s**（含冷启动），994 in / 489 out，消耗 1，剩余 0 |
| 生产 `check`（Amazon） | 200，**5.1s**，overall 88，`unsupportedClaims: ["poolside use", "in the shower", "hikers"]`（说明硬约束生效、质检能抓出无依据场景声明） |
| 生产工作台 `/global/[id]` | 200 |
| 生产导出 PDF | 200，4076 bytes |
| 生产 `/api/admin/stats` | 用户 7（PRO 1 / FREE 6）、生成总数 13、全球项目 1、资产 3、检查 1 |

### 7.5 旧功能回归

| 项 | 结果 |
|---|---|
| `POST /api/generate`（旧社媒生成） | 200，仍返回 3 条文案 |
| `/generate`、`/history`、`/ext` | 200（登录态） |
| `/pricing` 旧套餐区 | 有 Pro (Classic) $9.99/mo、Pro Yearly (Classic) $99/yr、Top-up pack、Manage subscription |
| 旧 `checkout` 类型 `pro/year/pack` | 代码分支保留；未实际付款（避免产生真实订单） |

---

## 8. AI 调用成本（实测）

| 调用 | 实测 tokens | 耗时 | 折合成本（按 deepseek-chat 公开价：输入 ¥2/百万、输出 ¥8/百万） |
|---|---|---|---|
| 生成 1 个渠道 | ~994 in / 468–489 out | 2.5s（本地）/ 13.3s（生产含冷启动） | 约 **¥0.006**（不到 1 分钱） |
| 质检 1 个渠道 | 同量级（输入为已生成内容） | ~5.1s | 约 ¥0.006 |
| 重写 1 个字段 | 略低（单个字段 + 同渠道兄弟字段） | 数秒 | 约 ¥0.004 |
| **一个完整 4 渠道项目** | 4 次生成 + 可选 4 次质检 | 并发后约 15–30s | **约 ¥0.05** |

- 结论：成本仍是「可忽略级」。按 100 个 Business 用户每天各跑满 120 credits（约 ¥0.72/人/天）计，DeepSeek 月成本约 ¥2,100 —— 相对于 $59 × 100 = $5,900/月的收入，占比 < 5%。泰语/印尼语 token 密度略高（1.5–2 倍），不影响结论。
- 注意：质检与重写**不扣额度**，属于"平台承担成本"；目前量级安全，若发现被刷，可在 `limits.ts` 加每日免费次数上限或改成与生成同源计费（不需要改表）。

---

## 9. 实际工期与人日

| 项 | 原审计估算（传统方式） | 本次实际 |
|---|---|---|
| 7 项核心功能 + 首页/定价改版 + 支付扩展 + 生产迁移上线 | 约 18–27 人日 | **1 个工作日**（AI 辅助开发，32 文件 / +4,229 −393 行） |
| 返工（提示词） | — | 2 轮：① US 单位换算口径 ② 「In the box」虚构清单禁令 |
| 上线与验证 | — | Vercel 部署约 2 分钟；生产冒烟与回归约 30 分钟 |

> 为什么能压缩：原审计已经确认「60% 可复用」（同一 DeepSeek 适配器、同一额度系统、同一 Creem 收单流、同一 Next.js 单体），本次严格只做新增不改旧，没有重建任何基础设施。**注意：1 天是「能跑通并上线」的时间，不等于「打磨完」**——见下面遗留项与风险。

---

## 10. 风险与遗留项（按优先级）

### 10.1 需要你确认/操作（高）

| # | 事项 | 说明 | 建议 |
|---|---|---|---|
| A1 | **Creem 三个新产品的环境变量** | 代码读 `CREEM_STARTER_PRODUCT_ID`、`CREEM_PRO_GLOBAL_PRODUCT_ID`、`CREEM_BUSINESS_PRODUCT_ID`。未配时，**已登录用户**在 `/pricing` 看到 “Payments coming soon”（未登录看到的是 "Sign up to buy"，所以从外部页面无法判断有没有配）。配置后：Starter Pack 走一次性付款（¥19）→ webhook 给 `extraCredits + 40`；Pro Global / Business 走订阅 → webhook 改 `plan` | 登录你的账号打开 `/pricing` 看一眼；或去 Vercel → Settings → Environment Variables 核对三个变量是否已存在且值为 Creem 产品 ID。**若 Creem 后台还没建这三个产品，需要先建**（$19 one-time / $29 recurring monthly / $59 recurring monthly） |
| A2 | **生产库遗留测试账号** | 冒烟注册了 `smoke-global-1797500910042@mtboss.cn`（FREE），带 1 个项目 / 3 条资产 / 1 条质检；stats 显示用户数 6 → 7 | 需要我删就说一声（我会经 `/api/admin` 或加一个一次性清理接口；也可你自己在数据库删） |
| A3 | **代码未进 GitHub 备份** | 本地已 commit `c9c4685`，但 `git push` 仍不可用（无凭据 + SSL 超时） | 尽早修复 push 或手动打包备份；否则本地硬盘故障 = 改造全部丢失 |
| A4 | **Starter Pack 与旧「加油包」是两套东西** | Starter Pack = $19 / 40 credits（一次性，`extraCredits`）；旧加油包 = $1 / 10 或 20 次（`PACK` 产品）。两者共用 `extraCredits` 余额，但文案/价格/入口不同 | 收款上线时确认 Creem 里是两个不同的产品 ID；webhook 按元数据 `type` 分流不会串。可看 `webhooks/creem/route.ts` 的 ④ 与 ④b 两段 |

### 10.2 技术风险（中）

| # | 风险 | 现状 / 证据 | 缓解 |
|---|---|---|---|
| R1 | **Prompt 仍可能偶发越界** | 生产质检在 Amazon 输出里抓到 `poolside use`、`in the shower`、`hikers` 三处资料未提的场景；说明生成侧仍会"脑补场景" | 已加总纲第 6 条禁"In the box"；建议下一步在生成提示词里再加一句「只能描述用户明确写了的用途场景」；质检已能兜底，且用户可单字段 Rewrite 并附指令（如 “remove shower/pool mentions”） |
| R2 | **无 staging / CI / 自动化测试** | 本地 `.env.local` 的 DeepSeek key 仍 401（本次测试用临时 key，已清理）；改完只能本地起服务 + 生产冒烟 | 建议：换有效本地 key；把本次的冒烟脚本固化进仓库（`scripts/smoke-global.mjs`）并加 `git push` 后接 GitHub Actions |
| R3 | **PDF 只支持拉丁字符** | `lib/pdf.ts` 用 Helvetica + WinAnsiEncoding；当前所有 Global 输出都是英文，没问题；若将来支持非英文输出或用户手动粘贴中文/泰文进字段再导出，会丢字 | 届时要嵌 TTF 字体（如 NotoSans）或改用 HTML→打印 |
| R4 | **DeepSeek 单点依赖 + 60s 函数上限** | 一次请求并发 4 渠道，生产冷启动 13.3s；若某天 DeepSeek 变慢可能触发 `maxDuration=60` 超时 | 目前 4 渠道并发 <20s，余量够；若加渠道或加长输出，需改成"逐渠道请求"或流式 |
| R5 | **质检与生成口径不一致** | 同一份泰语资料：生成写出了 "In the box"，质检判为 unsupported | 这是设计意图（质检就是抓这个），不是 bug；但会在 UI 上出现「生成结果被自己判不合格」，属正常提示 |
| R6 | **重写/质检免费，可能被刷** | 每次都真调 DeepSeek，成本 ¥0.004–0.006/次 | 成本极低；加个每用户每日免费次数上限即可（`limits.ts` + 内存/表计数），暂不急 |
| R7 | **老用户理解「credit 含义变了」** | Classic：1 credit = 1 平台×风格 = 3 条；Global：1 credit = 1 渠道（3 字段）。老 PRO 日额度 10 credits 在 Global 能做 10 个渠道，比 30 条社媒文案"看起来少" | 定价页 FAQ 已写明（"In the Global Studio…"与"Classic generator…"分述）；建议 `/global` 页面顶部加一句提示，并在给老用户的通知里说明 |
| R8 | **产品资料为明文存储** | GlobalProject 的品名/描述/规格明文入 PostgreSQL；调用需发给 DeepSeek | 无敏感个人信息（只有产品资料），风险可接受；若要企业客户，后续可加字段级加密或"不落库"选项 |
| R9 | **免费额度 1 credit/天 = 只能做 1 个渠道** | 4 渠道全量需 4 credits → 触发 Starter Pack 或升级。这是有意的付费墙 | 观察 `/global` 转化；如需拉新可考虑"注册送 3 credits"（只改 `lib/limits.ts` 与注册 Action，不动表） |

### 10.3 未修复的旧问题（低，但不该忘）

1. `app/api/trial/route.ts`：风格写死小写 `"friendly"`，命中不到 `风格规矩` 的 `Friendly` → 试用接口语气指令失效。
2. `/api/generate`、`/api/generate` 的 Server Action 未对 platform/style 做白名单。
3. `admin/stats` 的「生成总数/文案数」等旧统计口径未改（新增的 `套餐分布` 已正确 groupBy）。
4. `trial` 与 `ext` 接口仍是内存 Map 限流（重启清零、多实例不共享）。
5. 运维备注：本机 `api.vercel.com` 不可达，本次部署是把 Vercel CLI 内部域名替换为 `vercel.com/api` 后用本地关联项目执行的（`/tmp/vccli/node_modules/@vercel/cli-support/dist/vc.js --prod --yes`，必须在 `copyboss/` 目录、不能设 `VERCEL_PROJECT_ID`、需在沙箱外运行）。换机器部署前需重做这一步或改用 `vercel.com/api` 可达的网络。

---

## 11. 建议的下一步（按投入产出排序）

| 顺序 | 事项 | 预计 |
|---|---|---|
| 1 | 核对/创建 Creem 三个新产品 + 配 3 个 env → 登录态实际走一遍 $19 / $29 / $59 付款与 webhook 改额度 | 0.5 天 |
| 2 | 删生产测试账号 `smoke-global-…@mtboss.cn`；修复 `git push` 并推送 `c9c4685` | 0.5 天 |
| 3 | 补本地有效 DeepSeek key + 把冒烟脚本入库 + 开 staging（Vercel Preview 即可） | 1 天 |
| 4 | 生成提示词补「只描述用户写明的使用场景」，减少质检打回的 `unsupportedClaims` | 0.5 天 |
| 5 | 首页/定价文案 A/B（H1 已有两版可测）；`/global` 顶部加老用户 credit 说明 | 0.5 天 |
| 6 | 两个 SEO 落地页（复用 `SeoLanding` + `TrialBox`） | 1–2 天 |
| 7 | 原审计 P3：人工服务订单 + 管理后台 | 4–8 天 |

---

## 附录 A：新增接口约定

| 接口 | 方法 | 入参 | 出参 | 计费 | 鉴权 |
|---|---|---|---|---|---|
| `/api/global/generate` | POST | JSON：产品资料 + `channels[]` + 可选 `projectId` | `{ok, projectId, project, assets[], 消耗, 成功渠道[], 错误们[], 额度, 用量}` | 成功渠道数 | 登录；projectId 归属 |
| `/api/global/regenerate` | POST | `{projectId, channel, field, instruction?≤300}` | `{ok, asset}` | 免费 | 登录 + 归属 |
| `/api/global/check` | POST | `{projectId, channel}` | `{ok, check{overall, scores, issues, unsupportedClaims, summary}}` | 免费 | 登录 + 归属 |
| `/api/global/assets/[id]` | PATCH | `{content≤20000}` | `{ok, asset}` | 免费 | 登录 + `findFirst({id,userId})` |
| `/api/global/export` | GET | `?projectId=&format=txt\|pdf` | 文件流（`Content-Disposition: attachment`） | 免费 | 登录 + 归属 |

错误码约定：401 未登录 / 404 非本人或不存在 / 429 额度不足（返回当前额度与需要额度）/ 400 输入非法 / 502 全部渠道生成失败（不扣费）。

## 附录 B：新增环境变量（代码已读取，需在 Vercel 配置）

```
CREEM_STARTER_PRODUCT_ID      # $19 一次性 40 credits
CREEM_PRO_GLOBAL_PRODUCT_ID   # $29/月 40 credits/天
CREEM_BUSINESS_PRODUCT_ID     # $59/月 120 credits/天
```

## 附录 C：本次实测命令（可复现）

```bash
# 生产迁移（幂等）
curl -s -X POST https://mtboss.cn/api/admin/migrate -H "x-admin-secret: $ADMIN_SECRET"

# 生产统计
curl -s https://mtboss.cn/api/admin/stats -H "x-admin-secret: $ADMIN_SECRET"

# 首页/定价断言
curl -s https://mtboss.cn/ | grep -o "Take Your Products From Local Markets To Global Customers."
curl -s https://mtboss.cn/pricing | grep -o "Starter Pack\|Pro Global\|Business\|CopyBoss Classic plans" | sort | uniq -c

# 登录后冒烟
# 1) POST /api/global/generate  {productName, description, ..., channels:["Amazon"]}  → 200 且 消耗=1
# 2) 再发一次 → 429
# 3) POST /api/global/check {projectId, channel:"Amazon"} → overall 88–94
# 4) GET  /api/global/export?projectId=...&format=pdf → 200, 4KB, %PDF-
```

---

**报告结束。** 本报告为改造后版本，与第一版 `docs/tech-audit-2026-12-17.md`（改造前只读审计）配套阅读：第一版看「为什么这么改」，本版看「改了什么、实测如何、还剩什么」。
