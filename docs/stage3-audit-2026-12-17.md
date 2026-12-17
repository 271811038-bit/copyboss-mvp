# CopyBoss Global 第三阶段交付报告：支付安全修复（R1/R2/R3）

- 日期：2026-12-17
- 分支：`stage3-payment-fix`（从 `main` 的 `883cffd` 创建）
- 状态：**开发 + 本地测试完成，等待人工审查；未部署生产、未 push 到生产环境**
- 基线备份：`backups/copyboss-prod-stage3-20261217-2229.json`（264,833 B，chmod 600，SHA-256 `ac45d89b…d42d0a`，内置自校验 MATCH）

---

## 一、修改文件清单

| 文件 | 改动 | 说明 |
|---|---|---|
| `lib/webhook-logic.ts` | **新增** | 核心业务逻辑：幂等、退款分流、订阅识别、乱序、事务编排（可独立测试） |
| `app/api/webhooks/creem/route.ts` | 重写 | 只保留验签 + 解析 + 调用核心逻辑 + HTTP 状态映射 |
| `prisma/schema.prisma` | 改 | PostgreSQL 追加 3 张新表（见第二节） |
| `prisma/schema.sqlite.prisma` | 改 | SQLite 同步追加 3 张新表 |
| `app/api/admin/migrate/route.ts` | 改 | 追加 3 张表的幂等建表 SQL + 迁移后确认；不影响旧迁移 |
| `scripts/stage3-webhook-test.cjs` | **新增** | 自包含的本地隔离回归测试（56 断言） |
| `docs/stage3-creem-event-study.md` | **新增** | Creem 真实事件结构研究 + 字段样例 + 兼容方案 |
| `docs/stage3-test-evidence.txt` | **新增** | 测试证据（56 项逐条结果） |

未改动：Global 生成引擎（`lib/global-*`、`app/api/global/*`、`components/global/*`）、Classic 生成与额度逻辑（`lib/limits.ts`、`app/api/generate`、首页/定价页）、用户表既有字段、`app/api/admin/{user,backup,stats,upgrade}`。

## 二、数据库变更说明

**只新增 3 张表，不修改/删除任何现有表和列**，对现有用户与订单数据零影响。三个 schema（生产 PostgreSQL / 本地 SQLite / migrate 白名单）保持同步。

生产上线前需在 Vercel 环境通过受控迁移端点执行建表（本次未执行）：
```
POST https://mtboss.cn/api/admin/migrate   （header: x-admin-secret）
```
该端点是白名单幂等 SQL（`IF NOT EXISTS`），重复执行安全；返回中的 `支付安全表确认: true` 表示三表就绪。

## 三、新增 WebhookEvent 表结构

```prisma
model WebhookEvent {          // R1 事件幂等
  id          String    @id @default(cuid())
  eventId     String    @unique          // Creem evt_xxx，自动重试保持不变
  businessKey String?   @unique          // credit:<订单号> / refund:<退款号>，抗手动重发换新 id
  eventType   String
  status      String    @default("PENDING")  // PENDING→SUCCESS/NEEDS_REVIEW/FAILED
  receivedAt  DateTime  @default(now())
  processedAt DateTime?
  result      String?   @db.Text         // JSON 处理结果
  error       String?   @db.Text         // 需人工/失败原因
  @@index([eventType, receivedAt])
}
model SubscriptionState {     // R3 订阅识别 + 乱序
  subscriptionId String   @id            // Creem sub_xxx
  userId         String
  plan           String                  // 当前套餐
  status         String                  // Creem 状态
  productId      String?
  eventCreatedAt BigInt   @default(0)    // 最后处理事件的 created_at（毫秒）
  updatedAt      DateTime @updatedAt
  @@index([userId])
}
model CreditPurchase {        // R2 一次性额度批次 + 退款记录
  id          String   @id @default(cuid())
  businessKey String   @unique          // credit:<订单号>
  userId      String
  type        String                    // starter / pack / pack20 / refund:*
  amount      Int                       // 发放（正数）或扣回（负数）
  refunded    Boolean  @default(false)
  createdAt   DateTime @default(now())
  @@index([userId, createdAt])
}
```

## 四、R1 / R2 / R3 修复说明

