"use client";

import { useEffect, useRef, useState } from "react";
import type { Area } from "react-easy-crop";
import { BACKGROUNDS, type BackgroundColor } from "@/lib/spec";
import { decontaminateMatteEdges } from "@/lib/photo-matting";

type BrushMode = "erase" | "restore";

interface Props {
  sourceUrl: string;
  cutoutBlob: Blob;
  editedMaskBlob: Blob | null;
  crop: Area;
  width: number;
  height: number;
  background: Exclude<BackgroundColor, "keep">;
  edgeBlur: number;
  maxKb: number | null;
  onApply: (result: {
    blob: Blob;
    quality: number;
    editedMaskBlob: Blob;
    background: Exclude<BackgroundColor, "keep">;
    edgeBlur: number;
  }) => void;
  onCancel: () => void;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("照片预览加载失败"));
    image.src = source;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });
}

function canvasToPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
}

function setSoftBrush(context: CanvasRenderingContext2D, mode: BrushMode, diameter: number) {
  context.globalCompositeOperation = mode === "erase" ? "destination-out" : "source-over";
  context.filter = `blur(${Math.max(0.5, diameter * 0.075)}px)`;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = diameter * 0.55;
  context.strokeStyle = "rgba(255,255,255,0.98)";
  context.fillStyle = "rgba(255,255,255,0.98)";
}

