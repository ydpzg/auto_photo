export type BackgroundColor = "white" | "blue" | "red" | "keep";

export interface PhotoSpec {
  id: string;
  label: string;
  widthPx: number;
  heightPx: number;
  widthMm: number | null;
  heightMm: number | null;
  dpi: number;
  background: BackgroundColor;
  bgHex: string;
  maxKb: number | null;
  format: "jpg" | "png";
  description: string;
  officialRef?: string;
}

export interface ParsedRequirement {
  spec: PhotoSpec;
  confidence: number;
  missingFields: string[];
  sourceText: string;
  matchedBy: "rules" | "llm" | "manual";
  note?: string;
}

export const BACKGROUNDS: Record<Exclude<BackgroundColor, "keep">, { label: string; hex: string }> = {
  white: { label: "白底", hex: "#FFFFFF" },
  blue: { label: "蓝底", hex: "#2D72D9" },
  red: { label: "红底", hex: "#D92929" }
};

export const SPEC_CATALOG: PhotoSpec[] = [
  {
    id: "one-inch",
    label: "一寸照",
    widthPx: 295,
    heightPx: 413,
    widthMm: 25,
    heightMm: 35,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "考试报名、简历、工牌最常见规格",
    officialRef: "常见一寸 25×35mm，报名系统可能另有像素或 KB 要求"
  },
  {
    id: "small-one-inch",
    label: "小一寸",
    widthPx: 260,
    heightPx: 378,
    widthMm: 22,
    heightMm: 32,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "驾驶证、部分资格报名常见规格"
  },
  {
    id: "large-one-inch",
    label: "大一寸",
    widthPx: 390,
    heightPx: 567,
    widthMm: 33,
    heightMm: 48,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 200,
    format: "jpg",
    description: "护照、签证、部分考试常见规格"
  },
  {
    id: "two-inch",
    label: "二寸照",
    widthPx: 413,
    heightPx: 579,
    widthMm: 35,
    heightMm: 49,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 200,
    format: "jpg",
    description: "考试报名、证书、档案常见规格"
  },
  {
    id: "small-two-inch",
    label: "小二寸",
    widthPx: 413,
    heightPx: 531,
    widthMm: 35,
    heightMm: 45,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 200,
    format: "jpg",
    description: "部分考试报名和资格证常用"
  },
  {
    id: "id-card",
    label: "身份证 / 社保卡",
    widthPx: 358,
    heightPx: 441,
    widthMm: 26,
    heightMm: 32,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "身份证、社保卡等常见数字相片规格"
  },
  {
    id: "driver-license",
    label: "驾驶证",
    widthPx: 260,
    heightPx: 378,
    widthMm: 22,
    heightMm: 32,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "驾驶证申领常见规格"
  },
  {
    id: "passport",
    label: "护照 / 签证",
    widthPx: 390,
    heightPx: 567,
    widthMm: 33,
    heightMm: 48,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 200,
    format: "jpg",
    description: "护照、签证和部分出国材料常用，请以官方要求为准"
  },
  {
    id: "exam-3x4",
    label: "考试通用 3:4",
    widthPx: 480,
    heightPx: 640,
    widthMm: null,
    heightMm: null,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "比例 3:4、白底，适合未指定毫米尺寸的报名系统"
  },
  {
    id: "cet",
    label: "英语四六级",
    widthPx: 144,
    heightPx: 192,
    widthMm: null,
    heightMm: null,
    dpi: 300,
    background: "blue",
    bgHex: "#2D72D9",
    maxKb: 200,
    format: "jpg",
    description: "四六级报名照片，仍须以当次系统提示为准"
  },
  {
    id: "teacher-exam",
    label: "教资报名",
    widthPx: 295,
    heightPx: 413,
    widthMm: 25,
    heightMm: 35,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 200,
    format: "jpg",
    description: "教资和部分教师招聘常见一寸规格"
  },
  {
    id: "civil-exam",
    label: "公务员 / 事业单位",
    widthPx: 295,
    heightPx: 413,
    widthMm: 25,
    heightMm: 35,
    dpi: 300,
    background: "white",
    bgHex: "#FFFFFF",
    maxKb: 100,
    format: "jpg",
    description: "考公、事业单位报名常见一寸规格"
  }
];

export const DEFAULT_SPEC = SPEC_CATALOG[0];

export function getSpec(id: string): PhotoSpec {
  return SPEC_CATALOG.find((spec) => spec.id === id) ?? DEFAULT_SPEC;
}

export function backgroundLabel(value: BackgroundColor): string {
  return value === "keep" ? "保留原背景" : BACKGROUNDS[value].label;
}

export function specSummary(spec: PhotoSpec): string {
  const size = `${spec.widthPx}×${spec.heightPx}`;
  const kb = spec.maxKb ? `≤${spec.maxKb}KB` : "不限 KB";
  return `${backgroundLabel(spec.background)} · ${size}px · ${kb}`;
}

export function cloneSpec(spec: PhotoSpec, patch: Partial<PhotoSpec> = {}): PhotoSpec {
  return { ...spec, ...patch };
}
