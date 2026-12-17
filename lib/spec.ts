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
    description: "报名表、简历等用途；请核对页面要求",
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
    description: "部分驾驶证业务使用；以办理页面为准"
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
    description: "部分护照、签证业务使用；受理要求各有不同"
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
    description: "部分考试、证书材料使用；以提交页面为准"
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
    description: "部分报名材料使用；先核对照片比例"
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
    description: "部分身份证、社保卡办理场景使用"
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
    description: "驾驶证相关业务；以办理页面为准"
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
    description: "护照、签证照片要求因受理机构而异"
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
    description: "未写明尺寸时可参考；请核对报名页面"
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
    description: "底色和尺寸按当次报名页面要求"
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
    description: "教资及教师招聘要求可能不同"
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
    description: "公务员及事业单位报名要求可能不同"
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
