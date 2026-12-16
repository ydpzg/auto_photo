import { describe, expect, it } from "vitest";
import { parseByRules } from "./parser";
import { SPEC_CATALOG } from "./spec";

describe("parseByRules", () => {
  it("识别像素、底色和 KB", () => {
    const result = parseByRules("白底一寸，295×413，小于100KB，JPG格式");
    expect(result.spec.id).toBe("one-inch");
    expect(result.spec.widthPx).toBe(295);
    expect(result.spec.heightPx).toBe(413);
    expect(result.spec.background).toBe("white");
    expect(result.spec.maxKb).toBe(100);
    expect(result.confidence).toBeGreaterThan(0.9);
  });

  it("把 25×35mm 匹配到一寸照，不误判为像素", () => {
    const result = parseByRules("25×35mm，白底");
    expect(result.spec.id).toBe("one-inch");
    expect(result.spec.widthPx).toBe(295);
    expect(result.spec.heightPx).toBe(413);
    expect(result.spec.widthMm).toBe(25);
    expect(result.spec.heightMm).toBe(35);
  });

  it("识别宽高与 200K 上限", () => {
    const result = parseByRules("蓝底，413×579，200K以内");
    expect(result.spec.id).toBe("two-inch");
    expect(result.spec.background).toBe("blue");
    expect(result.spec.maxKb).toBe(200);
  });

  it("识别身份证像素规格", () => {
    const result = parseByRules("身份证照片，白底，358×441，小于100KB");
    expect(result.spec.id).toBe("id-card");
    expect(result.spec.widthPx).toBe(358);
    expect(result.spec.heightPx).toBe(441);
  });

  it("模糊文本降级为常用规格并标出缺失项", () => {
    const result = parseByRules("请上传一张近期免冠照片");
    expect(result.spec.id).toBe("one-inch");
    expect(result.confidence).toBeLessThan(0.8);
    expect(result.missingFields).toEqual(expect.arrayContaining(["尺寸", "底色", "文件大小"]));
  });

  it("未知毫米尺寸按 300dpi 换算", () => {
    const result = parseByRules("照片要求 20×30mm，白底，小于50KB");
    expect(result.spec.id).toBe("custom");
    expect(result.spec.widthPx).toBe(236);
    expect(result.spec.heightPx).toBe(354);
    expect(result.spec.widthMm).toBe(20);
    expect(result.spec.heightMm).toBe(30);
  });

  it("目录内的规格数据保持一致", () => {
    const ids = SPEC_CATALOG.map((spec) => spec.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const spec of SPEC_CATALOG) {
      expect(spec.widthPx).toBeGreaterThan(0);
      expect(spec.heightPx).toBeGreaterThan(spec.widthPx);
    }
  });
});
