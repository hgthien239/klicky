"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ClipboardEvent,
  type MouseEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlignLeft,
  Bold,
  ImagePlus,
  Italic,
  Link2,
  List,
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
import { useLoadingProgress } from "@/context/LoadingProgressContext";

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
  const [activeModal, setActiveModal] = useState<"articles" | "settings" | null>(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkError, setLinkError] = useState("");
  useLoadingProgress(loading || loadingArticles);

  const loadArticles = useCallback(async () => {
    if (!db) {
      setLoadingArticles(false);
      return;
    }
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

  function openLinkDialog(event: MouseEvent) {
    event.preventDefault();
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0).cloneRange();
      savedRangeRef.current = range;
      setLinkText(range.toString());
    } else {
      savedRangeRef.current = null;
      setLinkText("");
    }
    setLinkUrl("");
    setLinkError("");
    setLinkDialogOpen(true);
  }

  function applyLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUrl = linkUrl.trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      setLinkError("Nhập một đường dẫn URL hợp lệ.");
      return;
    }
    if (!["https:", "http:", "mailto:"].includes(parsedUrl.protocol)) {
      setLinkError("Liên kết chỉ hỗ trợ https, http hoặc email.");
      return;
    }
    if (!editorRef.current) return;
    editorRef.current.focus();
    const selection = window.getSelection();
    const range = savedRangeRef.current;
    if (selection && range && editorRef.current.contains(range.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(range);
      const anchor = document.createElement("a");
      anchor.href = trimmedUrl;
      anchor.textContent = linkText.trim() || range.toString() || trimmedUrl;
      range.deleteContents();
      range.insertNode(anchor);
      range.setStartAfter(anchor);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      document.execCommand("insertHTML", false, `<a href="${escapeHtml(trimmedUrl)}">${escapeHtml(linkText.trim() || trimmedUrl)}</a>`);
    }
    setForm((current) => ({ ...current, bodyHtml: editorRef.current?.innerHTML ?? "" }));
    setError("");
    setLinkError("");
    setLinkDialogOpen(false);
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

  async function pasteImage(event: ClipboardEvent<HTMLDivElement>) {
    const clipboardItems = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"));
    const imageFiles = clipboardItems
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!imageFiles.length) return;

    event.preventDefault();
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setUploading(true);
    setError("");
    try {
      for (const file of imageFiles) {
        const imageUrl = await uploadImage(file);
        editorRef.current?.focus();
        const currentSelection = window.getSelection();
        if (savedRangeRef.current && currentSelection) {
          currentSelection.removeAllRanges();
          currentSelection.addRange(savedRangeRef.current);
        }
        document.execCommand(
          "insertHTML",
          false,
          `<figure><img src="${escapeHtml(imageUrl)}" alt=""><figcaption></figcaption></figure><p><br></p>`,
        );
        const nextSelection = window.getSelection();
        if (nextSelection?.rangeCount) {
          savedRangeRef.current = nextSelection.getRangeAt(0).cloneRange();
        }
      }
      setForm((current) => ({
        ...current,
        bodyHtml: editorRef.current?.innerHTML ?? "",
      }));
    } catch (pasteError) {
      setError(
        pasteError instanceof Error
          ? pasteError.message
          : "Không thể tải ảnh vừa dán lên.",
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
    return null;
  }

  return (
    <div className="admin-news-page">
      <nav className="admin-news-menubar" aria-label="Công cụ bài viết">
        <div className="admin-news-brand"><Newspaper size={19} /><span>Klicky Journal</span></div>
        <div className="admin-news-titlebar">
          <input className="admin-news-title" value={form.title} onChange={(event) => { const title = event.target.value; setForm((current) => ({ ...current, title, slug: articleId ? current.slug : slugify(title) })); }} maxLength={140} required placeholder="Tiêu đề bài viết" aria-label="Tiêu đề bài viết" />
          <span>{articleId ? "Đang chỉnh sửa" : "Bài viết mới"}</span>
        </div>
        <div className="admin-news-menu-actions">
          <button type="button" onClick={() => setActiveModal("articles")}><Newspaper size={15} /> Bài viết</button>
          <button type="button" onClick={() => setActiveModal("settings")}><AlignLeft size={15} /> Cài đặt bài viết</button>
          <span className="admin-news-save-state">{saving ? "Đang lưu…" : notice || (articleId ? "Đã mở bài viết" : "Bản nháp mới")}</span>
          <button className="admin-news-save" type="submit" form="news-article-form" disabled={saving || uploading}><Save size={15} />{form.status === "PUBLISHED" ? "Xuất bản" : "Lưu"}</button>
        </div>
      </nav>
      <form id="news-article-form" className="admin-news-workspace" onSubmit={saveArticle}>
        <div className="news-toolbar" role="toolbar" aria-label="Định dạng bài viết">
          <button type="button" title="Đậm" aria-label="Đậm" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("bold")}><Bold size={16} /></button>
          <button type="button" title="Nghiêng" aria-label="Nghiêng" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("italic")}><Italic size={16} /></button>
          <button type="button" title="Gạch chân" aria-label="Gạch chân" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("underline")}><Underline size={16} /></button>
          <span />
          {(["P", "H1", "H2", "H3"] as const).map((tag) => <button key={tag} type="button" className="news-heading-tool" title={tag === "P" ? "Đoạn văn" : tag} onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", tag.toLowerCase())}>{tag === "P" ? <AlignLeft size={15} /> : tag}</button>)}
          <span />
          <button type="button" title="Danh sách dấu chấm đầu dòng" aria-label="Danh sách dấu chấm đầu dòng" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("insertUnorderedList")}><List size={16} /></button>
          <button type="button" title="Danh sách đánh số" aria-label="Danh sách đánh số" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("insertOrderedList")}>1.</button>
          <button type="button" title="Chèn liên kết" aria-label="Chèn liên kết" onMouseDown={openLinkDialog}><Link2 size={16} /></button>
          <button type="button" title="Hoàn tác" aria-label="Hoàn tác" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("undo")}>↶</button>
          <button type="button" title="Làm lại" aria-label="Làm lại" onMouseDown={(event: MouseEvent) => event.preventDefault()} onClick={() => runEditorCommand("redo")}>↷</button>
          <span />
          <button type="button" title="Thêm ảnh có caption" aria-label="Thêm ảnh có caption" onMouseDown={chooseEditorImage}><ImagePlus size={16} /></button>
          <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(event) => setImageFile(event.target.files?.[0] ?? null)} />
        </div>
        {imageFile && <div className="news-image-insert-panel"><span>{imageFile.name}</span><input value={imageCaption} onChange={(event) => setImageCaption(event.target.value)} placeholder="Caption cho ảnh" aria-label="Caption ảnh" /><button className="button button-secondary button-small" type="button" onClick={insertImage} disabled={uploading || !imageCaption.trim()}>{uploading ? <LoaderCircle size={14} className="animate-spin" /> : <ImagePlus size={14} />}Chèn ảnh</button></div>}
        <div className="admin-news-writing-area">
          <div ref={editorRef} className="news-rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label="Nội dung bài viết" aria-multiline="true" data-placeholder="Bắt đầu viết nội dung…" onPaste={pasteImage} onInput={() => setForm((current) => ({ ...current, bodyHtml: editorRef.current?.innerHTML ?? "" }))} />
        </div>
        {error && <p className="news-admin-error admin-news-feedback" role="alert">{error}</p>}
        {notice && <p className="news-admin-notice admin-news-feedback" role="status">{notice}</p>}
      </form>
      {linkDialogOpen && <div className="admin-news-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLinkDialogOpen(false); }}>
        <form className="admin-news-modal admin-news-settings" role="dialog" aria-modal="true" aria-labelledby="news-link-title" onSubmit={applyLink}>
          <header><h2 id="news-link-title">Chèn liên kết</h2><button type="button" aria-label="Đóng" onClick={() => setLinkDialogOpen(false)}>×</button></header>
          <label className="news-editor-field"><span>Văn bản hiển thị</span><input value={linkText} onChange={(event) => setLinkText(event.target.value)} placeholder="Chọn text trong bài hoặc nhập nội dung" /></label>
          <label className="news-editor-field"><span>Đường dẫn</span><input autoFocus value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.com" required /></label>
          {linkError && <p className="news-admin-error" role="alert">{linkError}</p>}
          <button className="button button-primary" type="submit"><Link2 size={15} /> Chèn liên kết</button>
        </form>
      </div>}
      {activeModal && <div className="admin-news-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveModal(null); }}>
        <section className="admin-news-modal" role="dialog" aria-modal="true" aria-labelledby="admin-news-modal-title">
          <header><h2 id="admin-news-modal-title">{activeModal === "articles" ? `Bài viết (${articles.length})` : "Cài đặt bài viết"}</h2><button type="button" aria-label="Đóng" onClick={() => setActiveModal(null)}>×</button></header>
          {activeModal === "articles" ? <div className="admin-news-modal-list">
            <button className="admin-news-new-item" type="button" onClick={() => { startNewArticle(); setActiveModal(null); }}><Plus size={16} /> Tạo bài viết mới</button>
            {loadingArticles ? <p className="muted">Đang tải bài viết…</p> : articles.length ? articles.map((article) => <button className={`admin-news-list-item ${article.id === articleId ? "active" : ""}`} key={article.id} type="button" onClick={() => { editArticle(article); setActiveModal(null); }}><strong>{article.title || "Chưa có tiêu đề"}</strong><span>{article.status === "PUBLISHED" ? "Đã xuất bản" : "Bản nháp"} · {formatDate(article.updatedAt)}</span></button>) : <p className="muted">Chưa có bài viết nào.</p>}
          </div> : <div className="admin-news-settings">
            <label className="news-editor-field"><span>Đường dẫn (slug)</span><input value={form.slug} onChange={(event) => updateForm("slug", slugify(event.target.value))} maxLength={160} required /></label>
            <label className="news-editor-field"><span>Mô tả ngắn cho SEO và trang danh sách</span><textarea value={form.excerpt} onChange={(event) => updateForm("excerpt", event.target.value)} rows={4} maxLength={240} required /><small>{form.excerpt.length}/240 ký tự</small></label>
            <label className="news-editor-field"><span>Ảnh bìa URL (không bắt buộc)</span><input type="url" value={form.coverImage} onChange={(event) => updateForm("coverImage", event.target.value)} placeholder="https://…" /></label>
            {form.coverImage && <label className="news-editor-field"><span>Caption ảnh bìa (bắt buộc)</span><input value={form.coverCaption} onChange={(event) => updateForm("coverCaption", event.target.value)} required /></label>}
            <label className="news-editor-field"><span>Trạng thái bài viết</span><select value={form.status} onChange={(event) => updateForm("status", event.target.value as ArticleStatus)}><option value="DRAFT">Bản nháp</option><option value="PUBLISHED">Xuất bản</option></select></label>
            {articleId && form.status === "PUBLISHED" && <a className="button button-secondary" href={`/news/${form.slug}`} target="_blank" rel="noreferrer">Xem bài viết</a>}
            <button type="submit" form="news-article-form" className="button button-primary">Lưu cài đặt</button>
          </div>}
        </section>
      </div>}
    </div>
  );
}
