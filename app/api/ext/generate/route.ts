// ============================================================
// POST /api/ext/generate —— Chrome 扩展专用接口
//
// 为什么单独开一个而不是复用 /api/trial：
//   ① 扩展是跨域调用（chrome-extension:// 源），必须放 CORS 头
//   ② 干的活不一样：这里改写 listing（标题/五点/描述），不是社媒文案
//   ③ 限流策略独立：免费 3 次/天/IP，全站日闸防账单失控
// ============================================================

import { NextResponse } from "next/server";
import { 优化Listing, type Listing类型 } from "@/lib/ai";

const 允许类型 = new Set<Listing类型>(["title", "bullets", "description"]);
const 每IP每日上限 = 3;
const 全站每日上限 = Number(process.env.EXT_DAILY_CAP || 400);
const 单次字数上限 = 3000;

const 限流表 = new Map<string, { 日: string; 次数: number }>();
let 全站计数 = { 日: "", 次数: 0 };

const 今日 = () => new Date().toISOString().slice(0, 10);

// 扩展的源是 chrome-extension://<id>，无法枚举白名单，只能放开 *
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function 取IP(请求: Request): string {
  const 转发头 = 请求.headers.get("x-forwarded-for");
  return (转发头 ? 转发头.split(",")[0] : "").trim() || "unknown";
}

function 取剩余(ip: string): number {
  const 日 = 今日();
  const 记录 = 限流表.get(ip);
  if (!记录 || 记录.日 !== 日) return 每IP每日上限;
  return Math.max(0, 每IP每日上限 - 记录.次数);
}

function 记一笔(ip: string) {
  const 日 = 今日();
  if (全站计数.日 !== 日) 全站计数 = { 日, 次数: 0 };
  全站计数.次数 += 1;

  const 记录 = 限流表.get(ip);
  if (!记录 || 记录.日 !== 日) 限流表.set(ip, { 日, 次数: 1 });
  else 记录.次数 += 1;

  if (限流表.size > 20000) {
    for (const [k, v] of 限流表) if (v.日 !== 日) 限流表.delete(k);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(请求: Request) {
  const ip = 取IP(请求);

  // ① 限流闸：先看还剩几次
  if (取剩余(ip) <= 0) {
    return NextResponse.json(
      {
        error:
          "Free limit reached (3 rewrites/day). Upgrade for unlimited rewrites.",
        upgrade: "https://mtboss.cn/pricing?utm_source=chrome_ext&utm_medium=limit",
        剩余: 0,
      },
      { status: 429, headers: CORS }
    );
  }
  if (全站计数.日 !== 今日()) 全站计数 = { 日: 今日(), 次数: 0 };
  if (全站计数.次数 >= 全站每日上限) {
    return NextResponse.json(
      { error: "Service is busy today. Please try again tomorrow.", 剩余: 0 },
      { status: 503, headers: CORS }
    );
  }

  // ② 参数体检
  let 体: { text?: unknown; type?: unknown; marketplace?: unknown };
  try {
    体 = await 请求.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: CORS }
    );
  }

  const 原文 = typeof 体.text === "string" ? 体.text.trim() : "";
  const 类型 = typeof 体.type === "string" ? (体.type as Listing类型) : "title";
  const 平台 = typeof 体.marketplace === "string" && 体.marketplace.trim()
    ? 体.marketplace.trim().slice(0, 32)
    : "Amazon";

  if (原文.length < 5) {
    return NextResponse.json(
      { error: "Please select or paste at least 5 characters of listing copy." },
      { status: 400, headers: CORS }
    );
  }
  if (原文.length > 单次字数上限) {
    return NextResponse.json(
      { error: `Text too long (max ${单次字数上限} characters).` },
      { status: 400, headers: CORS }
    );
  }
  if (!允许类型.has(类型)) {
    return NextResponse.json(
      { error: "Unknown copy type." },
      { status: 400, headers: CORS }
    );
  }

  // ③ 改写
  try {
    const 结果 = await 优化Listing({ 原文, 类型, 平台 });
    if (!结果.ok) {
      return NextResponse.json(
        { error: "Generation failed, please try again." },
        { status: 502, headers: CORS }
      );
    }

    记一笔(ip);
    return NextResponse.json(
      {
        variants: 结果.文案,
        剩余: 取剩余(ip),
        upgrade: "https://mtboss.cn/pricing?utm_source=chrome_ext&utm_medium=footer",
      },
      { headers: CORS }
    );
  } catch {
    return NextResponse.json(
      { error: "Generation failed, please try again." },
      { status: 502, headers: CORS }
    );
  }
}
