// ============================================================
// POST /api/admin/migrate —— 运维工具：执行受控的数据库结构变更
//
// 为什么存在：生产库连接串是 Vercel Sensitive 变量，本地拉不到，
// prisma migrate deploy 跑不了。改为部署后由管理员带密钥调这个
// 接口，在应用运行时（有真实 DATABASE_URL）执行受控 SQL。
//
// 安全：
// - 必须带 header x-admin-secret，值 = 环境变量 ADMIN_SECRET
// - 密钥不对 → 404
// - 只允许白名单里的幂等 SQL，不接受任意 SQL
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// 幂等迁移清单：每条都可重复执行（IF NOT EXISTS）
const 迁移清单: { 名称: string; SQL: string }[] = [
  {
    名称: "User.extraCredits 加油包剩余次数",
    SQL: 'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "extraCredits" INTEGER NOT NULL DEFAULT 0',
  },
  {
    名称: "Generation.creditCount 本次消耗额度数",
    SQL: 'ALTER TABLE "Generation" ADD COLUMN IF NOT EXISTS "creditCount" INTEGER NOT NULL DEFAULT 1',
  },
  {
    名称: "User.brandVoice 品牌声音记忆",
    SQL: 'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "brandVoice" TEXT',
  },

  // ===== 2026-12-17 CopyBoss Global：三张新表（纯新增，不动旧表）=====
  // 注意：每条必须是单条语句（$executeRawUnsafe 走预处理协议，多语句会报错）
  {
    名称: "GlobalProject 表（产品资料项目）",
    SQL: `CREATE TABLE IF NOT EXISTS "GlobalProject" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "productName" TEXT NOT NULL,
      "description" TEXT NOT NULL,
      "features" TEXT,
      "specs" TEXT,
      "sellingPoints" TEXT,
      "sourceLanguage" TEXT NOT NULL DEFAULT 'en',
      "targetMarket" TEXT NOT NULL DEFAULT 'US',
      "targetAudience" TEXT,
      "brandTone" TEXT NOT NULL DEFAULT 'Professional',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "GlobalProject_pkey" PRIMARY KEY ("id")
    )`,
  },
  {
    名称: "GlobalProject.userId 索引",
    SQL: 'CREATE INDEX IF NOT EXISTS "GlobalProject_userId_createdAt_idx" ON "GlobalProject"("userId", "createdAt")',
  },
  {
    名称: "GlobalProject 外键 → User",
    SQL: `DO $$ BEGIN
      ALTER TABLE "GlobalProject" ADD CONSTRAINT "GlobalProject_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
  {
    名称: "GlobalAsset 表（逐字段成品内容）",
    SQL: `CREATE TABLE IF NOT EXISTS "GlobalAsset" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "channel" TEXT NOT NULL,
      "field" TEXT NOT NULL,
      "content" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,
      CONSTRAINT "GlobalAsset_pkey" PRIMARY KEY ("id")
    )`,
  },
  {
    名称: "GlobalAsset 唯一键（项目+渠道+字段）",
    SQL: 'CREATE UNIQUE INDEX IF NOT EXISTS "GlobalAsset_projectId_channel_field_key" ON "GlobalAsset"("projectId", "channel", "field")',
  },
  {
    名称: "GlobalAsset.userId 索引",
    SQL: 'CREATE INDEX IF NOT EXISTS "GlobalAsset_userId_createdAt_idx" ON "GlobalAsset"("userId", "createdAt")',
  },
  {
    名称: "GlobalAsset 外键 → GlobalProject",
    SQL: `DO $$ BEGIN
      ALTER TABLE "GlobalAsset" ADD CONSTRAINT "GlobalAsset_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "GlobalProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
  {
    名称: "GlobalAsset 外键 → User",
    SQL: `DO $$ BEGIN
      ALTER TABLE "GlobalAsset" ADD CONSTRAINT "GlobalAsset_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
  {
    名称: "GlobalCheck 表（质量检查报告）",
    SQL: `CREATE TABLE IF NOT EXISTS "GlobalCheck" (
      "id" TEXT NOT NULL,
      "projectId" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "channel" TEXT NOT NULL,
      "overall" INTEGER NOT NULL DEFAULT 0,
      "report" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "GlobalCheck_pkey" PRIMARY KEY ("id")
    )`,
  },
  {
    名称: "GlobalCheck 项目索引",
    SQL: 'CREATE INDEX IF NOT EXISTS "GlobalCheck_projectId_channel_createdAt_idx" ON "GlobalCheck"("projectId", "channel", "createdAt")',
  },
  {
    名称: "GlobalCheck 外键 → GlobalProject",
    SQL: `DO $$ BEGIN
      ALTER TABLE "GlobalCheck" ADD CONSTRAINT "GlobalCheck_projectId_fkey"
        FOREIGN KEY ("projectId") REFERENCES "GlobalProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
  {
    名称: "GlobalCheck 外键 → User",
    SQL: `DO $$ BEGIN
      ALTER TABLE "GlobalCheck" ADD CONSTRAINT "GlobalCheck_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
];

export async function POST(请求: Request) {
  const 密钥 = process.env.ADMIN_SECRET;
  const 提交密钥 = 请求.headers.get("x-admin-secret");

  if (!密钥 || !提交密钥 || 提交密钥 !== 密钥) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const 结果们: { 名称: string; 状态: string }[] = [];

  for (const 迁移 of 迁移清单) {
    try {
      await prisma.$executeRawUnsafe(迁移.SQL);
      结果们.push({ 名称: 迁移.名称, 状态: "ok" });
    } catch (错误) {
      console.error("[Admin migrate] 失败:", 迁移.名称, 错误);
      结果们.push({
        名称: 迁移.名称,
        状态: `失败: ${错误 instanceof Error ? 错误.message.slice(0, 200) : String(错误)}`,
      });
    }
  }

  // 验证字段确实存在
  let 字段确认 = false;
  try {
    const 样本 = await prisma.user.findFirst({ select: { extraCredits: true } });
    字段确认 = 样本 !== undefined;
  } catch {
    字段确认 = false;
  }

  // 验证 Global 三张新表可查询
  let 全球表确认 = false;
  try {
    await prisma.globalProject.count();
    全球表确认 = true;
  } catch {
    全球表确认 = false;
  }

  console.log("[Admin migrate] 执行完成", { 结果们, 字段确认, 全球表确认 });

  return NextResponse.json({ ok: true, 结果们, 字段确认, 全球表确认 });
}
