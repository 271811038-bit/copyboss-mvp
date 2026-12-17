# Creem 真实 Webhook 事件结构研究（第三阶段 · 2026-12-17）

> 目的：修复 R1/R2/R3 前，先核实 Creem 真实事件字段，**不凭空假设**。
> 资料来源：Creem 官方文档 `docs.creem.io/code/webhooks`、官方博客 `creem.io/blog/webhooks-site`、
> 以及社区维护的真实 payload 汇编（hookdeck/webhook-skills）。以下字段样例均来自上述来源的官方 sample body。

## 一、顶层结构（所有事件一致）

```json
{
  "id": "evt_5WHHcZPv7VS0YUsberIuOz",
  "eventType": "checkout.completed",
  "created_at": 1728734325927,
  "object": { ... }
}
```

- `id`：事件 ID（`evt_` 开头）→ **幂等去重主键**。
- `eventType`：事件名，没有 header 携带它，必须从 body 读。
- `created_at`：Unix 毫秒时间戳 → **乱序判断依据**（注意：不是秒）。
- `object`：资源主体，其 `object` 键标明类型（checkout / subscription / refund / order / customer …）。

**验签**：header 名 `creem-signature`，值为原始 body 的 HMAC-SHA256 十六进制（无 `sha256=` 前缀）。
必须用**未解析的原始字节**验签，重新 `JSON.stringify` 会因空格/键序不同而失败。

## 二、投递语义（决定幂等设计）

- 任何 2xx（建议 200）视为投递成功；15 秒内未响应算失败。
- 失败重试共 5 次：首次 + 30s / 5min / 30min / 6h；24h 后不再重试。
- **自动重试保留相同 event id**。
- **后台手动 resend 会生成新 id + 新 created_at**。
- 到达顺序不可靠；旧事件可能覆盖新状态。
- 结论：① 必须按 event id 幂等；② 一次性权益还需按「订单/退款号」做业务幂等（抗手动重发）；③ 订阅状态必须按 `created_at` 做乱序防护。

## 三、商品 ID 在各事件里的位置（R2/R3 的关键坑）

| 事件 | 商品 ID 位置 | 形态 |
|---|---|---|
| `checkout.completed` | `object.product.id` | **对象** |
| | `object.order.product` | 字符串 `prod_xxx` |
| | `object.subscription.product` | 字符串 |
| `subscription.active/paid/update/canceled/...` | `object.product.id` | **对象** |
| | `object.items[0].product_id` | 字符串 |
| `refund.created` | `object.order.product` | **字符串** |
| | `object.checkout.product` | 字符串 |
| | `object.subscription.product` | 字符串 |

**重点 1**：退款事件里商品是**字符串**，没有 `product.id` 对象。旧代码只从 `product.id` 取商品 → 退款时取到 undefined → 直接回落 FREE，这正是 R2 的根因。
**重点 2**：官方 `subscription.update` 样例中 `product.id` 与 `items[0].product_id` **不一致**（如 `prod_1dP15…` vs `prod_5jnu…`）；`subscription.active` 样例**完全没有 `metadata`**。所以不能只信单一字段，也不能假设 metadata 一定存在——这正是 R3「缺 ID 回落 Classic PRO」的根因。

## 四、各事件真实 payload 字段样例（节选官方 sample）

### checkout.completed
```json
{
  "id": "evt_5WHHcZPv7VS0YUsberIuOz",
  "eventType": "checkout.completed",
  "created_at": 1728734325927,
  "object": {
    "id": "ch_4l0N34kxo16AhRKUHFUuXr",
    "object": "checkout",
    "request_id": "my-request-id",
    "order": { "object": "order", "id": "ord_...", "product": "prod_d1AY2Sadk9YAvLI0pj97f", "status": "paid", "customer": "cust_...", "type": "recurring" },
    "product": { "id": "prod_d1AY2Sadk9YAvLI0pj97f", "object": "product", "billing_type": "recurring" },
    "units": 1,
    "customer": { "id": "cust_...", "email": "customer@emaildomain" },
    "subscription": { "id": "sub_...", "object": "subscription", "product": "prod_...", "status": "active", "metadata": {...} },
    "metadata": { "custom_data": "mycustom data", "internal_customer_id": "..." },
    "status": "completed"
  }
}
```
> 我们下单时塞的 `metadata.{userId,type,planType}` 就在 `object.metadata`（订阅首单会同时出现在 `object.subscription.metadata`）。

