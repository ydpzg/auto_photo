"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

interface Props {
  image: string;
  aspect: number;
  onComplete: (area: Area) => void;
}

export default function PhotoCropper({ image, aspect, onComplete }: Props) {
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
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => onComplete(pixels)}
        />
      </div>
      <label className="zoom-control">
        <span>缩放</span>
        <input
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
