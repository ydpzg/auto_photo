"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import NextImage from "next/image";
import type { Area } from "react-easy-crop";
import PhotoCropper from "./PhotoCropper";
import FeedbackForm from "./FeedbackForm";
import ImageDropzone from "./ImageDropzone";
import PhotoEdgeEditor from "./PhotoEdgeEditor";
import { getVisitorId, trackEvent } from "@/lib/analytics-client";
import { decontaminateMatteEdges } from "@/lib/photo-matting";
import {
  BACKGROUNDS,
  DEFAULT_SPEC,
  SPEC_CATALOG,
  backgroundLabel,
  cloneSpec,
  specSummary,
  type BackgroundColor,
  type ParsedRequirement,
  type PhotoSpec
} from "@/lib/spec";

type InputTab = "text" | "voice" | "manual";
type BusyState = "" | "parsing" | "ocr" | "generating" | "paying";
type FaceDetectionState = {
  status: "idle" | "detecting" | "single" | "multiple" | "none" | "far" | "unavailable";
  crop: Area | null;
};

interface ProcessedResult {
  blob: Blob;
  url: string;
  bytes: number;
  width: number;
  height: number;
  quality: number;
  removedBackground: boolean;
  edgeBlur: number;
  cutoutBlob: Blob | null;
  editedMaskBlob: Blob | null;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

const EXAMPLE_REQUIREMENTS = [
  { label: "一寸白底 · ≤100KB", text: "白底一寸，295×413像素，照片不超过100KB，JPG格式" },
  { label: "蓝底报名照 · ≤200KB", text: "报名照片要求：本人近照，蓝底，宽413像素，高579像素，200K以内" },
  { label: "身份证照 · 白底", text: "身份证照片，白底，358×441，小于100KB" }
];

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("无法读取这张照片，请换 JPG 或 PNG"));
    image.src = source;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("图片导出失败"))),
      "image/jpeg",
      quality
    );
  });
}

