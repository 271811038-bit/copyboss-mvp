// Sentry 服务端初始化（Node 运行时）
// 只在配置了 DSN 时启用，未配置时不初始化，避免本地/预览环境报错。

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    // 早期流量小，全采样便于看清问题；量大了再降到 0.2
    tracesSampleRate: 1.0,
    enabled: process.env.NODE_ENV === "production",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
  });
}
