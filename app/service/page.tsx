// 文案代做服务页（2026-11-05 上线）
// 目的：在 SaaS 之外增加一条「人工交付」的收入线 —— 面向讲中文的跨境卖家，
//       用 CopyBoss 的生成能力 + 人工挑稿改稿来交付，全程中文沟通。
// 页面语言：中文为主（目标客户是中文卖家），底部保留英文段落承接海外访客。
// 转化路径：价目 → 免费试写 → 询价表单（mailto，不依赖后端）。

import type { Metadata } from "next";
import Link from "next/link";
import ServiceInquiry from "@/components/ServiceInquiry";
import ServiceTrack from "@/components/ServiceTrack";

export const metadata: Metadata = {
  title: "英文文案代做 · 当天交付 · 社媒文案与产品描述",
  description:
    "面向亚马逊、独立站、TikTok Shop 卖家的英文文案代做：社媒贴文、产品描述、广告短语。全程中文沟通，当天交付，含 2 轮修改。首单可先免费试写一段。",
  alternates: { canonical: "https://mtboss.cn/service" },
  openGraph: {
    title: "英文文案代做 · 当天交付 | CopyBoss",
    description:
      "社媒贴文、产品描述、广告短语，按平台规则改写。全程中文沟通，当天交付，含 2 轮修改。",
    url: "https://mtboss.cn/service",
    type: "website",
  },
};

// 三档价目（改价只改这里）
const 套餐 = [
  {
    key: "trial",
    name: "试单",
    price: "99 元",
    note: "先试一单，合适再往下走",
    highlight: false,
    items: [
      "1 个产品 · 10 条社媒文案",
      "任选 1 个平台（IG / TikTok / FB）",
      "当天交付（晚上 8 点后下单，次日下午前）",
      "含 1 轮修改",
    ],
  },
  {
    key: "standard",
    name: "标准",
    price: "399 元",
    note: "最常被选的一档",
    highlight: true,
    items: [
      "1 个产品 · 30 条社媒文案",
      "IG / TikTok / FB 各 10 条，按平台改写",
      "另含 5 条产品描述（详情页可用）",
      "当天出初稿 · 最迟次日定稿 · 含 2 轮修改",
    ],
  },
  {
    key: "monthly",
    name: "月度",
    price: "1200 元",
    note: "有稳定上新节奏的选这个",
    highlight: false,
    items: [
      "4 个产品 / 月 · 共约 120 条文案",
      "每月按上新节奏排期",
      "优先交付 + 专属沟通",
      "风格库沉淀，越用越统一",
    ],
  },
];

const 流程 = [
  { 步: "1", 标: "发资料", 说: "产品链接或图片、卖点、想卖的市场 —— 中文发过来就行。" },
  { 步: "2", 标: "定风格", 说: "我确认平台和语气，先给一小段试写，你点头再开工。" },
  { 步: "3", 标: "出初稿", 说: "白天下单当天就交初稿（晚上下单最迟次日下午），直接可发布，不用你再翻一遍英文。" },
  { 步: "4", 标: "改到定稿", 说: "含 2 轮修改，改到你满意为止（不重写方向的前提下）。" },
];

const 问答 = [
  {
    q: "我完全不懂英文，怎么确认写得好不好？",
    a: "全程中文沟通。交付时每条文案我都会附一句中文说明：这句话在说什么、为什么这么写、适合放在哪。你不需要看懂英文，也能判断方向对不对。",
  },
  {
    q: "这和自己用 AI 工具写有什么区别？",
    a: "AI 给的是草稿，我们做的是挑稿和改稿：同一条卖点会写 3-5 个版本，挑出最像母语者口吻的那条，再按平台规则改结构（IG 要短句和钩子、TikTok 要口语、亚马逊五点要卖点前置）。你要是想自己写，也可以用我们的 CopyBoss 工具，成本更低。",
  },
  {
    q: "文案会不会跟别家撞？",
    a: "不会。每个产品单独写，不用模板套壳。同一批里也不会反复用同一个句式。",
  },
  {
    q: "怎么付款？首单有风险吗？",
    a: "微信或支付宝。首单建议先走 99 元试单，或者干脆让我先免费试写一段，你觉得方向对再付。",
  },
];

