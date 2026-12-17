// ============================================================
// 定价页（服务端组件）—— 2026-12-17 CopyBoss Global 改版
//
// 布局：
//   1) 新套餐四张卡：Free / Starter Pack $19 一次性 / Pro Global $29/月 / Business $59/月
//   2) 旧套餐保留区（Classic）：Pro $9.99/月、Pro Yearly $99/年 —— 老订阅者权益、
//      价格、加油包全部原样保留，不删除、不改动
//   3) 对比表 + FAQ
//
// 支付：全部仍走 /api/checkout/creem?type=xxx
//   新类型：starter / globalpro / business（对应 Creem 产品 ID 用环境变量配置）
//   没配产品 ID 时按钮降级为 "Coming soon"，页面不炸
// ============================================================

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 套餐名 } from "@/lib/limits";
import Link from "next/link";

export const dynamic = "force-dynamic";

const 对比行: { 功能: string; 免费: string; 入门包: string; 专业: string; 商业: string }[] = [
  { 功能: "Credits", 免费: "1 / day", 入门包: "40 one-time", 专业: "40 / day", 商业: "120 / day" },
  { 功能: "1 credit =", 免费: "1 channel", 入门包: "1 channel", 专业: "1 channel", 商业: "1 channel" },
  { 功能: "Channels (Amazon, Shopify, Instagram, TikTok)", 免费: "All 4", 入门包: "All 4", 专业: "All 4", 商业: "All 4" },
  { 功能: "Languages (Chinese, Thai, Malay, Indonesian, English)", 免费: "All 5", 入门包: "All 5", 专业: "All 5", 商业: "All 5" },
  { 功能: "Markets (US, UK, Canada, Australia)", 免费: "All 4", 入门包: "All 4", 专业: "All 4", 商业: "All 4" },
  { 功能: "Marketing Quality Check", 免费: "✅", 入门包: "✅", 专业: "✅", 商业: "✅" },
  { 功能: "Edit, rewrite, export TXT / PDF", 免费: "✅", 入门包: "✅", 专业: "✅", 商业: "✅" },
  { 功能: "History & brand voice", 免费: "✅", 入门包: "✅", 专业: "✅", 商业: "✅" },
  { 功能: "Priority support", 免费: "—", 入门包: "—", 专业: "—", 商业: "✅" },
];

const 对比项旧 = [
  { 功能: "Daily credits (1 credit = 1 platform × 1 tone = 3 copies)", 免费: "1", 月付: "10", 包年: "15" },
  { 功能: "Top-up pack", 免费: "—", 月付: "$1 / 10 gens", 包年: "$1 / 20 gens" },
  { 功能: "Platforms", 免费: "All 5", 月付: "All 5", 包年: "All 5" },
  { 功能: "Tones", 免费: "All 4", 月付: "All 4", 包年: "All 4" },
  { 功能: "History", 免费: "✅", 月付: "✅", 包年: "✅" },
  { 功能: "Early access to new features", 免费: "—", 月付: "✅", 包年: "✅ Priority" },
];

