"use client";

import { type ReactNode, useRef, useState } from "react";

interface Props {
  accept: string;
  className: string;
  title: string;
  hint: string;
  preview?: string;
  onSelect: (file: File) => void;
  children?: ReactNode;
}

export default function ImageDropzone({ accept, className, title, hint, preview, onSelect, children }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  function openPicker() {
    inputRef.current?.click();
  }

  function select(file?: File) {
    if (file) onSelect(file);
    if (inputRef.current) inputRef.current.value = "";
  }
  return (
    <div
      className={`upload-box ${className} ${dragging ? "dragging" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${title}，点击或按回车选择图片，也可以拖入图片`}
      onClick={openPicker}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPicker();
        }
      }}
      onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={(event) => { event.preventDefault(); setDragging(false); select(event.dataTransfer.files[0]); }}
    >
      <input
        ref={inputRef}
        className="file-input-hidden"
        type="file"
        accept={accept}
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => select(event.target.files?.[0])}
      />
      {preview ? <img src={preview} alt={`${title}预览`} /> : <>
        {children}
        <strong>{dragging ? "松开鼠标，添加图片" : title}</strong>
        <span>{hint}</span>
      </>}
      <span className="upload-select">{preview ? "点击更换图片" : "点击选择图片"}</span>
      {!preview && <small className="drop-hint">也可以把图片拖到这里</small>}
    </div>
  );
}
