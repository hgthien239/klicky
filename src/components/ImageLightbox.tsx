"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, LoaderCircle, X } from "lucide-react";

type ImageLightboxProps = {
  src: string;
  alt: string;
  className: string;
  children: ReactNode;
};

export default function ImageLightbox({
  src,
  alt,
  className,
  children,
}: ImageLightboxProps) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) setOpen(false);
  }

  async function handleDownload(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      const cleanUrl = src.split("?")[0];
      const filename = cleanUrl.split("/").pop() || "image";
      link.download = filename.includes(".") ? filename : `${filename}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      const link = document.createElement("a");
      link.href = src;
      link.download = "";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-label="Mở ảnh"
      >
        {children}
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="image-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={alt || "Ảnh"}
            onClick={closeOnBackdrop}
          >
            <div className="image-lightbox-actions">
              <button
                type="button"
                className="image-lightbox-btn"
                onClick={handleDownload}
                aria-label="Tải ảnh xuống"
                title="Tải ảnh xuống"
                disabled={downloading}
              >
                {downloading ? (
                  <LoaderCircle size={20} className="animate-spin" />
                ) : (
                  <Download size={20} />
                )}
              </button>
              <button
                type="button"
                className="image-lightbox-btn image-lightbox-close"
                onClick={() => setOpen(false)}
                aria-label="Đóng ảnh"
                title="Đóng ảnh"
                autoFocus
              >
                <X size={22} />
              </button>
            </div>
            <img
              className="image-lightbox-image"
              src={src}
              alt={alt}
              onClick={(event) => event.stopPropagation()}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
