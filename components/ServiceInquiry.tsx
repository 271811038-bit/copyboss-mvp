// 文案代做 · 询价表单（客户端组件）
// 设计原则：不依赖后端 / 不写数据库 —— 表单内容拼成 mailto 链接，
// 点一下直接打开本机邮件客户端并自动填好主题和正文。
// 这样上线即可用，不用改 Prisma schema、不用配邮件服务商。
// 另配「复制内容」按钮，防止访客电脑没配邮件客户端。

"use client";

import { useState } from "react";
import posthog from "posthog-js";

const POSTHOG_ON = Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY);

const 收件邮箱 = "hi@mtboss.cn";

const 平台选项 = [
  "亚马逊 Amazon",
  "独立站 Shopify / 自建站",
  "TikTok Shop",
  "Instagram / Facebook",
  "其他 / 还没定",
];

const 档位选项 = [
  "试单 99 元（10 条社媒文案）",
  "标准 399 元（30 条 + 5 条产品描述）",
  "月度 1200 元（4 个产品 / 月）",
  "还不确定，想先聊聊",
];

export default function ServiceInquiry() {
  const [产品, set产品] = useState("");
  const [平台, set平台] = useState(平台选项[0]);
  const [档位, set档位] = useState(档位选项[0]);
  const [联系方式, set联系方式] = useState("");
  const [备注, set备注] = useState("");
  const [提示, set提示] = useState("");

  // 把表单拼成一段纯文本，邮件正文和「复制」共用
  const 正文 = [
    `产品链接 / 产品名：${产品 || "（待填）"}`,
    `销售平台：${平台}`,
    `想要的服务：${档位}`,
    `联系方式：${联系方式 || "（待填）"}`,
    `补充说明：${备注 || "无"}`,
    "",
    "—— 来自 mtboss.cn/service",
  ].join("\n");

  const 发邮件 = () => {
    if (!产品.trim() || !联系方式.trim()) {
      set提示("产品信息和联系方式至少填一下，不然我没法回你。");
      return;
    }
    const 主题 = `文案代做咨询 · ${平台} · ${档位}`;
    if (POSTHOG_ON) posthog.capture("service_inquiry_submit", { platform: 平台, plan: 档位 });
    window.location.href = `mailto:${收件邮箱}?subject=${encodeURIComponent(
      主题
    )}&body=${encodeURIComponent(正文)}`;
    set提示("已打开邮件客户端，点发送就行。没反应就点下面的「复制内容」。");
  };

  const 复制 = async () => {
    try {
      await navigator.clipboard.writeText(`收件人：${收件邮箱}\n\n${正文}`);
      if (POSTHOG_ON) posthog.capture("service_inquiry_copy", { platform: 平台, plan: 档位 });
      set提示("已复制，粘贴到微信或邮件里发给我即可。");
    } catch {
      set提示("复制失败，请手动选中文字复制。");
    }
  };

  const 输入框 =
    "w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-violet-500 dark:border-white/20 dark:bg-zinc-900 dark:text-zinc-100";

  return (
    <div className="rounded-2xl border border-black/10 bg-white p-6 dark:border-white/15 dark:bg-zinc-900/60">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            产品链接 或 产品名 <span className="text-fuchsia-600">*</span>
          </span>
          <input
            value={产品}
            onChange={(e) => set产品(e.target.value)}
            placeholder="例如：便携露营灯 / 一条商品链接"
            className={输入框}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            卖在哪个平台
          </span>
          <select
            value={平台}
            onChange={(e) => set平台(e.target.value)}
            className={输入框}
          >
            {平台选项.map((项) => (
              <option key={项} value={项}>
                {项}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            想做哪一档
          </span>
          <select
            value={档位}
            onChange={(e) => set档位(e.target.value)}
            className={输入框}
          >
            {档位选项.map((项) => (
              <option key={项} value={项}>
                {项}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            你的联系方式（微信 / 邮箱） <span className="text-fuchsia-600">*</span>
          </span>
          <input
            value={联系方式}
            onChange={(e) => set联系方式(e.target.value)}
            placeholder="微信号或邮箱，方便我回你"
            className={输入框}
          />
        </label>

        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
            补充说明（可选）
          </span>
          <textarea
            value={备注}
            onChange={(e) => set备注(e.target.value)}
            rows={3}
            placeholder="目标市场（美国 / 欧洲）、产品卖点、希望的语气、交付时间要求…"
            className={输入框}
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          onClick={发邮件}
          className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-fuchsia-500/20 transition-opacity hover:opacity-90"
        >
          发送询价
        </button>
        <button
          onClick={复制}
          className="rounded-full border border-black/20 px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-zinc-100 dark:hover:bg-white dark:hover:text-black"
        >
          复制内容
        </button>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          或直接发邮件到 {收件邮箱}
        </span>
      </div>

      {提示 && (
        <p className="mt-3 rounded-xl bg-violet-50 px-3.5 py-2 text-xs text-violet-800 dark:bg-violet-500/10 dark:text-violet-200">
          {提示}
        </p>
      )}
    </div>
  );
}
