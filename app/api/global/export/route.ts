// ============================================================
// GET /api/global/export?projectId=xxx&format=txt|pdf
//
// 导出当前项目的全部渠道成品（按渠道 → 字段顺序），文件直接下载。
// 只允许导出自己的项目（登录 + 归属校验）。
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 渠道列表, 语言名, 市场说明, 语气名 } from "@/lib/global-config";
import { 生成PDF } from "@/lib/pdf";

export const runtime = "nodejs";

function 文件名slug(s: string): string {
  const 处理 = s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return 处理 || "project";
}

export async function GET(请求: Request) {
  const 会话 = await auth();
  if (!会话?.user?.id) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const url = new URL(请求.url);
  const 项目ID = url.searchParams.get("projectId") ?? "";
  const 格式 = url.searchParams.get("format") === "pdf" ? "pdf" : "txt";
  if (!项目ID) return NextResponse.json({ error: "Missing projectId." }, { status: 400 });

  const 项目 = await prisma.globalProject.findFirst({ where: { id: 项目ID, userId: 会话.user.id } });
  if (!项目) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const 资产们 = await prisma.globalAsset.findMany({ where: { projectId: 项目.id } });
  const 按渠道字段 = new Map<string, string>();
  for (const a of 资产们) 按渠道字段.set(`${a.channel}:${a.field}`, a.content);

  const 元信息 = [
    `Product: ${项目.productName}`,
    `Source language: ${语言名(项目.sourceLanguage)}`,
    `Target market: ${市场说明(项目.targetMarket)}`,
    `Brand tone: ${语气名(项目.brandTone)}`,
    `Exported: ${new Date().toISOString().slice(0, 10)}`,
  ].join("\n");

  const 段落们: { 标题?: string; 正文: string }[] = [];

  for (const 渠道 of 渠道列表) {
    const 渠道有内容 = 渠道.fields.some((f) => 按渠道字段.has(`${渠道.name}:${f.key}`));
    if (!渠道有内容) continue;
    for (const 字段 of 渠道.fields) {
      const 内容 = 按渠道字段.get(`${渠道.name}:${字段.key}`);
      if (!内容) continue;
      段落们.push({ 标题: `${渠道.label} — ${字段.label}`, 正文: 内容 });
    }
  }

  if (段落们.length === 0) {
    return NextResponse.json({ error: "Nothing to export yet." }, { status: 404 });
  }

  const 文件名 = `copyboss-global-${文件名slug(项目.productName)}-${项目.targetMarket.toLowerCase()}`;

  if (格式 === "pdf") {
    const 字节 = 生成PDF(`CopyBoss Global — ${项目.productName} (${项目.targetMarket})`, [
      { 标题: "Project", 正文: 元信息 },
      ...段落们,
    ]);
    return new Response(Buffer.from(字节), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${文件名}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const 文本 = [
    `CopyBoss Global — ${项目.productName} (${项目.targetMarket})`,
    "=".repeat(60),
    元信息,
    "",
    ...段落们.flatMap((段) => [
      "-".repeat(60),
      `## ${段.标题}`,
      "",
      段.正文.trim(),
      "",
    ]),
  ].join("\n");

  return new Response(文本, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${文件名}.txt"`,
      "Cache-Control": "no-store",
    },
  });
}
