// ============================================================
// Creem Webhook 核心业务逻辑（第三阶段支付安全修复 2026-12-17）
//
// 修复三件事：
//   R1 事件幂等   —— 同一事件重复/并发投递，只加一次额度
//   R2 退款分流   —— 按真实 Product ID + 订单区分商品，一次性退款不动订阅
//   R3 订阅识别   —— 按 Subscription ID 关联，缺 ID/未知 ID 不误判成 Classic PRO
//
// 设计原则（来自 Creem 官方文档 + 真实 payload 样例，见 docs/stage3-*）：
//   - 顶层结构：{ id(evt_), eventType, created_at(毫秒), object }
//   - 订阅事件商品：object.product.id（对象）或 items[0].product_id
//   - 退款事件商品：object.order.product / checkout.product / subscription.product（均为字符串！）
//   - checkout 事件商品：object.product.id（对象）+ order.product（字符串）
//   - 自动重试保留 event id；dashboard 手动重发会换 id + created_at
//   - 因此幂等双保险：eventId（重试去重）+ businessKey（订单/退款号，抗手动重发）
//
// 本模块只写库、不读环境变量以外的外部服务；验签在 route 层完成。
// 所有写操作都在 $transaction 中，保证「事件登记 + 权益更新」原子完成。
// ============================================================

import { Prisma, PrismaClient, type User } from "@prisma/client";

type Tx = Prisma.TransactionClient;

export type 套餐 = "FREE" | "PRO" | "PRO_YEARLY" | "PRO_GLOBAL" | "BUSINESS";

export interface 商品配置 {
  proId?: string;
  yearlyId?: string;
  globalProId?: string;
  businessId?: string;
  starterId?: string;
  packId?: string;
  pack20Id?: string;
}

export function 从环境读商品配置(env: NodeJS.ProcessEnv = process.env): 商品配置 {
  return {
    proId: env.CREEM_PRODUCT_ID,
    yearlyId: env.CREEM_YEARLY_PRODUCT_ID,
    globalProId: env.CREEM_PRO_GLOBAL_PRODUCT_ID,
    businessId: env.CREEM_BUSINESS_PRODUCT_ID,
    starterId: env.CREEM_STARTER_PRODUCT_ID,
    packId: env.CREEM_PACK_PRODUCT_ID,
    pack20Id: env.CREEM_PACK20_PRODUCT_ID,
  };
}

export type 商品类型 =
  | "pro"
  | "year"
  | "globalpro"
  | "business"
  | "starter"
  | "pack"
  | "pack20"
  | null;

/** 用商品 ID 反查商品类型；未知 ID 一律返回 null（绝不猜成旧版 pro） */
export function 商品ID转类型(id: string | null | undefined, c: 商品配置): 商品类型 {
  if (!id) return null;
  if (c.businessId && id === c.businessId) return "business";
  if (c.globalProId && id === c.globalProId) return "globalpro";
  if (c.starterId && id === c.starterId) return "starter";
  if (c.pack20Id && id === c.pack20Id) return "pack20";
  if (c.packId && id === c.packId) return "pack";
  if (c.yearlyId && id === c.yearlyId) return "year";
  if (c.proId && id === c.proId) return "pro";
  return null;
}

/** 商品类型 → 订阅套餐；一次性商品（starter/pack）返回 null */
export function 商品类型转套餐(t: 商品类型): 套餐 | null {
  switch (t) {
    case "business": return "BUSINESS";
    case "globalpro": return "PRO_GLOBAL";
    case "year": return "PRO_YEARLY";
    case "pro": return "PRO";
    default: return null;
  }
}

/** 提取事件里的商品 ID（兼容所有事件形状：对象 / 字符串 / items） */
export function 提取商品ID(o: any): string | null {
  return (
    o?.product?.id ??
    o?.items?.[0]?.product_id ??
    o?.subscription?.product?.id ??
    o?.subscription?.product ?? // 字符串（refund 嵌套 / checkout 订阅）
    o?.order?.product ?? // 字符串（refund / checkout）
    o?.checkout?.product ?? // 字符串（refund）
    o?.product ?? // 字符串兜底（refund 直接字段）
    null
  );
}

/** 从多个位置提取 metadata（Creem 把我们的 metadata 塞在 checkout/subscription/object 各处） */
export function 提取元数据(o: any): Record<string, any> {
  return (
    o?.metadata ??
    o?.checkout?.metadata ??
    o?.subscription?.metadata ??
    o?.object?.metadata ??
    {}
  );
}

