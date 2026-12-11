"use client";

import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import "./article-image.css";
import { CropMarks } from "@/components/ui/crop-marks";

interface ArticleImageProps {
  src: string;
  alt: string;
  title?: string;
}

export function ImageLightbox({
  src,
  alt,
  title,
  canvas = false,
  onClose,
}: ArticleImageProps & { canvas?: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const closingFromCleanupRef = useRef(false);
  const [zoomed, setZoomed] = useState(false);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    closingFromCleanupRef.current = false;
    if (!dialog.open) {
      dialog.showModal();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        closingFromCleanupRef.current = true;
        dialog.close();
      }
    };
  }, []);

  const toggleZoom = () => {
    if (!naturalWidth && imgRef.current?.naturalWidth) {
      setNaturalWidth(imgRef.current.naturalWidth);
    }
    setZoomed((prev) => !prev);
  };

  const requestClose = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  const handleDialogClose = () => {
    if (closingFromCleanupRef.current || dialogRef.current?.open) {
      closingFromCleanupRef.current = false;
      return;
    }
    onClose();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      requestClose();
    }
  };

  const zoomedWidth = naturalWidth ? Math.round(naturalWidth * 1.4) : 1440;

  return (
    <dialog
      ref={dialogRef}
      className="article-lightbox"
      aria-label={alt ? `图片预览：${alt}` : "图片预览"}
      onClick={handleBackdropClick}
      onClose={handleDialogClose}
    >
      <div className="article-lightbox__plate">
        <CropMarks />

        <div className="article-lightbox__bar">
          <span className="article-lightbox__caption">{alt || "图片预览"}</span>
          <div className="article-lightbox__actions">
            <button
              type="button"
              className="article-lightbox__btn"
              onClick={toggleZoom}
              aria-pressed={zoomed}
              aria-label={zoomed ? "适应窗口大小" : "进一步放大图片"}
            >
              {zoomed ? (
                <ZoomOut size={13} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <ZoomIn size={13} strokeWidth={1.5} aria-hidden="true" />
              )}
              <span className="article-lightbox__btn-text--hide-sm">{zoomed ? "适应窗口" : "放大"}</span>
            </button>

            <button
              type="button"
              className="article-lightbox__btn"
              onClick={requestClose}
              aria-label="关闭图片预览"
            >
              <X size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>关闭</span>
            </button>
          </div>
        </div>

        <div
          className={[
            "article-lightbox__stage",
            zoomed && "article-lightbox__stage--zoomed",
            canvas && "article-lightbox__stage--canvas",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            title={title}
            onClick={toggleZoom}
            onLoad={(event) => setNaturalWidth(event.currentTarget.naturalWidth || null)}
            style={zoomed ? { width: `${zoomedWidth}px` } : undefined}
            className={zoomed ? "article-lightbox__img article-lightbox__img--zoomed" : "article-lightbox__img"}
          />
        </div>
      </div>
    </dialog>
  );
}

export function ArticleFigure({ src, alt, title }: ArticleImageProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleClose = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <figure className="article-figure">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="article-figure__frame article-figure__trigger"
        aria-haspopup="dialog"
        aria-label={alt ? `放大预览：${alt}` : "放大预览图片"}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} title={title} loading="lazy" className="article-figure__img" />
        <span className="article-figure__zoom-hint" aria-hidden="true">
          <Maximize2 size={12} strokeWidth={1.5} />
          <span>点击放大</span>
        </span>
      </button>
      {alt && <figcaption className="article-figure__caption">{alt}</figcaption>}
      {open && <ImageLightbox src={src} alt={alt} title={title} onClose={handleClose} />}
    </figure>
  );
}

export function ZoomableImage({ src, alt, title }: ArticleImageProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleClose = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="article-inline-trigger"
        aria-haspopup="dialog"
        aria-label={alt ? `放大预览：${alt}` : "放大预览图片"}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} title={title} loading="lazy" className="article-figure__img" />
      </button>
      {open && <ImageLightbox src={src} alt={alt} title={title} onClose={handleClose} />}
    </>
  );
}
