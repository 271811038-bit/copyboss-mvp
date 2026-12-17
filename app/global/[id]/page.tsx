// ============================================================
// /global/[id] —— CopyBoss Global 项目工作台（服务端组件）
// 加载自己的项目 + 全部字段成品 + 各渠道最新质检报告 + 今日额度
// 找不到 / 不是自己的项目 → 404（不泄露其它用户项目是否存在）
// ============================================================

import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 查额度 } from "@/lib/limits";
import GlobalWorkspace from "@/components/global/GlobalWorkspace";

export const dynamic = "force-dynamic";

export default async function GlobalProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const 会话 = await auth();
  if (!会话?.user?.id) redirect(`/login?callbackUrl=/global/${id}`);
  const 用户ID = 会话.user.id;

  const 项目 = await prisma.globalProject.findFirst({ where: { id, userId: 用户ID } });
  if (!项目) notFound();

  const [资产们, 检查们, 额度] = await Promise.all([
    prisma.globalAsset.findMany({ where: { projectId: 项目.id }, orderBy: { createdAt: "asc" } }),
    prisma.globalCheck.findMany({
      where: { projectId: 项目.id },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    查额度(用户ID),
  ]);

  // 每个渠道只取最新一份报告
  const 初始检查: Record<string, { overall: number; report: any; createdAt: string }> = {};
  for (const c of 检查们) {
    if (初始检查[c.channel]) continue;
    let 报告: any = null;
    try {
      报告 = JSON.parse(c.report);
    } catch {
      报告 = null;
    }
    if (!报告) continue;
    初始检查[c.channel] = { overall: c.overall, report: 报告, createdAt: c.createdAt.toISOString() };
  }

  return (
    <div className="page-aurora flex-1 bg-zinc-50 dark:bg-black">
      <GlobalWorkspace
        project={{
          id: 项目.id,
          productName: 项目.productName,
          description: 项目.description,
          features: 项目.features ?? "",
          specs: 项目.specs ?? "",
          sellingPoints: 项目.sellingPoints ?? "",
          sourceLanguage: 项目.sourceLanguage,
          targetMarket: 项目.targetMarket,
          targetAudience: 项目.targetAudience ?? "",
          brandTone: 项目.brandTone,
          createdAt: 项目.createdAt.toISOString(),
        }}
        assets={资产们.map((a) => ({ id: a.id, channel: a.channel, field: a.field, content: a.content }))}
        初始检查={初始检查}
        初始额度={{ plan: 额度.plan, 已用: 额度.已用, 剩余: 额度.剩余, 总数: 额度.总数 }}
      />
    </div>
  );
}
