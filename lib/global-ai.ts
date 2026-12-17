// ============================================================
// lib/global-ai.ts —— CopyBoss Global 的 AI 调用层（只在服务端跑）
//
// 三件事：
//   1. 生成渠道内容：把五语产品资料 → 目标市场英文营销成品（JSON 多字段一次返回）
//   2. 单字段重写：只重写某一个字段，其它字段当上下文，不重跑整组
//   3. 质量检查：语法 / 母语自然度 / 营销力 / 信息准确 / 无依据宣称 / 文化适配
//
// 铁律（写进每套提示词）：
//   - 绝不凭空生成产品参数、材质、尺寸、认证、性能、保修、折扣、销量等未经用户确认的信息
//   - 输出是"为欧美市场重写"，不是逐字翻译；拼写/货币/单位跟着目标市场走
//   - 只认 DEEPSEEK_API_KEY；没配置直接报错（不降级 mock，避免把演示文案当成品给付费用户）
// ============================================================

import {
  语言名,
  市场说明,
  市场LocaleNote,
  语气说明,
  取渠道,
  是合法渠道,
  type 渠道名,
} from "./global-config";

export type 产品资料 = {
  productName: string;
  description: string;
  features?: string | null;
  specs?: string | null;
  sellingPoints?: string | null;
  sourceLanguage: string;
  targetMarket: string;
  targetAudience?: string | null;
  brandTone: string;
  brandVoice?: string | null;
};

export type 用量 = { 输入tokens: number; 输出tokens: number };

export type 生成结果 =
  | { ok: true; 字段: Record<string, string>; 用量: 用量 }
  | { ok: false; 原因: string };

export type 质检问题 = {
  field: string;
  severity: "high" | "medium" | "low";
  type: string;
  problem: string;
  suggestion: string;
};

export type 质检报告 = {
  overall: number;
  scores: {
    grammar: number;
    naturalEnglish: number;
    marketingAppeal: number;
    accuracy: number;
    culturalFit: number;
  };
  issues: 质检问题[];
  unsupportedClaims: string[];
  summary: string;
};

export type 质检结果 =
  | { ok: true; 报告: 质检报告; 用量: 用量 }
  | { ok: false; 原因: string };

// ------------------------------------------------------------
// DeepSeek 基础调用
// ------------------------------------------------------------
async function 调模型(参数: {
  system: string;
  user: string;
  temperature: number;
  maxTokens: number;
  jsonMode?: boolean;
}): Promise<{ ok: true; 文本: string; 用量: 用量 } | { ok: false; 原因: string }> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return { ok: false, 原因: "AI service is not configured (missing model key)" };

  try {
    const 响应 = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: 参数.system },
          { role: "user", content: 参数.user },
        ],
        temperature: 参数.temperature,
        max_tokens: 参数.maxTokens,
        ...(参数.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!响应.ok) {
      const 详情 = await 响应.text().catch(() => "");
      console.error("[global-ai] DeepSeek error", 响应.status, 详情.slice(0, 300));
      return { ok: false, 原因: `AI service returned ${响应.status}. Please try again in a moment.` };
    }

    const 数据 = await 响应.json();
    const 文本: string = 数据?.choices?.[0]?.message?.content ?? "";
    const 用量: 用量 = {
      输入tokens: 数据?.usage?.prompt_tokens ?? 0,
      输出tokens: 数据?.usage?.completion_tokens ?? 0,
    };
    if (!文本.trim()) return { ok: false, 原因: "AI returned an empty response" };
    return { ok: true, 文本, 用量 };
  } catch (错误) {
    return { ok: false, 原因: `Network error: ${错误 instanceof Error ? 错误.message : "unknown"}` };
  }
}

