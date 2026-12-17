"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

interface Props {
  image: string;
  aspect: number;
  initialArea?: Area | null;
  onComplete: (area: Area) => void;
}

export default function PhotoCropper({ image, aspect, initialArea, onComplete }: Props) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  return (
    <div className="cropper-shell">
      <div className="cropper-stage">
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          aspect={aspect}
          cropShape="rect"
          showGrid
          objectFit="contain"
          initialCroppedAreaPercentages={initialArea ?? undefined}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => onComplete(pixels)}
        />
      </div>
      <div className="crop-nudge" role="group" aria-label="微调照片位置">
        <span>位置微调</span>
        <button type="button" aria-label="照片向上移动" onClick={() => setCrop((value) => ({ ...value, y: value.y + 8 }))}>↑</button>
        <button type="button" aria-label="照片向左移动" onClick={() => setCrop((value) => ({ ...value, x: value.x + 8 }))}>←</button>
        <button type="button" aria-label="照片向下移动" onClick={() => setCrop((value) => ({ ...value, y: value.y - 8 }))}>↓</button>
        <button type="button" aria-label="照片向右移动" onClick={() => setCrop((value) => ({ ...value, x: value.x - 8 }))}>→</button>
      </div>
      <label className="zoom-control">
        <span>缩放</span>
        <input
          aria-label="缩放照片"
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(event) => setZoom(Number(event.target.value))}
        />
      </label>
      <p className="field-hint">拖动照片让头顶留出一点空间；可双指或滑杆缩放。</p>
    </div>
  );
}
