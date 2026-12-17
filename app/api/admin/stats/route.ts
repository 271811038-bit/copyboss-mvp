// ============================================================
// GET /api/admin/stats —— 只读运营数据：注册/生成/付费的真实数字
//
// 用途：判断"没人用"还是"没人来"，避免凭感觉下结论。
// 安全：header `x-admin-secret` 必须等于 ADMIN_SECRET，否则 404
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(请求: Request) {
  const 密钥 = process.env.ADMIN_SECRET;
  const 提交 = 请求.headers.get("x-admin-secret");
  if (!密钥 || !提交 || 提交 !== 密钥) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const [
    用户总数,
    PRO用户数,
    文案总数,
    生成总数,
    生成过的用户数,
    近14天注册,
    近14天生成,
    平台分布,
    最近用户,
    套餐分布,
    全球项目数,
    全球资产数,
    全球检查数,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { plan: "PRO" } }),
    prisma.copy.count(),
    prisma.generation.count(),
    prisma.generation
      .findMany({ distinct: ["userId"], select: { userId: true } })
      .then((r) => r.length),
    prisma.$queryRaw<{ d: string; c: number }[]>`
      SELECT to_char("createdAt", 'MM-DD') AS d, count(*)::int AS c
      FROM "User" GROUP BY 1 ORDER BY 1 DESC LIMIT 14`,
    prisma.$queryRaw<{ d: string; c: number }[]>`
      SELECT to_char("createdAt", 'MM-DD') AS d, count(*)::int AS c
      FROM "Generation" GROUP BY 1 ORDER BY 1 DESC LIMIT 14`,
    prisma.generation.groupBy({
      by: ["platforms"],
      _count: { _all: true },
      orderBy: { _count: { platforms: "desc" } },
      take: 10,
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { email: true, plan: true, createdAt: true, _count: { select: { generations: true, copies: true } } },
    }),
    prisma.user.groupBy({ by: ["plan"], _count: { _all: true } }),
    prisma.globalProject.count().catch(() => -1),
    prisma.globalAsset.count().catch(() => -1),
    prisma.globalCheck.count().catch(() => -1),
  ]);

  return NextResponse.json({
    用户总数,
    PRO用户数,
    套餐分布: 套餐分布.map((p) => ({ 套餐: p.plan, 人数: p._count._all })),
    全球项目数,
    全球资产数,
    全球检查数,
    生成过的用户数,
    文案总数,
    生成总数,
    人均生成: 生成过的用户数 ? +(生成总数 / 生成过的用户数).toFixed(1) : 0,
    近14天注册,
    近14天生成,
    平台分布: 平台分布.map((p) => ({ 平台: p.platforms, 次数: p._count._all })),
    最近用户: 最近用户.map((u) => ({
      邮箱: u.email,
      套餐: u.plan,
      注册时间: u.createdAt,
      生成次数: u._count.generations,
      文案数: u._count.copies,
    })),
  });
}
