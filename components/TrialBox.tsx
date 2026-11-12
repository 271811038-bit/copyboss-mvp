"use client";

// 落地页「免登录试生成」组件 —— 零门槛的第一口
// 输入产品描述 → 出 3 条真实文案 → 底部转注册 CTA

import { useState } from "react";
import Link from "next/link";
import posthog from "posthog-js";

type 状态 =
  | { 阶段: "idle" }
  | { 阶段: "loading" }
  | { 阶段: "done"; 文案们: string[] }
  | { 阶段: "error"; 消息: string };

export default function TrialBox({ platform }: { platform: string }) {
  const [产品, set产品] = useState("");
  const [状态, set状态] = useState<状态>({ 阶段: "idle" });
  const [已复制, set已复制] = useState(-1);

  const 字数 = 产品.trim().length;
  const 可提交 = 字数 >= 10 && 字数 <= 600 && 状态.阶段 !== "loading";

  async function 生成() {
    if (!可提交) return;
    set状态({ 阶段: "loading" });
    set已复制(-1);
    try {
      const 响应 = await fetch("/api/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product: 产品.trim(), platform }),
      });
      const 数据 = await 响应.json();
      if (!响应.ok) {
        set状态({
          阶段: "error",
          消息:
            数据?.error ||
            "Something went wrong. Please try again in a moment.",
        });
        return;
      }
      set状态({ 阶段: "done", 文案们: 数据.copies || [] });
      // 漏斗关键节点：免登录试用成功（未配置 PostHog key 时自动空转）
      posthog.capture("trial_generated", {
        platform,
        chars: 字数,
        copies: (数据.copies || []).length,
      });
    } catch {
      set状态({
        阶段: "error",
        消息: "Network error — please check your connection and retry.",
      });
    }
  }

  async function 复制(i: number, 文本: string) {
    try {
      await navigator.clipboard.writeText(文本);
      set已复制(i);
      setTimeout(() => set已复制(-1), 1500);
    } catch {
      // 剪贴板不可用就静默失败，不打断
    }
  }

  return (
    <div className="rounded-2xl border-2 border-fuchsia-400/50 bg-white p-6 dark:border-fuchsia-500/40 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-black dark:text-zinc-50">
          Try it right now — no signup
        </h3>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          3 free copies · {platform}
        </span>
      </div>

      <textarea
        value={产品}
        onChange={(e) => set产品(e.target.value)}
        maxLength={600}
        rows={3}
        placeholder={`Describe your product in a sentence or two — what it is, who it's for, what makes it different.`}
        className="mt-4 w-full resize-none rounded-xl border border-black/15 bg-zinc-50 p-3.5 text-sm leading-6 text-zinc-800 outline-none transition-colors placeholder:text-zinc-400 focus:border-fuchsia-400 dark:border-white/20 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
      />
      <div className="mt-1.5 text-right text-xs text-zinc-400">{字数}/600</div>

      <button
        onClick={生成}
        disabled={!可提交}
        className={`mt-2 flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white transition-all sm:w-auto sm:px-8 ${
          可提交
            ? "bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 shadow-lg shadow-fuchsia-500/25 hover:scale-[1.02]"
            : "cursor-not-allowed bg-zinc-300 dark:bg-zinc-700"
        }`}
      >
        {状态.阶段 === "loading"
          ? "Writing your copy… (~20s)"
          : `Generate 3 free ${platform} captions`}
      </button>

      {状态.阶段 === "error" && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
          {状态.消息}
        </p>
      )}

      {状态.阶段 === "done" && (
        <div className="mt-5 flex flex-col gap-3">
          {状态.文案们.map((文案, i) => (
            <div
              key={i}
              className="rounded-xl border border-black/10 bg-zinc-50 p-4 dark:border-white/15 dark:bg-zinc-900"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-fuchsia-500">
                  Option {i + 1}
                </span>
                <button
                  onClick={() => 复制(i, 文案)}
                  className="rounded-full border border-black/15 px-3 py-1 text-xs text-zinc-600 transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-white/20 dark:text-zinc-300"
                >
                  {已复制 === i ? "Copied ✓" : "Copy"}
                </button>
              </div>
              <p className="whitespace-pre-line text-sm leading-6 text-zinc-700 dark:text-zinc-200">
                {文案}
              </p>
            </div>
          ))}

          <div className="mt-2 rounded-xl bg-violet-50 p-4 text-center dark:bg-violet-950/40">
            <p className="text-sm font-medium text-violet-900 dark:text-violet-200">
              Like what you see?
            </p>
            <p className="mt-1 text-xs leading-5 text-violet-700 dark:text-violet-300">
              Save your Brand Voice once, then generate for all 5 platforms in
              one run — 4 tones, 7 languages.
            </p>
            <Link
              href="/register"
              className="mt-3 inline-flex h-10 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-6 text-sm font-semibold text-white shadow-md shadow-fuchsia-500/25 transition-transform hover:scale-[1.03]"
            >
              Create free account →
            </Link>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs leading-5 text-zinc-400 dark:text-zinc-500">
        No credit card. No account needed for this demo. AI output can contain
        inaccuracies — quick review before publishing.
      </p>
    </div>
  );
}