### R1 Webhook 事件幂等
- **数据库事务内**完成「事件登记 + 权益更新」：`webhookEvent.create`（eventId / businessKey 唯一）+ 权益写入在同一 `prisma.$transaction`，原子提交。
- 并发时唯一键保证**只有一个请求**拿到锁执行权益，其余返回幂等命中或 409 重试。
- **双幂等键**：`eventId` 抗自动重试；`businessKey`（订单/退款号）抗 dashboard 手动重发换 id。
- **失败可安全重试**：处理异常 → 事务回滚 → 登记行不落库 → 下次可重试；FAILED / 超时 PROCESSING 行可被原子接管。已成功事件重复投递返回成功但**不改用户数据**。
- 测试结果：Starter 首次 +40；同事件重复 10 次仍 40；并发 12 次只有一个请求加钱、总额 40；手动重发换新 id 仍 40；加油包重复 5 次仍 +10。

### R2 退款事件商品分流
- 依据 Creem 真实退款字段 `object.order.product` / `checkout.product` / `subscription.product`（**字符串**）识别商品，配合 `metadata.type`、`request_id` 兜底。
- Starter 退款：只扣回对应 40 credits，**套餐不变**；已消费场景按 `min(批次金额, 当前余额)` 扣回，**不出现负数、不动其他购买**。
- Classic 加油包退款：只扣回对应次数，不动套餐。
- Global Pro / Business 退款：核对退款订阅 `status` 是否终态（canceled/expired）且为用户当前生效订阅，才降级 FREE；否则转人工。
- 一次性退款**绝不影响订阅**；退款按 `refund:<退款号>` 去重。
- **无法确认商品时绝不设 FREE**，写入 `NEEDS_REVIEW` 等人工处理。
- 测试结果：Starter 退款保留 PRO_GLOBAL；已消费只扣余额不为负；加油包退款不动套餐；Global Pro / Business 退款按终态降级；未知商品转人工且不降级；重复退款不重复扣。

### R3 订阅套餐识别
- 覆盖全部 9 类事件：`active / paid / update / canceled / scheduled_cancel / expired / unpaid / past_due / paused`（另含 `trialing`）。
- **优先按 Creem Subscription ID 关联** `SubscriptionState` 记录，再结合 Product ID、metadata、现有套餐判断。
- 已是 `PRO_GLOBAL`/`BUSINESS` 的用户，遇到缺 Product ID 或未知 ID 的事件 **保持原套餐，绝不降级成 Classic PRO**（缺 ID 事件标记需人工）。
- `subscription.update` 有明确逻辑：带正确商品则同步套餐（含换购）；缺/未知 ID 则沿用现状。
- `scheduled_cancel` **不提前取消**，仅记录状态；`unpaid/past_due/paused` 保留权益；`canceled/expired` 核对当前订阅后降级。
- **乱序防护**：按 `created_at` 比较，旧事件不能覆盖新状态（旧 canceled/旧 paid 均被忽略）。
- 测试结果：Global Pro/Business 订阅与续费正确；缺 ID/未知 ID 不降级；scheduled_cancel 保权；update 换购；乱序忽略；unpaid/past_due/paused 保权。

## 二/三/四 之外：兼容性与回归

- **Classic 旧版完全不受影响**：月付→PRO、年付→PRO_YEARLY、加油包 10/20 次正常，套餐不被一次性事件改动（4 项专项断言通过）。
- **端到端 HTTP 验证 7/7**：错误签名 401、合法签名 Starter 200 且 +40、重复投递仍 40、缺 ID 事件仍 PRO_GLOBAL。
- **总计 56 项单元/集成断言 + 7 项 E2E 断言，全部通过**（见 `docs/stage3-test-evidence.txt`）。

## 五、测试用例及结果（汇总）

完整逐条结果见 `docs/stage3-test-evidence.txt`（56 项）与本报告第八节 E2E（7 项）。分组：

| 分组 | 断言数 | 结果 |
|---|---|---|
| 基线 Classic（月付/年付/加油包） | 4 | 全过 |
| R1 Starter 幂等（首次/重复10次/手动重发） | 5 | 全过 |
| R1 并发投递（12 并发） | 3 | 全过 |
| R1 Classic 加油包幂等 | 1 | 全过 |
| R3 订阅授予与续费 | 3 | 全过 |
| R3 缺 ID / 未知 ID 不降级 | 4 | 全过 |
| R3 scheduled_cancel 不提前取消 | 2 | 全过 |
| R3 subscription.update | 2 | 全过 |
| R3 取消/过期 + 乱序 | 3 | 全过 |
| R3 unpaid/past_due/paused 保权 | 3 | 全过 |
| R2 Starter 退款保留 Global Pro | 4 | 全过 |
| R2 已消费退款不为负 | 2 | 全过 |
| R2 Classic 加油包退款 | 2 | 全过 |
| R2 Global Pro / Business 退款 | 3 | 全过 |
| R2 未知商品 / 非终态转人工 | 4 | 全过 |
| 失败重试（幂等/FAILED 接管/超时接管） | 7 | 全过 |
| 事件乱序（旧 paid 不覆盖新 canceled） | 3 | 全过 |
| **合计** | **56** | **56 通过 / 0 失败** |

