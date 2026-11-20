"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlignLeft,
  Bold,
  ImagePlus,
  Italic,
  LoaderCircle,
  Newspaper,
  Plus,
  Save,
  Underline,
} from "lucide-react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { isAdminEmail } from "@/lib/roles";
import { hasUncaptionedImages, sanitizeNewsHtml } from "@/lib/news-html";
import { useAuth } from "@/context/AuthContext";
import type { NewsArticle } from "@/lib/news-public";

type AdminArticle = NewsArticle & { coverCaption: string };
type ArticleStatus = "DRAFT" | "PUBLISHED";

const emptyArticle = {
  title: "",
  slug: "",
  excerpt: "",
  coverImage: "",
  coverCaption: "",
  bodyHtml: "",
  status: "DRAFT" as ArticleStatus,
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatDate(value: string | null) {
  if (!value) return "Chưa xuất bản";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export default function AdminNewsManager() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [articleId, setArticleId] = useState("");
  const [publishedAt, setPublishedAt] = useState<Timestamp | null>(null);
  const [form, setForm] = useState(emptyArticle);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageCaption, setImageCaption] = useState("");
  const [loadingArticles, setLoadingArticles] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadArticles = useCallback(async () => {
    if (!db) return;
    const snapshot = await getDocs(
      query(collection(db, "news"), orderBy("updatedAt", "desc")),
    );
    setArticles(
      snapshot.docs.map((item) => {
        const data = item.data();
        const timestamp = (value: unknown) =>
          value instanceof Timestamp ? value.toDate().toISOString() : null;
        return {
          id: item.id,
          title: typeof data.title === "string" ? data.title : "",
          slug: typeof data.slug === "string" ? data.slug : "",
          excerpt: typeof data.excerpt === "string" ? data.excerpt : "",
          coverImage:
            typeof data.coverImage === "string" ? data.coverImage : "",
          coverCaption:
            typeof data.coverCaption === "string" ? data.coverCaption : "",
          bodyHtml: typeof data.bodyHtml === "string" ? data.bodyHtml : "",
          status: data.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          authorName:
            typeof data.authorName === "string" ? data.authorName : "Klicky",
          publishedAt: timestamp(data.publishedAt),
          updatedAt: timestamp(data.updatedAt),
        };
      }),
    );
    setLoadingArticles(false);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login?redirect=%2Fadmin%2Fnews");
      return;
    }
    if (!isAdminEmail(user.email)) {
      router.replace("/dashboard");
      return;
    }
    loadArticles().catch((loadError: unknown) => {
      console.error("[Klicky News] Không thể tải bài viết:", loadError);
      setError("Không thể tải danh sách bài viết.");
      setLoadingArticles(false);
    });
  }, [loading, user, router, loadArticles]);

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = form.bodyHtml;
  }, [articleId]);

  function updateForm<K extends keyof typeof emptyArticle>(
    key: K,
    value: (typeof emptyArticle)[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startNewArticle() {
    setArticleId("");
    setPublishedAt(null);
    setForm(emptyArticle);
    setImageFile(null);
    setImageCaption("");
    setError("");
    setNotice("");
    if (editorRef.current) editorRef.current.innerHTML = "";
  }

  function editArticle(article: AdminArticle) {
    setArticleId(article.id);
    setPublishedAt(
      article.publishedAt
        ? Timestamp.fromDate(new Date(article.publishedAt))
        : null,
    );
    setForm({
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      coverImage: article.coverImage,
      coverCaption: article.coverCaption,
      bodyHtml: article.bodyHtml,
      status: article.status,
    });
    if (editorRef.current) editorRef.current.innerHTML = article.bodyHtml;
    setImageFile(null);
    setImageCaption("");
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function runEditorCommand(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setForm((current) => ({
        ...current,
        bodyHtml: editorRef.current?.innerHTML ?? "",
      }));
    }
  }

  function chooseEditorImage(event: MouseEvent) {
    event.preventDefault();
    const selection = window.getSelection();
    if (
      selection?.rangeCount &&
      editorRef.current?.contains(selection.anchorNode)
    ) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    }
    imageInputRef.current?.click();
  }

  async function uploadImage(file: File): Promise<string> {
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
      throw new Error("Chọn ảnh hợp lệ, dung lượng tối đa 10 MB.");
    }
    const firebaseUser = auth?.currentUser;
    if (!firebaseUser) throw new Error("Phiên đăng nhập đã hết hạn.");
    const data = new FormData();
    data.set("file", file);
    data.set("folder", "news");
    const response = await fetch("/api/imagekit-upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${await firebaseUser.getIdToken()}` },
      body: data,
    });
    const result = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !result.url)
      throw new Error(result.error ?? "Tải ảnh thất bại.");
    return result.url;
  }

  async function insertImage() {
    if (!imageFile || !imageCaption.trim() || !editorRef.current) {
      setError("Chọn ảnh và nhập caption trước khi chèn.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const imageUrl = await uploadImage(imageFile);
      editorRef.current.focus();
      if (savedRangeRef.current) {
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(savedRangeRef.current);
      }
      document.execCommand(
        "insertHTML",
        false,
        `<figure><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(imageCaption.trim())}"><figcaption>${escapeHtml(imageCaption.trim())}</figcaption></figure><p><br></p>`,
      );
      setForm((current) => ({
        ...current,
        bodyHtml: editorRef.current?.innerHTML ?? "",
      }));
      setImageFile(null);
      setImageCaption("");
      if (imageInputRef.current) imageInputRef.current.value = "";
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Tải ảnh thất bại.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function saveArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const safeBody = sanitizeNewsHtml(
      editorRef.current?.innerHTML ?? form.bodyHtml,
    );
    if (!form.title.trim() || !form.excerpt.trim() || !form.slug.trim()) {
      setError("Vui lòng nhập tiêu đề, đường dẫn và mô tả ngắn.");
      return;
    }
    if (
      !safeBody.replace(/<[^>]*>/g, "").trim() &&
      !safeBody.includes("<img")
    ) {
      setError("Bài viết cần có nội dung.");
      return;
    }
    if (hasUncaptionedImages(safeBody)) {
      setError("Mỗi ảnh trong nội dung cần có caption.");
      return;
    }
    if (form.coverImage.trim() && !form.coverCaption.trim()) {
      setError("Ảnh bìa cần có caption.");
      return;
    }
    if (
      form.coverImage.trim() &&
      !/^https:\/\//i.test(form.coverImage.trim())
    ) {
      setError("Đường dẫn ảnh bìa phải bắt đầu bằng https://.");
      return;
    }
    if (!db || !user) {
      setError("Không thể kết nối cơ sở dữ liệu.");
      return;
    }

    setSaving(true);
    try {
      const data = {
        title: form.title.trim(),
        slug: slugify(form.slug),
        excerpt: form.excerpt.trim(),
        coverImage: form.coverImage.trim(),
        coverCaption: form.coverCaption.trim(),
        bodyHtml: safeBody,
        status: form.status,
        authorName: user.fullName,
        updatedAt: serverTimestamp(),
        ...(form.status === "PUBLISHED"
          ? { publishedAt: publishedAt ?? serverTimestamp() }
          : {}),
      };
      if (
        articles.some(
          (article) => article.slug === data.slug && article.id !== articleId,
        )
      ) {
        setError("Đường dẫn này đã được dùng cho bài viết khác.");
        setSaving(false);
        return;
      }
      const target = articleId
        ? doc(db, "news", articleId)
        : doc(collection(db, "news"));
      await setDoc(target, data, { merge: Boolean(articleId) });
      setArticleId(target.id);
      if (form.status === "PUBLISHED" && !publishedAt)
        setPublishedAt(Timestamp.now());
      setForm((current) => ({
        ...current,
        slug: data.slug,
        bodyHtml: safeBody,
      }));
      setNotice(
        form.status === "PUBLISHED"
          ? "Bài viết đã xuất bản."
          : "Đã lưu bản nháp.",
      );
      await loadArticles();
    } catch (saveError) {
      console.error("[Klicky News] Không thể lưu bài viết:", saveError);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Không thể lưu bài viết.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user || !isAdminEmail(user.email)) {
    return (
      <div className="container" style={{ padding: "100px 0" }}>
        Đang kiểm tra quyền quản trị…
      </div>
    );
  }

  return (
    <div className="container admin-news-page">
      <header className="admin-news-header">
        <div>
          <span className="eyebrow">ADMIN · KLICКY JOURNAL</span>
          <h1>Quản lý tin tức</h1>
          <p>Tạo, chỉnh sửa và xuất bản bài viết.</p>
        </div>
        <button
          className="button button-primary"
          type="button"
          onClick={startNewArticle}
        >
          <Plus size={16} /> Bài viết mới
        </button>
      </header>

      <div className="admin-news-layout">
        <aside className="admin-news-list">
          <h2>
            <Newspaper size={17} /> Bài viết ({articles.length})
          </h2>
          {loadingArticles ? (
            <p className="muted">Đang tải…</p>
          ) : articles.length ? (
            articles.map((article) => (
              <button
                className={`admin-news-list-item ${article.id === articleId ? "active" : ""}`}
                key={article.id}
                type="button"
                onClick={() => editArticle(article)}
              >
                <strong>{article.title || "Chưa có tiêu đề"}</strong>
                <span>
                  {article.status === "PUBLISHED" ? "Đã xuất bản" : "Bản nháp"}{" "}
                  · {formatDate(article.updatedAt)}
                </span>
              </button>
            ))
          ) : (
            <p className="muted">Chưa có bài viết nào.</p>
          )}
        </aside>

        <form className="admin-news-editor" onSubmit={saveArticle}>
          <div className="admin-news-form-top">
            <span>{articleId ? "Chỉnh sửa bài viết" : "Bài viết mới"}</span>
            <select
              aria-label="Trạng thái bài viết"
              value={form.status}
              onChange={(event) =>
                updateForm("status", event.target.value as ArticleStatus)
              }
            >
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Xuất bản</option>
            </select>
          </div>
          <label className="news-editor-field">
            <span>Tiêu đề</span>
            <input
              value={form.title}
              onChange={(event) => {
                const title = event.target.value;
                setForm((current) => ({
                  ...current,
                  title,
                  slug: articleId ? current.slug : slugify(title),
                }));
              }}
              maxLength={140}
              required
              placeholder="Tiêu đề bài viết"
            />
          </label>
          <label className="news-editor-field">
            <span>Đường dẫn (slug)</span>
            <input
              value={form.slug}
              onChange={(event) =>
                updateForm("slug", slugify(event.target.value))
              }
              maxLength={160}
              required
            />
          </label>
          <label className="news-editor-field">
            <span>Mô tả ngắn cho SEO và trang danh sách</span>
            <textarea
              value={form.excerpt}
              onChange={(event) => updateForm("excerpt", event.target.value)}
              rows={3}
              maxLength={240}
              required
            />
            <small>{form.excerpt.length}/240 ký tự</small>
          </label>
          <label className="news-editor-field">
            <span>Ảnh bìa URL (không bắt buộc)</span>
            <input
              type="url"
              value={form.coverImage}
              onChange={(event) => updateForm("coverImage", event.target.value)}
              placeholder="https://…"
            />
          </label>
          {form.coverImage && (
            <label className="news-editor-field">
              <span>Caption ảnh bìa (bắt buộc)</span>
              <input
                value={form.coverCaption}
                onChange={(event) =>
                  updateForm("coverCaption", event.target.value)
                }
                required
              />
            </label>
          )}

          <div className="news-editor-field">
            <span>Nội dung bài viết</span>
            <div
              className="news-toolbar"
              role="toolbar"
              aria-label="Định dạng bài viết"
            >
              <button
                type="button"
                title="Đậm"
                aria-label="Đậm"
                onMouseDown={(event: MouseEvent) => event.preventDefault()}
                onClick={() => runEditorCommand("bold")}
              >
                <Bold size={16} />
              </button>
              <button
                type="button"
                title="Nghiêng"
                aria-label="Nghiêng"
                onMouseDown={(event: MouseEvent) => event.preventDefault()}
                onClick={() => runEditorCommand("italic")}
              >
                <Italic size={16} />
              </button>
              <button
                type="button"
                title="Gạch chân"
                aria-label="Gạch chân"
                onMouseDown={(event: MouseEvent) => event.preventDefault()}
                onClick={() => runEditorCommand("underline")}
              >
                <Underline size={16} />
              </button>
              <span />
              {(["P", "H1", "H2", "H3"] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="news-heading-tool"
                  title={tag === "P" ? "Đoạn văn" : tag}
                  onMouseDown={(event: MouseEvent) => event.preventDefault()}
                  onClick={() =>
                    runEditorCommand("formatBlock", tag.toLowerCase())
                  }
                >
                  {tag === "P" ? <AlignLeft size={15} /> : tag}
                </button>
              ))}
              <span />
              <button
                type="button"
                title="Thêm ảnh có caption"
                aria-label="Thêm ảnh có caption"
                onMouseDown={chooseEditorImage}
              >
                <ImagePlus size={16} />
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                hidden
                onChange={(event) =>
                  setImageFile(event.target.files?.[0] ?? null)
                }
              />
            </div>
            {imageFile && (
              <div className="news-image-insert-panel">
                <span>{imageFile.name}</span>
                <input
                  value={imageCaption}
                  onChange={(event) => setImageCaption(event.target.value)}
                  placeholder="Caption cho ảnh (bắt buộc)"
                  aria-label="Caption ảnh"
                />
                <button
                  className="button button-secondary button-small"
                  type="button"
                  onClick={insertImage}
                  disabled={uploading || !imageCaption.trim()}
                >
                  {uploading ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <ImagePlus size={14} />
                  )}
                  {uploading ? "Đang tải…" : "Chèn ảnh"}
                </button>
              </div>
            )}
            <div
              ref={editorRef}
              className="news-rich-editor"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-label="Nội dung bài viết"
              aria-multiline="true"
              data-placeholder="Bắt đầu viết nội dung…"
              onInput={() =>
                setForm((current) => ({
                  ...current,
                  bodyHtml: editorRef.current?.innerHTML ?? "",
                }))
              }
            />
            <small>
              Chọn đoạn văn bản rồi dùng thanh công cụ để định dạng. Mọi ảnh
              trong bài cần có caption.
            </small>
          </div>

          {error && (
            <p className="news-admin-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="news-admin-notice" role="status">
              {notice}
            </p>
          )}
          <div className="news-editor-actions">
            {articleId && form.status === "PUBLISHED" && (
              <a
                className="button button-secondary"
                href={`/news/${form.slug}`}
                target="_blank"
                rel="noreferrer"
              >
                Xem bài viết
              </a>
            )}
            <button
              className="button button-primary"
              type="submit"
              disabled={saving || uploading}
            >
              {saving ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              {saving
                ? "Đang lưu…"
                : form.status === "PUBLISHED"
                  ? "Xuất bản bài viết"
                  : "Lưu bản nháp"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
