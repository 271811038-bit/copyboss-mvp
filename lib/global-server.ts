// ============================================================
// lib/global-server.ts —— CopyBoss Global 服务端共用工具
// （只在 Route Handler / Server Component 里引用，不要被客户端组件 import）
//
// 职责：产品资料入参校验、数据库对象 → 前端安全 JSON 的序列化
// ============================================================

import { 输入上限, 语言列表, 市场列表, 语气列表 } from "./global-config";

export type 产品输入 = {
  productName: string;
  description: string;
  features?: string;
  specs?: string;
  sellingPoints?: string;
  sourceLanguage: string;
  targetMarket: string;
  targetAudience?: string;
  brandTone: string;
};

export type 校验结果 =
  | { ok: true; 资料: Required<产品输入> }
  | { ok: false; error: string };

// 入参体检：前端永远不能信；任何字段超长/不在白名单都拒绝
export function 校验产品输入(body: unknown): 校验结果 {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request body" };
  const b = body as Record<string, unknown>;

  const 取串 = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

  const productName = 取串(b.productName);
  const description = 取串(b.description);
  const features = 取串(b.features);
  const specs = 取串(b.specs);
  const sellingPoints = 取串(b.sellingPoints);
  const targetAudience = 取串(b.targetAudience);
  const sourceLanguage = 取串(b.sourceLanguage) || "en";
  const targetMarket = 取串(b.targetMarket) || "US";
  const brandTone = 取串(b.brandTone) || "Professional";

  if (productName.length < 2) return { ok: false, error: "Please enter a product name (at least 2 characters)." };
  if (productName.length > 输入上限.productName)
    return { ok: false, error: `Product name is too long (max ${输入上限.productName} characters).` };

  if (description.length < 10)
    return { ok: false, error: "Please describe your product in at least 10 characters." };
  if (description.length > 输入上限.description)
    return { ok: false, error: `Product description is too long (max ${输入上限.description} characters).` };

  if (features.length > 输入上限.features) return { ok: false, error: "Features field is too long." };
  if (specs.length > 输入上限.specs) return { ok: false, error: "Specifications field is too long." };
  if (sellingPoints.length > 输入上限.sellingPoints) return { ok: false, error: "Selling points field is too long." };
  if (targetAudience.length > 输入上限.targetAudience) return { ok: false, error: "Target audience is too long." };

  if (!语言列表.some((l) => l.code === sourceLanguage))
    return { ok: false, error: "Unsupported source language." };
  if (!市场列表.some((m) => m.code === targetMarket))
    return { ok: false, error: "Unsupported target market." };
  if (!语气列表.some((t) => t.code === brandTone))
    return { ok: false, error: "Unsupported brand tone." };

  return {
    ok: true,
    资料: {
      productName,
      description,
      features: features || "",
      specs: specs || "",
      sellingPoints: sellingPoints || "",
      sourceLanguage,
      targetMarket,
      targetAudience,
      brandTone,
    },
  };
}

type 项目行 = {
  id: string;
  productName: string;
  description: string;
  features: string | null;
  specs: string | null;
  sellingPoints: string | null;
  sourceLanguage: string;
  targetMarket: string;
  targetAudience: string | null;
  brandTone: string;
  createdAt: Date;
  updatedAt: Date;
};

type 资产行 = { id: string; channel: string; field: string; content: string; updatedAt: Date };

type 检查行 = { id: string; channel: string; overall: number; report: string; createdAt: Date };

export type 项目JSON = {
  id: string;
  productName: string;
  description: string;
  features: string;
  specs: string;
  sellingPoints: string;
  sourceLanguage: string;
  targetMarket: string;
  targetAudience: string;
  brandTone: string;
  createdAt: string;
  updatedAt: string;
};

export type 资产JSON = { id: string; channel: string; field: string; content: string; updatedAt: string };
export type 检查JSON = { id: string; channel: string; overall: number; report: unknown; createdAt: string };

export function 序列化项目(p: 项目行): 项目JSON {
  return {
    id: p.id,
    productName: p.productName,
    description: p.description,
    features: p.features ?? "",
    specs: p.specs ?? "",
    sellingPoints: p.sellingPoints ?? "",
    sourceLanguage: p.sourceLanguage,
    targetMarket: p.targetMarket,
    targetAudience: p.targetAudience ?? "",
    brandTone: p.brandTone,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function 序列化资产(a: 资产行): 资产JSON {
  return { id: a.id, channel: a.channel, field: a.field, content: a.content, updatedAt: a.updatedAt.toISOString() };
}

export function 序列化检查(c: 检查行): 检查JSON {
  let 报告: unknown = null;
  try {
    报告 = JSON.parse(c.report);
  } catch {
    报告 = null;
  }
  return { id: c.id, channel: c.channel, overall: c.overall, report: 报告, createdAt: c.createdAt.toISOString() };
}

// 额度快照（返回前端展示用）
export function 额度快照(额度: {
  plan: string;
  已用: number;
  剩余: number;
  总数: number;
  超额: boolean;
  加油包剩余: number;
  当日剩余: number;
}) {
  return {
    plan: 额度.plan,
    已用: 额度.已用,
    剩余: 额度.剩余,
    总数: 额度.总数,
    超额: 额度.超额,
    加油包剩余: 额度.加油包剩余,
    当日剩余: 额度.当日剩余,
  };
}