// ------------------------------------------------------------
// 提示词：总纲（每个渠道共用）
// ------------------------------------------------------------
const 总纲 = `You are a senior cross-border e-commerce copywriter who localizes product marketing for English-speaking Western markets (United States, United Kingdom, Canada, Australia).

You receive raw product information written by a seller in their own language (Chinese, Thai, Malay, Indonesian or English), plus the target market, target audience, brand tone and channel.

Your job is to turn that raw information into professional, native-sounding English marketing copy for one channel and one target market.

HARD RULES — violating any single one is a failure:
1. NEVER invent product specifications, dimensions, weights, materials, certifications, warranty, battery life, performance numbers, awards, rankings, discounts, shipping promises, stock counts, reviews, or comparisons that are not explicitly stated in the seller's input. If a detail is missing, write around it — do not guess and do not fill the gap.
2. Translate meaning, not words. The output must read as if written by a native copywriter for the target market, not as a translation. No translationese ("small and exquisite", "the price is preferential").
3. Localize for the target market: spelling, currency, units and cultural references must match the market note given. Do not use US-only references, holidays or seasons for UK/CA/AU.
4. Keep every useful fact from the input (specs, sizes, quantities, materials, use cases). Drop filler and vague praise.
5. No ALL CAPS, no "best", "#1", "world's best", "best seller", no fake urgency, no medical or health claims, no guaranteed results, no emojis unless the channel rules allow them.
6. Do not write "In the box" / "What\'s included" lists, and do not mention accessories, cables, chargers, manuals or gifts, unless the seller\'s input explicitly lists what is in the package.
7. Only output what is asked: a single valid JSON object. No markdown fences, no commentary before or after, no extra keys.`;

// ------------------------------------------------------------
// 提示词：各渠道写作规则（JSON 字段名即数据库存入的 field）
// ------------------------------------------------------------
const 渠道规则: Record<渠道名, string> = {
  Amazon: `Generate an Amazon US-style listing. Return a JSON object with EXACTLY these keys:
- "title": product title. Max 200 characters (aim 120-180). Format: main keyword + key attribute + product type + size/quantity (only if stated in input). Title Case. Front-load the main keyword in the first 80 characters. No promotional words, no emojis, no ALL CAPS, no keyword stuffing with commas.
- "keyFeatures": exactly 5 bullet points, each on its own line separated by newline (\\n). Format per bullet: a short benefit phrase (2-5 words, title-style capitalization), then " — ", then 1-2 sentences that explain the benefit using only real details from the input. Each bullet max 220 characters. Lead with the buyer outcome, put specs after the benefit. Never start a bullet with a bare feature name.
- "description": plain-text description, 120-200 words, short paragraphs, first line states the main outcome for the buyer, then who it is for, then what is included / how to use, then one closing sentence. No HTML, no bullet symbols, no hype.`,

  Shopify: `Generate copy for a Shopify product page. Return a JSON object with EXACTLY these keys:
- "title": product title, max 70 characters, clean title case, product type clear.
- "description": 120-220 words. First sentence is a one-line promise of the outcome. Then 2-3 short paragraphs covering what it is, who it is for, what is included and how to use it. Plain text, line breaks allowed, no HTML, no markdown symbols, no emojis.
- "brandCopy": 40-80 words of brand-level marketing copy usable on the homepage or About page: what the brand helps the customer do, why this product category matters, tone matching the brand tone. It must stay grounded in the facts provided — never invent a founding story, origin, or values that were not given.`,

  Instagram: `Generate an Instagram post. Return a JSON object with EXACTLY these keys:
- "caption": 80-150 words. First line is a scroll-stopping hook (max 8 words, no hashtags). Short punchy lines with line breaks (\\n). 1-3 fitting emojis maximum. End with a simple call to action that fits an Instagram caption (save this, comment below, link in bio — never promise a discount or stock level).
- "hashtags": 10-15 niche-relevant hashtags on one line separated by a single space, each starting with "#", lowercase except proper nouns, no generic spam tags like #love or #viral, no invented brand names.`,

  TikTok: `Generate a TikTok video script. Return a JSON object with EXACTLY these keys:
- "hook": the first 3 seconds spoken hook — 1-2 short sentences, max 15 words, creates curiosity or names a common frustration, no "Hey guys".
- "script": a 30-45 second spoken script, roughly 90-150 words. Conversational, short sentences, written for the spoken voice. Include visual cues in square brackets on their own lines, e.g. [close-up of the product in a backpack]. The script must open with the hook (it may repeat it) and only mention real product details from the input.
- "cta": one spoken call-to-action sentence to end the video (no discount or stock promises).`,
};