### subscription.paid / canceled / scheduled_cancel（结构相同，status 不同）
```json
{
  "id": "evt_21mO1jWmU2QHe7u2oFV7y1",
  "eventType": "subscription.paid",
  "created_at": 1728734327355,
  "object": {
    "id": "sub_6pC2lNB6joCRQIZ1aMrTpi",
    "object": "subscription",
    "product": { "id": "prod_d1AY2Sadk9YAvLI0pj97f", "object": "product", "billing_period": "every-month" },
    "customer": { "id": "cust_...", "email": "..." },
    "items": [ { "object": "subscription_item", "product_id": "prod_d1AY2..." } ],
    "status": "active",
    "last_transaction": { "id": "tran_...", "order": "ord_...", "subscription": "sub_...", "customer": null, "status": "paid" },
    "last_transaction_date": "2024-10-12T11:58:38.000Z",
    "current_period_start_date": "...",
    "current_period_end_date": "...",
    "canceled_at": null,
    "metadata": { "custom_data": "...", "internal_customer_id": "..." }
  }
}
```
> `subscription.canceled` 的 `status` 为 `canceled` 且 `canceled_at` 有值；`scheduled_cancel` 的 `status` 为 `scheduled_cancel`、`canceled_at` 为 null、`next_transaction_date` 仍在 → **当期权益仍有效，不得提前取消**。

### subscription.update
```json
{ "eventType": "subscription.update",
  "object": { "id": "sub_...", "object": "subscription",
    "product": { "id": "prod_1dP15yoyogQe2seEt1Evf3" },
    "items": [ { "product_id": "prod_5jnudVkLGZWF4AqMFBs5t5" } ],
    "status": "active", "customer": { "id": "cust_..." } } }
```
> 注意两个商品 ID 不一致，且无 `metadata`。处理逻辑必须明确、不能猜。

### refund.created
```json
{
  "id": "evt_61eTsJHUgInFw2BQKhTiPV",
  "eventType": "refund.created",
  "created_at": 1728734351631,
  "object": {
    "id": "ref_3DB9NQFvk18TJwSqd0N6bd",
    "object": "refund",
    "status": "succeeded",
    "refund_amount": 1210,
    "refund_currency": "EUR",
    "reason": "requested_by_customer",
    "transaction": { "id": "tran_...", "order": "ord_...", "subscription": "sub_...", "customer": "cust_...", "status": "refunded" },
    "subscription": { "id": "sub_...", "product": "prod_d1AY2...", "status": "canceled", "metadata": {...} },
    "checkout": { "id": "ch_...", "product": "prod_d1AY2...", "metadata": { "custom_data": "...", "internal_customer_id": "..." } },
    "order": { "id": "ord_...", "product": "prod_d1AY2...", "status": "paid", "type": "recurring" },
    "customer": { "id": "cust_...", "email": "customer@emaildomain" }
  }
}
```
> 退款号在 `object.id`（`ref_`）；商品 ID 是**字符串**，散落在 `order/checkout/subscription.product`；
> 我们下单塞的 metadata 可从 `checkout.metadata` / `subscription.metadata` 找，另有 `checkout.request_id`（= 我们创建结账时的 `mtboss_<userId>_<type>_<ts>`，可作兜底线索）。

## 五、兼容处理方案（已落实到代码）

1. **幂等双键**：`eventId`（抗自动重试）+ `businessKey`（一次性购买=`credit:<orderId>`，退款=`refund:<refundId>`，抗手动重发）。
2. **商品 ID 提取**：统一 `提取商品ID()` 兼容「对象 `product.id`」「`items[].product_id`」「字符串 `order/checkout/subscription.product`」「裸 `product` 字符串」四种形态。
3. **退款分流**：优先「真实 Product ID 匹配配置」→ 再 `metadata.type` → 再 `request_id` 中的 type 段；一次性只扣回额度不动 plan，订阅类核对 `subscription.status` 终态 + 是否当前生效订阅。
4. **订阅识别**：优先 `subscriptionId` 关联 `SubscriptionState`；缺 ID/未知 ID 一律沿用已记录套餐，**绝不回落 Classic PRO**；按 `created_at` 做乱序防护。
5. **事件状态处理矩阵**：`active/paid/trialing` 授权；`update` 同步套餐；`scheduled_cancel/unpaid/past_due/paused` 保权；`canceled/expired` 核对后降级；`refund.created` 按商品分流。
6. **验签**：保持原 HMAC-SHA256 纯 hex 比对，失败 401；原文字节验签，解析在后。