async function makeProcessedPhoto(
  originalUrl: string,
  file: File,
  area: Area,
  spec: PhotoSpec,
  removeBg: boolean,
  onProgress: (message: string) => void
): Promise<ProcessedResult> {
  onProgress("正在裁切照片…");
  const original = await loadImage(originalUrl);
  let foregroundUrl = originalUrl;
  let removedBackground = false;
  let cutoutBlob: Blob | null = null;

  if (removeBg && spec.background !== "keep") {
    try {
      onProgress("首次更换背景时需要加载组件，约 5–15 秒…");
      const segmenter = await getImageSegmenter();
      cutoutBlob = await makeLocalCutout(original, segmenter, onProgress);
      foregroundUrl = URL.createObjectURL(cutoutBlob);
      removedBackground = true;
    } catch {
      throw new Error("更换背景没有完成，照片尚未生成。你可以关闭自动换背景后重试，或换一张背景更简单的照片。");
    }
  }

  const foreground = await loadImage(foregroundUrl);
  const canvas = document.createElement("canvas");
  canvas.width = spec.widthPx;
  canvas.height = spec.heightPx;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器不支持 Canvas");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  if (spec.background !== "keep") {
    context.fillStyle = BACKGROUNDS[spec.background].hex;
    context.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  if (removedBackground) {
    const layerCanvas = document.createElement("canvas");
    layerCanvas.width = canvas.width;
    layerCanvas.height = canvas.height;
    const layerContext = layerCanvas.getContext("2d");
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = canvas.width;
    sourceCanvas.height = canvas.height;
    const sourceContext = sourceCanvas.getContext("2d");
    if (!layerContext || !sourceContext) throw new Error("浏览器不支持 Canvas");
    layerContext.imageSmoothingEnabled = true;
    layerContext.imageSmoothingQuality = "high";
    sourceContext.imageSmoothingEnabled = true;
    sourceContext.imageSmoothingQuality = "high";
    sourceContext.drawImage(original, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
    layerContext.drawImage(foreground, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
    const layerPixels = layerContext.getImageData(0, 0, canvas.width, canvas.height);
    const sourcePixels = sourceContext.getImageData(0, 0, canvas.width, canvas.height);
    onProgress("正在清理人像边缘…");
    decontaminateMatteEdges(layerPixels, sourcePixels);
    layerContext.putImageData(layerPixels, 0, 0);
    context.drawImage(layerCanvas, 0, 0);
  } else {
    context.drawImage(
      foreground,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height
    );
  }

  onProgress("正在压缩到目标文件大小…");
  const maxBytes = (spec.maxKb ?? 300) * 1024;
  const qualities = [0.94, 0.9, 0.86, 0.82, 0.76, 0.7, 0.64, 0.58, 0.52, 0.46, 0.4];
  let blob: Blob | null = null;
  let quality = qualities[0];
  for (const candidate of qualities) {
    blob = await canvasToBlob(canvas, candidate);
    quality = candidate;
    if (blob.size <= maxBytes) break;
  }
  if (!blob) throw new Error("无法生成照片");

  if (foregroundUrl !== originalUrl) URL.revokeObjectURL(foregroundUrl);
  return {
    blob,
    url: URL.createObjectURL(blob),
    bytes: blob.size,
    width: canvas.width,
    height: canvas.height,
    quality,
    removedBackground,
    edgeBlur: 1.2,
    cutoutBlob,
    editedMaskBlob: null
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function PhotoStudio() {
  const [tab, setTab] = useState<InputTab>("text");
  const [requirement, setRequirement] = useState("");
  const [parsed, setParsed] = useState<ParsedRequirement | null>(null);
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [spec, setSpec] = useState<PhotoSpec>({ ...DEFAULT_SPEC });
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [portraitConsent, setPortraitConsent] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [faceDetection, setFaceDetection] = useState<FaceDetectionState>({ status: "idle", crop: null });
  const [cropArea, setCropArea] = useState<Area | null>(null);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [removeBg, setRemoveBg] = useState(true);
  const [result, setResult] = useState<ProcessedResult | null>(null);
  const [editingEdges, setEditingEdges] = useState(false);
  const [busy, setBusy] = useState<BusyState>("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [taskId, setTaskId] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const skipResultFocusRef = useRef(false);
  const photoStepRef = useRef<HTMLDivElement>(null);
  const replacePhotoInputRef = useRef<HTMLInputElement>(null);
  const manualSpecHandlerRef = useRef<(id: string) => void>(() => {});

  useEffect(() => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRecognitionCtor));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    const browserWindow = window as Window & { __autoPhotoPendingSpec?: string };
    function selectCatalogSpec(event: Event) {
      const id = (event as CustomEvent<unknown>).detail;
      if (typeof id !== "string") return;
      delete browserWindow.__autoPhotoPendingSpec;
      setTab("manual");
      manualSpecHandlerRef.current(id);
    }
    window.addEventListener("select-photo-spec", selectCatalogSpec);
    if (browserWindow.__autoPhotoPendingSpec) {
      selectCatalogSpec(new CustomEvent("select-photo-spec", { detail: browserWindow.__autoPhotoPendingSpec }));
    }
    return () => window.removeEventListener("select-photo-spec", selectCatalogSpec);
  }, []);

  useEffect(() => {
    if (!result) return;
    if (skipResultFocusRef.current) {
      skipResultFocusRef.current = false;
      return;
    }
    resultHeadingRef.current?.focus({ preventScroll: true });
    document.querySelector(".result-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [result]);

  useEffect(() => {
    if (!editingEdges) return;
    requestAnimationFrame(() => document.querySelector(".edge-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [editingEdges]);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  useEffect(() => {
    if (!sourceFile) {
      setImageUrl("");
      return;
    }
    const url = URL.createObjectURL(sourceFile);
    setImageUrl(url);
    setResult(null);
    setTaskId("");
    setUnlocked(false);
    return () => URL.revokeObjectURL(url);
  }, [sourceFile]);

  useEffect(() => {
    if (!imageUrl) {
      setFaceDetection({ status: "idle", crop: null });
      return;
    }

    let cancelled = false;
    setFaceDetection({ status: "detecting", crop: null });
    setCropArea(null);

    void (async () => {
      try {
        const image = await loadImage(imageUrl);
        const detector = await getFaceDetector();
        const detections = detector.detect(image).detections.filter((detection) =>
          detection.boundingBox && (detection.categories[0]?.score ?? 0) >= 0.55
        );
        if (cancelled) return;

        if (detections.length === 1 && detections[0].boundingBox) {
          const face = detections[0].boundingBox;
          if (face.height < image.naturalHeight * 0.025) {
            setFaceDetection({ status: "far", crop: null });
          } else {
            setFaceDetection({
              status: "single",
              crop: getFaceCropArea(face, image.naturalWidth, image.naturalHeight, spec.widthPx / spec.heightPx)
            });
          }
        } else {
          setFaceDetection({ status: detections.length > 1 ? "multiple" : "none", crop: null });
        }
      } catch {
        if (!cancelled) setFaceDetection({ status: "unavailable", crop: null });
      }
    })();

    return () => { cancelled = true; };
  }, [imageUrl, spec.heightPx, spec.widthPx]);

  useEffect(() => {
    if (!screenshotFile) {
      setScreenshotUrl("");
      return;
    }
    const url = URL.createObjectURL(screenshotFile);
    setScreenshotUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  const aspect = spec.widthPx / spec.heightPx;
  const requiredSummary = useMemo(() => specSummary(spec), [spec]);
  const requirementsReady = Boolean(parsed) || manualConfirmed;
  const currentStep = result ? 3 : requirementsReady ? 2 : 1;
  const exceedsLimit = Boolean(spec.maxKb && result && result.bytes > spec.maxKb * 1024);

  useEffect(() => {
    if (!requirementsReady) return;
    requestAnimationFrame(() => photoStepRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [requirementsReady]);

  function updateRequirement(value: string) {
    setRequirement(value);
    setParsed(null);
    setManualConfirmed(false);
    setStatus("");
  }

  function validateImage(file: File, maxBytes: number, kind: "photo" | "screenshot") {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("请选择 JPG、PNG 或 WebP 图片。");
      return false;
    }
    if (file.size > maxBytes) {
      setError(kind === "photo" ? "照片请控制在 15MB 以内，再试一次。" : "截图请控制在 5MB 以内，再试一次。");
      return false;
    }
    setError("");
    return true;
  }

  function selectPortrait(file: File) {
    if (validateImage(file, 15 * 1024 * 1024, "photo")) {
      setFaceDetection({ status: "detecting", crop: null });
      setCropArea(null);
      setSourceFile(file);
    }
  }

  function selectScreenshot(file: File) {
    if (validateImage(file, 5 * 1024 * 1024, "screenshot")) setScreenshotFile(file);
  }

  function handleRequirementDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (!file) return;
    selectScreenshot(file);
  }

  function handleRequirementPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const pastedImage = Array.from(event.clipboardData.items)
      .find((item) => item.type.startsWith("image/"))
      ?.getAsFile();
    if (!pastedImage) return;
    event.preventDefault();
    selectScreenshot(pastedImage);
  }

  function applySpec(next: PhotoSpec) {
    const cropRatioChanged = next.widthPx / next.heightPx !== spec.widthPx / spec.heightPx;
    setSpec(next);
    setResult(null);
    setUnlocked(false);
    setTaskId("");
    if (cropRatioChanged) setCropArea(null);
  }

  function updateSpec(patch: Partial<PhotoSpec>) {
    applySpec(cloneSpec(spec, patch));
  }

  async function parseRequirement(text: string, source: "text" | "voice" | "screenshot") {
    if (!text.trim()) {
      setError("先输入或粘贴报名要求。");
      return null;
    }
    setBusy("parsing");
    setError("");
    setStatus("正在识别照片规格…");
    try {
      const response = await fetch("/api/parse-spec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, source })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "识别失败");
      void trackEvent("spec_parse_success", { source, confidence: Number(data.confidence ?? 0) });
      const next = data as ParsedRequirement;
      setParsed(next);
      setManualConfirmed(false);
      applySpec(next.spec);
      setStatus(next.note || "要求已识别，请核对。");
      return next;
    } catch (caught) {
      void trackEvent("spec_parse_failure", { source });
      setError(caught instanceof Error ? caught.message : "识别失败，请手动选择规格。");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function runOcr() {
    if (!screenshotFile) {
      setError("先上传报名页面的截图。");
      return;
    }
    setBusy("ocr");
    setError("");
    setStatus("正在读取截图里的文字…");
    try {
      const body = new FormData();
      body.append("image", screenshotFile);
      const response = await fetch("/api/ocr", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "截图识别失败");
      void trackEvent("ocr_success", { source: "screenshot" });
      updateRequirement(data.text);
      await parseRequirement(data.text, "screenshot");
    } catch (caught) {
      void trackEvent("ocr_failure", { source: "screenshot" });
      setError(caught instanceof Error ? caught.message : "截图识别失败");
      setStatus("没有读出来。你可以回到文字输入，把截图里的要求粘贴进来。");
    } finally {
      setBusy("");
    }
  }

  function startVoice() {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setSpeechSupported(false);
      setError("当前浏览器不支持语音识别，请用 Chrome / Edge 或直接打字。");
      return;
    }
    recognitionRef.current?.stop();
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "zh-CN";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      updateRequirement(transcript);
    };
    recognition.onerror = (event) => {
      setListening(false);
      setError(event.error === "not-allowed" ? "没有麦克风权限。" : "没有听清，请再试一次。");
    };
    recognition.onend = () => {
      setListening(false);
      setBusy("");
    };
    recognitionRef.current = recognition;
    updateRequirement("");
    setParsed(null);
    setError("");
    setListening(true);
    setBusy("parsing");
    setStatus("请说出报名照要求，例如：白底一寸，小于 100K。");
    recognition.start();
  }

  async function generatePhoto() {
    if (!requirementsReady) {
      setError("先确认报名要求，或切换到“直接选”选择规格。");
      return;
    }
    if (!sourceFile || !cropArea) {
      setError("先上传照片，并调整裁剪框。");
      return;
    }
    setBusy("generating");
    void trackEvent("photo_generate_start", { source: tab });
    setError("");
    setUnlocked(false);
    setEditingEdges(false);
    setTaskId("");
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    try {
      const output = await makeProcessedPhoto(
        imageUrl,
        sourceFile,
        cropArea,
        spec,
        removeBg,
        setStatus
      );
      setResult(output);
      void trackEvent("photo_generate_success", { source: tab });
      setStatus("照片已生成，请核对尺寸、大小和底色。");
      const taskResponse = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputType: tab,
          visitorId: getVisitorId(),
          spec,
          resultMeta: {
            bytes: output.bytes,
            width: output.width,
            height: output.height,
            quality: output.quality,
            removedBackground: output.removedBackground
          }
        })
      });
      const taskData = await taskResponse.json();
      if (taskResponse.ok) setTaskId(taskData.task.id);
    } catch (caught) {
      void trackEvent("photo_generate_failure", { source: tab });
      setError(caught instanceof Error ? caught.message : "照片生成失败");
    } finally {
      setBusy("");
    }
  }

  async function unlockAndDownload() {
    if (!result) return;
    setUnlocked(true);
    setStatus("限时免费体验，照片已开始下载。");
    void trackEvent("photo_download", { source: tab });
    downloadBlob(result.blob, `报名照_${spec.widthPx}x${spec.heightPx}.jpg`);
  }

  function applyEdgeCorrection(update: {
    blob: Blob;
    quality: number;
    editedMaskBlob: Blob;
    background: Exclude<BackgroundColor, "keep">;
    edgeBlur: number;
  }) {
    if (!result) return;
    skipResultFocusRef.current = true;
    setSpec((current) => ({ ...current, background: update.background, bgHex: BACKGROUNDS[update.background].hex }));
    setResult({
      ...result,
      blob: update.blob,
      url: URL.createObjectURL(update.blob),
      bytes: update.blob.size,
      quality: update.quality,
      editedMaskBlob: update.editedMaskBlob,
      edgeBlur: update.edgeBlur
    });
    setEditingEdges(false);
    setStatus("边缘修正已应用，可以继续检查或下载。");
  }

  function handleManualSpec(id: string) {
    const next = SPEC_CATALOG.find((item) => item.id === id) ?? DEFAULT_SPEC;
    setParsed(null);
    setManualConfirmed(true);
    applySpec({ ...next });
    setStatus("已选择常见规格，请以报名系统原文为准。");
  }

  function returnToRequirements() {
    setParsed(null);
    setManualConfirmed(false);
    setResult(null);
    setEditingEdges(false);
    setUnlocked(false);
    setTab("text");
    setError("");
    setStatus("");
  }

  manualSpecHandlerRef.current = handleManualSpec;

  return (
    <section className="studio" id="studio" aria-labelledby="studio-title">
      <div className="studio-head">
        <div>
          <div className="studio-heading-copy">
            <p className="section-kicker"><span>证件照制作</span> · 当前免费</p>
            <h1 id="studio-title">按报名要求制作照片</h1>
            <p className="studio-subtitle">粘贴报名要求，或上传要求截图</p>
            <div className="privacy-chip"><span />人像照片只在本地处理</div>
          </div>
        </div>
        <div className="studio-art" aria-hidden="true">
          <div className="studio-art-photo"><NextImage src="/images/id-photo-demo.webp" alt="正脸证件照示例" width={720} height={900} priority /><span>正脸示例 · 预览</span></div>
        </div>
      </div>

      <ol className="studio-steps" aria-label={`制作进度：第 ${currentStep} 步`}>
        {["确认要求", "上传照片", "生成下载"].map((label, index) => {
          const number = index + 1;
          const complete = number === 1 ? requirementsReady : number === 2 ? Boolean(sourceFile && result) : false;
          return <li key={label} aria-current={number === currentStep ? "step" : undefined} className={`${complete ? "complete" : ""} ${number === currentStep ? "current" : ""}`}><span>{complete ? "✓" : number}</span>{label}</li>;
        })}
      </ol>

      <input
        ref={replacePhotoInputRef}
        className="file-input-hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="选择替换照片"
        onChange={(event) => { const file = event.target.files?.[0]; if (file) selectPortrait(file); event.currentTarget.value = ""; }}
      />

      {!requirementsReady && (
        <div className="wizard-stage requirement-stage">
          <div className="input-panel">
            {tab === "text" && (
              <>
                <label htmlFor="requirement">把报名要求粘贴在这里</label>
                <div
                  className="requirement-drop-target"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleRequirementDrop}
                  onPaste={handleRequirementPaste}
                >
                  <textarea
                    id="requirement"
                    value={requirement}
                    onChange={(event) => updateRequirement(event.target.value)}
                    placeholder="粘贴报名要求，例如尺寸、底色、文件大小"
                    rows={3}
                  />
                  <p>也可以把报名页面截图粘贴或拖到这里</p>
                </div>
                <div className="requirement-image-entry">
                  <ImageDropzone
                    className="requirement-screenshot"
                    accept="image/png,image/jpeg,image/webp"
                    title="上传报名要求截图"
                    hint="JPG、PNG、WebP · ≤5MB"
                    preview={screenshotUrl || undefined}
                    onSelect={selectScreenshot}
                  >
                    <svg className="upload-glyph" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                      <path d="M16 21V5m0 0L9.5 11.5M16 5l6.5 6.5M6 19v7h20v-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </ImageDropzone>
                  <p>也可以只上传截图，不用输入文字</p>
                </div>
                <details className="examples-disclosure" open>
                  <summary>没有要求文字？试试下面的例子</summary>
                  <div className="example-row">
                    {EXAMPLE_REQUIREMENTS.map((example) => (
                      <button type="button" key={example.label} onClick={() => updateRequirement(example.text)}>
                        {example.label}
                      </button>
                    ))}
                  </div>
                </details>
                {requirement.trim() && screenshotFile ? (
                  <div className="input-choice-actions">
                    <p>请选择要识别的内容</p>
                    <button className="button primary full" type="button" disabled={busy !== ""} onClick={() => parseRequirement(requirement, "text")}>
                      {busy === "parsing" ? "正在识别规格…" : "识别粘贴的文字"}
                    </button>
                    <button className="button secondary full" type="button" disabled={busy !== ""} onClick={runOcr}>
                      {busy === "ocr" ? "正在识别截图…" : "识别上传的截图"}
                    </button>
                  </div>
                ) : (
                  <button
                    className="button primary full"
                    type="button"
                    disabled={(!requirement.trim() && !screenshotFile) || busy !== ""}
                    onClick={() => requirement.trim() ? parseRequirement(requirement, "text") : runOcr()}
                  >
                    {busy === "parsing" ? "正在识别规格…" : busy === "ocr" ? "正在识别截图…" : requirement.trim() || !screenshotFile ? "识别要求并继续" : "识别截图并继续"}
                  </button>
                )}
                {error && screenshotFile && <button className="button secondary full" type="button" onClick={() => { setScreenshotFile(null); setError(""); }}>改为粘贴文字</button>}
              </>
            )}

            {tab === "voice" && (
              <div className="voice-panel">
                <h3>说出报名要求</h3>
                <button
                  type="button"
                  className={listening ? "voice-orb listening" : "voice-orb"}
                  onClick={startVoice}
                  disabled={busy !== "" && !listening}
                  aria-label="开始语音输入"
                >
                  <span className="voice-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none"><rect x="9" y="3" width="6" height="12" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21m-4 0h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                  </span>
                  <strong>{listening ? "正在听…" : "点一下开始说"}</strong>
                </button>
                <p className="voice-privacy-note">语音识别由你使用的浏览器提供，音频可能由浏览器服务商处理；识别出的文字会发送给一寸通解析。也可以改用粘贴文字。</p>
                <textarea
                  aria-label="语音识别文字"
                  value={requirement}
                  onChange={(event) => updateRequirement(event.target.value)}
                  placeholder="识别出的文字会显示在这里"
                  rows={3}
                />
                <button className="button primary full" type="button" disabled={!requirement.trim() || busy !== ""} onClick={() => parseRequirement(requirement, "voice")}>
                  识别要求并继续
                </button>
              </div>
            )}

            {tab === "manual" && (
              <div className="manual-entry">
                <h3>选一个最接近的规格</h3>
                <p className="field-hint">报名系统有特别说明时，还是以系统要求为准。</p>
                <div className="spec-grid">
                  {SPEC_CATALOG.slice(0, 6).map((item) => (
                    <button type="button" className="spec-mini" key={item.id} onClick={() => handleManualSpec(item.id)}>
                      <strong>{item.label}</strong>
                      <span>{item.widthPx}×{item.heightPx}px</span>
                    </button>
                  ))}
                </div>
                <label className="field-hint" htmlFor="manual-spec">更多规格</label>
                <select id="manual-spec" value={spec.id} onChange={(event) => handleManualSpec(event.target.value)}>
                  {SPEC_CATALOG.map((item) => <option value={item.id} key={item.id}>{item.label} · {item.widthPx}×{item.heightPx}px</option>)}
                </select>
              </div>
            )}

            {tab === "text" && (
              <details className="other-inputs">
                <summary>语音输入或手动选规格</summary>
                <div className="other-input-buttons">
                  <button type="button" onClick={() => setTab("voice")}>语音说要求</button>
                  <button type="button" onClick={() => setTab("manual")}>直接选规格</button>
                </div>
              </details>
            )}
          </div>
        </div>
      )}

      {requirementsReady && !result && (
        <div className="wizard-stage photo-stage">
          <div className="confirmed-requirement">
          <div className="receipt-top"><span>{parsed ? "识别结果" : "已选规格"}</span>{parsed && <b>请核对</b>}</div>
            <strong>{spec.label}</strong>
            <p>{requiredSummary}</p>
            {parsed?.missingFields.length ? <p className="receipt-warning">还不确定：{parsed.missingFields.join("、")}，请和报名页面核对。</p> : null}
            <button className="text-link-button" type="button" onClick={returnToRequirements}>报名要求不对？返回修改</button>
          </div>

          <div className="photo-step" ref={photoStepRef}>
            <div className="photo-step-heading"><span>下一步</span><h3>{sourceFile ? "检查照片位置" : "上传一张正脸照"}</h3></div>
            {!sourceFile ? (
              portraitConsent ? (
                <ImageDropzone
                  className="portrait-drop"
                  accept="image/jpeg,image/png,image/webp"
                  title="选择一张本人正面照"
                  hint="室内或户外都可以；请正面看镜头、保持脸部清晰。照片在本地处理。"
                  onSelect={selectPortrait}
                >
                  <div className="portrait-examples" aria-hidden="true">
                    <div className="portrait-example">
                      <NextImage src="/images/id-photo-demo.webp" alt="" width={720} height={900} />
                      <span>室内正面照</span>
                    </div>
                    <div className="portrait-example">
                      <NextImage src="/images/id-photo-demo-outdoor.webp" alt="" width={720} height={900} />
                      <span>户外正面照</span>
                    </div>
                  </div>
                </ImageDropzone>
              ) : (
                <div className="consent-card" aria-labelledby="portrait-consent-title">
                  <strong id="portrait-consent-title">照片在你的设备上处理</strong>
                  <p>人像不会上传服务器。请确认你有权使用这张照片，并已阅读<a href="/policies/privacy" target="_blank" rel="noreferrer">隐私政策</a>。</p>
                  <button className="button primary full" type="button" onClick={() => setPortraitConsent(true)}>我已知晓，继续</button>
                </div>
              )
            ) : (
              <>
                {faceDetection.status === "detecting" || !imageUrl ? (
                  <div className="face-detection-loading" role="status" aria-live="polite">
                    <span className="progress-spinner" aria-hidden="true" />正在本机定位人脸…
                  </div>
                ) : (
                  <>
                    <p className={`face-detection-note face-detection-${faceDetection.status}`} role="status" aria-live="polite">
                      {faceDetection.status === "single" && "已将人脸放入裁切框，请确认头部和肩膀完整。"}
                      {faceDetection.status === "multiple" && "检测到多张人脸，请拖动照片，把要办理报名的人放进框内。"}
                      {faceDetection.status === "none" && "没有找到清晰正脸，请拖动照片，把本人移进裁切框。"}
                      {faceDetection.status === "far" && "人物在照片里比较远，建议换一张近一些的正面照；也可以手动放大调整。"}
                      {faceDetection.status === "unavailable" && "暂时无法自动定位，请手动拖动照片调整位置。"}
                    </p>
                    <PhotoCropper
                      key={`${imageUrl}-${aspect}`}
                      image={imageUrl}
                      aspect={aspect}
                      initialArea={faceDetection.crop}
                      onComplete={setCropArea}
                    />
                    <button className="replace-photo-button" type="button" onClick={() => replacePhotoInputRef.current?.click()}>换一张照片</button>
                    <details className="advanced-settings photo-spec-settings" open>
                      <summary>调整尺寸、底色和文件大小</summary>
                      <div className="spec-editors photo-spec-editors">
                        <label className="photo-spec-size">常见规格<select value={SPEC_CATALOG.some((item) => item.id === spec.id) ? spec.id : "current"} onChange={(event) => { if (event.target.value !== "current") handleManualSpec(event.target.value); }}>
                          {!SPEC_CATALOG.some((item) => item.id === spec.id) && <option value="current">当前要求 · {spec.widthPx}×{spec.heightPx}px</option>}
                          {SPEC_CATALOG.map((item) => <option value={item.id} key={item.id}>{item.label} · {item.widthPx}×{item.heightPx}px</option>)}
                        </select></label>
                        <label>底色<select value={spec.background} onChange={(event) => updateSpec({ background: event.target.value as BackgroundColor, bgHex: event.target.value === "keep" ? spec.bgHex : BACKGROUNDS[event.target.value as Exclude<BackgroundColor, "keep">].hex })}>
                          <option value="white">白底</option><option value="blue">蓝底</option><option value="red">红底</option><option value="keep">保留原背景</option>
                        </select></label>
                        <label>最大文件大小（KB）<input type="number" min={20} max={2000} value={spec.maxKb ?? ""} onChange={(event) => updateSpec({ maxKb: event.target.value ? Number(event.target.value) : null })} /></label>
                      </div>
                    </details>
                    <details className="advanced-settings">
                      <summary>背景颜色</summary>
                      <label className="toggle-row"><input type="checkbox" checked={removeBg} onChange={(event) => setRemoveBg(event.target.checked)} disabled={spec.background === "keep"} /><span><strong>自动更换背景</strong><small>首次更换时需加载组件，约 5–15 秒；照片在本地处理</small></span></label>
                    </details>
                    <button className="button primary full" type="button" onClick={generatePhoto} disabled={busy !== "" || !cropArea}>
                      {busy === "generating" ? "正在做好照片…" : "生成报名照"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {status && <div className="studio-status" role="status" aria-live="polite">{busy && <span className="progress-spinner" aria-hidden="true" />}{status}</div>}
      {error && <div className="studio-error" role="alert">{error}</div>}

      {result && (
        <div className="result-panel">
          <div className="result-preview">
            <img src={result.url} alt="处理后的报名照预览" />
          </div>
          <div className="result-info">
            <p className="section-kicker">实测结果</p>
            <h3 ref={resultHeadingRef} tabIndex={-1}>{exceedsLimit ? "文件大小超出报名要求" : "照片已生成，请核对"}</h3>
            <dl>
              <div><dt>尺寸</dt><dd>{result.width}×{result.height}px</dd></div>
              <div><dt>文件</dt><dd>{(result.bytes / 1024).toFixed(1)}KB</dd></div>
              <div><dt>底色</dt><dd>{backgroundLabel(spec.background)}</dd></div>
              <div><dt>处理</dt><dd>{result.removedBackground ? "本地抠图换底" : "保留原背景"}</dd></div>
            </dl>
            {exceedsLimit && (
              <p className="receipt-warning">图片为 {(result.bytes / 1024).toFixed(1)}KB，超过目标 {spec.maxKb}KB。可尝试重新裁切或换张背景更简单的照片；继续下载可能无法通过报名系统校验。</p>
            )}
            <div className="result-actions">
              <button className="button primary" type="button" disabled={busy !== ""} onClick={unlockAndDownload}>
                {unlocked ? "再次下载" : exceedsLimit ? "超限仍下载" : "下载图片（限时免费）"}
              </button>
              {result.removedBackground && result.cutoutBlob && (
                <button className="button secondary" type="button" onClick={() => setEditingEdges(true)} aria-label="头发边缘不自然？手动修一下">
                  手动修边
                </button>
              )}
              <button className="button secondary full" type="button" onClick={() => replacePhotoInputRef.current?.click()}>
                重新上传照片
              </button>
            </div>
            <button className="text-link-button result-requirement-link" type="button" onClick={returnToRequirements}>
              报名要求不对？返回修改
            </button>
            <p className="field-hint">目前限时免费，无需支付。下载前请核对尺寸、文件大小和底色。</p>
          </div>
        </div>
      )}
      {editingEdges && result?.cutoutBlob && cropArea && imageUrl && (
        <PhotoEdgeEditor
          sourceUrl={imageUrl}
          cutoutBlob={result.cutoutBlob}
          editedMaskBlob={result.editedMaskBlob}
          crop={cropArea}
          width={result.width}
          height={result.height}
          background={spec.background === "keep" ? "white" : spec.background}
          edgeBlur={result.edgeBlur}
          maxKb={spec.maxKb}
          onApply={applyEdgeCorrection}
          onCancel={() => setEditingEdges(false)}
        />
      )}
      <FeedbackForm taskId={taskId || null} />
    </section>
  );
}

function getFaceCropArea(
  face: import("@mediapipe/tasks-vision").BoundingBox,
  imageWidth: number,
  imageHeight: number,
  aspect: number
): Area {
  const maxHeight = Math.min(imageHeight, imageWidth / aspect);
  const cropHeight = Math.min(maxHeight, face.height * 4.2);
  const cropWidth = cropHeight * aspect;
  const left = Math.max(0, Math.min(imageWidth - cropWidth, face.originX + face.width / 2 - cropWidth / 2));
  const top = Math.max(0, Math.min(imageHeight - cropHeight, face.originY - cropHeight * 0.08));

  return {
    x: (left / imageWidth) * 100,
    y: (top / imageHeight) * 100,
    width: (cropWidth / imageWidth) * 100,
    height: (cropHeight / imageHeight) * 100
  };
}

let faceDetectorPromise: Promise<import("@mediapipe/tasks-vision").FaceDetector> | null = null;

async function getFaceDetector() {
  faceDetectorPromise ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
    const vision = await FilesetResolver.forVisionTasks("/mediapipe");
    const options = {
      baseOptions: {
        modelAssetPath: "/models/blaze_face_full_range_sparse.tflite",
        delegate: "GPU" as const
      },
      runningMode: "IMAGE" as const,
      minDetectionConfidence: 0.55
    };

    try {
      return await FaceDetector.createFromOptions(vision, options);
    } catch {
      return FaceDetector.createFromOptions(vision, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "CPU" as const }
      });
    }
  })().catch((error) => {
    faceDetectorPromise = null;
    throw error;
  });

  return faceDetectorPromise;
}

let imageSegmenterPromise: Promise<import("@mediapipe/tasks-vision").ImageSegmenter> | null = null;

async function getImageSegmenter() {
  imageSegmenterPromise ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const vision = await FilesetResolver.forVisionTasks("/mediapipe");
    const options = {
      baseOptions: {
        modelAssetPath: "/models/selfie_segmenter.tflite",
        delegate: "GPU" as const
      },
      runningMode: "IMAGE" as const,
      outputCategoryMask: false,
      outputConfidenceMasks: true
    };

    try {
      return await ImageSegmenter.createFromOptions(vision, options);
    } catch {
      return ImageSegmenter.createFromOptions(vision, {
        ...options,
        baseOptions: { ...options.baseOptions, delegate: "CPU" as const }
      });
    }
  })().catch((error) => {
    imageSegmenterPromise = null;
    throw error;
  });

  return imageSegmenterPromise;
}

function maskToBlob(
  mask: import("@mediapipe/tasks-vision").MPMask,
  edgeStart = 0.12,
  edgeEnd = 0.78
): Promise<Blob> {
  const confidence = mask.getAsFloat32Array();
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = mask.width;
  maskCanvas.height = mask.height;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) throw new Error("浏览器不支持 Canvas");

  const pixels = maskContext.createImageData(mask.width, mask.height);
  for (let index = 0; index < confidence.length; index += 1) {
    // Drop uncertain background pixels, while keeping a gradual transition for hair
    // and other soft edges. A linear ramp from a very low threshold leaves a faint
    // halo around subjects when the source background contrasts with the new one.
    const normalized = Math.max(0, Math.min(1, (confidence[index] - edgeStart) / (edgeEnd - edgeStart)));
    const alpha = normalized * normalized * (3 - 2 * normalized);
    const target = index * 4;
    pixels.data[target] = 255;
    pixels.data[target + 1] = 255;
    pixels.data[target + 2] = 255;
    pixels.data[target + 3] = Math.round(alpha * 255);
  }
  maskContext.putImageData(pixels, 0, 0);

  return new Promise((resolve, reject) => {
    maskCanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("人像蒙版导出失败"))),
      "image/png"
    );
  });
}

async function makeLocalCutout(
  image: HTMLImageElement,
  segmenter: import("@mediapipe/tasks-vision").ImageSegmenter,
  onProgress: (message: string) => void
) {
  onProgress("正在识别人像边缘…");
  const result = segmenter.segment(image);
  try {
    const masks = result.confidenceMasks;
    if (!masks?.length) throw new Error("没有识别人像");

    const labels = segmenter.getLabels().map((label) => label.toLowerCase());
    const personIndex = labels.findIndex((label) => /person|selfie|人像|人物/.test(label));
    const selectedMask = masks[personIndex >= 0 ? personIndex : masks.length - 1];
    const maskBlob = await maskToBlob(selectedMask);
    const maskUrl = URL.createObjectURL(maskBlob);
    const maskImage = await loadImage(maskUrl);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("浏览器不支持 Canvas");
      context.drawImage(image, 0, 0);
      context.globalCompositeOperation = "destination-in";
      context.drawImage(maskImage, 0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = "source-over";

      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (output) => (output ? resolve(output) : reject(new Error("人像抠图导出失败"))),
          "image/png"
        );
      });
    } finally {
      URL.revokeObjectURL(maskUrl);
    }
  } finally {
    result.close();
  }
}
