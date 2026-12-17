// ============================================================
// lib/global-config.ts —— CopyBoss Global 的共享配置（纯常量，无副作用）
//
// 为什么单独一个文件：
// - 客户端组件（表单/工作台）也要用到语言、市场、渠道、字段清单
// - AI 调用函数（lib/global-ai.ts）只在服务端跑，不能被打包进客户端
// - 所以「配置」与「AI 调用」拆两个文件：这个文件客户端可以放心 import
//
// 新增市场 / 渠道 / 字段：只改这个文件 + lib/global-ai.ts 里对应的写作规则
// ============================================================

export type 源语言 = "en" | "zh" | "th" | "ms" | "id";
export type 目标市场代码 = "US" | "UK" | "CA" | "AU";
export type 渠道名 = "Amazon" | "Shopify" | "Instagram" | "TikTok";

// ---------- 支持的输入语言 ----------
export const 语言列表: { code: 源语言; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "zh", label: "Chinese", native: "中文（简体）" },
  { code: "th", label: "Thai", native: "ไทย" },
  { code: "ms", label: "Malay", native: "Bahasa Melayu" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia" },
];

export function 语言名(code: string): string {
  return 语言列表.find((l) => l.code === code)?.label ?? "English";
}

// ---------- 目标市场（第一版 4 个英语市场） ----------
// 每个市场的 locale 说明会直接注入提示词，约束拼写/货币/单位/文化引用
export const 市场列表: {
  code: 目标市场代码;
  label: string;
  短名: string;
  localeNote: string;
}[] = [
  {
    code: "US",
    label: "United States",
    短名: "US",
    localeNote:
      "American English spelling (color, organizer, center), currency USD ($), direct benefit-first phrasing, Amazon US style. If the seller gives measurements in metric, keep the seller's original figure and add an approximate imperial equivalent in parentheses (e.g. \"180 g (6.3 oz)\"); never drop or replace the original number.",
  },
  {
    code: "UK",
    label: "United Kingdom",
    短名: "UK",
    localeNote:
      "British English spelling and vocabulary (colour, organise, postcode, trainers where relevant), currency GBP (£), metric units, slightly more reserved tone, avoid US-only references and US-only holidays.",
  },
  {
    code: "CA",
    label: "Canada",
    短名: "Canada",
    localeNote:
      "Canadian English (British-influenced spelling such as colour, centre; North American vocabulary), currency CAD (C$), metric units, bilingual-friendly phrasing, avoid US-only claims such as US-only shipping or US-only holidays.",
  },
  {
    code: "AU",
    label: "Australia",
    短名: "Australia",
    localeNote:
      "Australian English spelling and vocabulary (colour, organise), currency AUD (A$), metric units, casual and straightforward tone, avoid US-only references and seasons (Christmas is in summer).",
  },
];

export function 市场说明(code: string): string {
  return 市场列表.find((m) => m.code === code)?.label ?? "United States";
}

export function 市场LocaleNote(code: string): string {
  return 市场列表.find((m) => m.code === code)?.localeNote ?? 市场列表[0].localeNote;
}

// ---------- 品牌语气 ----------
export const 语气列表: { code: string; label: string; note: string }[] = [
  {
    code: "Professional",
    label: "Professional",
    note: "Credible and precise. Short sentences, concrete benefits, no slang, no exclamation marks.",
  },
  {
    code: "Friendly",
    label: "Friendly",
    note: "Warm and conversational, speaks to the reader as \"you\", light and approachable without slang overload.",
  },
  {
    code: "Confident",
    label: "Confident",
    note: "Assertive and direct, confident without hype or superlatives, states value plainly.",
  },
  {
    code: "Playful",
    label: "Playful",
    note: "Light humor and personality, still clear about the product, never at the reader's expense.",
  },
  {
    code: "Luxury",
    label: "Luxury / Premium",
    note: "Refined, understated, sensory language; no discounts, no urgency, no exclamation marks.",
  },
  {
    code: "Minimal",
    label: "Minimal",
    note: "Very concise, clean, only what matters; short lines, no filler adjectives.",
  },
];

export function 语气说明(code: string): string {
  const 找 = 语气列表.find((t) => t.code === code);
  return 找 ? `${找.label} — ${找.note}` : 语气列表[0].note;
}

export function 语气名(code: string): string {
  return 语气列表.find((t) => t.code === code)?.label ?? code;
}

// ---------- 渠道与产出字段 ----------
// 字段 key 是数据库里存的标识，改动需同步迁移/兼容逻辑
export const 渠道列表: {
  name: 渠道名;
  label: string;
  blurb: string;
  色: string;
  fields: { key: string; label: string; hint: string }[];
}[] = [
  {
    name: "Amazon",
    label: "Amazon listing",
    blurb: "Product title · 5 key features · product description",
    色: "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-300",
    fields: [
      { key: "title", label: "Product Title", hint: "Max 200 characters, main keyword first" },
      { key: "keyFeatures", label: "Key Features", hint: "Exactly 5 bullets, benefit first" },
      { key: "description", label: "Product Description", hint: "120–200 words, plain text" },
    ],
  },
  {
    name: "Shopify",
    label: "Shopify store",
    blurb: "Product title · product description · brand marketing copy",
    色: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300",
    fields: [
      { key: "title", label: "Product Title", hint: "Max 70 characters" },
      { key: "description", label: "Product Description", hint: "120–220 words, scannable" },
      { key: "brandCopy", label: "Brand Marketing Copy", hint: "40–80 words, positioning" },
    ],
  },
  {
    name: "Instagram",
    label: "Instagram",
    blurb: "Marketing caption · hashtags",
    色: "border-pink-300 bg-pink-50 text-pink-600 dark:border-pink-900/60 dark:bg-pink-950/40 dark:text-pink-300",
    fields: [
      { key: "caption", label: "Marketing Caption", hint: "80–150 words, hook first line" },
      { key: "hashtags", label: "Hashtags", hint: "10–15 niche hashtags" },
    ],
  },
  {
    name: "TikTok",
    label: "TikTok",
    blurb: "Opening hook · video script · call to action",
    色: "border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-300",
    fields: [
      { key: "hook", label: "Opening Hook", hint: "First 3 seconds" },
      { key: "script", label: "Video Script", hint: "30–45s spoken script" },
      { key: "cta", label: "Call To Action", hint: "One spoken line" },
    ],
  },
];

export const 全部渠道名: 渠道名[] = 渠道列表.map((c) => c.name);

export function 取渠道(name: string) {
  return 渠道列表.find((c) => c.name === name);
}

export function 字段标签(channel: string, field: string): string {
  return 取渠道(channel)?.fields.find((f) => f.key === field)?.label ?? field;
}

export function 是合法渠道(name: string): name is 渠道名 {
  return 全部渠道名.includes(name as 渠道名);
}

// ---------- 输入长度上限（服务端校验与前端 maxLength 共用） ----------
export const 输入上限 = {
  productName: 120,
  description: 4000,
  features: 2000,
  specs: 2000,
  sellingPoints: 1500,
  targetAudience: 200,
} as const;