// ------------------------------------------------------------
// 拼产品资料块
// ------------------------------------------------------------
function 拼产品块(资料: 产品资料): string {
  const 行: string[] = [];
  行.push(`=== SELLER'S PRODUCT INFORMATION (written in ${语言名(资料.sourceLanguage)}) ===`);
  行.push(`Product name: ${资料.productName}`);
  行.push(`Product description: ${资料.description}`);
  if (资料.features?.trim()) 行.push(`Features: ${资料.features.trim()}`);
  if (资料.specs?.trim()) 行.push(`Specifications: ${资料.specs.trim()}`);
  if (资料.sellingPoints?.trim()) 行.push(`Selling points: ${资料.sellingPoints.trim()}`);
  if (!资料.features?.trim() && !资料.specs?.trim() && !资料.sellingPoints?.trim()) {
    行.push("(No separate features/specs/selling points were provided — rely only on the description above.)");
  }
  return 行.join("\n");
}

function 拼目标块(资料: 产品资料): string {
  const 行: string[] = [];
  行.push(`=== TARGET ===`);
  行.push(`Target market: ${市场说明(资料.targetMarket)} — ${市场LocaleNote(资料.targetMarket)}`);
  行.push(`Target audience: ${资料.targetAudience?.trim() || "General online shoppers in this market."}`);
  行.push(`Brand tone: ${语气说明(资料.brandTone)}`);
  if (资料.brandVoice?.trim()) {
    行.push(`Brand voice saved by the seller (follow it): ${资料.brandVoice.trim().slice(0, 1200)}`);
  }
  return 行.join("\n");
}

