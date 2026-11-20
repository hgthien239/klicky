"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ImagePlus,
  LoaderCircle,
  MessageSquareText,
  Send,
  Star,
  UserRound,
  X,
} from "lucide-react";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  type Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import ImageLightbox from "@/components/ImageLightbox";
import { useLoadingProgress } from "@/context/LoadingProgressContext";

const MAX_REVIEW_IMAGES = 5;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

type Review = {
  id: string;
  artistId: string;
  clientId: string;
  reviewerName: string;
  reviewerAvatarUrl?: string | null;
  rating: number;
  text: string;
  imageUrls: string[];
  createdAt?: Timestamp | null;
};

type ReviewPhoto = { file: File; previewUrl: string };

function formatReviewDate(value?: Timestamp | null) {
  if (!value) return "Vừa xong";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value.toDate());
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" aria-label={`${rating} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={14}
          fill={index < rating ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

export default function ArtistReviews({
  artistId,
  onStatsChange,
}: {
  artistId: string;
  onStatsChange?: (stats: {
    averageRating: number;
    reviewCount: number;
  }) => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<ReviewPhoto[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  useLoadingProgress(loading);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<ReviewPhoto[]>([]);
  photosRef.current = photos;

  useEffect(
    () => () => {
      photosRef.current.forEach((photo) =>
        URL.revokeObjectURL(photo.previewUrl),
      );
    },
    [],
  );

  useEffect(() => {
    if (!db) {
      setLoading(false);
      setLoadError("Chưa kết nối được với hệ thống đánh giá.");
      return;
    }

    setLoading(true);
    const reviewsQuery = query(
      collection(db, "reviews"),
      where("artistId", "==", artistId),
    );
    return onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const next = snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }) as Review)
          .sort(
            (a, b) =>
              (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
          );
        setReviews(next);
        onStatsChange?.({
          averageRating: next.length
            ? next.reduce((sum, review) => sum + review.rating, 0) / next.length
            : 0,
          reviewCount: next.length,
        });
        setLoadError("");
        setLoading(false);
      },
      (error) => {
        console.error("[Klicky Reviews] Không thể tải đánh giá:", error);
        setLoadError("Không thể tải đánh giá. Vui lòng thử lại sau.");
        setLoading(false);
      },
    );
  }, [artistId]);

  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;

  function selectPhotos(files: FileList | null) {
    if (!files) return;
    setFormError("");
    const available = MAX_REVIEW_IMAGES - photos.length;
    if (files.length > available) {
      setFormError(`Bạn chỉ có thể đính kèm tối đa ${MAX_REVIEW_IMAGES} ảnh.`);
    }
    const selected = Array.from(files).slice(0, available);
    const validPhotos: ReviewPhoto[] = [];
    for (const file of selected) {
      if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
        setFormError("Chỉ hỗ trợ ảnh JPG, PNG, WEBP, AVIF hoặc GIF.");
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setFormError(`Ảnh “${file.name}” vượt quá dung lượng 10 MB.`);
        continue;
      }
      validPhotos.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    setPhotos((current) =>
      [...current, ...validPhotos].slice(0, MAX_REVIEW_IMAGES),
    );
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const removed = current[index];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return current.filter((_, photoIndex) => photoIndex !== index);
    });
  }

  async function uploadPhoto(file: File): Promise<string> {
    const firebaseUser = auth?.currentUser;
    if (!firebaseUser)
      throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    const formData = new FormData();
    formData.set("file", file);
    formData.set("folder", "reviews");
    const token = await firebaseUser.getIdToken();
    const response = await fetch("/api/imagekit-upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const result = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !result.url) {
      throw new Error(result.error ?? "Không thể tải ảnh đánh giá lên.");
    }
    return result.url;
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSuccess("");

    if (!user || user.uid.startsWith("demo-") || !auth?.currentUser) {
      router.push(
        `/login?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
      return;
    }
    if (!db) {
      setFormError("Hệ thống đánh giá chưa sẵn sàng. Vui lòng thử lại sau.");
      return;
    }
    if (rating < 1 || rating > 5) {
      setFormError("Vui lòng chọn số sao đánh giá.");
      return;
    }
    const trimmedText = text.trim();
    if (trimmedText.length < 5) {
      setFormError("Đánh giá cần có ít nhất 5 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const imageUrls: string[] = [];
      for (let index = 0; index < photos.length; index += 1) {
        imageUrls.push(await uploadPhoto(photos[index].file));
      }
      setUploadStatus("Đang gửi đánh giá…");
      await addDoc(collection(db, "reviews"), {
        artistId,
        clientId: user.uid,
        reviewerName: user.fullName,
        reviewerAvatarUrl: user.avatarUrl ?? null,
        rating,
        text: trimmedText,
        imageUrls,
        createdAt: serverTimestamp(),
      });
      setText("");
      setRating(0);
      setPhotos((current) => {
        current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
        return [];
      });
      setSuccess("Cảm ơn bạn đã chia sẻ đánh giá!");
    } catch (error) {
      console.error("[Klicky Reviews] Không thể gửi đánh giá:", error);
      setFormError(
        error instanceof Error
          ? error.message
          : "Không thể gửi đánh giá. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
      setUploadStatus("");
    }
  }

  return (
    <section
      className="artist-block artist-reviews"
      aria-labelledby="artist-reviews-heading"
    >
      <div className="reviews-heading">
        <div>
          <h3 id="artist-reviews-heading">Đánh giá từ khách hàng</h3>
        </div>
        <div className="reviews-summary">
          <strong>{averageRating ? averageRating.toFixed(1) : "—"}</strong>
          <RatingStars rating={Math.round(averageRating)} />
          <span>{reviews.length} đánh giá</span>
        </div>
      </div>

      {user && !user.uid.startsWith("demo-") ? (
        <form className="review-form" onSubmit={submitReview}>
          <div className="review-form-title">
            <span className="review-form-avatar">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" />
              ) : (
                <UserRound size={19} />
              )}
            </span>
            <div>
              <strong>Chia sẻ trải nghiệm của bạn</strong>
              <span>{user.fullName}</span>
            </div>
          </div>
          <div
            className="review-rating-picker"
            role="radiogroup"
            aria-label="Chọn số sao"
          >
            <div>
              {Array.from({ length: 5 }, (_, index) => {
                const value = index + 1;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} sao`}
                    className={
                      value <= (hoverRating || rating) ? "selected" : ""
                    }
                    onMouseEnter={() => setHoverRating(value)}
                    onMouseLeave={() => setHoverRating(0)}
                    onFocus={() => setHoverRating(value)}
                    onBlur={() => setHoverRating(0)}
                    onClick={() => setRating(value)}
                    disabled={submitting}
                  >
                    <Star size={24} fill="currentColor" />
                  </button>
                );
              })}
            </div>
          </div>
          <label
            className="review-text-label"
            htmlFor={`review-text-${artistId}`}
          >
            Nội dung đánh giá
          </label>
          <textarea
            id={`review-text-${artistId}`}
            className="review-textarea"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 2000))}
            placeholder="Chia sẻ về nghệ sĩ"
            maxLength={2000}
            rows={4}
            required
            disabled={submitting}
          />
          <div className="review-form-bottom">
            <div className="review-upload-area">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                multiple
                hidden
                onChange={(event) => selectPhotos(event.target.files)}
              />
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting || photos.length >= MAX_REVIEW_IMAGES}
              >
                <ImagePlus size={15} />
                Thêm ảnh ({photos.length}/{MAX_REVIEW_IMAGES})
              </button>
            </div>
            <span className="review-char-count">{text.length}/2000</span>
          </div>
          {photos.length > 0 && (
            <div className="review-photo-previews">
              {photos.map((photo, index) => (
                <div
                  className="review-photo-preview"
                  key={`${photo.file.name}-${photo.previewUrl}`}
                >
                  <img
                    src={photo.previewUrl}
                    alt={`Ảnh đính kèm ${index + 1}`}
                  />
                  <button
                    type="button"
                    aria-label={`Xóa ảnh ${index + 1}`}
                    onClick={() => removePhoto(index)}
                    disabled={submitting}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {formError && (
            <p className="review-form-error" role="alert">
              {formError}
            </p>
          )}
          {success && (
            <p className="review-form-success" role="status">
              {success}
            </p>
          )}
          <div className="review-submit-row">
            {uploadStatus && <span>{uploadStatus}</span>}
            <button
              className="button button-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Send size={15} />
              )}
              {submitting ? "Đang gửi…" : "Gửi đánh giá"}
            </button>
          </div>
        </form>
      ) : (
        <div className="review-login-prompt">
          <MessageSquareText size={19} />
          <span>Đăng nhập để chia sẻ đánh giá của bạn.</span>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() =>
              router.push(
                `/login?redirect=${encodeURIComponent(window.location.pathname)}`,
              )
            }
          >
            Đăng nhập
          </button>
        </div>
      )}

      <div className="review-list" aria-live="polite">
        {loadError && (
          <div className="reviews-state review-form-error">{loadError}</div>
        )}
        {!loading && !loadError && reviews.length === 0 && (
          <div className="reviews-empty">
            <MessageSquareText size={21} />
            <span>
              Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ nhé!
            </span>
          </div>
        )}
        {reviews.map((review) => (
          <article className="review-card" key={review.id}>
            <div className="review-card-avatar">
              {review.reviewerAvatarUrl ? (
                <img src={review.reviewerAvatarUrl} alt="" loading="lazy" />
              ) : (
                <UserRound size={18} />
              )}
            </div>
            <div className="review-card-content">
              <div className="review-card-top">
                <div className="review-card-author">
                  <time>{formatReviewDate(review.createdAt)}</time>
                  <strong>{review.reviewerName || "Khách hàng Klicky"}</strong>
                  <RatingStars rating={review.rating} />
                </div>
              </div>
              <p>{review.text}</p>
              {review.imageUrls?.length > 0 && (
                <div className="review-gallery">
                  {review.imageUrls
                    .slice(0, MAX_REVIEW_IMAGES)
                    .map((url, index) => (
                      <ImageLightbox
                        className="review-gallery-trigger"
                        key={`${url}-${index}`}
                        src={url}
                        alt={`Ảnh từ ${review.reviewerName || "khách hàng"}, ${index + 1}`}
                      >
                        <img
                          src={url}
                          alt={`Ảnh từ ${review.reviewerName || "khách hàng"}, ${index + 1}`}
                          loading="lazy"
                        />
                      </ImageLightbox>
                    ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
