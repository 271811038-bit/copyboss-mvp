// Chrome 扩展下载页（2026-11-18 上线）
// 目的：在等待 Edge / Chrome 商店审核期间，给扩展一个可对外分发的统一入口。
// 场景：X、Reddit、卖家群里直接甩 https://mtboss.cn/ext —— 零审核、零成本、今天可用。
// 商店过审后：把主按钮换成商店链接，本页保留为说明页。

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "CopyBoss for Chrome — Rewrite Amazon & Etsy Listings In Place",
  description:
    "Free Chrome extension that rewrites Amazon and Etsy listing titles, bullet points and descriptions with AI — right on the product page you're already looking at.",
  alternates: { canonical: "https://mtboss.cn/ext" },
  openGraph: {
    title: "CopyBoss for Chrome — AI Listing Rewriter",
    description:
      "Select a title, hit rewrite, get 3 versions you can paste back. Free, 3 rewrites a day, no account needed.",
    url: "https://mtboss.cn/ext",
    type: "website",
    images: ["https://mtboss.cn/media/ext/shot-title.png"],
  },
};

const 步骤 = [
  {
    n: "1",
    title: "Download the zip",
    body: "Click the download button below. You get a small .zip file — nothing to install yet.",
  },
  {
    n: "2",
    title: "Unzip it, then open chrome://extensions",
    body: "Unzip the file anywhere (Desktop is fine). In Chrome, paste chrome://extensions into the address bar and press Enter.",
  },
  {
    n: "3",
    title: "Turn on Developer mode, load the folder",
    body: "Toggle “Developer mode” in the top-right corner. Then click “Load unpacked” and pick the unzipped folder (the one containing manifest.json).",
  },
  {
    n: "4",
    title: "Open any Amazon or Etsy product page",
    body: "An orange CB button appears in the bottom-right corner. Select a title or bullet, click it, hit “Rewrite with AI”.",
  },
];

const 改写对象 = [
  {
    label: "Title",
    body: "Keyword-first, under the 200-character cap, no promo words that platforms filter out.",
  },
  {
    label: "Bullets",
    body: "Five benefits-led lines, each opening with the outcome instead of the spec.",
  },
  {
    label: "Description",
    body: "120–180 words that read like a person wrote them, not a spec sheet.",
  },
];

const 常见问题 = [
  {
    q: "Is it really free?",
    a: "Yes — 3 rewrites per day, no account, no card. Paid plans only exist if you need more volume.",
  },
  {
    q: "Why does Chrome warn me about this extension?",
    a: "Because it isn't listed in the Chrome Web Store yet — Chrome shows that warning for every locally loaded extension. The store submission is in review; this page is the early-access path.",
  },
  {
    q: "Does it work on Etsy and Amazon?",
    a: "Both. Amazon US/UK/JP and Etsy listing pages are supported. It reads the text you select, so any product page where you can highlight text works.",
  },
  {
    q: "Do you store what I paste in?",
    a: "The selected text is sent to our API to be rewritten, then returned. We don't publish it, sell it, or train on it. Usage is capped per IP per day to prevent abuse.",
  },
  {
    q: "Will it insert text back into the page?",
    a: "Yes — “Insert” writes the rewritten version straight into the field you came from. “Copy” puts it on your clipboard so you can paste it wherever you like.",
  },
];

export default function ExtPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "CopyBoss for Chrome",
    applicationCategory: "BrowserApplication",
    operatingSystem: "Chrome",
    url: "https://mtboss.cn/ext",
    description:
      "AI Chrome extension that rewrites Amazon and Etsy listing titles, bullets and descriptions in place.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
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
          <span className="text-zinc-700 dark:text-zinc-300">Chrome extension</span>
        </nav>

        <section className="flex flex-col gap-5 py-12">
          <div className="flex items-center gap-3">
            <span className="inline-flex w-fit rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-300">
              Chrome extension · Free
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">v1.0 · early access</span>
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-black dark:text-zinc-50 sm:text-5xl">
            Rewrite your listings
            <span className="brand-text"> on the page you&apos;re already on</span>
          </h1>
          <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Select a title, bullet or description on any Amazon or Etsy product page. The CB button
            turns it into three versions you can paste straight back — no prompt writing, no tab
            switching.
          </p>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <a
              className="flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-8 text-base font-semibold text-white shadow-lg shadow-orange-500/25 transition-transform hover:scale-[1.02]"
              href="/downloads/copyboss-extension.zip"
              download
            >
              Download for Chrome (.zip)
            </a>
            <Link
              href="#install"
              className="flex h-12 items-center justify-center rounded-full border border-black/15 bg-white/60 px-6 text-sm font-medium text-black backdrop-blur transition-colors hover:border-amber-400 hover:text-amber-600 dark:border-white/20 dark:bg-zinc-900/60 dark:text-zinc-50"
            >
              How to install →
            </Link>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            3 free rewrites a day · No account needed · Works on amazon.com / .co.jp / Etsy
          </p>
        </section>

        <section className="pb-12">
          <div className="overflow-hidden rounded-2xl border border-black/10 shadow-xl shadow-black/5 dark:border-white/15">
            <Image
              src="/media/ext/shot-title.png"
              alt="CopyBoss panel rewriting an Amazon product title, showing three versions"
              width={1280}
              height={800}
              className="h-auto w-full"
              priority
            />
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            Real panel, real output: three title variants with the keyword kept in front and the
            character limit respected.
          </p>
        </section>

        <section className="pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">What it rewrites</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {改写对象.map((x) => (
              <div
                key={x.label}
                className="card-lift rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                  {x.label}
                </p>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{x.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pb-12">
          <div className="overflow-hidden rounded-2xl border border-black/10 shadow-xl shadow-black/5 dark:border-white/15">
            <Image
              src="/media/ext/shot-bullets.png"
              alt="CopyBoss rewriting Amazon bullet points into benefit-led lines"
              width={1280}
              height={800}
              className="h-auto w-full"
            />
          </div>
        </section>

        <section id="install" className="scroll-mt-8 pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">
            Install in 4 steps (about a minute)
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Until the store listing goes live, Chrome installs extensions from a folder. It looks
            technical, but it is four clicks.
          </p>
          <ol className="mt-6 flex flex-col gap-3">
            {步骤.map((s) => (
              <li
                key={s.n}
                className="flex gap-4 rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-semibold text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  {s.n}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {s.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            Stuck on step 3? Make sure you pick the folder that contains{" "}
            <code className="rounded bg-black/5 px-1 py-0.5 dark:bg-white/10">manifest.json</code>,
            not its parent and not the icons subfolder.
          </p>
        </section>

        <section className="pb-12">
          <h2 className="text-2xl font-semibold text-black dark:text-zinc-50">FAQ</h2>
          <div className="mt-6 flex flex-col gap-4">
            {常见问题.map((f) => (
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

        <section className="pb-16">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 p-8 text-center shadow-xl shadow-fuchsia-500/25">
            <h2 className="text-2xl font-semibold text-white">Stop rewriting listings by hand</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/85">
              One click per field. Three versions each. Keep the one that reads like a buyer wrote
              it.
            </p>
            <a
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-fuchsia-600 shadow-lg transition-transform hover:scale-[1.03]"
              href="/downloads/copyboss-extension.zip"
              download
            >
              Download the extension →
            </a>
          </div>
          <p className="mt-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
            Problems installing? Email hi@mtboss.cn and we&apos;ll walk you through it.
          </p>
        </section>
      </main>
    </div>
  );
}