export default function ServicePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "English e-commerce copywriting",
    provider: { "@type": "Organization", name: "CopyBoss", url: "https://mtboss.cn" },
    areaServed: "Worldwide",
    description:
      "English social media copy and product descriptions for Amazon, Shopify and TikTok Shop sellers. Same-day delivery with two rounds of revisions.",
    offers: [
      { "@type": "Offer", name: "Trial", price: "99", priceCurrency: "CNY" },
      { "@type": "Offer", name: "Standard", price: "399", priceCurrency: "CNY" },
      { "@type": "Offer", name: "Monthly", price: "1200", priceCurrency: "CNY" },
    ],
  };

  return (
    <main lang="zh-CN" className="page-aurora mx-auto w-full max-w-4xl flex-1 px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 首屏 */}
      <section className="relative z-10 flex flex-col gap-5 text-center">
        <span className="mx-auto rounded-full border border-violet-200 bg-white/70 px-4 py-1.5 text-xs font-medium text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200">
          跨境文案 · 人工交付 · 不是套模板
        </span>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-black sm:text-4xl dark:text-zinc-50">
          英文文案，当天交付
          <span className="mt-2 block bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 bg-clip-text text-transparent">
            你不用会英文
          </span>
        </h1>
        <p className="mx-auto max-w-2xl text-zinc-600 dark:text-zinc-400">
          面向亚马逊、独立站、TikTok Shop 卖家。你把产品丢过来，交付可直接发布的英文文案：社媒贴文、产品描述、广告短语。
          全程中文沟通，改到你满意。
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#inquiry"
            data-ph="hero_trial"
            className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-fuchsia-500/25 transition-opacity hover:opacity-90"
          >
            先免费试写一段
          </a>
          <a
            href="#pricing"
            data-ph="hero_pricing"
            className="rounded-full border border-black/20 px-6 py-3 text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
          >
            看价目
          </a>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span>✅ 当天交付</span>
          <span>✅ 含 2 轮修改</span>
          <span>✅ 首单可先试写</span>
        </div>
      </section>

      <ServiceTrack />

      {/* 为什么值这个钱 */}
      <section className="relative z-10 mt-14 grid gap-4 sm:grid-cols-3">
        {[
          {
            标: "不是机翻",
            文: "写的是母语顾客读得顺的句子，不是把中文逐字翻过去。",
          },
          {
            标: "按平台改写",
            文: "IG 要钩子、TikTok 要口语、亚马逊五点要卖点前置 —— 同一款产品，写法不一样。",
          },
          {
            标: "批量也不崩",
            文: "30 条一次交，风格统一。不用每条都重新跟人解释一遍产品。",
          },
        ].map((卡) => (
          <div
            key={卡.标}
            className="rounded-2xl border border-black/10 bg-white/80 p-5 dark:border-white/15 dark:bg-zinc-900/50"
          >
            <h3 className="text-sm font-semibold text-black dark:text-zinc-100">{卡.标}</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{卡.文}</p>
          </div>
        ))}
      </section>

      {/* 价目 */}
      <section id="pricing" className="relative z-10 mt-14 scroll-mt-24">
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50">价目</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          按「一个产品」计价，不限字数上限。批量、长期合作另议。
        </p>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {套餐.map((套) => (
            <div
              key={套.key}
              className={
                套.highlight
                  ? "relative rounded-2xl border-2 border-violet-500/60 bg-gradient-to-b from-violet-50/70 to-white p-6 dark:border-violet-500/50 dark:from-violet-950/30 dark:bg-zinc-900"
                  : "relative rounded-2xl border border-black/10 bg-white/80 p-6 dark:border-white/15 dark:bg-zinc-900/50"
              }
            >
              {套.highlight && (
                <span className="absolute -top-3 left-6 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                  大多数人选这档
                </span>
              )}
              <h3 className="text-base font-semibold text-black dark:text-zinc-100">{套.name}</h3>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{套.note}</p>
              <p className="mt-4 text-3xl font-bold text-black dark:text-zinc-50">
                {套.price}
                <span className="text-sm font-normal text-zinc-400">
                  {套.key === "monthly" ? " /月" : " /单"}
                </span>
              </p>
              {/* 注意：价格用「元」不用 ¥ 符号 —— ¥ 会被部分字体/翻译插件误显示为「日元」 */}
              <ul className="mt-5 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                {套.items.map((项) => (
                  <li key={项}>{项}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          第一次合作建议走 99 元试单：交付快、风险小，你觉得方向对再上标准档。
        </p>
      </section>

      {/* 交付流程 */}
      <section className="relative z-10 mt-14">
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50">怎么合作</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          {流程.map((项) => (
            <div
              key={项.步}
              className="rounded-2xl border border-black/10 bg-white/80 p-5 dark:border-white/15 dark:bg-zinc-900/50"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 text-xs font-bold text-white">
                {项.步}
              </span>
              <h3 className="mt-3 text-sm font-semibold text-black dark:text-zinc-100">{项.标}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {项.说}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 样稿 */}
      <section className="relative z-10 mt-14">
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50">样稿（节选）</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          下面两段是示范性质的作品，不是客户案例。真实案例会在征得同意后匿名展示。
        </p>
        <div className="mt-6 space-y-4">
          <article className="rounded-2xl border border-black/10 bg-white/80 p-6 dark:border-white/15 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                便携露营灯
              </span>
              <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                Instagram 文案
              </span>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              {`Nights out don't need to end when the sun does.

This little lantern clips to your pack, sticks to the car frame, or hangs from a branch — and it runs all night on a single charge.

Three brightness levels. Splash-proof. Type-C.

Pitch black at 9pm? Not anymore.`}
            </p>
            <p className="mt-4 border-l-2 border-violet-300 pl-3 text-xs leading-relaxed text-zinc-500 dark:border-violet-500/40 dark:text-zinc-400">
              中文说明：用「天黑不等于结束」开场做钩子，第二段把三种固定方式一次讲完（卖点密集但口语），
              最后一句用反问收尾，适合配 3-4 张夜营图。
            </p>
          </article>

          <article className="rounded-2xl border border-black/10 bg-white/80 p-6 dark:border-white/15 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                硅胶折叠咖啡滤杯
              </span>
              <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
                产品描述
              </span>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              {`Good coffee shouldn't need a suitcase.

This collapsible silicone dripper folds down to the size of a coaster and weighs less than a phone. Pop it open, drop in a filter, and brew a proper pour-over on a hotel desk, a campsite table, or a friend's kitchen counter.

Heat-resistant to 230°C. Dishwasher safe. Fits any standard #2 filter.`}
            </p>
            <p className="mt-4 border-l-2 border-violet-300 pl-3 text-xs leading-relaxed text-zinc-500 dark:border-violet-500/40 dark:text-zinc-400">
              中文说明：第一句用「不该需要行李箱」制造反差，把「折叠 / 轻」这两个卖点变成场景优势；
              后面三句集中给参数，消除「这么轻会不会不耐用」的疑虑。
            </p>
          </article>
        </div>
      </section>

      {/* 问答 */}
      <section className="relative z-10 mt-14">
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50">常见问题</h2>
        <div className="mt-6 space-y-3">
          {问答.map((项) => (
            <details
              key={项.q}
              className="group rounded-2xl border border-black/10 bg-white/80 p-5 open:bg-white dark:border-white/15 dark:bg-zinc-900/50"
            >
              <summary className="cursor-pointer list-none text-sm font-semibold text-black marker:hidden dark:text-zinc-100">
                {项.q}
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{项.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 询价 */}
      <section id="inquiry" className="relative z-10 mt-14 scroll-mt-24">
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50">说一下你的产品</h2>
        <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          填完点发送，或者直接把产品链接和需求发到 hi@mtboss.cn。24 小时内回你。
        </p>
        <ServiceInquiry />

        {/* 微信直达：中文卖家最习惯的联系方式 */}
        <div
          data-ph="wechat_qr"
          className="mt-6 flex flex-col items-center gap-5 rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-emerald-50/70 to-white p-6 sm:flex-row dark:border-emerald-500/30 dark:from-emerald-950/30 dark:bg-zinc-900/50">
          <img
            src="/media/wechat-qr.jpg"
            alt="微信二维码 · 扫码添加"
            className="h-36 w-36 shrink-0 rounded-xl shadow-sm"
            loading="lazy"
          />
          <div className="text-center sm:text-left">
            <h3 className="text-base font-semibold text-black dark:text-zinc-100">
              想直接聊？微信扫一扫
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              加的时候备注一下「<strong className="text-emerald-700 dark:text-emerald-300">文案</strong>」，我好认出来是你。
              把产品链接直接甩过来就行，看到就回，当天能出稿。
            </p>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              微信咨询同样先免费试写一段，觉得方向对再谈正式订单。
            </p>
          </div>
        </div>
      </section>

      {/* 英文区（承接海外访客 / Fiverr 引流） */}
      <section className="relative z-10 mt-14 rounded-2xl border border-black/10 bg-white/80 p-6 dark:border-white/15 dark:bg-zinc-900/50">
        <h2 className="text-base font-semibold text-black dark:text-zinc-100">
          For international sellers
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          We write conversion-focused English copy for Amazon listings, Shopify product pages and
          social media ads. Every order includes two rounds of minor revisions, with same-day
          first drafts. Email{" "}
          <a href="mailto:hi@mtboss.cn" className="text-violet-600 underline dark:text-violet-300">
            hi@mtboss.cn
          </a>{" "}
          with your product link and we will send a short free sample plus a custom quote before
          you order.
        </p>
        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          Prefer to write it yourself?{" "}
          <Link href="/" className="text-violet-600 underline dark:text-violet-300">
            CopyBoss
          </Link>{" "}
          generates ready-to-post copy in 30 seconds.
        </p>
      </section>
    </main>
  );
}
