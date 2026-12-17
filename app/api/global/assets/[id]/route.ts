// ============================================================
// PATCH /api/global/assets/[id] —— 保存用户手动编辑后的字段内容
// 三道闸：登录 → 存在 → 归属（别人的资产一律 404）
// ============================================================

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { 序列化资产 } from "@/lib/global-server";

export async function PATCH(
  请求: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const 会话 = await auth();
  if (!会话?.user?.id) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const { id } = await params;

  const body = await 请求.json().catch(() => ({}));
  const 内容: unknown = body?.content;
  if (typeof 内容 !== "string" || 内容.trim().length === 0) {
    return NextResponse.json({ error: "Content cannot be empty." }, { status: 400 });
  }
  if (内容.length > 20000) {
    return NextResponse.json({ error: "Content is too long." }, { status: 400 });
  }

  const 现有 = await prisma.globalAsset.findFirst({ where: { id, userId: 会话.user.id } });
  if (!现有) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const 已保存 = await prisma.globalAsset.update({
    where: { id: 现有.id },
    data: { content: 内容.trim() },
  });

  return NextResponse.json({ ok: true, asset: 序列化资产(已保存) });
}