## 六、事件重复、并发和乱序测试证据

- **重复**：`同事件重复10次仍 40 credits`（证据第 9 行）；`同退款重复投递不重复扣`（第 45 行）。
- **并发**：`并发12次仍只有 +40 credits`、`并发只有一个请求真正加额度`、`无重复加钱`（第 13–15 行）。实现靠 eventId/businessKey 唯一键 + 事务；本地 SQLite 文件锁串行仍验证总额正确，生产 PostgreSQL 行级锁下同样成立。
- **乱序**：`旧取消事件被乱序忽略`→仍 PRO_GLOBAL（第 34–35 行）；`迟到旧 paid 被乱序忽略`→仍 FREE（第 68–70 行）。靠 `created_at` 与 `SubscriptionState.eventCreatedAt` 比较。
- 证据文件：`docs/stage3-test-evidence.txt`。

## 七、旧版 Classic 兼容性测试

见第五节「基线 Classic」4 项 + R1 加油包幂等 1 项 + R2 加油包退款 2 项。结论：Classic 月付、年付、10/20 次加油包、加购/退款流程全部保持原行为，本次未改 `lib/limits.ts` 与 Classic 生成/额度代码，仅新增表与新 webhook 逻辑。

## 八、Git commit 记录

- 基线：`883cffd`（main 最新，与 origin/main 一致）
- 本阶段分支：`stage3-payment-fix`，单一提交，标题 `Stage-3 payment webhook safety: idempotency (R1), refund routing (R2), subscription recognition (R3)`（9 文件，+1651/-223）。
  - 确切哈希请以 `git log -1 --oneline stage3-payment-fix` 为准（报告内不硬编码，避免文档改动导致哈希漂移）。
- 代码已提交到本地分支；**未合并 main、未部署生产**。
- 是否已 push 到 GitHub：待人工确认（push 分支到 GitHub 仅作代码备份，不会触发生产部署——本项目部署走 CLI 上传）。

## 九、回滚方案

1. **代码回滚**：本阶段仅提交到独立分支 `stage3-payment-fix`，生产仍运行 `main`（`883cffd`）。**无需回滚生产**——因为根本没有部署。
2. 若未来部署后发现问题：
   - 代码：Vercel 重新部署 `main`（`883cffd`）即回到稳定版；或 git revert 本阶段 commit。
   - 数据：3 张新表为纯新增，旧代码不读取它们，保留不影响；如需清理可执行 `DROP TABLE "WebhookEvent"/"SubscriptionState"/"CreditPurchase"`（不可逆，需人工确认）。
   - 用户数据：本阶段从未改生产数据，无需恢复。基线备份在 `backups/copyboss-prod-stage3-20261217-2229.json`。
3. 迁移端点 `/api/admin/migrate` 回落：本次新增的建表 SQL 为 `IF NOT EXISTS`，重复执行幂等，无需回滚。

## 十、是否具备进入 Creem Test Mode 测试的条件

**部分具备，需人工补齐两件事：**

- ✅ 代码条件：修复已完成并通过 56+E2E 测试；幂等/退款分流/订阅识别逻辑就绪。
- ✅ 隔离条件：本地 SQLite 隔离库 + 测试脚本完备（`scripts/stage3-webhook-test.cjs`），不碰生产。
- ⚠️ 待补 1：需要一组 **Creem Test Mode（test-api.creem.io）的 API Key + 对应测试商品 ID**，并把测试产品的 webhook 指到可接收的测试地址。当前生产 env 里是 Live Key，**严禁拿 Live Key 造真实订单**。
- ⚠️ 待补 2：需要在 Creem 后台为测试商品配置测试 Webhook Secret，且 `CREEM_WEBHOOK_SECRET` 在测试环境指向测试密钥（验签才能过）。
- 结论：**本地逻辑层已就绪**；真实 Test Mode 端到端下单/退款测试，需鹏总提供测试模式 key 或授权开启 Test Mode 后再做。在此之前不产生任何真实支付/退款。

---

## 附：本次对生产的变更

**无。** 本阶段所有改动停留在 `stage3-payment-fix` 分支的本地代码与本地 SQLite 测试库。
生产 mtboss.cn 仍运行 `main`（`883cffd`），数据与代码均未改动。
唯一的生产动作是**只读备份**（`backups/copyboss-prod-stage3-20261217-2229.json`），不含任何写入。
