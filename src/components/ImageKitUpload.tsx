"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { auth } from "@/lib/firebase";

type ImageKitUploadProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: "profile" | "portfolio";
  className?: string;
};

export default function ImageKitUpload({
  label,
  value,
  onChange,
  folder = "profile",
  className = "",
}: ImageKitUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn tệp ảnh.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Ảnh phải có dung lượng tối đa 10 MB.");
      return;
    }

    const firebaseUser = auth?.currentUser;
    if (!firebaseUser) {
      setError("Vui lòng đăng nhập bằng tài khoản Firebase để tải ảnh lên.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("folder", folder);
      const token = await firebaseUser.getIdToken();
      const response = await fetch("/api/imagekit-upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = (await response.json()) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !result.url) {
        throw new Error(result.error ?? "Không thể tải ảnh lên.");
      }
      onChange(result.url);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Không thể tải ảnh lên.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={`form-field ${className}`.trim()}>
      <label>{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        hidden
        onChange={(event) => upload(event.target.files?.[0])}
      />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          className="button button-secondary button-small"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <ImagePlus size={15} />
          )}
          {uploading
            ? "Đang tải ảnh..."
            : value
              ? "Đổi ảnh"
              : "Chọn ảnh để tải lên"}
        </button>
        {value && (
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => {
              onChange("");
              setError("");
            }}
            disabled={uploading}
          >
            <Trash2 size={14} /> Xóa ảnh
          </button>
        )}
      </div>
      {value && (
        <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
          <img
            src={value}
            alt={`Xem trước ${label.toLowerCase()}`}
            style={{
              width: "100%",
              maxWidth: 240,
              maxHeight: 160,
              objectFit: "cover",
              borderRadius: 10,
            }}
          />
        </div>
      )}
      {error && (
        <span className="auth-error" style={{ display: "block", marginTop: 8 }}>
          {error}
        </span>
      )}
    </div>
  );
}
