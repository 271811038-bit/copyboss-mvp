// ============================================================
// POST /api/trial —— 落地页「免登录试生成」接口
//
// 设计目标：给 SEO 落地页的访客一个零门槛的第一口，
// 同时三道闸保住 AI 账单：
//   ① 每个 IP 每天 3 次（内存计数，重启清零——够用，防的是薅不是核弹）
//   ② 全站每日总闸（环境变量 TRIAL_DAILY_CAP，默认 300 次）
//   ③ 单次只出 1 个平台 × 3 条，不落库、不占正式额度
// ============================================================

import { NextResponse } from "next/server";
import { 生成文案 } from "@/lib/ai";

// —— 平台白名单（与 lib/ai.ts 的岗位说明书 key 保持一致）——
const 平台白名单 = new Set(["Instagram", "TikTok", "LinkedIn", "X", "YouTube"]);

// —— 内存限流表 ——
const 限流表 = new Map<string, { 日: string; 次数: number }>();
const 今日 = () => new Date().toISOString().slice(0, 10);
const 每IP每日上限 = 3;
const 全站每日上限 = Number(process.env.TRIAL_DAILY_CAP || 300);
let 全站计数 = { 日: 今日(), 次数: 0 };

function 取IP(请求: Request): string {
  const 转发头 = 请求.headers.get("x-forwarded-for");
  return (转发头 ? 转发头.split(",")[0] : "").trim() || "unknown";
}

function 超限了吗(ip: string): boolean {
  const 日 = 今日();
  if (全站计数.日 !== 日) 全站计数 = { 日, 次数: 0 };
  if (全站计数.次数 >= 全站每日上限) return true;

  const 记录 = 限流表.get(ip);
  if (!记录 || 记录.日 !== 日) return false;
  return 记录.次数 >= 每IP每日上限;
}

function 记一笔(ip: string) {
  const 日 = 今日();
  全站计数.次数 += 1;
  const 记录 = 限流表.get(ip);
  if (!记录 || 记录.日 !== 日) {
    限流表.set(ip, { 日, 次数: 1 });
  } else {
    记录.次数 += 1;
  }
  // 顺手清过期，防止 Map 无限膨胀
  if (限流表.size > 10000) {
    for (const [k, v] of 限流表) {
      if (v.日 !== 日) 限流表.delete(k);
    }
  }
}

export async function POST(请求: Request) {
  // ① 限流闸
  const ip = 取IP(请求);
  if (超限了吗(ip)) {
    return NextResponse.json(
      {
        error:
          "Free trial limit reached for today. Create a free account to keep going — it includes daily credits.",
        限流: true,
      },
      { status: 429 }
    );
  }

  // ② 参数体检
  let 体: { product?: string; platform?: string };
  try {
    体 = await 请求.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const 产品 = typeof 体.product === "string" ? 体.product.trim() : "";
  const 平台 = typeof 体.platform === "string" ? 体.platform : "";

  if (产品.length < 10 || 产品.length > 600) {
    return NextResponse.json(
      { error: "Describe your product in 10–600 characters." },
      { status: 400 }
    );
  }
  if (!平台白名单.has(平台)) {
    return NextResponse.json({ error: "Unknown platform" }, { status: 400 });
  }

  // ③ 生成（1 个平台 × friendly 语气 × 3 条；不落库）
  try {
    const 结果 = await 生成文案({
      产品,
      平台,
      风格: "friendly",
      数量: 3,
      语言: "auto",
    });

    if (!结果.ok) {
      return NextResponse.json(
        { error: "Generation failed, please try again in a moment." },
        { status: 502 }
      );
    }

    记一笔(ip);
    return NextResponse.json({ copies: 结果.文案, 用的AI: 结果.用的AI });
  } catch {
    return NextResponse.json(
      { error: "Generation failed, please try again in a moment." },
      { status: 502 }
    );
  }
}
