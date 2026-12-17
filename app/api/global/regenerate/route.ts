// ============================================================
// POST /api/global/regenerate —— 只重写某一个字段
//
// 场景：用户对 "Amazon · Product Title" 不满意，只想换标题，
// 不想整组重跑（省时间、省 tokens，也不会把已满意的其它字段冲掉）。
//
// 不计额度（成本极低，且已买过整体生成），但做了三道限制：
//   - 必须登录 + 只能改自己的项目
//   - 字段必须在渠道白名单里
//   - 额外指令 ≤ 300 字
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 重写单个字段, type 产品资料 } from "@/lib/global-ai";
import { 取渠道, 是合法渠道 } from "@/lib/global-config";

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
  const 字段 = typeof body?.field === "string" ? body.field : "";
  const 指令 = typeof body?.instruction === "string" ? body.instruction.trim().slice(0, 300) : "";

  if (!项目ID || !是合法渠道(渠道)) return NextResponse.json({ error: "Invalid project or channel." }, { status: 400 });
  const 渠道定义 = 取渠道(渠道)!;
  if (!渠道定义.fields.some((f) => f.key === 字段)) {
    return NextResponse.json({ error: "Invalid field for this channel." }, { status: 400 });
  }

  // 归属校验（数据隔离：别人的项目一律 404，不泄露存在性）
  const 项目 = await prisma.globalProject.findFirst({ where: { id: 项目ID, userId: 用户ID } });
  if (!项目) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const 用户档案 = await prisma.user.findUnique({ where: { id: 用户ID }, select: { brandVoice: true } });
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
    brandVoice: 用户档案?.brandVoice || undefined,
  };

  const 同渠道资产 = await prisma.globalAsset.findMany({ where: { projectId: 项目.id, channel: 渠道 } });
  const 现有 = 同渠道资产.find((a) => a.field === 字段);
  if (!现有) return NextResponse.json({ error: "This field has not been generated yet." }, { status: 404 });

  const siblings: Record<string, string> = {};
  for (const a of 同渠道资产) {
    if (a.field !== 字段) siblings[a.field] = a.content;
  }

  const 结果 = await 重写单个字段({
    资料,
    渠道,
    字段,
    现有内容: 现有.content,
    siblings,
    指令: 指令 || undefined,
  });

  if (!结果.ok) return NextResponse.json({ error: 结果.原因 }, { status: 502 });

  const 已保存 = await prisma.globalAsset.update({
    where: { id: 现有.id },
    data: { content: 结果.内容 },
  });
  await prisma.globalProject.update({ where: { id: 项目.id }, data: { updatedAt: new Date() } });

  console.log("[global/regenerate]", { 用户: 用户ID, 项目: 项目.id, 渠道, 字段, tokens: `${结果.用量.输入tokens}/${结果.用量.输出tokens}` });

  return NextResponse.json({
    ok: true,
    asset: { id: 已保存.id, channel: 已保存.channel, field: 已保存.field, content: 已保存.content, updatedAt: 已保存.updatedAt.toISOString() },
  });
}
