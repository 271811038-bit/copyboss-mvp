// ============================================================
// lib/pdf.ts —— 极简 PDF 生成器（零依赖，内置 Helvetica 字体）
//
// 为什么自己写：项目不引第三方依赖（保持体积小、无供应链风险），
// 导出内容又只是「标题 + 分段文本」，用 PDF 标准 14 字体里的
// Helvetica / Helvetica-Bold 足够，无需嵌入字体。
//
// 能力边界：
// - 支持英文/拉丁字符（WinAnsi 编码，覆盖 ¥ £ € 等常用符号及常见排版引号）
// - 中文等非拉丁字符没有内置字形，会被替换掉 —— 导出内容本身是英文成品
//   （标题如果含中文产品名，会在 PDF 里降级显示，TXT 导出保留原文）
// ============================================================

type 段落 = { 标题?: string; 正文: string };

const 页宽 = 595;
const 页高 = 842;
const 左边距 = 50;
const 右边距 = 50;
const 上边距 = 56;
const 下边距 = 56;
const 正文宽 = 页宽 - 左边距 - 右边距;

// 常见排版字符 → WinAnsi 可表示字符
function 规整字符(s: string): string {
  return s
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u25CF\u25AA\u00B7]/g, "-")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/\u00D7/g, "x")
    .replace(/[\u2192\u27A1]/g, "->")
    .replace(/\u00A0/g, " ")
    .replace(/[\uD800-\uDFFF]/g, "?") // 代理对（emoji 等）
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "?"); // 非 Latin-1（中文等）
}

// 近似字宽（Helvetica，单位 = em）——只用来断行，不需要精确
function 估宽(字符: string): number {
  const 窄 = "iljtfrI.,:;'\"!|()[]{} ";
  const 宽 = "mwMW@%&";
  if (窄.includes(字符)) return 0.3;
  if (宽.includes(字符)) return 0.85;
  return 0.52;
}

function 文本宽(s: string, 字号: number): number {
  let w = 0;
  for (const ch of s) w += 估宽(ch) * 字号;
  return w;
}

function 断行(s: string, 字号: number, 最大宽: number): string[] {
  const 结果: string[] = [];
  for (const 原行 of s.split(/\r?\n/)) {
    if (!原行.trim()) {
      结果.push("");
      continue;
    }
    const 词们 = 原行.split(/\s+/).filter(Boolean);
    let 当前 = "";
    for (const 词 of 词们) {
      const 试探 = 当前 ? `${当前} ${词}` : 词;
      if (文本宽(试探, 字号) <= 最大宽) {
        当前 = 试探;
      } else {
        if (当前) 结果.push(当前);
        // 超长单词硬切
        if (文本宽(词, 字号) > 最大宽) {
          let 段 = "";
          for (const ch of 词) {
            if (文本宽(段 + ch, 字号) > 最大宽) {
              结果.push(段);
              段 = ch;
            } else {
              段 += ch;
            }
          }
          当前 = 段;
        } else {
          当前 = 词;
        }
      }
    }
    if (当前) 结果.push(当前);
  }
  return 结果;
}

function 转义PDF字符串(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

type 绘制项 = { 文本: string; 字号: number; 粗体: boolean; 段前: number };

// 把内容排成若干页；每页是 PDF 内容流字符串
function 排版(标题: string, 段落们: 段落[]): string[] {
  const 项们: 绘制项[] = [];
  项们.push({ 文本: 标题, 字号: 18, 粗体: true, 段前: 0 });
  项们.push({ 文本: "", 字号: 4, 粗体: false, 段前: 6 });
  for (const 段 of 段落们) {
    if (段.标题) 项们.push({ 文本: 段.标题, 字号: 12, 粗体: true, 段前: 12 });
    for (const 行 of 段.正文.trim().split(/\r?\n/)) {
      if (!行.trim()) {
        项们.push({ 文本: "", 字号: 10.5, 粗体: false, 段前: 0 });
        continue;
      }
      for (const 折行 of 断行(行, 10.5, 正文宽)) {
        项们.push({ 文本: 折行, 字号: 10.5, 粗体: false, 段前: 0 });
      }
    }
  }

  const 页流们: string[] = [];
  let 流 = "";
  let y = 页高 - 上边距;

  const 开新页 = () => {
    页流们.push(流);
    流 = "";
    y = 页高 - 上边距;
  };

  for (const 项 of 项们) {
    const 行高 = 项.字号 * 1.45;
    const 需要 = 项.段前 + 行高;
    if (y - 需要 < 下边距) 开新页();
    y -= 项.段前;
    if (项.文本) {
      const 字 = 项.粗体 ? "F2" : "F1";
      流 += `BT /${字} ${项.字号} Tf 1 0 0 1 ${左边距} ${y.toFixed(2)} Tm (${转义PDF字符串(项.文本)}) Tj ET\n`;
    }
    y -= 行高;
  }
  if (流) 页流们.push(流);
  return 页流们.length ? 页流们 : [""];
}

/**
 * 生成一份多页 PDF（A4）。
 * 返回 Uint8Array，可直接作为 Response body（Content-Type: application/pdf）。
 */
export function 生成PDF(标题: string, 段落们: 段落[]): Uint8Array {
  const 页们 = 排版(规整字符(标题), 段落们.map((p) => ({
    标题: p.标题 ? 规整字符(p.标题) : undefined,
    正文: 规整字符(p.正文),
  })));

  // 对象编号：1 Catalog / 2 Pages / 3 F1 / 4 F2 / 之后每页 (Page, Content) 两个
  const 对象表: Record<number, string> = {};
  对象表[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const 页编号们 = 页们.map((_, i) => 5 + i * 2);

  对象表[2] =
    `<< /Type /Pages /Kids [${页编号们.map((n) => `${n} 0 R`).join(" ")}] /Count ${页们.length} >>`;
  对象表[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  对象表[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  页们.forEach((流, i) => {
    const 页号 = 5 + i * 2;
    const 内容号 = 页号 + 1;
    对象表[页号] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${页宽} ${页高}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${内容号} 0 R >>`;
    // 用 latin1 让每个字符恰好 1 字节，/Length 才是真实字节数
    对象表[内容号] = `<< /Length ${Buffer.byteLength(流, "latin1")} >>\nstream\n${流}endstream`;
  });

  const 最大编号 = 4 + 页们.length * 2;
  const 片段们: Buffer[] = [];
  const 偏移表: number[] = [];
  let 光标 = 0;

  const 追加 = (s: string) => {
    const buf = Buffer.from(s, "latin1");
    片段们.push(buf);
    光标 += buf.length;
  };

  追加("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  for (let 编号 = 1; 编号 <= 最大编号; 编号++) {
    偏移表[编号] = 光标;
    追加(`${编号} 0 obj\n${对象表[编号]}\nendobj\n`);
  }

  const 交叉引用位置 = 光标;
  let xref = `xref\n0 ${最大编号 + 1}\n0000000000 65535 f \n`;
  for (let 编号 = 1; 编号 <= 最大编号; 编号++) {
    xref += `${String(偏移表[编号]).padStart(10, "0")} 00000 n \n`;
  }
  追加(xref);
  追加(
    `trailer\n<< /Size ${最大编号 + 1} /Root 1 0 R >>\nstartxref\n${交叉引用位置}\n%%EOF\n`
  );

  return new Uint8Array(Buffer.concat(片段们));
}
