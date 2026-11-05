// 平台长尾落地页模板 —— 面向搜索意图，每个平台一页
// 共用此组件：新增页面只需填内容数据，不再复制结构

import Link from "next/link";
import TrialBox from "@/components/TrialBox";

export type SeoExample = { product: string; captions: string[] };
export type SeoTip = { title: string; body: string };
export type SeoFaq = { q: string; a: string };
export type SeoRelated = { href: string; label: string };

type Props = {
  platform: string;
  badgeClass: string;
  gradient: string;
  h1Lead: string;
  h1Accent: string;
  sub: string;
  ctaLabel: string;
  exampleTitle: string;
  exampleNote: string;
  example: SeoExample;
  tipsTitle: string;
  tipsIntro: string;
  tips: SeoTip[];
  audienceTitle: string;
  audienceBody: string;
  audiencePoints: string[];
  faqs: SeoFaq[];
  related: SeoRelated[];
  slug: string;
};

export default function SeoLanding({
  platform,
  badgeClass,
  gradient,
  h1Lead,
  h1Accent,
  sub,
  ctaLabel,
  exampleTitle,
  exampleNote,
  example,
  tipsTitle,
  tipsIntro,
  tips,
  audienceTitle,
  audienceBody,
  audiencePoints,
  faqs,
  related,
  slug,
}: Props) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "CopyBoss",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `https://mtboss.cn/${slug}`,
        description: sub,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          description: "Free tier: one credit per day, no credit card required.",
        },
        aggregateRating: undefined,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="page-aurora flex-1 bg-zinc-50 dark:bg-black">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="mx-auto max-w-3xl px-6">
        <nav aria-label="Breadcrumb" className="pt-10 text-xs text-zinc-500 dark:text-zinc-400">
          <Link href="/" className="hover:text-fuchsia-600">
            CopyBoss
          </Link>
          <span aria-hidden className="px-2">
            /
          </span>
          <span className="text-zinc-700 dark:text-zinc-300">{platform}</span>
        </nav>

        <section className="flex flex-col gap-5 py-12">
          <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-medium ${badgeClass}`}>
            {platform}
          </span>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-black dark:text-zinc-50 sm:text-5xl">
            {h1Lead}
            <span className="brand-text"> {h1Accent}</span>
          </h1>
          <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">{sub}</p>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Link
              className={`flex h-12 items-center justify-center rounded-full bg-gradient-to-r ${gradient} px-8 text-base font-semibold text-white shadow-lg shadow-fuchsia-500/25 transition-transform hover:scale-[1.02]`}
              href="/generate"
            >
              {ctaLabel}
            </Link>
            <Link
              href="/pricing"
              className="flex h-12 items-center justify-center rounded-full border border-black/15 bg-white/60 px-6 text-sm font-medium text-black backdrop-blur transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-white/20 dark:bg-zinc-900/60 dark:text-zinc-50"
            >
              See pricing
            </Link>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No credit card required · Free credits every day · Output in 7 languages
          </p>
        </section>

        <section className="pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">{exampleTitle}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Your input</p>
              <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{example.product}</p>
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                One paragraph is enough — no prompt engineering.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {example.captions.map((c, i) => (
                <div
                  key={i}
                  className="rounded-2xl border-2 border-fuchsia-400/40 bg-white p-4 text-sm leading-6 text-zinc-700 dark:border-fuchsia-500/40 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-fuchsia-500">
                    Option {i + 1}
                  </p>
                  <p className="whitespace-pre-line">{c}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{exampleNote}</p>
        </section>

        <section className="pb-12">
          <TrialBox platform={platform} />
        </section>

        <section className="pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">{tipsTitle}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">{tipsIntro}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {tips.map((t, i) => (
              <div
                key={t.title}
                className="card-lift rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-fuchsia-50 text-xs font-semibold text-fuchsia-600 dark:bg-fuchsia-950/60 dark:text-fuchsia-300">
                    {i + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{t.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{t.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pb-12">
          <div className="rounded-2xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-950">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50">{audienceTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-600 dark:text-zinc-400">{audienceBody}</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
              {audiencePoints.map((p) => (
                <li key={p} className="flex gap-2">
                  <span aria-hidden className="text-emerald-500">
                    ✓
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">FAQ</h2>
          <div className="mt-6 flex flex-col gap-4">
            {faqs.map((f) => (
              <div
                key={f.q}
                className="card-lift rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950"
              >
                <h3 className="font-medium text-black dark:text-zinc-50">{f.q}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pb-12">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Other platforms</h2>
          <div className="mt-4 flex flex-wrap gap-2.5 text-sm">
            {related.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="rounded-full border border-black/15 bg-white/70 px-4 py-1.5 text-zinc-700 transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-white/20 dark:bg-zinc-900/60 dark:text-zinc-300"
              >
                {r.label}
              </Link>
            ))}
            <Link
              href="/generate"
              className="rounded-full border border-fuchsia-400 bg-fuchsia-50 px-4 py-1.5 font-medium text-fuchsia-700 dark:border-fuchsia-500/50 dark:bg-fuchsia-950/40 dark:text-fuchsia-300"
            >
              All platforms in one run →
            </Link>
          </div>
        </section>

        <section className="pb-16">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 p-8 text-center shadow-xl shadow-fuchsia-500/25">
            <h2 className="text-2xl font-semibold text-white">Write your next {platform} post in 30 seconds</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/85">
              Describe your product once. Get publish-ready copy — hooks, structure and hashtags included.
            </p>
            <Link
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-fuchsia-600 shadow-lg transition-transform hover:scale-[1.03]"
              href="/generate"
            >
              Start free →
            </Link>
          </div>
          <p className="mt-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
            Questions? Reach us at hi@mtboss.cn
          </p>
        </section>
      </main>
    </div>
  );
}