// ------------------------------------------------------------
// JSON 抽取：容忍 markdown 包裹 / 前后废话 / 真换行
// ------------------------------------------------------------
export function 抠JSON对象(原文: string): Record<string, unknown> | null {
  const 清洗 = 原文.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  const 开 = 清洗.indexOf("{");
  if (开 === -1) return null;

  // 括号配对（跳过字符串内的括号）
  let 深度 = 0;
  let 串内 = false;
  let 转义 = false;
  let 闭 = -1;
  for (let i = 开; i < 清洗.length; i++) {
    const ch = 清洗[i];
    if (转义) {
      转义 = false;
      continue;
    }
    if (ch === "\\") {
      转义 = true;
      continue;
    }
    if (ch === '"') {
      串内 = !串内;
      continue;
    }
    if (串内) continue;
    if (ch === "{") 深度++;
    else if (ch === "}") {
      深度--;
      if (深度 === 0) {
        闭 = i;
        break;
      }
    }
  }
  if (闭 === -1) return null;
  const 切片 = 清洗.slice(开, 闭 + 1);

  const 尝试 = (s: string) => {
    try {
      const v = JSON.parse(s);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const 直接 = 尝试(切片);
  if (直接) return 直接;

  // 兜底：模型偶尔把字符串里的换行直接写成了真换行
  const 修过 = 切片
    .replace(/\r/g, "")
    .replace(/(?<!\\)\n/g, "\\n")
    .replace(/(?<!\\)\t/g, " ");
  return 尝试(修过);
}

function 规整字段值(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean).join("\n");
  if (v == null) return "";
  return String(v).trim();
}

// ============================================================
// 1. 生成一个渠道的全部字段
// ============================================================
export async function 生成渠道内容(参数: {
  资料: 产品资料;
  渠道: 渠道名;
}): Promise<生成结果> {
  const { 资料, 渠道 } = 参数;
  if (!是合法渠道(渠道)) return { ok: false, 原因: "Unknown channel" };
  const 渠道定义 = 取渠道(渠道)!;
  const 键 = 渠道定义.fields.map((f) => f.key);

  const user = `${拼产品块(资料)}

${拼目标块(资料)}

=== TASK ===
Channel: ${渠道} — ${渠道定义.label}
${渠道规则[渠道]}

Return ONE JSON object with exactly these keys: ${键.map((k) => `"${k}"`).join(", ")}.
Every value must be a non-empty string. Do not wrap it in markdown. Do not add any other key.`;

  const 结果 = await 调模型({
    system: 总纲,
    user,
    temperature: 0.7,
    maxTokens: 2200,
    jsonMode: true,
  });
  if (!结果.ok) return 结果;

  const 对象 = 抠JSON对象(结果.文本);
  if (!对象) return { ok: false, 原因: "Could not parse AI response as structured content" };

  const 字段: Record<string, string> = {};
  for (const k of 键) {
    const 值 = 规整字段值(对象[k]);
    if (!值) return { ok: false, 原因: `AI response is missing the "${k}" field` };
    字段[k] = 值;
  }
  return { ok: true, 字段, 用量: 结果.用量 };
}

// ============================================================
// 2. 只重写某一个字段（其它字段当上下文，避免前后不一致）
// ============================================================
export async function 重写单个字段(参数: {
  资料: 产品资料;
  渠道: 渠道名;
  字段: string;
  现有内容: string;
  siblings?: Record<string, string>;
  指令?: string;
}): Promise<{ ok: true; 内容: string; 用量: 用量 } | { ok: false; 原因: string }> {
  const { 资料, 渠道, 字段 } = 参数;
  if (!是合法渠道(渠道)) return { ok: false, 原因: "Unknown channel" };
  const 渠道定义 = 取渠道(渠道)!;
  const 字段定义 = 渠道定义.fields.find((f) => f.key === 字段);
  if (!字段定义) return { ok: false, 原因: "Unknown field" };

  const 其他 = Object.entries(参数.siblings ?? {})
    .filter(([k]) => k !== 字段)
    .map(([k, v]) => `[${k}]\n${v}`)
    .join("\n\n");

  const user = `${拼产品块(资料)}

${拼目标块(资料)}

=== TASK ===
Channel: ${渠道}
You are rewriting ONE field only: "${字段}" (${字段定义.label} — ${字段定义.hint}).
Channel rules (apply the part that concerns this field):
${渠道规则[渠道]}

Current version of this field (write a clearly different alternative — different opening, different angle, do not copy its first few words):
${参数.现有内容.slice(0, 2500)}
${其他 ? `\nOther fields already written for this channel (keep consistent with them, do not contradict, do not repeat wording):\n${其他.slice(0, 2500)}` : ""}
${参数.指令?.trim() ? `\nSeller's extra instruction for this rewrite (follow it, but never violate the hard rules — never invent facts): ${参数.指令.trim().slice(0, 400)}` : ""}

Return ONE JSON object: {"content": "<the rewritten field>"}`;

  const 结果 = await 调模型({
    system: 总纲,
    user,
    temperature: 0.85,
    maxTokens: 1200,
    jsonMode: true,
  });
  if (!结果.ok) return 结果;

  const 对象 = 抠JSON对象(结果.文本);
  const 内容 = 规整字段值(对象?.content);
  if (!内容) return { ok: false, 原因: "Could not parse rewritten field" };
  return { ok: true, 内容, 用量: 结果.用量 };
}

// ============================================================
// 3. 营销质量检查（Marketing Quality Check）
// ============================================================
const 质检系统 = `You are a strict bilingual marketing QA reviewer for cross-border e-commerce copy. You compare generated English marketing copy against the seller's original product information (which may be in Chinese, Thai, Malay, Indonesian or English) and against the target market.

Check exactly these six dimensions:
1. grammar — spelling, punctuation, capitalization, sentence structure.
2. naturalEnglish — does it read like native copywriting, or like translation? Flag translationese and awkward phrasing.
3. marketingAppeal — hook strength, clarity of benefit, believable persuasion, fit for the channel format.
4. accuracy — every product claim, number, size, material, quantity and use case must be supported by the original product information.
5. unsupportedClaims — any claim that asserts a FACT which is not in the original input must be reported: a specification, number, dimension, material, certification, warranty, performance figure, package contents ("in the box you get..."), comparison, award, discount, shipping promise or stock level. This is the most important check — if you cannot find the fact in the input, it is unsupported. However, ordinary marketing phrasing that asserts no measurable fact (e.g. "clear sound", "easy to carry", "built to last through everyday use") is NOT an unsupported claim — do not flag pure style.
6. culturalFit — fits the target market (spelling, currency, units, references, no US-only assumptions for UK/CA/AU). Metric figures are correct for UK/CA/AU and must not be flagged there. For the US, metric figures with an imperial equivalent in parentheses are acceptable; only flag US copy that gives metric figures with no imperial equivalent at all.

Also flag if the copy is in the wrong language (it must be English) or if required structural rules were broken (e.g. Amazon keyFeatures must be 5 bullets).

Return ONE JSON object with EXACTLY this shape:
{
  "overall": <integer 0-100>,
  "scores": { "grammar": <0-100>, "naturalEnglish": <0-100>, "marketingAppeal": <0-100>, "accuracy": <0-100>, "culturalFit": <0-100> },
  "issues": [ { "field": "<field key>", "severity": "high" | "medium" | "low", "type": "grammar" | "naturalness" | "appeal" | "accuracy" | "unsupported_claim" | "cultural" | "format" | "language", "problem": "<what is wrong, in English, one sentence>", "suggestion": "<how to fix, in English, one sentence>" } ],
  "unsupportedClaims": [ "<exact phrase from the copy that has no basis in the input>" ],
  "summary": "<one or two sentence verdict in English>"
}
If there are no problems, return an empty issues array and an empty unsupportedClaims array. Only output the JSON object.`;

export async function 检查质量(参数: {
  资料: 产品资料;
  渠道: 渠道名;
  内容: Record<string, string>;
}): Promise<质检结果> {
  const { 资料, 渠道, 内容 } = 参数;
  if (!是合法渠道(渠道)) return { ok: false, 原因: "Unknown channel" };
  const 渠道定义 = 取渠道(渠道)!;

  const 内容块 = 渠道定义.fields
    .filter((f) => 内容[f.key] != null)
    .map((f) => `[${f.key} — ${f.label}]\n${内容[f.key]}`)
    .join("\n\n");

  const user = `${拼产品块(资料)}

${拼目标块(资料)}

=== GENERATED COPY TO REVIEW (channel: ${渠道}) ===
${内容块}

Review the copy against the original product information and the target market. Return the JSON report.`;

  const 结果 = await 调模型({
    system: 质检系统,
    user,
    temperature: 0.2,
    maxTokens: 1600,
    jsonMode: true,
  });
  if (!结果.ok) return 结果;

  const 对象 = 抠JSON对象(结果.文本);
  if (!对象) return { ok: false, 原因: "Could not parse quality report" };

  const 取分 = (v: unknown, 默认 = 70): number => {
    const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
    if (!Number.isFinite(n)) return 默认;
    return Math.max(0, Math.min(100, Math.round(n)));
  };

  const 分项 = (对象.scores ?? {}) as Record<string, unknown>;
  const 原始问题 = Array.isArray(对象.issues) ? 对象.issues : [];
  const issues: 质检问题[] = 原始问题.slice(0, 20).map((x: any) => ({
    field: String(x?.field ?? "general"),
    severity: x?.severity === "high" || x?.severity === "low" ? x.severity : "medium",
    type: String(x?.type ?? "general"),
    problem: String(x?.problem ?? "").slice(0, 400),
    suggestion: String(x?.suggestion ?? "").slice(0, 400),
  }));

  const 报告: 质检报告 = {
    overall: 取分(对象.overall, 0),
    scores: {
      grammar: 取分(分项.grammar),
      naturalEnglish: 取分(分项.naturalEnglish),
      marketingAppeal: 取分(分项.marketingAppeal),
      accuracy: 取分(分项.accuracy),
      culturalFit: 取分(分项.culturalFit),
    },
    issues,
    unsupportedClaims: Array.isArray(对象.unsupportedClaims)
      ? 对象.unsupportedClaims.map((s: unknown) => String(s).slice(0, 200)).slice(0, 15)
      : [],
    summary: String(对象.summary ?? "").slice(0, 600),
  };

  return { ok: true, 报告, 用量: 结果.用量 };
}
