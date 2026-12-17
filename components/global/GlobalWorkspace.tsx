"use client";

// ============================================================
// GlobalWorkspace —— 生成结果工作台（客户端）
//
// 能力：渠道 tab 切换 / 单字段编辑保存 / 单字段重写 / 整渠道重做（1 credit）/
//      一键复制 / 导出 TXT·PDF / Marketing Quality Check 报告展示
// 数据：项目 + 资产由服务端组件传入；所有写操作走 /api/global/*，每次操作后
//      只更新对应字段，不整页刷新，长内容编辑不丢焦点。
// ============================================================

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  渠道列表,
  取渠道,
  语言名,
  市场说明,
  语气名,
  字段标签,
} from "@/lib/global-config";

type 项目 = {
  id: string;
  productName: string;
  description: string;
  features: string;
  specs: string;
  sellingPoints: string;
  sourceLanguage: string;
  targetMarket: string;
  targetAudience: string;
  brandTone: string;
  createdAt: string;
};

type 资产 = { id: string; channel: string; field: string; content: string };

type 质检问题 = {
  field: string;
  severity: "high" | "medium" | "low";
  type: string;
  problem: string;
  suggestion: string;
};

type 报告 = {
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

type 检查 = { overall: number; report: 报告; createdAt: string };

const 分项名: { key: keyof 报告["scores"]; label: string }[] = [
  { key: "grammar", label: "Grammar" },
  { key: "naturalEnglish", label: "Natural English" },
  { key: "marketingAppeal", label: "Marketing appeal" },
  { key: "accuracy", label: "Product info accuracy" },
  { key: "culturalFit", label: "Cultural fit" },
];

const 严重度样式: Record<string, string> = {
  high: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300",
  medium: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
  low: "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300",
};

function 分数色(n: number): string {
  if (n >= 85) return "bg-emerald-500";
  if (n >= 70) return "bg-violet-500";
  if (n >= 55) return "bg-amber-500";
  return "bg-red-500";
}

export default function GlobalWorkspace({
  project: 项目,
  assets: 初始资产,
  初始检查,
  初始额度,
}: {
  project: 项目;
  assets: 资产[];
  初始检查: Record<string, 检查>;
  初始额度: { plan: string; 已用: number; 剩余: number; 总数: number };
}) {
  // 内容表：key = `${channel}:${field}`
  const [内容表, 设置内容表] = useState<Record<string, { id: string; content: string }>>(() => {
    const m: Record<string, { id: string; content: string }> = {};
    for (const a of 初始资产) m[`${a.channel}:${a.field}`] = { id: a.id, content: a.content };
    return m;
  });

  const 渠道们 = useMemo(
    () => 渠道列表.filter((c) => c.fields.some((f) => 内容表[`${c.name}:${f.key}`])).map((c) => c.name),
    [内容表]
  );
  const [当前渠道, 设置当前渠道] = useState<string>(渠道们[0] ?? "Amazon");

  const [编辑键, 设置编辑键] = useState<string | null>(null);
  const [草稿, 设置草稿] = useState("");
  const [已复制, 设置已复制] = useState<string | null>(null);
  const [已复制渠道, 设置已复制渠道] = useState<string | null>(null);

  const [保存中, 设置保存中] = useState<string | null>(null);
  const [重写中, 设置重写中] = useState<string | null>(null);
  const [重做渠道中, 设置重做渠道中] = useState<string | null>(null);
  const [质检中, 设置质检中] = useState<string | null>(null);
  const [错误, 设置错误] = useState("");

  const [检查表, 设置检查表] = useState<Record<string, 检查>>(初始检查);
  const [剩余额度, 设置剩余额度] = useState(初始额度.剩余);
  const [渠道列表状态, 设置渠道列表状态] = useState<string[]>(渠道们);

  const 渠道定义 = 取渠道(当前渠道);
  const 当前检查 = 检查表[当前渠道];

  // ---------- 复制 ----------
  async function 复制(键: string, 文本: string) {
    try {
      await navigator.clipboard.writeText(文本);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = 文本;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    设置已复制(键);
    setTimeout(() => 设置已复制((k) => (k === 键 ? null : k)), 1800);
  }

  function 复制整渠道() {
    const 定义 = 取渠道(当前渠道);
    if (!定义) return;
    const 文本 = 定义.fields
      .map((f) => `${f.label}:\n${内容表[`${当前渠道}:${f.key}`]?.content ?? ""}`)
      .join("\n\n");
    复制(`channel:${当前渠道}`, 文本);
    设置已复制渠道(当前渠道);
    setTimeout(() => 设置已复制渠道((c) => (c === 当前渠道 ? null : c)), 1800);
  }

  // ---------- 编辑保存 ----------
  function 开始编辑(键: string) {
    设置错误("");
    设置编辑键(键);
    设置草稿(内容表[键]?.content ?? "");
  }

  async function 保存编辑(键: string) {
    const 项 = 内容表[键];
    if (!项) return;
    const 新内容 = 草稿.trim();
    if (!新内容) {
      设置错误("Content cannot be empty.");
      return;
    }
    设置保存中(键);
    设置错误("");
    try {
      const r = await fetch(`/api/global/assets/${项.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: 新内容 }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        设置错误(j?.error || "Save failed. Please try again.");
        return;
      }
      设置内容表((旧) => ({ ...旧, [键]: { ...项, content: 新内容 } }));
      设置编辑键(null);
    } catch {
      设置错误("Network error while saving.");
    } finally {
      设置保存中(null);
    }
  }

  // ---------- 单字段重写 ----------
  async function 重写字段(键: string, 渠道: string, 字段: string) {
    const 指令 = window.prompt(
      "Optional instruction for the AI (e.g. \"make it shorter\", \"focus on durability\", \"more premium\").\nLeave empty for a fresh angle:",
      ""
    );
    if (指令 === null) return;
    设置重写中(键);
    设置错误("");
    try {
      const r = await fetch("/api/global/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: 项目.id, channel: 渠道, field: 字段, instruction: 指令 }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        设置错误(j?.error || "Rewrite failed. Please try again.");
        return;
      }
      设置内容表((旧) => ({ ...旧, [键]: { id: j.asset.id, content: j.asset.content } }));
    } catch {
      设置错误("Network error while rewriting.");
    } finally {
      设置重写中(null);
    }
  }

  // ---------- 整渠道重做（1 credit） ----------
  async function 重做渠道(渠道: string) {
    if (剩余额度 < 1) {
      设置错误("No credits left today. Credits reset at midnight UTC or upgrade for more.");
      return;
    }
    const 确认 = window.confirm(`Regenerate the whole ${渠道} set? This uses 1 credit and replaces all ${渠道} fields.`);
    if (!确认) return;
    设置重做渠道中(渠道);
    设置错误("");
    try {
      const r = await fetch("/api/global/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: 项目.id,
          channels: [渠道],
          product: {
            productName: 项目.productName,
            description: 项目.description,
            features: 项目.features,
            specs: 项目.specs,
            sellingPoints: 项目.sellingPoints,
            targetAudience: 项目.targetAudience,
            sourceLanguage: 项目.sourceLanguage,
            targetMarket: 项目.targetMarket,
            brandTone: 项目.brandTone,
          },
        }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        设置错误(j?.error || `Regenerate failed (${r.status}).`);
        return;
      }
      // 用返回的新资产覆盖本地该渠道内容
      设置内容表((旧) => {
        const 新 = { ...旧 };
        for (const a of j.assets as 资产[]) {
          if (a.channel === 渠道) 新[`${a.channel}:${a.field}`] = { id: a.id, content: a.content };
        }
        return 新;
      });
      if (typeof j.额度?.剩余 === "number") 设置剩余额度(j.额度.剩余);
      设置渠道列表状态((旧) => (旧.includes(渠道) ? 旧 : [...旧, 渠道]));
    } catch {
      设置错误("Network error while regenerating.");
    } finally {
      设置重做渠道中(null);
    }
  }

  // ---------- 质量检查 ----------
  async function 跑质检(渠道: string) {
    设置质检中(渠道);
    设置错误("");
    try {
      const r = await fetch("/api/global/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: 项目.id, channel: 渠道 }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        设置错误(j?.error || `Quality check failed (${r.status}).`);
        return;
      }
      设置检查表((旧) => ({
        ...旧,
        [渠道]: { overall: j.check.overall, report: j.check.report, createdAt: j.check.createdAt },
      }));
    } catch {
      设置错误("Network error while running the quality check.");
    } finally {
      设置质检中(null);
    }
  }

  const 导出链接 = (格式: "txt" | "pdf") => `/api/global/export?projectId=${项目.id}&format=${格式}`;

  const 按钮小 =
    "rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-fuchsia-400 hover:text-fuchsia-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:text-zinc-200 dark:hover:border-fuchsia-400";

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      {/* 顶部：返回 + 标题 + 导出 */}
      <div className="mb-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/global" className="text-sm text-zinc-500 hover:text-fuchsia-600 dark:text-zinc-400">
            ← All projects
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-black/5 px-3 py-1 text-xs text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
              Credits left today: <strong className="text-black dark:text-zinc-100">{剩余额度}</strong>
            </span>
            <a href={导出链接("txt")} className={按钮小}>Export TXT</a>
            <a href={导出链接("pdf")} className={按钮小}>Export PDF</a>
          </div>
        </div>

        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">{项目.productName}</h1>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300">
              {语言名(项目.sourceLanguage)} → {市场说明(项目.targetMarket)}
            </span>
            <span className="rounded-full border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-1 text-fuchsia-700 dark:border-fuchsia-900/60 dark:bg-fuchsia-950/40 dark:text-fuchsia-300">
              Tone: {语气名(项目.brandTone)}
            </span>
            {项目.targetAudience && (
              <span className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-zinc-600 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300">
                Audience: {项目.targetAudience}
              </span>
            )}
          </div>
        </div>
      </div>

      {错误 && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {错误}
        </div>
      )}

      {/* 渠道 tab */}
      <div className="mb-5 flex flex-wrap gap-2">
        {渠道列表
          .filter((c) => 渠道列表状态.includes(c.name))
          .map((c) => {
            const 选中 = c.name === 当前渠道;
            return (
              <button
                key={c.name}
                onClick={() => {
                  设置当前渠道(c.name);
                  设置编辑键(null);
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                  选中
                    ? "bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 text-white shadow-sm"
                    : "border border-black/10 bg-white text-zinc-600 hover:border-fuchsia-300 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {c.label}
                {检查表[c.name] && (
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${选中 ? "bg-white/25" : "bg-black/5 dark:bg-white/10"}`}>
                    {检查表[c.name].overall}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {渠道定义 && (
        <section className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{渠道定义.blurb}</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={复制整渠道} className={按钮小} disabled={false}>
                {已复制渠道 === 当前渠道 ? "Copied ✓" : "Copy channel"}
              </button>
              <button
                onClick={() => 重做渠道(当前渠道)}
                className={按钮小}
                disabled={重做渠道中 === 当前渠道}
              >
                {重做渠道中 === 当前渠道 ? "Regenerating…" : `Regenerate ${当前渠道} · 1 credit`}
              </button>
              <button
                onClick={() => 跑质检(当前渠道)}
                className="rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                disabled={质检中 === 当前渠道}
              >
                {质检中 === 当前渠道 ? "Checking…" : "Run quality check"}
              </button>
            </div>
          </div>

          {/* 字段卡片 */}
          <div className="flex flex-col gap-4">
            {渠道定义.fields.map((字段) => {
              const 键 = `${当前渠道}:${字段.key}`;
              const 项 = 内容表[键];
              if (!项) return null;
              const 编辑中 = 编辑键 === 键;
              return (
                <div key={键} className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/15 dark:bg-zinc-950 sm:p-5">
                  <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{字段.label}</h3>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">{字段.hint}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button onClick={() => 复制(键, 编辑中 ? 草稿 : 项.content)} className={按钮小}>
                        {已复制 === 键 ? "Copied ✓" : "Copy"}
                      </button>
                      {编辑中 ? (
                        <>
                          <button
                            onClick={() => 保存编辑(键)}
                            disabled={保存中 === 键}
                            className="rounded-full bg-black px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-80 disabled:opacity-50 dark:bg-white dark:text-black"
                          >
                            {保存中 === 键 ? "Saving…" : "Save"}
                          </button>
                          <button onClick={() => 设置编辑键(null)} className={按钮小} disabled={保存中 === 键}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button onClick={() => 开始编辑(键)} className={按钮小}>
                          Edit
                        </button>
                      )}
                      <button
                        onClick={() => 重写字段(键, 当前渠道, 字段.key)}
                        disabled={重写中 === 键 || 编辑中}
                        className={按钮小}
                        title="Rewrite only this field"
                      >
                        {重写中 === 键 ? "Rewriting…" : "Rewrite"}
                      </button>
                    </div>
                  </div>

                  {编辑中 ? (
                    <>
                      <textarea
                        className="w-full rounded-xl border border-fuchsia-300 bg-white p-3 text-sm leading-6 text-black outline-none focus:ring-2 focus:ring-fuchsia-200 dark:border-fuchsia-500/50 dark:bg-zinc-900 dark:text-zinc-100"
                        rows={字段.key === "hashtags" || 字段.key === "title" || 字段.key === "hook" || 字段.key === "cta" ? 3 : 10}
                        value={草稿}
                        onChange={(e) => 设置草稿(e.target.value)}
                      />
                      <div className="mt-1 flex justify-between text-[11px] text-zinc-400">
                        <span>Manual edits are saved to your history.</span>
                        <span>{草稿.length} chars</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-800 dark:text-zinc-200">
                        {项.content}
                      </div>
                      <div className="mt-1 text-right text-[11px] text-zinc-400">{项.content.length} chars</div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* 质检报告 */}
          <div className="mt-6">
            {当前检查 ? (
              <div className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/15 dark:bg-zinc-950">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 px-4 py-3 dark:border-white/10">
                  <h3 className="text-sm font-semibold text-black dark:text-zinc-50">
                    Marketing Quality Check · {当前渠道}
                  </h3>
                  <span className="text-[11px] text-zinc-400">
                    {new Date(当前检查.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="grid gap-5 p-4 sm:grid-cols-[140px_1fr] sm:p-5">
                  <div className="flex flex-col items-center justify-center rounded-xl bg-zinc-50 py-4 dark:bg-zinc-900">
                    <div className="text-4xl font-bold text-black dark:text-zinc-50">{当前检查.report.overall}</div>
                    <div className="text-[11px] text-zinc-500">Overall score</div>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {分项名.map((s) => {
                      const 分 = 当前检查.report.scores?.[s.key] ?? 0;
                      return (
                        <div key={s.key}>
                          <div className="mb-1 flex justify-between text-xs text-zinc-600 dark:text-zinc-300">
                            <span>{s.label}</span>
                            <span className="font-medium">{分}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                            <div className={`h-full rounded-full ${分数色(分)}`} style={{ width: `${分}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {当前检查.report.summary && (
                  <p className="border-t border-black/5 px-4 py-3 text-sm leading-6 text-zinc-700 dark:border-white/10 dark:text-zinc-300 sm:px-5">
                    {当前检查.report.summary}
                  </p>
                )}

                {当前检查.report.unsupportedClaims.length > 0 && (
                  <div className="border-t border-red-100 bg-red-50/60 px-4 py-3 dark:border-red-900/40 dark:bg-red-950/20 sm:px-5">
                    <h4 className="mb-1.5 text-xs font-semibold text-red-700 dark:text-red-300">
                      Unsupported claims (not found in your product info — remove or verify before publishing)
                    </h4>
                    <ul className="list-inside list-disc space-y-1 text-xs leading-5 text-red-700 dark:text-red-300">
                      {当前检查.report.unsupportedClaims.map((c, i) => (
                        <li key={i}>“{c}”</li>
                      ))}
                    </ul>
                  </div>
                )}

                {当前检查.report.issues.length > 0 && (
                  <div className="border-t border-black/5 px-4 py-3 dark:border-white/10 sm:px-5">
                    <h4 className="mb-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">Issues ({当前检查.report.issues.length})</h4>
                    <ul className="flex flex-col gap-2">
                      {当前检查.report.issues.map((it, i) => (
                        <li key={i} className={`rounded-xl border p-3 text-xs leading-5 ${严重度样式[it.severity] ?? 严重度样式.low}`}>
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 font-semibold">
                            <span className="uppercase">{it.severity}</span>
                            <span>·</span>
                            <span>{字段标签(当前渠道, it.field)}</span>
                            <span>·</span>
                            <span>{it.type.replace(/_/g, " ")}</span>
                          </div>
                          <div>{it.problem}</div>
                          {it.suggestion && <div className="mt-0.5 opacity-80">Suggestion: {it.suggestion}</div>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {当前检查.report.issues.length === 0 && 当前检查.report.unsupportedClaims.length === 0 && (
                  <div className="border-t border-black/5 px-4 py-3 text-sm text-emerald-700 dark:border-white/10 dark:text-emerald-300 sm:px-5">
                    No issues found. Nothing to fix before publishing.
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-black/15 px-4 py-5 text-center text-xs text-zinc-500 dark:border-white/15 dark:text-zinc-400">
                Run the quality check to review grammar, natural English, marketing appeal, product-info accuracy, unsupported claims and cultural fit for {市场说明(项目.targetMarket)}.
              </p>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
