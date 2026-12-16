import type { BackgroundColor, ParsedRequirement, PhotoSpec } from "./spec";
import { BACKGROUNDS, DEFAULT_SPEC, SPEC_CATALOG } from "./spec";

const ALIASES: Array<[RegExp, string]> = [
  [/小一寸/, "small-one-inch"],
  [/大一寸/, "large-one-inch"],
  [/小二寸/, "small-two-inch"],
  [/二寸/, "two-inch"],
  [/一寸/, "one-inch"],
  [/身份证|社保卡/, "id-card"],
  [/驾驶证/, "driver-license"],
  [/护照|签证/, "passport"],
  [/四六级|英语四级|英语六级|CET/i, "cet"],
  [/教师资格|教资/, "teacher-exam"],
  [/公务员|事业单位/, "civil-exam"],
  [/3\s*[:：]\s*4/, "exam-3x4"]
];

function normalizeText(input: string): string {
  return input
    .replace(/[＊]/g, "*")
    .replace(/[✕╳]/g, "×")
    .replace(/／/g, "/")
    .replace(/，/g, ",")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3000);
}

function detectBackground(text: string): BackgroundColor | null {
  if (/白底|白色背景|背景.*白|白色相?片?底/i.test(text)) return "white";
  if (/蓝底|蓝色背景|背景.*蓝|蓝色相?片?底/i.test(text)) return "blue";
  if (/红底|红色背景|背景.*红|红色相?片?底/i.test(text)) return "red";
  return null;
}

function detectMaxKb(text: string): number | null {
  const patterns = [
    /(?:小于|少于|不超过|不大于|最多|≤|<|max)\s*(\d{1,4})\s*(?:kb|k)(?:\b|以内)?/i,
    /(\d{1,4})\s*(?:kb|k)\s*(?:以内|以下|之内)/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

interface DetectedDimensions {
  width: number;
  height: number;
  unit: "px" | "mm";
}

function detectDimensions(text: string): DetectedDimensions | null {
  const mmPatterns = [
    /(\d{2,3}(?:\.\d+)?)\s*[×xX*]\s*(\d{2,3}(?:\.\d+)?)\s*(?:mm|毫米)/i,
    /宽(?:度)?\s*[:：]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:mm|毫米).{0,8}高(?:度)?\s*[:：]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:mm|毫米)/i
  ];
  for (const pattern of mmPatterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const width = Number(match[1]);
    const height = Number(match[2]);
    if (width > 0 && height > 0) return { width, height, unit: "mm" };
  }

  const pxPatterns = [
    /(\d{2,4})\s*(?:px|像素)\s*[×xX*]\s*(\d{2,4})\s*(?:px|像素)?/i,
    /宽(?:度)?\s*[:：]?\s*(\d{2,4})\s*(?:px|像素).{0,8}高(?:度)?\s*[:：]?\s*(\d{2,4})\s*(?:px|像素)?/i,
    /(^|[^\d])(\d{2,4})(?![0-9])\s*[×xX*]\s*(\d{2,4})(?![0-9])\s*(?!mm|毫米|[a-z])/i
  ];
  for (const pattern of pxPatterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const offset = pattern === pxPatterns[2] ? 1 : 0;
    const width = Number(match[1 + offset]);
    const height = Number(match[2 + offset]);
    if (width >= 20 && height >= 20) return { width, height, unit: "px" };
  }
  return null;
}

function findSpecByDimensions(width: number, height: number): PhotoSpec | null {
  return (
    SPEC_CATALOG.find(
      (spec) => Math.abs(spec.widthPx - width) <= 2 && Math.abs(spec.heightPx - height) <= 2
    ) ?? null
  );
}

function findSpecByMm(width: number, height: number): PhotoSpec | null {
  return (
    SPEC_CATALOG.find(
      (spec) =>
        spec.widthMm !== null &&
        spec.heightMm !== null &&
        Math.abs(spec.widthMm - width) <= 0.5 &&
        Math.abs(spec.heightMm - height) <= 0.5
    ) ?? null
  );
}

