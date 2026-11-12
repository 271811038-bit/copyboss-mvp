// Sentry 客户端初始化（浏览器）
// Next.js 16 用 instrumentation-client.ts 作为客户端入口。

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  tracesSampleRate: 0.2,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || "production",
  // 静态资源 404、浏览器插件报错不上报，减少噪音
  ignoreErrors: ["ResizeObserver loop", "Non-Error promise rejection captured"],
});