export default async function PricingPage() {
  const 会话 = await auth();

  let plan = "FREE";
  if (会话?.user?.id) {
    const 用户 = await prisma.user.findUnique({
      where: { id: 会话.user.id },
      select: { plan: true },
    });
    plan = 用户?.plan ?? "FREE";
  }

  // 收银台就绪检查（没配 = 对应 Creem 产品还没建，按钮降级）
  const 有Key = Boolean(process.env.CREEM_API_KEY);
  const 新就绪 = {
    starter: 有Key && Boolean(process.env.CREEM_STARTER_PRODUCT_ID),
    globalpro: 有Key && Boolean(process.env.CREEM_PRO_GLOBAL_PRODUCT_ID),
    business: 有Key && Boolean(process.env.CREEM_BUSINESS_PRODUCT_ID),
  };
  const 月付就绪 = 有Key && Boolean(process.env.CREEM_PRODUCT_ID);
  const 包年就绪 = 有Key && Boolean(process.env.CREEM_YEARLY_PRODUCT_ID);

  const 是包年会员 = plan === "PRO_YEARLY";
  const 加油包规格 = 是包年会员 ? "20" : "10";
  const 是付费用户 = ["PRO", "PRO_YEARLY", "PRO_GLOBAL", "BUSINESS"].includes(plan);

  const 新卡按钮 = (类型: "globalpro" | "business", 目标Plan: string, 未登录文案: string, 就绪: boolean, 价格文案: string) => {
    if (plan === 目标Plan) {
      return (
        <div className="flex flex-col gap-2">
          <span className="block w-full rounded-full bg-amber-100 py-2.5 text-center text-sm font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
            Current plan
          </span>
          <a
            href="/api/portal/creem"
            className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
          >
            Manage subscription
          </a>
        </div>
      );
    }
    if (!会话?.user) {
      return (
        <Link
          href="/register"
          className="block w-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-85"
        >
          {未登录文案}
        </Link>
      );
    }
    if (!就绪) {
      return (
        <span className="block w-full cursor-not-allowed rounded-full bg-black/10 py-2.5 text-center text-sm font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
          Payments coming soon
        </span>
      );
    }
    return (
      <a
        href={`/api/checkout/creem?type=${类型}`}
        className="block w-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 py-2.5 text-center text-sm font-semibold text-white shadow-md shadow-fuchsia-500/20 transition-all hover:opacity-90"
      >
        {价格文案}
      </a>
    );
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
      {/* 标题 */}
      <div className="mb-8 flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Choose your plan
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          1 credit = 1 channel of finished content. Start free, upgrade when it pays for itself.
        </p>
        {是付费用户 && (
          <p className="mx-auto mt-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
            👑 You&apos;re on {套餐名[plan] ?? plan}
          </p>
        )}
      </div>

      {/* 新套餐四张卡 */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Free */}
        <div className="rounded-2xl border border-black/10 p-5 dark:border-white/15">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-100">Free</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Try one channel a day</p>
          <p className="mt-4 text-4xl font-bold text-black dark:text-zinc-50">
            $0
            <span className="text-base font-normal text-zinc-400"> /mo</span>
          </p>
          <ul className="mt-5 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li>🎁 1 credit / day</li>
            <li>📱 All 4 channels</li>
            <li>🛡️ Quality check included</li>
            <li>📚 History saved</li>
          </ul>
          <div className="mt-6">
            {会话?.user ? (
              <Link
                href="/global"
                className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
              >
                Start generating
              </Link>
            ) : (
              <Link
                href="/register"
                className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
              >
                Sign up free
              </Link>
            )}
          </div>
        </div>

        {/* Starter Pack */}
        <div className="rounded-2xl border border-amber-300/70 bg-gradient-to-b from-amber-50/70 to-white p-5 dark:border-amber-500/40 dark:from-amber-950/30 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-100">Starter Pack</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">One-time, no subscription</p>
          <p className="mt-4 text-4xl font-bold text-black dark:text-zinc-50">
            $19
            <span className="text-base font-normal text-zinc-400"> once</span>
          </p>
          <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">40 credits · never expire</p>
          <ul className="mt-5 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li>📦 40 credits, one-time</li>
            <li>🗂️ ~10 full 4-channel projects</li>
            <li>🛡️ Quality check included</li>
            <li>⏳ Credits never expire</li>
          </ul>
          <div className="mt-6">
            {!会话?.user ? (
              <Link
                href="/register"
                className="block w-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-85"
              >
                Sign up to buy
              </Link>
            ) : 新就绪.starter ? (
              <a
                href="/api/checkout/creem?type=starter"
                className="block w-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-85"
              >
                Buy Starter Pack · $19
              </a>
            ) : (
              <span className="block w-full cursor-not-allowed rounded-full bg-black/10 py-2.5 text-center text-sm font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                Payments coming soon
              </span>
            )}
          </div>
        </div>

        {/* Pro Global */}
        <div className="relative rounded-2xl border-2 border-violet-500/60 bg-gradient-to-b from-violet-50/60 to-white p-5 dark:border-violet-500/50 dark:from-violet-950/30 dark:bg-zinc-900">
          <span className="absolute -top-3 left-5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-1 text-xs font-semibold text-white shadow-sm">
            Most popular
          </span>
          <h2 className="text-lg font-semibold text-black dark:text-zinc-100">Pro Global</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">For active cross-border sellers</p>
          <p className="mt-4 text-4xl font-bold text-black dark:text-zinc-50">
            $29
            <span className="text-base font-normal text-zinc-400"> /mo</span>
          </p>
          <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">Billed monthly · Cancel anytime</p>
          <ul className="mt-5 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li>🚀 40 credits / day</li>
            <li>🗂️ ~10 full projects every day</li>
            <li>🛡️ Quality check included</li>
            <li>⚡ Early access to new features</li>
          </ul>
          <div className="mt-6">
            {新卡按钮("globalpro", "PRO_GLOBAL", "Sign up to upgrade", 新就绪.globalpro, "Upgrade · $29/mo")}
          </div>
        </div>

        {/* Business */}
        <div className="relative rounded-2xl border-2 border-emerald-500/50 bg-gradient-to-b from-emerald-50/60 to-white p-5 dark:border-emerald-500/50 dark:from-emerald-950/30 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-100">Business</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">For multi-store and small teams</p>
          <p className="mt-4 text-4xl font-bold text-black dark:text-zinc-50">
            $59
            <span className="text-base font-normal text-zinc-400"> /mo</span>
          </p>
          <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">Billed monthly · Cancel anytime</p>
          <ul className="mt-5 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li>🚀 120 credits / day</li>
            <li>🗂️ ~30 full projects every day</li>
            <li>🛡️ Quality check included</li>
            <li>💬 Priority support</li>
          </ul>
          <div className="mt-6">
            {新卡按钮("business", "BUSINESS", "Sign up to upgrade", 新就绪.business, "Go Business · $59/mo")}
          </div>
        </div>
      </div>

      {/* 新套餐对比表 */}
      <section className="relative mb-10 overflow-hidden rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/60 via-white to-orange-50/50 p-4 dark:border-violet-500/20 dark:from-violet-950/30 dark:via-zinc-900 dark:to-orange-950/20 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-orange-400" />
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
          <span className="inline-block h-4 w-1 rounded-full bg-gradient-to-b from-violet-500 to-orange-400" />
          CopyBoss Global plans
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left dark:border-white/15">
                <th className="pb-3 font-medium text-zinc-500 dark:text-zinc-400">Feature</th>
                <th className="pb-3 font-medium text-zinc-600 dark:text-zinc-300">Free</th>
                <th className="pb-3 font-medium text-amber-700 dark:text-amber-300">Starter</th>
                <th className="pb-3 font-medium text-violet-700 dark:text-violet-300">Pro Global</th>
                <th className="pb-3 font-medium text-emerald-700 dark:text-emerald-300">Business</th>
              </tr>
            </thead>
            <tbody>
              {对比行.map((行) => (
                <tr key={行.功能} className="border-b border-black/5 last:border-0 dark:border-white/5">
                  <td className="py-2.5 pr-3 text-zinc-700 dark:text-zinc-300">{行.功能}</td>
                  <td className="py-2.5 text-zinc-500 dark:text-zinc-400">{行.免费}</td>
                  <td className="py-2.5 text-amber-700 dark:text-amber-300">{行.入门包}</td>
                  <td className="py-2.5 font-medium text-violet-700 dark:text-violet-300">{行.专业}</td>
                  <td className="py-2.5 font-medium text-emerald-700 dark:text-emerald-300">{行.商业}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ===== 旧套餐保留区（Classic）===== */}
      <section className="mb-10 rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">CopyBoss Classic plans</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            The original social-copy plans (Instagram, TikTok, LinkedIn, X, YouTube). Existing subscribers keep their exact plan, price and credits — nothing changed. New subscribers can still choose them here.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Classic Pro 月付 */}
          <div className="rounded-2xl border border-black/10 p-5 dark:border-white/15">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-semibold text-black dark:text-zinc-100">Pro (Classic)</h3>
              <span className="text-lg font-bold text-black dark:text-zinc-50">
                $9.99<span className="text-xs font-normal text-zinc-400"> /mo</span>
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li>🚀 10 credits / day (30 social copies)</li>
              <li>⛽ Top-up pack $1 / 10 gens</li>
              <li>🎯 5 social platforms · 4 tones</li>
            </ul>
            <div className="mt-4">
              {plan === "PRO" ? (
                <div className="flex flex-col gap-2">
                  <span className="block w-full rounded-full bg-amber-100 py-2.5 text-center text-sm font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                    Current plan
                  </span>
                  <a
                    href="/api/checkout/creem?type=year"
                    className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                  >
                    ⚡ Switch to Yearly · $99/yr
                  </a>
                </div>
              ) : plan === "PRO_YEARLY" ? (
                <span className="block w-full rounded-full border border-black/15 py-2.5 text-center text-sm font-medium text-zinc-500 dark:border-white/20 dark:text-zinc-400">
                  You&apos;re on Pro Yearly 🎉
                </span>
              ) : !会话?.user ? (
                <Link
                  href="/register"
                  className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                >
                  Sign up to upgrade
                </Link>
              ) : 月付就绪 ? (
                <a
                  href="/api/checkout/creem"
                  className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                >
                  Upgrade Pro · $9.99/mo
                </a>
              ) : (
                <span className="block w-full cursor-not-allowed rounded-full bg-black/10 py-2.5 text-center text-sm font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                  Payments coming soon
                </span>
              )}
            </div>
          </div>

          {/* Classic Pro 包年 */}
          <div className="rounded-2xl border border-black/10 p-5 dark:border-white/15">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-semibold text-black dark:text-zinc-100">Pro Yearly (Classic)</h3>
              <span className="text-lg font-bold text-black dark:text-zinc-50">
                $99<span className="text-xs font-normal text-zinc-400"> /yr</span>
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li>🚀 15 credits / day (45 social copies)</li>
              <li>⛽ Top-up pack $1 / 20 gens</li>
              <li>⚡ Priority early access</li>
            </ul>
            <div className="mt-4">
              {plan === "PRO_YEARLY" ? (
                <div className="flex flex-col gap-2">
                  <span className="block w-full rounded-full bg-emerald-100 py-2.5 text-center text-sm font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                    Current plan
                  </span>
                  <a
                    href="/api/portal/creem"
                    className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                  >
                    Manage subscription
                  </a>
                  <a
                    href="/api/checkout/creem?type=pack"
                    className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                  >
                    ⛽ Top-up · $1 / 20 gens
                  </a>
                </div>
              ) : plan === "PRO" ? (
                <span className="block w-full rounded-full border border-black/15 py-2.5 text-center text-xs font-medium text-zinc-500 dark:border-white/20 dark:text-zinc-400">
                  Switch from the Classic Pro card on the left →
                </span>
              ) : !会话?.user ? (
                <Link
                  href="/register"
                  className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                >
                  Sign up to upgrade
                </Link>
              ) : 包年就绪 ? (
                <a
                  href="/api/checkout/creem?type=year"
                  className="block w-full rounded-full border border-black/20 py-2.5 text-center text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
                >
                  Go Yearly · $99/yr
                </a>
              ) : (
                <span className="block w-full cursor-not-allowed rounded-full bg-black/10 py-2.5 text-center text-sm font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                  Payments coming soon
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Classic 会员：订阅管理 + 加油包 */}
        {(plan === "PRO" || plan === "PRO_YEARLY") && (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-black/10 p-4 text-center dark:border-white/15">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Need more today? 1 credit = 1 platform × 1 tone (3 copies). Top-up credits never expire and are used automatically once your daily quota runs out.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href="/api/checkout/creem?type=pack"
                className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-85"
              >
                ⛽ Top-up · $1 / {加油包规格} gens
              </a>
              <a
                href="/api/portal/creem"
                className="rounded-full border border-black/20 px-5 py-2 text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
              >
                Manage subscription (cancel / card / invoices)
              </a>
            </div>
          </div>
        )}

        {/* Classic 对比表 */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left dark:border-white/15">
                <th className="pb-2.5 font-medium text-zinc-500 dark:text-zinc-400">Classic feature</th>
                <th className="pb-2.5 font-medium text-zinc-600 dark:text-zinc-300">Free</th>
                <th className="pb-2.5 font-medium text-zinc-700 dark:text-zinc-200">Pro</th>
                <th className="pb-2.5 font-medium text-orange-700 dark:text-orange-300">Pro Yearly 👑</th>
              </tr>
            </thead>
            <tbody>
              {对比项旧.map((行) => (
                <tr key={行.功能} className="border-b border-black/5 last:border-0 dark:border-white/5">
                  <td className="py-2 text-zinc-700 dark:text-zinc-300">{行.功能}</td>
                  <td className="py-2 text-zinc-500 dark:text-zinc-400">{行.免费}</td>
                  <td className="py-2 text-violet-700 dark:text-violet-300">{行.月付}</td>
                  <td className="py-2 font-medium text-orange-700 dark:text-orange-300">{行.包年}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-4 space-y-4 text-sm text-zinc-600 dark:text-zinc-400">
        <p>
          <strong className="text-violet-700 dark:text-violet-300">What is a credit?</strong>{" "}
          In CopyBoss Global, 1 credit = 1 channel of finished content: one Amazon listing set (title + 5 key features + description), or one Shopify set, or one Instagram post, or one TikTok script package. Rewriting a single field and running the Marketing Quality Check are free. In the Classic generator, 1 credit = 1 platform × 1 tone = 3 social copies.
        </p>
        <p>
          <strong className="text-fuchsia-700 dark:text-fuchsia-300">Do Starter Pack credits expire?</strong>{" "}
          No. Starter Pack credits stay in your account and are used automatically only after your daily credits run out.
        </p>
        <p>
          <strong className="text-orange-600 dark:text-orange-300">What happens to my existing plan?</strong>{" "}
          Nothing changes. Classic Pro and Pro Yearly subscribers keep the same price, daily credits, top-up packs and access to every feature they had. You can also use your daily credits on CopyBoss Global channels.
        </p>
        <p>
          <strong className="text-emerald-700 dark:text-emerald-300">How do I cancel or switch?</strong>{" "}
          Use &quot;Manage subscription&quot; above to cancel or change card in one click — access stays active until the end of the paid period. For downgrades or team billing, email hi@mtboss.cn.
        </p>
      </section>
    </main>
  );
}
