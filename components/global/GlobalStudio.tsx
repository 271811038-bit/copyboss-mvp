"use client";

// ============================================================
// GlobalStudio —— CopyBoss Global 产品资料输入表单（客户端）
//
// 交互：
// - 填产品资料（五语任选）→ 选目标市场 + 语气 + 渠道 → 生成
// - 实时显示本次消耗 credits（1 渠道 = 1 credit），额度不够时按钮禁用并给升级入口
// - 生成成功后跳到 /global/{projectId} 工作台（编辑/质检/导出）
// - 底部列出最近项目（历史记录入口）
// ============================================================

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  语言列表,
  市场列表,
  语气列表,
  渠道列表,
  输入上限,
} from "@/lib/global-config";

type 额度信息 = {
  plan: string;
  已用: number;
  剩余: number;
  总数: number;
};

type 最近项目 = {
  id: string;
  productName: string;
  targetMarket: string;
  sourceLanguage: string;
  brandTone: string;
  createdAt: string;
  渠道数: number;
};

// 示例资料：让用户 3 秒看懂「我在填什么」（按源语言切换）
const 示例: Record<string, { productName: string; description: string; features: string; specs: string; sellingPoints: string; targetAudience: string }> = {
  zh: {
    productName: "便携无线蓝牙音箱",
    description: "便携无线蓝牙音箱，IPX7 防水，20 小时续航，重量 180g，支持 TF 卡和 AUX 输入，适合户外露营和浴室使用。",
    features: "蓝牙 5.3 连接；IPX7 防水；20 小时播放；支持 TF 卡 / AUX；内置麦克风",
    specs: "重量 180g，尺寸 12cm x 6cm x 5cm，电池 2000mAh，输出功率 10W",
    sellingPoints: "露营、浴室都能用；轻便好带；续航够一整天",
    targetAudience: "Outdoor campers and home users",
  },
  th: {
    productName: "กระเป๋าเป้กันน้ำ 20 ลิตร",
    description: "กระเป๋าเป้กันน้ำขนาด 20 ลิตร น้ำหนัก 450 กรัม กันน้ำระดับ IPX6 มีช่องใส่แล็ปท็อป 15 นิ้ว ด้านหลังระบายอากาศ เหมาะสำหรับเดินทางและเดินป่า",
    features: "กันน้ำ IPX6; ช่องแล็ปท็อป 15 นิ้ว; สายสะพายเบาะหนา; น้ำหนัก 450 กรัม",
    specs: "ความจุ 20 ลิตร น้ำหนัก 450 กรัม วัสดุ polyester 600D",
    sellingPoints: "เดินป่าฝนตกก็ไม่เปียก; ใส่แล็ปท็อปได้",
    targetAudience: "Hikers and daily commuters",
  },
  ms: {
    productName: "Pembakar Aromaterapi Seramik",
    description: "Pembakar aromaterapi seramik untuk lilin dan minyak pati, direka bentuk ringkas untuk meja kerja dan bilik tidur, saiz 9cm x 9cm, berat 320g",
    features: "Seramik tahan haba; reka bentuk minimalis; untuk lilin dan minyak pati",
    specs: "Saiz 9cm x 9cm, berat 320g, bahan seramik",
    sellingPoints: "Boleh guna lilin atau minyak pati; sesuai untuk hadiah",
    targetAudience: "Home decor lovers",
  },
  id: {
    productName: "Botol Minum Termos 750ml",
    description: "Botol minum termos 750ml, tahan panas dan dingin hingga 12 jam, berbahan stainless steel 304, tutup anti bocor, cocok untuk gym dan kerja, berat 380 gram",
    features: "Tahan panas 12 jam; stainless steel 304; tutup anti bocor; ringan 380 gram",
    specs: "Kapasiti 750ml, berat 380g, bahan stainless steel 304",
    sellingPoints: "Satu botol untuk gym dan kantor",
    targetAudience: "Gym-goers and office workers",
  },
  en: {
    productName: "Ceramic Aroma Diffuser",
    description: "A ceramic aroma diffuser for wax melts and essential oils. Compact 9cm x 9cm footprint, 320g, matte glaze finish. Suitable for desks, bedside tables and small shelves.",
    features: "Heat-resistant ceramic; Works with wax melts and essential oils; Compact footprint",
    specs: "9cm x 9cm, 320g, ceramic",
    sellingPoints: "Fits small spaces; Works two ways",
    targetAudience: "Home fragrance shoppers",
  },
};

