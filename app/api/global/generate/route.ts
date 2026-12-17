// ============================================================
// POST /api/global/generate —— CopyBoss Global 生成总调度台
//
// 两次调用场景：
//   1. 新项目：不带 projectId → 建档 GlobalProject，按渠道逐个生成成品
//   2. 重生某渠道：带 projectId + channels:[单个渠道] → 复用项目，覆盖该渠道字段
//
// 计费规则（沿用旧体系，1 credit = 1 个渠道成品）：
//   勾 Amazon + Shopify = 2 credits；只认成功的渠道，失败不扣。
// 额度闸：lib/limits.ts 的 查额度 / 结算加油包 / 今日已用额度
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 查额度, 结算加油包, 今日已用额度 } from "@/lib/limits";
import { 生成渠道内容, type 产品资料 } from "@/lib/global-ai";
import { 全部渠道名, 是合法渠道, type 渠道名 } from "@/lib/global-config";
import { 校验产品输入, 序列化项目, 序列化资产, 额度快照 } from "@/lib/global-server";

export const maxDuration = 60;

export async function POST(请求: Request) {
  // ① 验明正身
  const 会话 = await auth();
  if (!会话?.user?.id) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const 用户ID = 会话.user.id;

  // ② 解析 + 校验
  let body: any;
  try {
    body = await 请求.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const 校验 = 校验产品输入(body?.product);
  if (!校验.ok) return NextResponse.json({ error: 校验.error }, { status: 400 });
  const 资料 = 校验.资料;

  // 渠道白名单 + 去重 + 保序
  const 原始渠道 = Array.isArray(body?.channels) ? body.channels.filter((c: unknown) => typeof c === "string") : [];
  const 渠道们: 渠道名[] = [];
  for (const 名 of 全部渠道名) {
    if (原始渠道.includes(名)) 渠道们.push(名);
  }
  if (渠道们.length === 0) {
    return NextResponse.json({ error: "Pick at least one channel (Amazon, Shopify, Instagram or TikTok)." }, { status: 400 });
  }

  // ③ 若带 projectId：必须是自己的项目
  const 项目ID入参 = typeof body?.projectId === "string" ? body.projectId : null;
  let 已有项目: Awaited<ReturnType<typeof prisma.globalProject.findFirst>> = null;
  if (项目ID入参) {
    已有项目 = await prisma.globalProject.findFirst({ where: { id: 项目ID入参, userId: 用户ID } });
    if (!已有项目) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  // ④ 额度闸（前端永远不能信）
  const 需要额度 = 渠道们.length;
  const 额度检查 = await 查额度(用户ID);
  if (额度检查.剩余 < 需要额度) {
    const 提示 =
      额度检查.剩余 <= 0
        ? "You've used up today's credits. They reset at midnight UTC — upgrade for more daily credits."
        : `This run needs ${需要额度} credit${需要额度 > 1 ? "s" : ""} (1 per channel) but you only have ${额度检查.剩余} left. Unpick a channel or upgrade.`;
    return NextResponse.json(
      { error: 提示, 需要: 需要额度, 剩余: 额度检查.剩余, 额度: 额度快照(额度检查) },
      { status: 429 }
    );
  }

  // ⑤ 品牌声音 + 用户资料
  const 用户档案 = await prisma.user.findUnique({
    where: { id: 用户ID },
    select: { brandVoice: true },
  });
  const 完整资料: 产品资料 = { ...资料, brandVoice: 用户档案?.brandVoice || undefined };

  // ⑥ 建档或更新项目
  const 项目数据 = {
    productName: 资料.productName,
    description: 资料.description,
    features: 资料.features || null,
    specs: 资料.specs || null,
    sellingPoints: 资料.sellingPoints || null,
    sourceLanguage: 资料.sourceLanguage,
    targetMarket: 资料.targetMarket,
    targetAudience: 资料.targetAudience || null,
    brandTone: 资料.brandTone,
  };
  const 项目 = 已有项目
    ? await prisma.globalProject.update({ where: { id: 已有项目.id }, data: 项目数据 })
    : await prisma.globalProject.create({ data: { ...项目数据, userId: 用户ID } });

  // ⑦ 并发生成（每个渠道一次模型调用，单次生成该渠道全部字段）
  const 结果们 = await Promise.all(
    渠道们.map(async (渠道) => {
      try {
        const 结果 = await 生成渠道内容({ 资料: 完整资料, 渠道 });
        return { 渠道, 结果 };
      } catch (错误) {
        return {
          渠道,
          结果: { ok: false as const, 原因: 错误 instanceof Error ? 错误.message : "unknown error" },
        };
      }
    })
  );

  // ⑧ 落库（成功的渠道 upsert 字段）+ 汇总用量
  const 成功渠道: 渠道名[] = [];
  const 错误们: string[] = [];
  let 写入条数 = 0;
  let 总输入 = 0;
  let 总输出 = 0;

  for (const { 渠道, 结果 } of 结果们) {
    if (!结果.ok) {
      错误们.push(`${渠道}: ${结果.原因}`);
      continue;
    }
    const 字段们 = Object.entries(结果.字段);
    for (const [字段, 内容] of 字段们) {
      await prisma.globalAsset.upsert({
        where: { projectId_channel_field: { projectId: 项目.id, channel: 渠道, field: 字段 } },
        create: { projectId: 项目.id, userId: 用户ID, channel: 渠道, field: 字段, content: 内容 },
        update: { content: 内容 },
      });
      写入条数 += 1;
    }
    成功渠道.push(渠道);
    总输入 += 结果.用量.输入tokens;
    总输出 += 结果.用量.输出tokens;
  }

  // ⑨ 计费：只扣成功渠道数（失败不扣）
  if (成功渠道.length > 0) {
    const 已用前 = 额度检查.已用;
    const 已用后 = 已用前 + 成功渠道.length;

    await prisma.generation.create({
      data: {
        userId: 用户ID,
        platforms: JSON.stringify(成功渠道),
        styles: JSON.stringify([资料.brandTone]),
        product: `${资料.productName} · ${资料.description}`.slice(0, 1000),
        copyCount: 写入条数,
        creditCount: 成功渠道.length,
      },
    });

    await 结算加油包(用户ID, 已用前, 已用后);
    // 以数据库为准重算一次，防并发偏差
    await 今日已用额度(用户ID);
  }

  // ⑩ 全部失败：不扣费，返回错误
  if (成功渠道.length === 0) {
    return NextResponse.json(
      { error: `Generation failed: ${错误们.join("; ") || "please try again"}`, 错误们 },
      { status: 502 }
    );
  }

  const 新额度 = await 查额度(用户ID);
  const 资产们 = await prisma.globalAsset.findMany({
    where: { projectId: 项目.id },
    orderBy: { createdAt: "asc" },
  });
  const 项目最新 = await prisma.globalProject.findUnique({ where: { id: 项目.id } });

  console.log("[global/generate]", {
    用户: 用户ID,
    项目: 项目.id,
    渠道: 成功渠道,
    tokens: `${总输入}/${总输出}`,
  });

  return NextResponse.json({
    ok: true,
    projectId: 项目.id,
    project: 序列化项目(项目最新 ?? 项目),
    assets: 资产们.map(序列化资产),
    消耗: 成功渠道.length,
    成功渠道,
    错误们,
    额度: 额度快照(新额度),
    用量: { 输入tokens: 总输入, 输出tokens: 总输出 },
  });
}
