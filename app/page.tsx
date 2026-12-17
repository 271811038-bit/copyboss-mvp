// ============================================================
// 首页 —— 2026-12-17 CopyBoss Global 重新定位版
// 核心标题：Take Your Products From Local Markets To Global Customers.
// 副标题：Turn your product information into professional English marketing content
//         for Amazon, Shopify, Instagram and TikTok.
// 旧的社媒文案生成器（/generate）仍然可用，首页保留入口，但不再是主角。
// ============================================================

import Link from "next/link";
import { 渠道列表, 语言列表, 市场列表 } from "@/lib/global-config";

const 输入字段 = [
  { 名: "Product Name", 说明: "产品叫什么" },
  { 名: "Product Description", 说明: "是什么、给谁用" },
  { 名: "Product Features", 说明: "主要功能/材质" },
  { 名: "Product Specifications", 说明: "尺寸、重量、电池、容量" },
  { 名: "Selling Points", 说明: "买家为什么选你" },
];

const 输出清单 = 渠道列表.map((c) => ({
  ...c,
  产出: c.fields.map((f) => f.label),
}));

const 质检项 = [
  { 名: "Grammar", 说明: "拼写、标点、大小写、句式" },
  { 名: "Natural English", 说明: "像母语者写的，而不是机翻腔" },
  { 名: "Marketing Appeal", 说明: "钩子、利益点、说服力、渠道格式" },
  { 名: "Product Information Accuracy", 说明: "每个参数都能在你的资料里找到出处" },
  { 名: "Unsupported Claims", 说明: "没有依据的参数、认证、保修、性能宣称一律标出" },
  { 名: "Cultural Appropriateness", 说明: "拼写、货币、单位、文化引用符合目标市场" },
];

const 使用步骤 = [
  {
    步骤: "1",
    标题: "Paste your product information",
    描述: "In Chinese, Thai, Malay, Indonesian or English. Name, description, features, specs, selling points — whatever you have.",
    渐变: "from-violet-600 to-purple-500",
  },
  {
    步骤: "2",
    标题: "Pick your target market",
    描述: "United States, United Kingdom, Canada or Australia, plus audience and brand tone.",
    渐变: "from-fuchsia-500 to-pink-500",
  },
  {
    步骤: "3",
    标题: "Generate, check, publish",
    描述: "Get Amazon, Shopify, Instagram and TikTok content, run the quality check, edit anything, export TXT or PDF.",
    渐变: "from-orange-400 to-amber-400",
  },
];

const 常见问题 = [
  {
    问: "Which languages can I write my product information in?",
    答: "Chinese, Thai, Malay, Indonesian and English. You select the source language and the target market, and the output is always professional English written for that market — not a literal translation.",
  },
  {
    问: "Which markets are supported?",
    答: "The first version covers the United States, United Kingdom, Canada and Australia. Copy follows the market's spelling, currency, units and cultural references.",
  },
  {
    问: "Will it invent specifications, certifications or warranty details?",
    答: "No. The prompts forbid adding any specification, material, certification, warranty, performance figure or package contents that are not in your input. The Marketing Quality Check then compares every claim against your product information and flags anything unsupported.",
  },
  {
    问: "What exactly do I get for each channel?",
    答: "Amazon: product title, 5 key features, product description. Shopify: product title, description, brand marketing copy. Instagram: caption and hashtags. TikTok: opening hook, video script and call to action. Every field can be edited, rewritten, copied or exported.",
  },
  {
    问: "How does pricing work?",
    答: "1 credit = 1 channel of finished content. Free includes 1 credit per day. Starter Pack is $19 one-time for 40 credits. Pro is $29/month with 40 credits per day. Business is $59/month with 120 credits per day. Existing CopyBoss Classic plans keep working exactly as before.",
  },
  {
    问: "Can I still generate social media captions the old way?",
    答: "Yes — the classic CopyBoss generator for Instagram, TikTok, LinkedIn, X and YouTube is still available in the menu under Generate.",
  },
];