/** 提取订阅 ID（订阅事件主体 / checkout 嵌套 / refund 嵌套） */
export function 提取订阅ID(o: any): string | null {
  return o?.id && o?.object === "subscription"
    ? o.id
    : o?.subscription?.id ??
      o?.last_transaction?.subscription ??
      o?.transaction?.subscription ??
      null;
}

/** 提取退款号（refund id）—— 作为退款幂等 businessKey */
export function 提取退款号(o: any): string | null {
  return o?.object === "refund" && o?.id ? o.id : o?.refund?.id ?? null;
}

/** 是否一次性额度事件类型 */
function 是一次性类型(t: 商品类型): boolean {
  return t === "starter" || t === "pack" || t === "pack20";
}

/** 事件时间戳（毫秒）→ BigInt；缺失时返回 0n */
function 事件时间(e: any): bigint {
  const n = e?.created_at;
  if (typeof n === "number" && Number.isFinite(n)) return BigInt(Math.trunc(n));
  if (typeof n === "string" && /^\d+$/.test(n)) return BigInt(n);
  return BigInt(0);
}

// ------------------------------------------------------------
// 找用户：metadata.userId → 订阅状态关联 → lsSubscriptionId → 客户ID → 邮箱
// 任务书 R3 要求「优先通过 Creem Subscription ID 关联已有订阅记录」
// ------------------------------------------------------------
async function 找用户(
  tx: Tx,
  元数据: Record<string, any>,
  订阅ID: string | null,
  客户ID: string | null,
  邮箱: string | null,
  requestId: string | null
): Promise<{ user: User; 来源: string } | null> {
  const 用户ID = 元数据?.userId;
  if (typeof 用户ID === "string") {
    const u = await tx.user.findUnique({ where: { id: 用户ID } });
    if (u) return { user: u, 来源: "metadata.userId" };
  }
  if (订阅ID) {
    const st = await tx.subscriptionState.findUnique({ where: { subscriptionId: 订阅ID } });
    if (st) {
      const u = await tx.user.findUnique({ where: { id: st.userId } });
      if (u) return { user: u, 来源: "SubscriptionState.subscriptionId" };
    }
    const u2 = await tx.user.findUnique({ where: { lsSubscriptionId: 订阅ID } });
    if (u2) return { user: u2, 来源: "User.lsSubscriptionId" };
  }
  if (客户ID) {
    const u = await tx.user.findFirst({ where: { lsCustomerId: 客户ID } });
    if (u) return { user: u, 来源: "User.lsCustomerId" };
  }
  if (邮箱) {
    const u = await tx.user.findUnique({ where: { email: 邮箱.toLowerCase() } });
    if (u) return { user: u, 来源: "customer.email" };
  }
  // 下单时的 request_id 形如 mtboss_<userId>_<type>_<ts>，可作最后兜底
  if (requestId && requestId.startsWith("mtboss_")) {
    const 段 = requestId.split("_");
    if (段.length >= 3 && 段[1]) {
      const u = await tx.user.findUnique({ where: { id: 段[1] } });
      if (u) return { user: u, 来源: "request_id" };
    }
  }
  return null;
}

// ------------------------------------------------------------
// 记录 SubscriptionState（含乱序防护）
// 返回 "ok" | "out_of_order"
// ------------------------------------------------------------
async function 写订阅状态(
  tx: Tx,
  订阅ID: string,
  userId: string,
  套餐: 套餐,
  状态: string,
  商品ID: string | null,
  事件时间ms: bigint
): Promise<"ok" | "out_of_order"> {
  const 现有 = await tx.subscriptionState.findUnique({ where: { subscriptionId: 订阅ID } });
  if (现有 && 事件时间ms !== BigInt(0) && 事件时间ms < 现有.eventCreatedAt) {
    return "out_of_order"; // 旧事件不能覆盖新状态
  }
  await tx.subscriptionState.upsert({
    where: { subscriptionId: 订阅ID },
    create: {
      subscriptionId: 订阅ID,
      userId,
      plan: 套餐,
      status: 状态,
      productId: 商品ID,
      eventCreatedAt: 事件时间ms,
    },
    update: {
      userId,
      plan: 套餐,
      status: 状态,
      productId: 商品ID ?? 现有?.productId ?? null,
      eventCreatedAt: 事件时间ms,
    },
  });
  return "ok";
}

