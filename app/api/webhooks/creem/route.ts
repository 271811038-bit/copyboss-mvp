// ============================================================
// POST /api/webhooks/creem —— 支付回调入口（第三阶段支付安全修复后）
//
// 本文件只负责三件事：
//   1. HMAC-SHA256 验签（防伪造）—— 唯一信任来源
//   2. 解析 Creem 事件 JSON
//   3. 调用 lib/webhook-logic.ts 的业务逻辑，并把结果映射成 HTTP 状态
//
// 幂等 / 退款分流 / 订阅识别 全部在 lib/webhook-logic.ts 中，可独立测试。
//
// 返回约定（Creem 依赖 2xx 确认投递，非 2xx 会重试 5 次）：
//   200 成功 / 幂等命中 / 需人工（记录异常，不再重试）
//   409 事件处理中（并发冲突，请稍后重试）
//   500 处理异常（请重试）
//   401 验签失败 / 400 请求体非法
// ============================================================

import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { 处理Creem事件, 从环境读商品配置 } from "@/lib/webhook-logic";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// 验签：用共享密钥重算签名，和 Creem 发来的对得上才是真消息
function 验签(原始请求体: string, 签名头: string | null): boolean {
  const 密钥 = process.env.CREEM_WEBHOOK_SECRET;
  if (!密钥 || !签名头) return false;

  // Creem 的签名是纯 hex 字符串，无前缀
  const 期望签名 = createHmac("sha256", 密钥).update(原始请求体).digest("hex");
  if (期望签名.length !== 签名头.length) return false;
  try {
    return timingSafeEqual(Buffer.from(期望签名), Buffer.from(签名头));
  } catch {
    return false;
  }
}

export async function POST(请求: Request) {
  // ① 原始请求体（验签必须用原文，重新 stringify 顺序会变导致签名对不上）
  const 原文 = await 请求.text();
  const 签名 = 请求.headers.get("creem-signature");

  if (!验签(原文, 签名)) {
    try {
      const 疑似 = JSON.parse(原文);
      console.error("[Creem webhook] 验签失败:", JSON.stringify({
        eventType: 疑似?.eventType ?? "unknown",
        事件ID: 疑似?.id ?? null,
        订阅ID: 疑似?.object?.id ?? null,
      }));
    } catch {
      console.error("[Creem webhook] 验签失败且请求体不是合法 JSON");
    }
    return NextResponse.json({ error: "签名校验失败" }, { status: 401 });
  }

  // ② 解析
  let 事件: any;
  try {
    事件 = JSON.parse(原文);
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  // ③ 业务处理（幂等 / 退款分流 / 订阅识别）
  let 结果;
  try {
    结果 = await 处理Creem事件(prisma, 事件, 从环境读商品配置());
  } catch (错误) {
    // 兜底：任何漏出的异常都让 Creem 重试，而不是吞掉
    console.error("[Creem webhook] 未捕获异常:", 错误);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }

  const 状态 = 结果.http状态 ?? 200;
  if (状态 >= 500) {
    console.error("[Creem webhook] 结果: 失败待重试", JSON.stringify(结果));
  } else if (结果.需人工) {
    console.warn("[Creem webhook] 结果: 需人工核对", JSON.stringify(结果));
  } else {
    console.log("[Creem webhook] 结果:", JSON.stringify(结果));
  }

  return NextResponse.json(结果, { status: 状态 });
}
