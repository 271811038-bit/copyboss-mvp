#!/usr/bin/env node
// ============================================================
// scripts/restore-backup.mjs —— 把 /api/admin/backup 导出的 JSON 快照恢复进数据库
//
// 用法：
//   1) 校验（不写库，默认）：  node scripts/restore-backup.mjs copyboss-backup-YYYY-MM-DD.json
//   2) 真正写入（需显式 --apply）：DATABASE_URL=... node scripts/restore-backup.mjs <file> --apply
//
// 说明：
// - 先校验 format / schemaVersion / sha256，再按外键顺序逐表 upsert（按 id 幂等），
//   所以同一份备份重复执行不会产生重复数据。
// - 目标库需已存在表结构：新建空库用 `npx prisma db push`（PostgreSQL）或
//   `npx prisma db push --schema=prisma/schema.sqlite.prisma`（SQLite）。
// - 绝不删除目标库里的任何已有行；只做 upsert（恢复 / 补齐）。
// ============================================================

import fs from "node:fs";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const [file, ...flags] = process.argv.slice(2);
const apply = flags.includes("--apply");

if (!file) {
  console.error("用法：node scripts/restore-backup.mjs <backup.json> [--apply]");
  process.exit(1);
}

const raw = fs.readFileSync(file, "utf8");
let json;
try {
  json = JSON.parse(raw);
} catch {
  console.error("✗ 文件不是合法 JSON");
  process.exit(1);
}

if (json.format !== "copyboss-backup" || json.schemaVersion !== 1) {
  console.error("✗ 不是受支持的备份格式（需要 format=copyboss-backup, schemaVersion=1）");
  process.exit(1);
}

const digest = crypto.createHash("sha256").update(JSON.stringify(json.data)).digest("hex");
if (digest !== json.sha256) {
  console.error("✗ sha256 校验失败：备份文件可能被修改或损坏");
  process.exit(1);
}

const 顺序 = ["user", "copy", "generation", "globalProject", "globalAsset", "globalCheck"];
for (const k of 顺序) {
  if (!Array.isArray(json.data?.[k])) {
    console.error(`✗ 备份缺少表：${k}`);
    process.exit(1);
  }
}

console.log("✓ 备份文件校验通过");
console.log("  exportedAt:", json.exportedAt);
console.log("  表行数:", 顺序.map((k) => `${k}=${json.data[k].length}`).join(", "));

if (!apply) {
  console.log("（仅校验模式，未写库；加 --apply 才执行恢复）");
  process.exit(0);
}

const prisma = new PrismaClient();

function 转日期(row) {
  const o = { ...row };
  for (const f of ["createdAt", "updatedAt"]) {
    if (typeof o[f] === "string") o[f] = new Date(o[f]);
  }
  return o;
}

try {
  await prisma.$transaction(async (tx) => {
    for (const r of json.data.user) {
      const d = 转日期(r);
      await tx.user.upsert({ where: { id: d.id }, create: d, update: d });
    }
    for (const r of json.data.copy) {
      const d = 转日期(r);
      await tx.copy.upsert({ where: { id: d.id }, create: d, update: d });
    }
    for (const r of json.data.generation) {
      const d = 转日期(r);
      await tx.generation.upsert({ where: { id: d.id }, create: d, update: d });
    }
    for (const r of json.data.globalProject) {
      const d = 转日期(r);
      await tx.globalProject.upsert({ where: { id: d.id }, create: d, update: d });
    }
    for (const r of json.data.globalAsset) {
      const d = 转日期(r);
      await tx.globalAsset.upsert({ where: { id: d.id }, create: d, update: d });
    }
    for (const r of json.data.globalCheck) {
      const d = 转日期(r);
      await tx.globalCheck.upsert({ where: { id: d.id }, create: d, update: d });
    }
  });

  const 实际 = {
    user: await prisma.user.count(),
    copy: await prisma.copy.count(),
    generation: await prisma.generation.count(),
    globalProject: await prisma.globalProject.count(),
    globalAsset: await prisma.globalAsset.count(),
    globalCheck: await prisma.globalCheck.count(),
  };
  console.log("✓ 恢复完成，当前目标库行数:", JSON.stringify(实际));
} finally {
  await prisma.$disconnect();
}