export interface 处理结果 {
  ok: boolean;
  动作: string;
  重复?: boolean;
  需人工?: boolean;
  重试?: boolean;
  乱序忽略?: boolean;
  说明?: string;
  http状态?: number;
}

const 成功 = (动作: string, extra: Partial<处理结果> = {}): 处理结果 => ({
  ok: true, 动作, http状态: 200, ...extra,
});

// ------------------------------------------------------------
// 应用权益（在事务内执行）—— 一次性 / 订阅 / 退款 三大分支
// ------------------------------------------------------------
async function 应用权益(
  tx: Tx,
  事件: any,
  配置: 商品配置
): Promise<处理结果> {
  const 事件名: string = 事件?.eventType ?? "";
  const o = 事件?.object ?? {};
  const 元数据 = 提取元数据(o);
  const 商品ID = 提取商品ID(o);
  const 商品类型 = 商品ID转类型(商品ID, 配置);
  const 订阅ID = 提取订阅ID(o);
  const 客户ID = o?.customer?.id ?? o?.subscription?.customer?.id ?? null;
  const 邮箱 = o?.customer?.email ?? o?.checkout?.customer?.email ?? null;
  const requestId = o?.request_id ?? o?.checkout?.request_id ?? null;
  const 事件ms = 事件时间(事件);

  // ===== 分支 A：退款事件 =====
  if (事件名 === "refund.created") {
    return await 处理退款(tx, o, 商品ID, 商品类型, 元数据, 订阅ID, 客户ID, 邮箱, requestId, 事件ms, 配置);
  }

  // ===== 分支 B：一次性额度购买（checkout.completed + starter/pack）=====
  const 是一次性购买 =
    事件名 === "checkout.completed" &&
    (是一次性类型(商品类型) ||
      元数据?.type === "starter" ||
      元数据?.type === "pack" ||
      元数据?.type === "pack20");
  if (是一次性购买) {
    const 找到 = await 找用户(tx, 元数据, 订阅ID, 客户ID, 邮箱, requestId);
    if (!找到) return 成功("忽略：找不到用户", { 需人工: true, 说明: "一次性购买找不到用户" });
    let 类型: 商品类型 = 商品类型;
    if (!类型) {
      const mt = 元数据?.type;
      类型 = mt === "starter" ? "starter" : mt === "pack20" ? "pack20" : mt === "pack" ? "pack" : null;
    }
    const 次数 =
      类型 === "starter" ? 40 :
      类型 === "pack20" ? 20 :
      类型 === "pack" ? 10 : null;
    if (次数 === null) {
      return 成功("忽略：无法确认一次性商品规格", { 需人工: true, 说明: `商品ID=${商品ID} type=${元数据?.type}` });
    }
    const orderId = o?.order?.id ?? o?.id;
    const businessKey = `credit:${orderId}`;
    // 业务幂等：同订单（含 dashboard 手动重发换新 eventId）只加一次
    const 已有购买 = await tx.creditPurchase.findUnique({ where: { businessKey } });
    if (已有购买) {
      return 成功("一次性购买已处理（业务幂等命中）", { 重复: true });
    }
    await tx.user.update({
      where: { id: 找到.user.id },
      data: { extraCredits: { increment: 次数 } },
    });
    await tx.creditPurchase.create({
      data: { businessKey, userId: 找到.user.id, type: 类型!, amount: 次数, refunded: false },
    });
    return 成功(`一次性到账 +${次数} credits（${类型}）`);
  }

  // ===== 分支 C：订阅事件（active/paid/trialing/update/scheduled_cancel/canceled/...）=====
  const 订阅事件集 = [
    "subscription.active", "subscription.paid", "subscription.trialing",
    "subscription.update", "subscription.scheduled_cancel", "subscription.canceled",
    "subscription.expired", "subscription.unpaid", "subscription.past_due", "subscription.paused",
  ];
  if (!订阅事件集.includes(事件名)) {
    return 成功(`忽略：不相关事件 ${事件名}`);
  }

  const 找到 = await 找用户(tx, 元数据, 订阅ID, 客户ID, 邮箱, requestId);
  if (!找到) return 成功("忽略：找不到用户", { 需人工: true, 说明: `订阅事件 ${事件名} 找不到用户` });

  // 现有订阅状态（缺商品 ID / 未知商品 / 乱序时用于兜底，绝不猜成 Classic PRO）
  const 现有状态 = 订阅ID
    ? await tx.subscriptionState.findUnique({ where: { subscriptionId: 订阅ID } })
    : null;
  const 兜底套餐: 套餐 = (现有状态?.plan as 套餐) ?? (找到.user.plan as 套餐) ?? "FREE";

  // scheduled_cancel：预约取消，当期权益仍有效 —— 保持套餐，只记状态
  if (事件名 === "subscription.scheduled_cancel") {
    if (!订阅ID) return 成功("scheduled_cancel 缺少订阅ID，仅记录", { 需人工: true });
    const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, 兜底套餐, "scheduled_cancel", 商品ID, 事件ms);
    if (r === "out_of_order") return 成功("乱序忽略：scheduled_cancel 早于已处理事件", { 乱序忽略: true });
    return 成功(`scheduled_cancel：保持 ${兜底套餐} 权益不变`);
  }

  // paused / unpaid / past_due：警示状态，不立即取消权益（避免临时扣款失败误伤）
  if (["subscription.paused", "subscription.unpaid", "subscription.past_due"].includes(事件名)) {
    if (订阅ID) {
      const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, 兜底套餐, 事件名.replace("subscription.", ""), 商品ID, 事件ms);
      if (r === "out_of_order") return 成功("乱序忽略", { 乱序忽略: true });
    }
    return 成功(`${事件名}：保留 ${兜底套餐} 权益，仅记录状态`);
  }

  // canceled / expired：核对是「当前生效订阅」才降级，且防旧事件覆盖
  if (事件名 === "subscription.canceled" || 事件名 === "subscription.expired") {
    const 状态名 = 事件名.replace("subscription.", "");
    // 若事件带 canceled_at 且订阅对象 status 仍非终态，谨慎起见只记录（真实取消以 status 为准）
    if (订阅ID) {
      const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, "FREE", 状态名, 商品ID, 事件ms);
      if (r === "out_of_order") return 成功("乱序忽略：取消事件早于已处理事件", { 乱序忽略: true });
    }
    // 只有当该订阅就是用户当前绑定的订阅时才降级 User.plan
    const 是当前订阅 = !订阅ID || 找到.user.lsSubscriptionId === 订阅ID || !找到.user.lsSubscriptionId;
    if (是当前订阅) {
      await tx.user.update({
        where: { id: 找到.user.id },
        data: { plan: "FREE", lsSubscriptionStatus: 状态名 },
      });
      return 成功(`${状态名}：当前订阅已终止，降为 FREE`);
    }
    return 成功(`${状态名}：非当前生效订阅，仅记录不降级`);
  }

  // active / paid / trialing / update：授予或同步权益
  let 目标套餐: 套餐;
  if (商品类型 === null) {
    // 缺 Product ID 或未知商品：沿用已有套餐，绝不回落 Classic PRO
    目标套餐 = 兜底套餐;
    const 说明 = !商品ID ? "事件缺 Product ID" : `未知 Product ID=${商品ID}`;
    if (订阅ID) {
      const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, 目标套餐, 事件名.replace("subscription.", ""), 商品ID, 事件ms);
      if (r === "out_of_order") return 成功("乱序忽略", { 乱序忽略: true });
    }
    await tx.user.update({
      where: { id: 找到.user.id },
      data: { plan: 目标套餐, lsSubscriptionStatus: 事件名.replace("subscription.", "") },
    });
    return 成功(`${事件名}：${说明}，保持 ${目标套餐}（不猜套餐）`, { 需人工: Boolean(商品ID) });
  }
  目标套餐 = 商品类型转套餐(商品类型) ?? 兜底套餐; // 一次性类型走不到这里，保险兜底
  if (订阅ID) {
    const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, 目标套餐, 事件名.replace("subscription.", ""), 商品ID, 事件ms);
    if (r === "out_of_order") return 成功("乱序忽略：早于已处理事件", { 乱序忽略: true });
  }
  await tx.user.update({
    where: { id: 找到.user.id },
    data: {
      plan: 目标套餐,
      lsCustomerId: 客户ID ?? 找到.user.lsCustomerId,
      ...(订阅ID ? { lsSubscriptionId: 订阅ID } : {}),
      lsSubscriptionStatus: 事件名.replace("subscription.", ""),
    },
  });
  return 成功(`${事件名}：授予 ${目标套餐}（商品 ${商品ID}）`);
}