export default function Home() {
  return (
    <div className="page-aurora flex-1 bg-zinc-50 dark:bg-black">
      <main className="mx-auto max-w-5xl px-6">
        {/* Hero */}
        <section className="flex flex-col items-center gap-6 py-20 text-center sm:py-24">
          <span className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-4 py-1 text-sm font-semibold text-white shadow-md shadow-fuchsia-500/25">
            ✨ CopyBoss Global
          </span>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-black dark:text-zinc-50 sm:text-5xl md:text-6xl">
            Take Your Products From <span className="brand-text">Local Markets</span> To{" "}
            <span className="brand-text">Global Customers</span>.
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Turn your product information into professional English marketing content for Amazon, Shopify, Instagram and TikTok.
          </p>

          {/* 语言 → 市场 一图流 */}
          <div className="flex flex-col items-center gap-3 pt-1 text-sm sm:flex-row sm:gap-4">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {语言列表.map((l) => (
                <span
                  key={l.code}
                  className="rounded-full border border-black/10 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-white/15 dark:bg-zinc-900/60 dark:text-zinc-200"
                >
                  {l.label}
                </span>
              ))}
            </div>
            <span aria-hidden className="text-lg text-fuchsia-500">→</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {市场列表.map((m) => (
                <span
                  key={m.code}
                  className="rounded-full border border-fuchsia-200 bg-fuchsia-50 px-3 py-1 text-xs font-medium text-fuchsia-700 dark:border-fuchsia-900/60 dark:bg-fuchsia-950/40 dark:text-fuchsia-300"
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 pt-2 sm:flex-row">
            <Link
              className="flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-8 text-base font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-fuchsia-500/40"
              href="/global"
            >
              Start free — 1 channel/day
            </Link>
            <Link
              className="flex h-12 items-center justify-center rounded-full border border-black/20 bg-white/60 px-8 text-base font-medium text-black backdrop-blur transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-white/25 dark:bg-zinc-900/60 dark:text-zinc-50 dark:hover:border-fuchsia-500 dark:hover:text-fuchsia-300"
              href="/pricing"
            >
              See plans
            </Link>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No credit card required ·{" "}
            <Link href="/generate" className="underline hover:text-fuchsia-600">
              Just need social captions? Open the classic copywriter →
            </Link>
          </p>
        </section>

        {/* 信任条 */}
        <section className="pb-4">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl border border-black/10 bg-white/70 px-6 py-4 text-sm text-zinc-600 backdrop-blur dark:border-white/15 dark:bg-zinc-900/50 dark:text-zinc-300">
            <span>🌏 5 source languages · 4 English markets</span>
            <span>🛡️ Never invents specs · quality check flags unsupported claims</span>
            <span>✏️ Edit, rewrite and export TXT / PDF</span>
            <span>🔒 Your product data stays private</span>
          </div>
        </section>

        {/* 输入字段 */}
        <section className="py-12">
          <h2 className="text-center text-3xl font-semibold text-black dark:text-zinc-50">
            Everything you tell us stays <span className="brand-text">real</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Fill in what you already have — in your own language. The more concrete details you give, the stronger the copy.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {输入字段.map((f) => (
              <div key={f.名} className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/15 dark:bg-zinc-950">
                <div className="text-sm font-semibold text-black dark:text-zinc-50">{f.名}</div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{f.说明}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="rounded-full bg-black/5 px-3 py-1 dark:bg-white/10">+ Source Language</span>
            <span className="rounded-full bg-black/5 px-3 py-1 dark:bg-white/10">+ Target Market</span>
            <span className="rounded-full bg-black/5 px-3 py-1 dark:bg-white/10">+ Target Audience</span>
            <span className="rounded-full bg-black/5 px-3 py-1 dark:bg-white/10">+ Brand Tone</span>
          </div>
        </section>

        {/* 四大渠道产出 */}
        <section className="py-12">
          <h2 className="text-center text-3xl font-semibold text-black dark:text-zinc-50">
            One product info in. <span className="brand-text">Four channels out.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Each channel has its own format rules — Amazon listing copy is not a TikTok script. 1 credit per channel.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {输出清单.map((c) => (
              <div key={c.name} className="card-lift overflow-hidden rounded-2xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
                <div className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${c.色}`}>
                  {c.name}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-black dark:text-zinc-50">{c.label}</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{c.blurb}</p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                  {c.产出.map((项) => (
                    <li key={项} className="flex items-start gap-2">
                      <span aria-hidden className="mt-0.5 text-fuchsia-500">✓</span>
                      {项}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 质量检查 */}
        <section className="py-12">
          <div className="overflow-hidden rounded-3xl border border-violet-200/70 bg-gradient-to-br from-violet-50/70 via-white to-orange-50/50 p-7 dark:border-violet-500/20 dark:from-violet-950/30 dark:via-zinc-950 dark:to-orange-950/20 sm:p-9">
            <div className="flex flex-col gap-2 text-center">
              <span className="mx-auto rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 px-3 py-1 text-xs font-semibold text-white">
                AI Marketing Quality Check
              </span>
              <h2 className="text-2xl font-semibold text-black dark:text-zinc-50 sm:text-3xl">
                Before you publish, <span className="brand-text">let it be checked</span>
              </h2>
              <p className="mx-auto max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Every channel can be scored on six dimensions. Anything that is not backed by your own product information gets flagged — especially unsupported claims.
              </p>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {质检项.map((q) => (
                <div key={q.名} className="rounded-2xl border border-black/10 bg-white/80 p-4 backdrop-blur dark:border-white/15 dark:bg-zinc-950/70">
                  <div className="text-sm font-semibold text-black dark:text-zinc-50">{q.名}</div>
                  <div className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">{q.说明}</div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No invented specs · no invented certifications · no invented warranty · no invented performance numbers
            </p>
          </div>
        </section>

        {/* 使用步骤 */}
        <section className="py-12">
          <h2 className="text-center text-3xl font-semibold text-black dark:text-zinc-50">
            Three steps. <span className="brand-text">That&apos;s it.</span>
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {使用步骤.map((s) => (
              <div key={s.步骤} className="flex flex-col items-center gap-2 text-center">
                <div className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${s.渐变} text-sm font-semibold text-white shadow-md`}>
                  {s.步骤}
                </div>
                <h3 className="font-medium text-black dark:text-zinc-50">{s.标题}</h3>
                <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">{s.描述}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 适合谁 */}
        <section className="py-12 text-center">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">Who is it for?</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-zinc-600 dark:text-zinc-400">
            <strong className="text-violet-700 dark:text-violet-300">Cross-border sellers</strong> listing on Amazon or Shopify who write product info in their own language,{" "}
            <strong className="text-fuchsia-600 dark:text-fuchsia-300">brand owners</strong> who need consistent English messaging across marketplaces and social channels, and{" "}
            <strong className="text-orange-600 dark:text-orange-300">small teams</strong> without a native English copywriter — you bring the product facts, CopyBoss Global writes the market-ready content.
          </p>
        </section>

        {/* 对比：为什么不是直接翻译 */}
        <section className="py-12">
          <h2 className="text-center text-2xl font-semibold text-black dark:text-zinc-50">
            Why not just <span className="brand-text">translate with ChatGPT?</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Translation keeps your words. Localization rewrites them for the buyer, the channel and the market — while keeping every fact traceable.
          </p>
          <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">Plain AI translation</h3>
              <ul className="mt-3 flex flex-col gap-2.5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                <li className="flex gap-2"><span aria-hidden className="text-zinc-400">✕</span>Word-for-word output with translationese</li>
                <li className="flex gap-2"><span aria-hidden className="text-zinc-400">✕</span>Same text pushed to every channel</li>
                <li className="flex gap-2"><span aria-hidden className="text-zinc-400">✕</span>Quietly adds specs or promises that were never there</li>
                <li className="flex gap-2"><span aria-hidden className="text-zinc-400">✕</span>US spelling and references for UK / CA / AU buyers</li>
                <li className="flex gap-2"><span aria-hidden className="text-zinc-400">✕</span>No review step before publishing</li>
              </ul>
            </div>
            <div className="rounded-2xl border-2 border-fuchsia-400/60 bg-white p-5 shadow-lg shadow-fuchsia-500/10 dark:border-fuchsia-500/50 dark:bg-zinc-950">
              <h3 className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 bg-clip-text text-sm font-semibold uppercase tracking-wide text-transparent">CopyBoss Global</h3>
              <ul className="mt-3 flex flex-col gap-2.5 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                <li className="flex gap-2"><span aria-hidden className="text-emerald-500">✓</span>Native-level marketing English, written for the market</li>
                <li className="flex gap-2"><span aria-hidden className="text-emerald-500">✓</span>Channel-native formats: Amazon, Shopify, Instagram, TikTok</li>
                <li className="flex gap-2"><span aria-hidden className="text-emerald-500">✓</span>Fact-locked prompts + quality check that flags unsupported claims</li>
                <li className="flex gap-2"><span aria-hidden className="text-emerald-500">✓</span>Spelling, currency and references localized for US / UK / CA / AU</li>
                <li className="flex gap-2"><span aria-hidden className="text-emerald-500">✓</span>Edit every field, rewrite any part, export TXT / PDF</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-12">
          <h2 className="text-center text-2xl font-semibold text-black dark:text-zinc-50">Questions, answered</h2>
          <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-4">
            {常见问题.map((f) => (
              <div key={f.问} className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950">
                <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{f.问}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{f.答}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 尾部 CTA */}
        <section className="pb-20 pt-6 text-center">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50 sm:text-3xl">
            Your product is ready. <span className="brand-text">Is your English?</span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Paste your product info and see your first market-ready channel in under a minute.
          </p>
          <Link
            className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-8 text-base font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition-all hover:scale-[1.02]"
            href="/global"
          >
            Try CopyBoss Global free
          </Link>
        </section>
      </main>
    </div>
  );
}
