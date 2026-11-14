// Sentry 验证开关：故意抛一次错误，用来确认错误监控链路是通的。
// 用法：/api/sentry-test?key=<ADMIN_SECRET>
// 不带 key 或 key 不对时返回 404，不会被搜索引擎或外人触发。

import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (key !== process.env.ADMIN_SECRET) {
    return new Response("not found", { status: 404 });
  }
  throw new Error(
    "sentry-test: CopyBoss 错误监控测试事件（在 Sentry 看到这条 = 链路已通）"
  );
}
