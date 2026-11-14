// 服务页转化埋点（客户端）
// 目的：搞清楚「没人来」还是「来了不转化」——这两种情况的解法完全不同。
// 做法：在 document 上做一次点击代理，凡带 data-ph 属性的元素被点到就上报。
// 没有配置 PostHog key 时静默跳过，不影响页面。

"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

export default function ServiceTrack() {
  useEffect(() => {
    if (!KEY) return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.("[data-ph]") as HTMLElement | null;
      if (!el) return;
      posthog.capture("service_cta_click", {
        action: el.dataset.ph || "unknown",
        plan: el.dataset.plan || undefined,
      });
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