function mmToPixels(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

export function parseByRules(input: string): ParsedRequirement {
  const text = normalizeText(input);
  const missing: string[] = [];
  const dimensions = detectDimensions(text);
  let spec = dimensions
    ? dimensions.unit === "mm"
      ? findSpecByMm(dimensions.width, dimensions.height)
      : findSpecByDimensions(dimensions.width, dimensions.height)
    : null;

  if (!spec) {
    for (const [pattern, id] of ALIASES) {
      if (pattern.test(text)) {
        spec = SPEC_CATALOG.find((item) => item.id === id) ?? null;
        if (spec) break;
      }
    }
  }

  if (!spec && dimensions) {
    const dpi = DEFAULT_SPEC.dpi;
    spec = {
      ...DEFAULT_SPEC,
      id: "custom",
      label: "自定义规格",
      widthPx:
        dimensions.unit === "mm" ? mmToPixels(dimensions.width, dpi) : dimensions.width,
      heightPx:
        dimensions.unit === "mm" ? mmToPixels(dimensions.height, dpi) : dimensions.height,
      widthMm: dimensions.unit === "mm" ? dimensions.width : null,
      heightMm: dimensions.unit === "mm" ? dimensions.height : null,
      dpi,
      description:
        dimensions.unit === "mm"
          ? `按 ${dpi}dpi 将 ${dimensions.width}×${dimensions.height}mm 换算为像素`
          : "根据你提供的像素尺寸创建"
    };
  }

  if (!spec) spec = { ...DEFAULT_SPEC };
  spec = { ...spec };

  const background = detectBackground(text);
  if (background) {
    spec.background = background;
    spec.bgHex = background === "keep" ? spec.bgHex : BACKGROUNDS[background].hex;
  } else if (!dimensions && !ALIASES.some(([pattern]) => pattern.test(text))) {
    missing.push("底色");
  }

  const maxKb = detectMaxKb(text);
  if (maxKb) spec.maxKb = maxKb;
  else missing.push("文件大小");

  if (!dimensions && !ALIASES.some(([pattern]) => pattern.test(text))) {
    missing.push("尺寸");
  }

  const confidence =
    dimensions || ALIASES.some(([pattern]) => pattern.test(text))
      ? background && maxKb
        ? 0.98
        : 0.86
      : 0.42;

  return {
    spec,
    confidence,
    missingFields: [...new Set(missing)],
    sourceText: text,
    matchedBy: "rules",
    note:
      confidence < 0.8
        ? "没有识别到明确尺寸，已填入常用一寸规格，请手动核对。"
        : "已按常见规格匹配，报名系统若有特殊要求请手动修改。"
  };
}

function hasNumberEvidence(text: string, value: number): boolean {
  const escaped = String(value).replace(".", "\\.");
  return new RegExp(`(^|[^0-9.])${escaped}(?![0-9.])`).test(text);
}

function coerceAiSpec(value: unknown, sourceText: string): PhotoSpec | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = typeof record.spec_id === "string" ? record.spec_id : "custom";
  const catalog = SPEC_CATALOG.find((item) => item.id === id);
  const widthPx = Number(record.width_px);
  const heightPx = Number(record.height_px);
  if (!catalog && (!Number.isFinite(widthPx) || !Number.isFinite(heightPx))) return null;
  if (!catalog) {
    const dimensions = detectDimensions(sourceText);
    const widthIsExplicit = hasNumberEvidence(sourceText, widthPx);
    const heightIsExplicit = hasNumberEvidence(sourceText, heightPx);
    const matchesExplicitDimensions =
      dimensions?.unit === "px" &&
      dimensions.width === Math.round(widthPx) &&
      dimensions.height === Math.round(heightPx);
    if (!widthIsExplicit || !heightIsExplicit || !matchesExplicitDimensions) return null;
  }
  const bg = record.background;
  const background: BackgroundColor = ["white", "blue", "red", "keep"].includes(String(bg))
    ? (bg as BackgroundColor)
    : catalog?.background ?? "white";
  const maxKbRaw = Number(record.max_kb);
  const detectedMaxKb = detectMaxKb(sourceText);
  const maxKb =
    detectedMaxKb && Number.isFinite(maxKbRaw) && Math.round(maxKbRaw) === detectedMaxKb
      ? detectedMaxKb
      : catalog?.maxKb ?? null;
  if (!catalog && !detectedMaxKb) return null;
  const detectedBackground = detectBackground(sourceText);
  if (detectedBackground && detectedBackground !== background) return null;
  return {
    ...(catalog ?? DEFAULT_SPEC),
    id: catalog?.id ?? "custom",
    label: typeof record.label === "string" ? record.label : catalog?.label ?? "自定义规格",
    widthPx: catalog?.widthPx ?? Math.round(widthPx),
    heightPx: catalog?.heightPx ?? Math.round(heightPx),
    widthMm: catalog?.widthMm ?? null,
    heightMm: catalog?.heightMm ?? null,
    background,
    bgHex: background === "keep" ? catalog?.bgHex ?? "#FFFFFF" : BACKGROUNDS[background].hex,
    maxKb
  };
}

export async function parseWithOptionalLlm(input: string): Promise<ParsedRequirement> {
  const fallback = parseByRules(input);
  const baseUrl = process.env.LLM_BASE_URL?.replace(/\/$/, "");
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!baseUrl || !apiKey || !model || fallback.confidence >= 0.86) return fallback;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "你是报名照规格抽取器。只输出 JSON。数值只能来自原文或规格库，不能猜。字段：spec_id,label,width_px,height_px,width_mm,height_mm,dpi,background(white|blue|red|keep),bg_hex,max_kb,format,confidence,missing_fields。若原文是毫米尺寸，也要保留 mm，不要伪造像素。"
          },
          {
            role: "user",
            content: `规格库：${SPEC_CATALOG.map((s) => `${s.id}:${s.label}:${s.widthPx}x${s.heightPx}`).join(";")}\n原文：${input}`
          }
        ]
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) return fallback;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return fallback;
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const spec = coerceAiSpec(parsed, input);
    if (!spec) return fallback;
    const confidence = Number(parsed.confidence);
    const missingFields: string[] = [];
    if (!detectBackground(input)) missingFields.push("底色");
    if (!detectMaxKb(input)) missingFields.push("文件大小");
    if (!detectDimensions(input) && !ALIASES.some(([pattern]) => pattern.test(input))) {
      missingFields.push("尺寸");
    }
    return {
      spec,
      confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.8,
      missingFields,
      sourceText: input,
      matchedBy: "llm",
      note: "AI 结果已做数字与规格库校验，请最后核对报名系统原文。"
    };
  } catch {
    return fallback;
  }
}
