// ============================================================
// POST /api/global/check —— Marketing Quality Check
//
// 检查 6 个维度：grammar / naturalEnglish / marketingAppeal /
//              accuracy / unsupportedClaims / culturalFit
// 报告存入 GlobalCheck（每次一份，保留历史），返回给前端展示。
// 不计额度（成本 < 1 分钱，且是核心差异化功能，免费档也能用）。
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 检查质量, type 产品资料 } from "@/lib/global-ai";
import { 是合法渠道 } from "@/lib/global-config";

export const maxDuration = 60;

export async function POST(请求: Request) {
  const 会话 = await auth();
  if (!会话?.user?.id) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const 用户ID = 会话.user.id;

  let body: any;
  try {
    body = await 请求.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const 项目ID = typeof body?.projectId === "string" ? body.projectId : "";
  const 渠道 = typeof body?.channel === "string" ? body.channel : "";
  if (!项目ID || !是合法渠道(渠道)) return NextResponse.json({ error: "Invalid project or channel." }, { status: 400 });

  const 项目 = await prisma.globalProject.findFirst({ where: { id: 项目ID, userId: 用户ID } });
  if (!项目) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const 资产们 = await prisma.globalAsset.findMany({ where: { projectId: 项目.id, channel: 渠道 } });
  if (资产们.length === 0) return NextResponse.json({ error: "Nothing to check for this channel yet." }, { status: 404 });

  const 内容: Record<string, string> = {};
  for (const a of 资产们) 内容[a.field] = a.content;

  const 资料: 产品资料 = {
    productName: 项目.productName,
    description: 项目.description,
    features: 项目.features,
    specs: 项目.specs,
    sellingPoints: 项目.sellingPoints,
    sourceLanguage: 项目.sourceLanguage,
    targetMarket: 项目.targetMarket,
    targetAudience: 项目.targetAudience,
    brandTone: 项目.brandTone,
  };

  const 结果 = await 检查质量({ 资料, 渠道, 内容 });
  if (!结果.ok) return NextResponse.json({ error: 结果.原因 }, { status: 502 });

  const 已保存 = await prisma.globalCheck.create({
    data: {
      projectId: 项目.id,
      userId: 用户ID,
      channel: 渠道,
      overall: 结果.报告.overall,
      report: JSON.stringify(结果.报告),
    },
  });

  console.log("[global/check]", { 用户: 用户ID, 项目: 项目.id, 渠道, overall: 结果.报告.overall, tokens: `${结果.用量.输入tokens}/${结果.用量.输出tokens}` });

  return NextResponse.json({
    ok: true,
    check: { id: 已保存.id, channel: 已保存.channel, overall: 已保存.overall, report: 结果.报告, createdAt: 已保存.createdAt.toISOString() },
  });
}
