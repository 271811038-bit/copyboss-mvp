// PostHog 产品分析（客户端）
// 作用：记录每个访客从落地页 → 试用 → 注册 → 付费的完整路径，
// 用来回答"哪一步在漏人"。没有配置 key 时自动不启用，不影响线上。

"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

let 已初始化 = false;

export default function PostHogProvider() {
  const pathname = usePathname();

  useEffect(() => {
    if (!KEY || 已初始化) return;
    已初始化 = true;
    posthog.init(KEY, {
      api_host: HOST,
      // 关闭自动 pageview，改由下面的 useEffect 按路由手动上报，
      // 否则 Next.js 客户端跳转会被重复计数。
      capture_pageview: false,
      capture_pageleave: true,
      person_profiles: "identified_only",
    });
  }, []);

  // 路由变化时补一次 pageview（首次进入也算）
  useEffect(() => {
    if (!KEY) return;
    posthog.capture("$pageview", { $current_url: window.location.href });
  }, [pathname]);

  return null;
}