// ------------------------------------------------------------
// 退款分流（R2）：按真实 Product ID + 关联订单判断商品
// ------------------------------------------------------------
async function 处理退款(
  tx: Tx,
  o: any,
  商品ID: string | null,
  商品类型: 商品类型,
  元数据: Record<string, any>,
  订阅ID: string | null,
  客户ID: string | null,
  邮箱: string | null,
  requestId: string | null,
  事件ms: bigint,
  配置: 商品配置
): Promise<处理结果> {
  const 退款号 = 提取退款号(o) ?? o?.id;
  const businessKey = `refund:${退款号}`;

  // 元数据在退款事件里可从 checkout.metadata / subscription.metadata / request_id 取
  const 类型兜底 =
    元数据?.type === "starter" ? "starter" :
    元数据?.type === "pack20" ? "pack20" :
    元数据?.type === "pack" ? "pack" : null;
  const 请求类型 = requestId?.split("_")?.[2];
  const 最终类型: 商品类型 = 商品类型 ?? 类型兜底 ??
    (请求类型 === "starter" ? "starter" : 请求类型 === "pack20" ? "pack20" : 请求类型 === "pack" ? "pack" : null);

  const 找到 = await 找用户(tx, 元数据, 订阅ID, 客户ID, 邮箱, requestId);

  // 无法确认商品：不设 FREE，记录异常等人工
  if (!商品ID && !最终类型) {
    return 成功("退款：无法确认商品，转人工", {
      需人工: true,
      说明: `退款号=${退款号} 无任何 Product ID / metadata 线索，未改动用户套餐`,
    });
  }
  if (最终类型 && !商品ID转类型(商品ID, 配置) && !类型兜底 && !['starter','pack','pack20'].includes(请求类型 ?? '')) {
    return 成功("退款：未知商品ID，转人工", {
      需人工: true,
      说明: `退款号=${退款号} 商品ID=${商品ID} 不在配置内，未改动用户套餐`,
    });
  }

  if (!找到) {
    return 成功("退款：找不到用户，转人工", {
      需人工: true, 说明: `退款号=${退款号} 找不到用户`,
    });
  }

  // ---- 一次性商品退款：只处理对应额度，绝不动 plan ----
  if (是一次性类型(最终类型)) {
    const 金额 = 最终类型 === "starter" ? 40 : 最终类型 === "pack20" ? 20 : 10;
    // 业务幂等：同一退款号只处理一次
    const 已有 = await tx.creditPurchase.findFirst({ where: { businessKey } });
    if (已有) return 成功("退款已处理（幂等命中）", { 重复: true });
    // 规则：扣回额 = min(批次金额, 当前 extraCredits 余额)，不出现负数
    const 当前 = 找到.user.extraCredits ?? 0;
    const 扣回 = Math.min(金额, Math.max(0, 当前));
    if (扣回 > 0) {
      await tx.user.update({
        where: { id: 找到.user.id },
        data: { extraCredits: { decrement: 扣回 } },
      });
    }
    // 找到原购买批次则标记；否则新建一条退款凭证（amount 记负值表示扣回）
    const 原批次 = await tx.creditPurchase.findFirst({
      where: { userId: 找到.user.id, type: 最终类型 as string, refunded: false },
      orderBy: { createdAt: "desc" },
    });
    if (原批次) {
      await tx.creditPurchase.update({ where: { id: 原批次.id }, data: { refunded: true } });
    } else {
      await tx.creditPurchase.create({
        data: { businessKey, userId: 找到.user.id, type: `refund:${最终类型}`, amount: -扣回, refunded: true },
      });
    }
    return 成功(`${最终类型} 退款：扣回 ${扣回} credits，套餐 ${找到.user.plan} 不变（一次性不影响订阅）`);
  }

  // ---- 订阅类退款（globalpro / business / year / pro）----
  const 目标套餐 = 商品类型转套餐(最终类型);
  if (!目标套餐) {
    return 成功("退款：订阅商品无法映射套餐，转人工", { 需人工: true, 说明: `退款号=${退款号} 类型=${最终类型}` });
  }
  // 用退款对象里的订阅真实状态做核对（样例里退款订阅通常已是 canceled）
  const 退款订阅状态: string = o?.subscription?.status ?? "unknown";
  const 终态 = ["canceled", "expired"].includes(退款订阅状态);
  if (订阅ID) {
    const 现有 = await tx.subscriptionState.findUnique({ where: { subscriptionId: 订阅ID } });
    if (现有 && 事件ms !== BigInt(0) && 事件ms < 现有.eventCreatedAt) {
      return 成功("乱序忽略：退款事件早于已处理的订阅事件", { 乱序忽略: true });
    }
    const r = await 写订阅状态(tx, 订阅ID, 找到.user.id, "FREE", `refund:${退款订阅状态}`, 商品ID, 事件ms);
    if (r === "out_of_order") return 成功("乱序忽略：退款事件过期", { 乱序忽略: true });
  }
  // 只有当退款订阅是用户当前生效订阅，且状态为终态时，才降级
  const 是当前订阅 = !订阅ID || 找到.user.lsSubscriptionId === 订阅ID || !找到.user.lsSubscriptionId;
  if (!终态) {
    return 成功(`退款：${目标套餐} 订阅状态=${退款订阅状态}（非终态），暂不降级，转人工核对`, {
      需人工: true, 说明: `退款号=${退款号}，未改动用户套餐`,
    });
  }
  if (是当前订阅) {
    await tx.user.update({
      where: { id: 找到.user.id },
      data: { plan: "FREE", lsSubscriptionStatus: `refunded:${退款订阅状态}` },
    });
    return 成功(`${目标套餐} 退款：当前订阅已取消/过期，降为 FREE`);
  }
  return 成功(`${目标套餐} 退款：非当前生效订阅，仅记录不降级`);
}

