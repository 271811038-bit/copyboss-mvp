// ============================================================
// GET /api/admin/backup —— 导出整库 JSON 快照（只读，不写库）
//
// 用途：生产 DATABASE_URL 在 Vercel 是 Sensitive（本地拿不到连接串），
//       用这个受控接口导出全部业务表，供离线备份/恢复演练。
// 安全：header `x-admin-secret` 必须等于 ADMIN_SECRET，否则 404；
//       响应带 Cache-Control: no-store，不落 CDN。
// 注意：导出内容含用户邮箱与密码哈希，备份文件须按机密资料保管。
// ============================================================

import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(请求: Request) {
  const 密钥 = process.env.ADMIN_SECRET;
  const 提交 = 请求.headers.get("x-admin-secret");
  if (!密钥 || !提交 || 提交 !== 密钥) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const [user, copy, generation, globalProject, globalAsset, globalCheck] = await Promise.all([
    prisma.user.findMany({ orderBy: { id: "asc" } }),
    prisma.copy.findMany({ orderBy: { id: "asc" } }),
    prisma.generation.findMany({ orderBy: { id: "asc" } }),
    prisma.globalProject.findMany({ orderBy: { id: "asc" } }),
    prisma.globalAsset.findMany({ orderBy: { id: "asc" } }),
    prisma.globalCheck.findMany({ orderBy: { id: "asc" } }),
  ]);

  const 数据 = { user, copy, generation, globalProject, globalAsset, globalCheck };
  const 校验和 = createHash("sha256").update(JSON.stringify(数据)).digest("hex");
  const 时间 = new Date().toISOString();

  const 负载 = JSON.stringify({
    format: "copyboss-backup",
    schemaVersion: 1,
    exportedAt: 时间,
    tables: {
      user: user.length,
      copy: copy.length,
      generation: generation.length,
      globalProject: globalProject.length,
      globalAsset: globalAsset.length,
      globalCheck: globalCheck.length,
    },
    sha256: 校验和,
    data: 数据,
  });

  return new NextResponse(负载, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="copyboss-backup-${时间.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
