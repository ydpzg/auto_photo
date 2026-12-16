"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Area } from "react-easy-crop";
import PhotoCropper from "./PhotoCropper";
import FeedbackForm from "./FeedbackForm";
import { getVisitorId, trackEvent } from "@/lib/analytics-client";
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

type InputTab = "text" | "voice" | "screenshot" | "manual";
type BusyState = "" | "parsing" | "ocr" | "generating" | "paying";

interface ProcessedResult {
  blob: Blob;
  url: string;
  bytes: number;
  width: number;
  height: number;
  quality: number;
  removedBackground: boolean;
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

const TAB_ITEMS: Array<{ id: InputTab; label: string; hint: string }> = [
  { id: "text", label: "粘贴要求", hint: "最快最稳" },
  { id: "voice", label: "说要求", hint: "边看边念" },
  { id: "screenshot", label: "传截图", hint: "识别截图文字" },
  { id: "manual", label: "直接选", hint: "不用 AI" }
];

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

  if (removeBg && spec.background !== "keep") {
    try {
      onProgress("首次加载本地人像分割模型，约 5–15 秒…");
      const segmenter = await getImageSegmenter();
      const cutoutBlob = await makeLocalCutout(original, segmenter, onProgress);
      foregroundUrl = URL.createObjectURL(cutoutBlob);
      removedBackground = true;
    } catch {
      onProgress("本地人像分割不可用，先保留原背景继续处理…");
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
    removedBackground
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
  const [spec, setSpec] = useState<PhotoSpec>({ ...DEFAULT_SPEC });
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [portraitConsent, setPortraitConsent] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [cropArea, setCropArea] = useState<Area | null>(null);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [removeBg, setRemoveBg] = useState(true);
  const [result, setResult] = useState<ProcessedResult | null>(null);
  const [busy, setBusy] = useState<BusyState>("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [taskId, setTaskId] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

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
  const requirementsReady = Boolean(parsed) || tab === "manual";
  const currentStep = result ? 3 : requirementsReady ? 2 : 1;

  function applySpec(next: PhotoSpec) {
    setSpec(next);
    setResult(null);
    setUnlocked(false);
    setTaskId("");
    setCropArea(null);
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
    setStatus("正在理解你的报名要求…");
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
      setRequirement(data.text);
      await parseRequirement(data.text, "screenshot");
    } catch (caught) {
      void trackEvent("ocr_failure", { source: "screenshot" });
      setError(caught instanceof Error ? caught.message : "截图识别失败");
      setStatus("可以复制截图里的文字，粘贴到第一个入口。");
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
      setRequirement(transcript);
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
    setRequirement("");
    setError("");
    setListening(true);
    setBusy("parsing");
    setStatus("请说出报名照要求，例如：白底一寸，小于 100K。");
    recognition.start();
  }

  async function generatePhoto() {
    if (!sourceFile || !cropArea) {
      setError("先上传照片，并调整裁剪框。");
      return;
    }
    setBusy("generating");
    void trackEvent("photo_generate_start", { source: tab });
    setError("");
    setUnlocked(false);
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
          rawText: requirement || null,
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

  function handleManualSpec(id: string) {
    const next = SPEC_CATALOG.find((item) => item.id === id) ?? DEFAULT_SPEC;
    setParsed(null);
    applySpec({ ...next });
    setStatus("已选择常见规格，请以报名系统原文为准。");
  }

  return (
    <section className="studio" id="studio" aria-labelledby="studio-title">
      <div className="studio-head">
        <div>
          <p className="section-kicker">30 秒出片 · 本地处理</p>
          <h2 id="studio-title">把要求交给我</h2>
        </div>
        <div className="privacy-chip"><span />人脸图片不上传服务器</div>
      </div>

      <ol className="studio-steps" aria-label={`制作进度：第 ${currentStep} 步`}>
        {["确认报名要求", "上传并裁切", "生成并下载"].map((label, index) => {
          const number = index + 1;
          const complete = number === 1 ? requirementsReady : number === 2 ? Boolean(sourceFile && result) : false;
          return <li key={label} className={`${complete ? "complete" : ""} ${number === currentStep ? "current" : ""}`}><span>{complete ? "✓" : number}</span>{label}</li>;
        })}
      </ol>

      <div className="tabs" role="tablist" aria-label="输入报名要求">
        {TAB_ITEMS.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? "tab active" : "tab"}
            key={item.id}
            onClick={() => {
              setTab(item.id);
              setError("");
            }}
          >
            <span>{item.label}</span>
            <small>{item.hint}</small>
          </button>
        ))}
      </div>

      <div className="studio-body">
        <div className="input-column">
          {tab === "text" && (
            <div className="input-panel">
              <label htmlFor="requirement">报名系统怎么说，原样贴进来</label>
              <textarea
                id="requirement"
                value={requirement}
                onChange={(event) => setRequirement(event.target.value)}
                placeholder="例如：白底一寸，295×413像素，照片不超过100KB，JPG格式"
                rows={6}
              />
              <div className="example-row">
                {EXAMPLE_REQUIREMENTS.map((example) => (
                  <button type="button" key={example.label} onClick={() => setRequirement(example.text)}>
                    {example.label}
                  </button>
                ))}
              </div>
              <button
                className="button primary"
                type="button"
                disabled={busy !== ""}
                onClick={() => parseRequirement(requirement, "text")}
              >
                {busy === "parsing" ? "正在识别…" : "识别要求"}
              </button>
            </div>
          )}

          {tab === "voice" && (
            <div className="input-panel voice-panel">
              <button
                type="button"
                className={listening ? "voice-orb listening" : "voice-orb"}
                onClick={startVoice}
                disabled={busy !== "" && !listening}
                aria-label="开始语音输入"
              >
                <span className="voice-icon">●</span>
                <strong>{listening ? "正在听…" : "点一下，说要求"}</strong>
              </button>
              <p className="field-hint">
                {speechSupported
                  ? "支持 Chrome / Edge。说清楚底色、尺寸和文件大小。"
                  : "当前浏览器不支持语音，请切到“粘贴要求”。"}
              </p>
              <textarea
                value={requirement}
                onChange={(event) => setRequirement(event.target.value)}
                placeholder="语音识别结果会出现在这里，也可以直接改"
                rows={3}
              />
              <button
                className="button secondary"
                type="button"
                disabled={!requirement || busy !== ""}
                onClick={() => parseRequirement(requirement, "voice")}
              >
                用这段文字识别
              </button>
            </div>
          )}

          {tab === "screenshot" && (
            <div className="input-panel">
              <label className="upload-box compact">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => setScreenshotFile(event.target.files?.[0] ?? null)}
                />
                {screenshotUrl ? (
                  <img src={screenshotUrl} alt="报名要求截图预览" />
                ) : (
                  <>
                    <strong>上传报名页面截图</strong>
                    <span>只截要求文字，不要含人脸 · ≤5MB</span>
                  </>
                )}
              </label>
              {screenshotFile && (
                <button
                  className="button primary"
                  type="button"
                  disabled={busy !== ""}
                  onClick={runOcr}
                >
                  {busy === "ocr" ? "正在读截图…" : "识别截图里的要求"}
                </button>
              )}
              <p className="field-hint">
                截图识别由腾讯云 OCR 完成；未配置时可直接复制截图文字。
              </p>
            </div>
          )}

          {tab === "manual" && (
            <div className="input-panel">
              <label htmlFor="manual-spec">常见规格</label>
              <select
                id="manual-spec"
                value={spec.id}
                onChange={(event) => handleManualSpec(event.target.value)}
              >
                {SPEC_CATALOG.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.label} · {item.widthPx}×{item.heightPx}px
                  </option>
                ))}
              </select>
              <div className="spec-grid">
                {SPEC_CATALOG.slice(0, 6).map((item) => (
                  <button
                    type="button"
                    className={spec.id === item.id ? "spec-mini active" : "spec-mini"}
                    key={item.id}
                    onClick={() => handleManualSpec(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <span>{item.widthPx}×{item.heightPx}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(parsed || tab === "manual" || status) && (
            <div className="spec-receipt">
              <div className="receipt-top">
                <span>已识别规格</span>
                <b>{Math.round((parsed?.confidence ?? 1) * 100)}%</b>
              </div>
              <strong>{spec.label}</strong>
              <p>{requiredSummary}</p>
              {parsed?.missingFields?.length ? (
                <p className="receipt-warning">待核对：{parsed.missingFields.join("、")}</p>
              ) : (
                <p className="receipt-ok">尺寸、底色、大小已转成可执行参数</p>
              )}
              <div className="spec-editors">
                <label>
                  底色
                  <select
                    value={spec.background}
                    onChange={(event) =>
                      updateSpec({
                        background: event.target.value as BackgroundColor,
                        bgHex:
                          event.target.value === "keep"
                            ? spec.bgHex
                            : BACKGROUNDS[event.target.value as Exclude<BackgroundColor, "keep">].hex
                      })
                    }
                  >
                    <option value="white">白底</option>
                    <option value="blue">蓝底</option>
                    <option value="red">红底</option>
                    <option value="keep">保留原背景</option>
                  </select>
                </label>
                <label>
                  最大 KB
                  <input
                    type="number"
                    min={20}
                    max={2000}
                    value={spec.maxKb ?? ""}
                    onChange={(event) =>
                      updateSpec({ maxKb: event.target.value ? Number(event.target.value) : null })
                    }
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="photo-column">
          {!sourceFile ? (
            portraitConsent ? (
              <label className="upload-box portrait-drop">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setSourceFile(event.target.files?.[0] ?? null)}
                />
                <div className="face-guide" aria-hidden="true">
                  <span className="head" />
                  <span className="shoulder" />
                </div>
                <strong>上传一张正脸照</strong>
                <span>手机相册 / 拍照 · JPG、PNG、WebP</span>
              </label>
            ) : (
              <div className="consent-card" aria-labelledby="portrait-consent-title">
                <p className="section-kicker">敏感个人信息授权</p>
                <strong id="portrait-consent-title">上传照片前，请先确认</strong>
                <p>
                  报名照可能包含人脸等敏感个人信息。本工具默认仅在浏览器本地完成裁切、抠图和换底，不上传人脸原图或处理结果；服务器只保存规格、任务和订单元数据。
                </p>
                <p className="consent-note">
                  请确认你有权使用该照片，并已阅读
                  <a href="/policies/privacy" target="_blank" rel="noreferrer">隐私政策</a>。
                </p>
                <button
                  className="button primary full"
                  type="button"
                  onClick={() => setPortraitConsent(true)}
                >
                  我已知晓并同意，继续上传
                </button>
              </div>
            )
          ) : (
            <>
              <PhotoCropper key={imageUrl} image={imageUrl} aspect={aspect} onComplete={setCropArea} />
              <label className="replace-photo">照片不合适？换一张<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setSourceFile(event.target.files?.[0] ?? null)} /></label>
              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={removeBg}
                  onChange={(event) => setRemoveBg(event.target.checked)}
                  disabled={spec.background === "keep"}
                />
                <span>
                  <strong>智能换底色</strong>
                  <small>首次加载约 10–30 秒，图片不离开浏览器</small>
                </span>
              </label>
              <button
                className="button primary full"
                type="button"
                onClick={generatePhoto}
                disabled={busy !== "" || !cropArea}
              >
                {busy === "generating" ? "正在生成…" : "生成报名照"}
              </button>
            </>
          )}
        </div>
      </div>

      {status && <div className="studio-status" role="status">{status}</div>}
      {error && <div className="studio-error" role="alert">{error}</div>}

      {result && (
        <div className="result-panel">
          <div className="result-preview">
            <img src={result.url} alt="处理后的报名照预览" />
          </div>
          <div className="result-info">
            <p className="section-kicker">实测结果</p>
            <h3>这张可以直接交差</h3>
            <dl>
              <div><dt>尺寸</dt><dd>{result.width}×{result.height}px</dd></div>
              <div><dt>文件</dt><dd>{(result.bytes / 1024).toFixed(1)}KB</dd></div>
              <div><dt>底色</dt><dd>{backgroundLabel(spec.background)}</dd></div>
              <div><dt>处理</dt><dd>{result.removedBackground ? "本地抠图换底" : "保留原背景"}</dd></div>
            </dl>
            {result.bytes > (spec.maxKb ?? 999999) * 1024 && (
              <p className="receipt-warning">已压到最低质量仍超过目标 KB，建议换一张背景更干净的照片。</p>
            )}
            <button
              className="button primary full"
              type="button"
              disabled={busy !== ""}
              onClick={unlockAndDownload}
            >
              {unlocked ? "再次下载" : "限时免费 · 下载照片"}
            </button>
            <p className="field-hint">限时免费体验，无需支付。下载前请核对尺寸、文件大小和底色。</p>
          </div>
        </div>
      )}
      <FeedbackForm taskId={taskId || null} />
    </section>
  );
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
  threshold = 0.08
): Promise<Blob> {
  const confidence = mask.getAsFloat32Array();
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = mask.width;
  maskCanvas.height = mask.height;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) throw new Error("浏览器不支持 Canvas");

  const pixels = maskContext.createImageData(mask.width, mask.height);
  for (let index = 0; index < confidence.length; index += 1) {
    const alpha = Math.max(0, Math.min(1, (confidence[index] - threshold) / (1 - threshold)));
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
