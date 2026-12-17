// ============================================================
// DELETE /api/admin/user —— 运维工具：按邮箱删除一个用户及其全部数据
//
// 使用场景：清理冒烟/测试账号（例如 smoke-global-*@mtboss.cn）。
// 正常情况下用不到 —— 真实用户不应被删除。
//
// 安全：
// - 必须带 header `x-admin-secret`，值等于环境变量 ADMIN_SECRET；不对 → 404
// - 请求体必须带 `confirm: "DELETE"` 二次确认，防止误调用
// - 建议先 GET 同路径 ?email=... 预览将删除的数据量（只读）
// - 事务内删除：GlobalCheck → GlobalAsset → GlobalProject → Copy → Generation → User
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function 鉴权通过(请求: Request) {
  const 密钥 = process.env.ADMIN_SECRET;
  const 提交 = 请求.headers.get("x-admin-secret");
  return Boolean(密钥 && 提交 && 提交 === 密钥);
}

// GET：预览（不删除）
export async function GET(请求: Request) {
  if (!鉴权通过(请求)) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }
  const 邮箱 = new URL(请求.url).searchParams.get("email")?.trim().toLowerCase();
  if (!邮箱) return NextResponse.json({ error: "缺少 email 查询参数" }, { status: 400 });

  const 用户 = await prisma.user.findUnique({
    where: { email: 邮箱 },
    include: {
      _count: {
        select: {
          copies: true,
          generations: true,
          globalProjects: true,
          globalAssets: true,
          globalChecks: true,
        },
      },
    },
  });
  if (!用户) return NextResponse.json({ error: "用户不存在", email: 邮箱 }, { status: 404 });

  return NextResponse.json({
    ok: true,
    user: {
      id: 用户.id,
      email: 用户.email,
      plan: 用户.plan,
      createdAt: 用户.createdAt,
      extraCredits: 用户.extraCredits,
    },
    将删除: {
      GlobalCheck: 用户._count.globalChecks,
      GlobalAsset: 用户._count.globalAssets,
      GlobalProject: 用户._count.globalProjects,
      Copy: 用户._count.copies,
      Generation: 用户._count.generations,
      User: 1,
    },
  });
}

// DELETE：真正删除
export async function DELETE(请求: Request) {
  if (!鉴权通过(请求)) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  let 请求体: any;
  try {
    请求体 = await 请求.json();
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  const 邮箱 = typeof 请求体?.email === "string" ? 请求体.email.trim().toLowerCase() : "";
  if (!邮箱) return NextResponse.json({ error: "缺少 email 字段" }, { status: 400 });
  if (请求体?.confirm !== "DELETE") {
    return NextResponse.json({ error: '需要二次确认：confirm 字段必须等于 "DELETE"' }, { status: 400 });
  }

  const 用户 = await prisma.user.findUnique({ where: { email: 邮箱 } });
  if (!用户) return NextResponse.json({ error: "用户不存在", email: 邮箱 }, { status: 404 });

  const 结果 = await prisma.$transaction(async (tx) => {
    const 检查 = await tx.globalCheck.deleteMany({ where: { userId: 用户.id } });
    const 资产 = await tx.globalAsset.deleteMany({ where: { userId: 用户.id } });
    const 项目 = await tx.globalProject.deleteMany({ where: { userId: 用户.id } });
    const 文案 = await tx.copy.deleteMany({ where: { userId: 用户.id } });
    const 日志 = await tx.generation.deleteMany({ where: { userId: 用户.id } });
    await tx.user.delete({ where: { id: 用户.id } });
    return {
      GlobalCheck: 检查.count,
      GlobalAsset: 资产.count,
      GlobalProject: 项目.count,
      Copy: 文案.count,
      Generation: 日志.count,
      User: 1,
    };
  });

  const 剩余 = await prisma.user.count({ where: { email: 邮箱 } });
  return NextResponse.json({ ok: true, 已删除: 结果, 该邮箱剩余用户数: 剩余 });
}
