// ============================================================
// /global —— CopyBoss Global 入口页（服务端组件）
// 职责：确认登录 → 查今日额度 → 取最近项目 → 交给客户端表单
// ============================================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 查额度 } from "@/lib/limits";
import GlobalStudio from "@/components/global/GlobalStudio";

export const dynamic = "force-dynamic";

export default async function GlobalPage() {
  const 会话 = await auth();
  if (!会话?.user?.id) redirect("/login?callbackUrl=/global");

  const 额度 = await 查额度(会话.user.id);

  const 项目们 = await prisma.globalProject.findMany({
    where: { userId: 会话.user.id },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      id: true,
      productName: true,
      targetMarket: true,
      sourceLanguage: true,
      brandTone: true,
      createdAt: true,
    },
  });

  // 每个项目有几个渠道（去重统计）
  const 资产渠道 = await prisma.globalAsset.findMany({
    where: { projectId: { in: 项目们.map((p) => p.id) } },
    select: { projectId: true, channel: true },
    distinct: ["projectId", "channel"],
  });
  const 渠道计数 = new Map<string, number>();
  for (const a of 资产渠道) 渠道计数.set(a.projectId, (渠道计数.get(a.projectId) ?? 0) + 1);

  const 最近项目 = 项目们.map((p) => ({
    id: p.id,
    productName: p.productName,
    targetMarket: p.targetMarket,
    sourceLanguage: p.sourceLanguage,
    brandTone: p.brandTone,
    createdAt: p.createdAt.toISOString(),
    渠道数: 渠道计数.get(p.id) ?? 0,
  }));

  return (
    <div className="page-aurora flex-1 bg-zinc-50 dark:bg-black">
      <GlobalStudio
        额度={{ plan: 额度.plan, 已用: 额度.已用, 剩余: 额度.剩余, 总数: 额度.总数 }}
        最近项目={最近项目}
      />
    </div>
  );
}