export default function PhotoEdgeEditor({
  sourceUrl,
  cutoutBlob,
  editedMaskBlob,
  crop,
  width,
  height,
  background: initialBackground,
  edgeBlur: initialEdgeBlur,
  maxKb,
  onApply,
  onCancel
}: Props) {
  const sourceCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const softenedMaskCanvasRef = useRef<HTMLCanvasElement>(null);
  const layerCanvasRef = useRef<HTMLCanvasElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  const paintCanvasWrapRef = useRef<HTMLDivElement>(null);
  const brushCursorRef = useRef<HTMLDivElement>(null);
  const sourcePixelsRef = useRef<ImageData | null>(null);
  const renderPreviewRef = useRef<() => void>(() => {});
  const backgroundRef = useRef(initialBackground);
  const edgeBlurRef = useRef(initialEdgeBlur);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const previousPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const [mode, setMode] = useState<BrushMode>("erase");
  const [brushSize, setBrushSize] = useState(22);
  const [undoCount, setUndoCount] = useState(0);
  const [background, setBackground] = useState(initialBackground);
  const [edgeBlur, setEdgeBlur] = useState(initialEdgeBlur);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const maskUrl = URL.createObjectURL(editedMaskBlob ?? cutoutBlob);

    void (async () => {
      try {
        const [sourceImage, maskImage] = await Promise.all([loadImage(sourceUrl), loadImage(maskUrl)]);
        if (cancelled) return;
        const sourceCanvas = sourceCanvasRef.current;
        const maskCanvas = maskCanvasRef.current;
        const softenedMaskCanvas = softenedMaskCanvasRef.current;
        const layerCanvas = layerCanvasRef.current;
        const outputCanvas = outputCanvasRef.current;
        if (!sourceCanvas || !maskCanvas || !softenedMaskCanvas || !layerCanvas || !outputCanvas) return;

        for (const canvas of [sourceCanvas, maskCanvas, softenedMaskCanvas, layerCanvas, outputCanvas]) {
          canvas.width = width;
          canvas.height = height;
        }

        const sourceContext = sourceCanvas.getContext("2d");
        const maskContext = maskCanvas.getContext("2d");
        if (!sourceContext || !maskContext) throw new Error("浏览器不支持照片编辑");
        sourceContext.imageSmoothingEnabled = true;
        sourceContext.imageSmoothingQuality = "high";
        sourceContext.drawImage(sourceImage, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);

        if (editedMaskBlob) {
          maskContext.drawImage(maskImage, 0, 0, width, height);
        } else {
          maskContext.drawImage(maskImage, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
        }
        sourcePixelsRef.current = sourceContext.getImageData(0, 0, width, height);

        renderPreviewRef.current = () => {
          const layer = layerCanvasRef.current;
          const output = outputCanvasRef.current;
          const source = sourceCanvasRef.current;
          const mask = maskCanvasRef.current;
          const softenedMask = softenedMaskCanvasRef.current;
          const originalPixels = sourcePixelsRef.current;
          const layerContext = layer?.getContext("2d");
          const softenedMaskContext = softenedMask?.getContext("2d");
          const outputContext = output?.getContext("2d");
          if (!layer || !output || !source || !mask || !softenedMask || !layerContext || !softenedMaskContext || !outputContext || !originalPixels) return;

          softenedMaskContext.clearRect(0, 0, width, height);
          softenedMaskContext.filter = edgeBlurRef.current > 0 ? `blur(${edgeBlurRef.current}px)` : "none";
          softenedMaskContext.drawImage(mask, 0, 0);
          softenedMaskContext.filter = "none";

          layerContext.clearRect(0, 0, width, height);
          layerContext.globalCompositeOperation = "source-over";
          layerContext.drawImage(source, 0, 0);
          layerContext.globalCompositeOperation = "destination-in";
          layerContext.drawImage(softenedMask, 0, 0);
          layerContext.globalCompositeOperation = "source-over";
          const layerPixels = layerContext.getImageData(0, 0, width, height);
          decontaminateMatteEdges(layerPixels, originalPixels);
          layerContext.putImageData(layerPixels, 0, 0);

          outputContext.clearRect(0, 0, width, height);
          outputContext.fillStyle = BACKGROUNDS[backgroundRef.current].hex;
          outputContext.fillRect(0, 0, width, height);
          outputContext.drawImage(layer, 0, 0);
        };

        renderPreviewRef.current();
        setReady(true);
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "照片编辑器无法打开");
      }
    })();

    return () => {
      cancelled = true;
      URL.revokeObjectURL(maskUrl);
    };
  }, [sourceUrl, cutoutBlob, editedMaskBlob, crop, width, height]);

  useEffect(() => {
    backgroundRef.current = background;
    renderPreviewRef.current();
  }, [background]);

  useEffect(() => {
    edgeBlurRef.current = edgeBlur;
    renderPreviewRef.current();
  }, [edgeBlur]);

  useEffect(() => {
    const canvas = outputCanvasRef.current;
    const wrap = paintCanvasWrapRef.current;
    const cursor = brushCursorRef.current;
    if (!canvas || !wrap || !cursor || !lastPointerRef.current) return;
    const diameter = brushSize * canvas.getBoundingClientRect().width / canvas.width;
    cursor.style.width = `${diameter}px`;
    cursor.style.height = `${diameter}px`;
  }, [brushSize]);

  function pointOnCanvas(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function updateBrushCursor(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const wrap = paintCanvasWrapRef.current;
    const cursor = brushCursorRef.current;
    if (!wrap || !cursor) return;
    const rect = canvas.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    lastPointerRef.current = { x: event.clientX, y: event.clientY };
    const diameter = brushSize * rect.width / canvas.width;
    cursor.style.width = `${diameter}px`;
    cursor.style.height = `${diameter}px`;
    cursor.style.left = `${event.clientX - wrapRect.left}px`;
    cursor.style.top = `${event.clientY - wrapRect.top}px`;
    cursor.style.display = "block";
  }

  function hideBrushCursor() {
    if (!drawingRef.current && brushCursorRef.current) brushCursorRef.current.style.display = "none";
  }

  function startStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!ready) return;
    updateBrushCursor(event);
    const maskCanvas = maskCanvasRef.current;
    const context = maskCanvas?.getContext("2d");
    if (!maskCanvas || !context) return;
    const snapshot = context.getImageData(0, 0, width, height);
    historyRef.current = [...historyRef.current.slice(-11), snapshot];
    setUndoCount(historyRef.current.length);
    drawingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointOnCanvas(event);
    previousPointRef.current = point;
    context.save();
    setSoftBrush(context, mode, brushSize);
    context.beginPath();
    context.arc(point.x, point.y, (brushSize * 0.55) / 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    renderPreviewRef.current();
  }

  function continueStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    updateBrushCursor(event);
    if (!drawingRef.current || !previousPointRef.current) return;
    const context = maskCanvasRef.current?.getContext("2d");
    if (!context) return;
    const point = pointOnCanvas(event);
    context.save();
    setSoftBrush(context, mode, brushSize);
    context.beginPath();
    context.moveTo(previousPointRef.current.x, previousPointRef.current.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    context.restore();
    previousPointRef.current = point;
    renderPreviewRef.current();
  }

  function endStroke() {
    drawingRef.current = false;
    previousPointRef.current = null;
  }

  function undoStroke() {
    const snapshot = historyRef.current.pop();
    const context = maskCanvasRef.current?.getContext("2d");
    if (!snapshot || !context) return;
    context.putImageData(snapshot, 0, 0);
    setUndoCount(historyRef.current.length);
    renderPreviewRef.current();
  }

  async function applyEdits() {
    const output = outputCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!output || !mask) return;
    setSaving(true);
    setError("");
    try {
      const maxBytes = (maxKb ?? 300) * 1024;
      let blob: Blob | null = null;
      let quality = 0.94;
      for (const candidate of [0.94, 0.9, 0.86, 0.82, 0.76, 0.7, 0.64, 0.58, 0.52, 0.46, 0.4]) {
        blob = await canvasToBlob(output, candidate);
        quality = candidate;
        if (blob && blob.size <= maxBytes) break;
      }
      const editedMask = await canvasToPng(mask);
      if (!blob || !editedMask) throw new Error("照片保存失败，请重试");
      onApply({ blob, quality, editedMaskBlob: editedMask, background, edgeBlur });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "照片保存失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="edge-editor-overlay">
    <section className="edge-editor" role="dialog" aria-modal="true" aria-labelledby="edge-editor-title" aria-describedby="edge-editor-instructions">
      <div className="edge-editor-heading">
        <div>
          <p className="section-kicker">本机修边 · 不上传照片</p>
          <h3 id="edge-editor-title">轻轻涂抹边缘，修掉白边或补回头发</h3>
        </div>
        <button className="text-link-button" type="button" onClick={onCancel}>关闭</button>
      </div>

      <div className="edge-editor-tools">
        <div className="edge-brush-modes" role="group" aria-label="修边工具">
          <button type="button" className={mode === "erase" ? "active" : ""} aria-pressed={mode === "erase"} onClick={() => setMode("erase")}>擦掉边缘</button>
          <button type="button" className={mode === "restore" ? "active" : ""} aria-pressed={mode === "restore"} onClick={() => setMode("restore")}>恢复头发</button>
        </div>
        <label className="edge-brush-size">笔刷大小 <input type="range" min="6" max="36" value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} /> <span>{brushSize}px</span></label>
        <label className="edge-softness">边缘柔化 <input type="range" min="0" max="4" step="0.2" value={edgeBlur} onChange={(event) => setEdgeBlur(Number(event.target.value))} /> <span>{edgeBlur === 0 ? "关闭" : `${edgeBlur.toFixed(1)}px`}</span></label>
        <button className="edge-undo" type="button" disabled={!undoCount} onClick={undoStroke}>撤销</button>
      </div>

      <div className="edge-backgrounds" role="group" aria-label="预览底色">
        <span>预览底色</span>
        {(["white", "blue", "red"] as const).map((color) => (
          <button key={color} type="button" className={background === color ? "selected" : ""} aria-pressed={background === color} onClick={() => setBackground(color)}>
            <i style={{ backgroundColor: BACKGROUNDS[color].hex }} />{BACKGROUNDS[color].label}
          </button>
        ))}
      </div>

      {error && <p className="studio-error" role="alert">{error}</p>}
      {!ready && !error && <p className="field-hint" role="status">正在准备本地预览…</p>}
      <div className="edge-comparison" aria-busy={!ready}>
        <div className="edge-preview-card">
          <div className="edge-preview-label"><strong>原照片</strong><span>裁切范围</span></div>
          <canvas ref={sourceCanvasRef} aria-label="原照片裁切预览" />
        </div>
        <div className="edge-preview-card">
          <div className="edge-preview-label"><strong>效果预览</strong><span>在这张图上涂抹修边</span></div>
          <div className="edge-canvas-wrap" ref={paintCanvasWrapRef}>
          <canvas
            ref={outputCanvasRef}
            className="edge-paint-canvas"
            aria-label="修边画布"
            onPointerEnter={updateBrushCursor}
            onPointerDown={startStroke}
            onPointerMove={continueStroke}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onLostPointerCapture={endStroke}
            onPointerLeave={hideBrushCursor}
          />
            <div className={`edge-brush-cursor ${mode}`} ref={brushCursorRef} aria-hidden="true" />
          </div>
        </div>
      </div>
      <p className="edge-editor-hint" id="edge-editor-instructions">蒙版边缘会按所选高斯半径实时柔化。擦除会去掉涂到的部分，恢复会补回原照片；圆圈显示笔刷范围。</p>
      <div className="edge-editor-actions">
        <button className="button secondary" type="button" onClick={onCancel}>取消</button>
        <button className="button primary" type="button" disabled={!ready || saving} onClick={applyEdits}>{saving ? "正在保存…" : "应用修边"}</button>
      </div>
      <canvas ref={maskCanvasRef} className="file-input-hidden" aria-hidden="true" />
      <canvas ref={softenedMaskCanvasRef} className="file-input-hidden" aria-hidden="true" />
      <canvas ref={layerCanvasRef} className="file-input-hidden" aria-hidden="true" />
    </section>
    </div>
  );
}