export default function GlobalStudio({
  额度,
  最近项目,
}: {
  额度: 额度信息;
  最近项目: 最近项目[];
}) {
  const 路由 = useRouter();
  const [源语言, 设置源语言] = useState("zh");
  const [目标市场, 设置目标市场] = useState("US");
  const [语气, 设置语气] = useState("Professional");
  const [渠道们, 设置渠道们] = useState<string[]>(["Amazon"]);

  const [产品名, 设置产品名] = useState("");
  const [描述, 设置描述] = useState("");
  const [卖点特性, 设置卖点特性] = useState("");
  const [规格参数, 设置规格参数] = useState("");
  const [核心卖点, 设置核心卖点] = useState("");
  const [目标受众, 设置目标受众] = useState("");

  const [生成中, 设置生成中] = useState(false);
  const [错误, 设置错误] = useState("");

  const 需额度 = 渠道们.length;
  const 额度不足 = 需额度 > 额度.剩余;
  const 市场名 = useMemo(() => 市场列表.find((m) => m.code === 目标市场)?.label ?? 目标市场, [目标市场]);

  function 切渠道(名: string) {
    设置渠道们((旧) => (旧.includes(名) ? 旧.filter((x) => x !== 名) : [...旧, 名]));
  }

  function 填示例() {
    const s = 示例[源语言] ?? 示例.en;
    设置产品名(s.productName);
    设置描述(s.description);
    设置卖点特性(s.features);
    设置规格参数(s.specs);
    设置核心卖点(s.sellingPoints);
    设置目标受众(s.targetAudience);
    设置错误("");
  }

  async function 提交(e: React.FormEvent) {
    e.preventDefault();
    if (生成中) return;
    if (渠道们.length === 0) {
      设置错误("Pick at least one channel.");
      return;
    }
    if (产品名.trim().length < 2) {
      设置错误("Please enter a product name.");
      return;
    }
    if (描述.trim().length < 10) {
      设置错误("Please write a product description of at least 10 characters.");
      return;
    }
    设置生成中(true);
    设置错误("");
    try {
      const r = await fetch("/api/global/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: {
            productName: 产品名,
            description: 描述,
            features: 卖点特性,
            specs: 规格参数,
            sellingPoints: 核心卖点,
            targetAudience: 目标受众,
            sourceLanguage: 源语言,
            targetMarket: 目标市场,
            brandTone: 语气,
          },
          channels: 渠道们,
        }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        设置错误(j?.error || `Generation failed (${r.status}). Please try again.`);
        return;
      }
      路由.push(`/global/${j.projectId}`);
    } catch {
      设置错误("Network error. Please check your connection and try again.");
    } finally {
      设置生成中(false);
    }
  }

  const 输入框样式 =
    "w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-200 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-fuchsia-500 dark:focus:ring-fuchsia-900/40";
  const 标签样式 = "mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300";

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      {/* 头部 */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-3 py-1 text-xs font-semibold text-white">
            CopyBoss Global
          </span>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-black dark:text-zinc-50 sm:text-3xl">
            Turn your product info into global marketing content
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Write in Chinese, Thai, Malay, Indonesian or English. Get market-ready English copy for Amazon, Shopify, Instagram and TikTok.
          </p>
        </div>
        <div className="shrink-0 rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm dark:border-white/15 dark:bg-zinc-900">
          <div className="text-zinc-500 dark:text-zinc-400">Credits left today</div>
          <div className="mt-0.5 text-xl font-semibold text-black dark:text-zinc-50">
            {额度.剩余}
            <span className="text-sm font-normal text-zinc-400"> / {额度.总数} · {额度.plan}</span>
          </div>
        </div>
      </div>

      <form onSubmit={提交} className="flex flex-col gap-5">
        {/* 步骤 1：产品资料 */}
        <section className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-black dark:text-zinc-50">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-xs font-semibold text-white">1</span>
              Your product information
            </h2>
            <button
              type="button"
              onClick={填示例}
              className="rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-white/20 dark:text-zinc-300"
            >
              Fill with an example ({语言列表.find((l) => l.code === 源语言)?.label})
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={标签样式} htmlFor="g-name">Product Name *</label>
              <input
                id="g-name"
                className={输入框样式}
                value={产品名}
                onChange={(e) => 设置产品名(e.target.value)}
                maxLength={输入上限.productName}
                placeholder="e.g. Portable Wireless Bluetooth Speaker"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className={标签样式} htmlFor="g-desc">Product Description *</label>
              <textarea
                id="g-desc"
                className={输入框样式}
                rows={4}
                value={描述}
                onChange={(e) => 设置描述(e.target.value)}
                maxLength={输入上限.description}
                placeholder="What is it, what does it do, who is it for, what size / quantity, price if relevant. Write in your own language — we translate and localize it."
                required
              />
              <div className="mt-1 text-right text-[11px] text-zinc-400">{描述.length}/{输入上限.description}</div>
            </div>

            <div>
              <label className={标签样式} htmlFor="g-features">Product Features</label>
              <textarea
                id="g-features"
                className={输入框样式}
                rows={3}
                value={卖点特性}
                onChange={(e) => 设置卖点特性(e.target.value)}
                maxLength={输入上限.features}
                placeholder="Key functions, materials, what it does — one per line"
              />
            </div>

            <div>
              <label className={标签样式} htmlFor="g-specs">Product Specifications</label>
              <textarea
                id="g-specs"
                className={输入框样式}
                rows={3}
                value={规格参数}
                onChange={(e) => 设置规格参数(e.target.value)}
                maxLength={输入上限.specs}
                placeholder="Size, weight, battery, capacity, power…"
              />
            </div>

            <div className="sm:col-span-2">
              <label className={标签样式} htmlFor="g-selling">Selling Points</label>
              <textarea
                id="g-selling"
                className={输入框样式}
                rows={2}
                value={核心卖点}
                onChange={(e) => 设置核心卖点(e.target.value)}
                maxLength={输入上限.sellingPoints}
                placeholder="Why would a buyer pick this? (Only real, verifiable points)"
              />
            </div>
          </div>
        </section>

        {/* 步骤 2：语言 / 市场 / 受众 / 语气 */}
        <section className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-black dark:text-zinc-50">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-xs font-semibold text-white">2</span>
            Language, market and voice
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={标签样式} htmlFor="g-lang">Source Language</label>
              <select id="g-lang" className={输入框样式} value={源语言} onChange={(e) => 设置源语言(e.target.value)}>
                {语言列表.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} — {l.native}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={标签样式} htmlFor="g-market">Target Market</label>
              <select id="g-market" className={输入框样式} value={目标市场} onChange={(e) => 设置目标市场(e.target.value)}>
                {市场列表.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={标签样式} htmlFor="g-audience">Target Audience</label>
              <input
                id="g-audience"
                className={输入框样式}
                value={目标受众}
                onChange={(e) => 设置目标受众(e.target.value)}
                maxLength={输入上限.targetAudience}
                placeholder="e.g. outdoor campers, home cooks, gym-goers"
              />
            </div>

            <div>
              <label className={标签样式} htmlFor="g-tone">Brand Tone</label>
              <select id="g-tone" className={输入框样式} value={语气} onChange={(e) => 设置语气(e.target.value)}>
                {语气列表.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            All output is written in English, localized for the target market: spelling, currency, units and cultural references follow {市场名}.
          </p>
        </section>

        {/* 步骤 3：渠道 */}
        <section className="rounded-2xl border border-black/10 bg-white p-5 dark:border-white/15 dark:bg-zinc-950 sm:p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-black dark:text-zinc-50">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-amber-400 text-xs font-semibold text-white">3</span>
            Choose channels
          </h2>
          <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">1 credit per channel. You can add or redo channels anytime.</p>

          <div className="grid gap-3 sm:grid-cols-2">
            {渠道列表.map((c) => {
              const 选中 = 渠道们.includes(c.name);
              return (
                <label
                  key={c.name}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                    选中
                      ? "border-fuchsia-400 bg-fuchsia-50/60 ring-1 ring-fuchsia-300 dark:border-fuchsia-500/60 dark:bg-fuchsia-950/20"
                      : "border-black/10 hover:border-black/25 dark:border-white/15 dark:hover:border-white/30"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-fuchsia-600"
                    checked={选中}
                    onChange={() => 切渠道(c.name)}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-black dark:text-zinc-50">{c.label}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${c.色}`}>1 credit</span>
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-zinc-500 dark:text-zinc-400">{c.blurb}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {/* 提交区 */}
        {错误 && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {错误}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-zinc-600 dark:text-zinc-400">
            This run: <strong className="text-black dark:text-zinc-100">{需额度} credit{需额度 > 1 ? "s" : ""}</strong> ·{" "}
            {需额度} channel{需额度 > 1 ? "s" : ""} for {市场名}
            {额度不足 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400">
                Not enough credits — <Link href="/pricing" className="underline">see plans</Link>
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={生成中 || 额度不足 || 需额度 === 0}
            className="flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-7 text-base font-semibold text-white shadow-md shadow-fuchsia-500/25 transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {生成中 ? "Writing for " + 市场名 + "… (20-40s)" : `Generate · ${需额度} credit${需额度 > 1 ? "s" : ""}`}
          </button>
        </div>

        {生成中 && (
          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            Translating your product info and writing native-level copy for {渠道们.join(", ")}. Please keep this page open.
          </p>
        )}
      </form>

      {/* 最近项目 */}
      {最近项目.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold text-zinc-600 dark:text-zinc-300">Recent projects</h2>
          <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/10 bg-white dark:divide-white/10 dark:border-white/15 dark:bg-zinc-950">
            {最近项目.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/global/${p.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm transition-colors hover:bg-fuchsia-50/60 dark:hover:bg-fuchsia-950/20"
                >
                  <span className="min-w-0 flex-1 truncate font-medium text-black dark:text-zinc-100">{p.productName}</span>
                  <span className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="rounded-full bg-black/5 px-2 py-0.5 dark:bg-white/10">{p.targetMarket}</span>
                    <span>{p.渠道数} channels</span>
                    <span>{p.createdAt.slice(0, 10)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