// ------------------------------------------------------------
// 对外入口：事件幂等 + 事务编排
// ------------------------------------------------------------
const PROCESSING_超时毫秒 = 5 * 60 * 1000;

function 是唯一键冲突(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  ) || (e instanceof Error && /unique constraint|UNIQUE constraint failed/i.test(e.message));
}

/** 标记某事件行为成功 / 需人工（失败不影响已提交的权益） */
async function 标记完成(prisma: PrismaClient, eventId: string, 结果: 处理结果) {
  await prisma.webhookEvent.update({
    where: { eventId },
    data: {
      status: 结果.需人工 ? "NEEDS_REVIEW" : "SUCCESS",
      result: JSON.stringify(结果),
      error: 结果.需人工 ? (结果.说明 ?? "需人工核对") : null,
      processedAt: new Date(),
    },
  }).catch(() => undefined);
}

export async function 处理Creem事件(
  prisma: PrismaClient,
  事件: any,
  配置: 商品配置 = 从环境读商品配置(),
  选项: { now?: Date; 事务超时?: number } = {}
): Promise<处理结果> {
  const eventId: string | undefined = 事件?.id;
  if (!eventId || typeof eventId !== "string") {
    return { ok: false, 动作: "缺少事件 ID", http状态: 400, 说明: "事件缺少顶层 id" };
  }
  const 事件名: string = 事件?.eventType ?? "unknown";
  const now = 选项.now ?? new Date();
  const 事务超时 = 选项.事务超时 ?? 20000; // 放宽事务超时，兼容 SQLite 文件锁串行（生产 PG 用不到）

  // 计算 businessKey（与 应用权益 内部使用的键保持一致）
  const o = 事件?.object ?? {};
  const 商品ID = 提取商品ID(o);
  const 商品类型 = 商品ID转类型(商品ID, 配置);
  let businessKey: string | null = null;
  if (事件名 === "refund.created") {
    const 退款号 = 提取退款号(o) ?? o?.id;
    if (退款号) businessKey = `refund:${退款号}`;
  } else if (事件名 === "checkout.completed") {
    const 元数据 = 提取元数据(o);
    if (是一次性类型(商品类型) || ["starter", "pack", "pack20"].includes(元数据?.type)) {
      const orderId = o?.order?.id ?? o?.id;
      if (orderId) businessKey = `credit:${orderId}`;
    }
  }

  // 查已存在记录：eventId 或 businessKey 命中都算（后者抗 dashboard 手动重发换新 id）
  const 查已有 = async () =>
    prisma.webhookEvent.findFirst({
      where: {
        OR: [
          { eventId },
          ...(businessKey ? [{ businessKey }] : []),
        ],
      },
    });

  // ① 快速幂等路径：已成功/需人工 直接返回，不重复改数据
  const 预检 = await 查已有();
  if (预检?.status === "SUCCESS" || 预检?.status === "NEEDS_REVIEW") {
    // 手动重发换新 eventId：补登这个新 id 便于审计（冲突忽略）
    if (预检.eventId !== eventId) {
      await prisma.webhookEvent.create({
        data: {
          eventId, businessKey: null, eventType: 事件名, status: "SUCCESS",
          result: JSON.stringify(成功("重复事件补登（业务已处理）", { 重复: true })), processedAt: new Date(),
        },
      }).catch(() => undefined);
    }
    return 成功("事件已处理（幂等命中，未重复改数据）", { 重复: true });
  }

  try {
    const 结果 = await prisma.$transaction(async (tx) => {
      // 抢幂等锁：插入事件登记行（eventId / businessKey 唯一 → 并发只有一个能进来）
      await tx.webhookEvent.create({
        data: { eventId, businessKey, eventType: 事件名, status: "PROCESSING", receivedAt: now },
      });
      // 原子应用权益
      return await 应用权益(tx, 事件, 配置);
    }, { timeout: 事务超时, maxWait: 事务超时 });

    await 标记完成(prisma, eventId, 结果);
    return 结果;
  } catch (错误) {
    if (是唯一键冲突(错误)) {
      // 并发/重复：事件已被别人抢先登记。重新查最终状态
      const 现有 = await 查已有();
      if (!现有) {
        // 极端竞态：行被回滚了，重新尝试一次
        return 处理Creem事件(prisma, 事件, 配置, 选项);
      }
      if (现有.status === "SUCCESS" || 现有.status === "NEEDS_REVIEW") {
        // 补登这个新 eventId（手动重发场景），方便审计，冲突就忽略
        if (现有.eventId !== eventId) {
          await prisma.webhookEvent.create({
            data: { eventId, businessKey: null, eventType: 事件名, status: "SUCCESS",
                    result: JSON.stringify(成功("重复事件补登（业务已处理）", { 重复: true })), processedAt: new Date() },
          }).catch(() => undefined);
        }
        return 成功("事件已处理（幂等命中，未重复改数据）", { 重复: true });
      }
      // PROCESSING：未超时 → 让 Creem 稍后重试；超时 → 视为崩溃残留，允许接管
      if (现有.status === "PROCESSING") {
        const 超时 = now.getTime() - 现有.receivedAt.getTime() > PROCESSING_超时毫秒;
        if (!超时) {
          return { ok: false, 动作: "事件处理中（并发/重试）", 重试: true, http状态: 409 };
        }
      }
      // FAILED 或超时 PROCESSING：原子接管该行，然后复用它处理
      const 接管 = await prisma.webhookEvent.updateMany({
        where: {
          eventId: 现有.eventId,
          status: { in: ["PROCESSING", "FAILED"] },
          ...(现有.status === "PROCESSING" ? { receivedAt: { lt: new Date(now.getTime() - PROCESSING_超时毫秒) } } : {}),
        },
        data: { status: "PROCESSING", receivedAt: now, eventType: 事件名 },
      });
      if (接管.count === 0) {
        return { ok: false, 动作: "事件正被其他请求处理", 重试: true, http状态: 409 };
      }
      try {
        const 结果 = await prisma.$transaction(async (tx) => 应用权益(tx, 事件, 配置), { timeout: 事务超时, maxWait: 事务超时 });
        await 标记完成(prisma, 现有.eventId, 结果);
        return 结果;
      } catch (错误2) {
        await prisma.webhookEvent.update({
          where: { eventId: 现有.eventId },
          data: { status: "FAILED", error: String(错误2 instanceof Error ? 错误2.message : 错误2) },
        }).catch(() => undefined);
        return { ok: false, 动作: "处理失败，等待重试", 重试: true, http状态: 500 };
      }
    }

    // 非幂等冲突的业务异常：事务已回滚，事件行不存在 → 下次可安全重试
    console.error("[Creem webhook] 处理异常，事务已回滚，可安全重试:", 错误);
    return { ok: false, 动作: "处理异常，等待重试", 重试: true, http状态: 500 };
  }
}
