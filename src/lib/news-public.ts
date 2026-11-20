export type NewsArticle = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  coverCaption: string;
  bodyHtml: string;
  status: "DRAFT" | "PUBLISHED";
  authorName: string;
  publishedAt: string | null;
  updatedAt: string | null;
};

type FirestoreValue = Record<string, unknown>;
type FirestoreDocument = {
  name?: string;
  fields?: Record<string, FirestoreValue>;
};

function stringValue(value?: FirestoreValue): string {
  return typeof value?.stringValue === "string" ? value.stringValue : "";
}

function timestampValue(value?: FirestoreValue): string | null {
  return typeof value?.timestampValue === "string"
    ? value.timestampValue
    : null;
}

function articleFromDocument(document: FirestoreDocument): NewsArticle {
  const fields = document.fields ?? {};
  const id = document.name?.split("/").at(-1) ?? "";
  return {
    id,
    title: stringValue(fields.title),
    slug: stringValue(fields.slug),
    excerpt: stringValue(fields.excerpt),
    coverImage: stringValue(fields.coverImage),
    coverCaption: stringValue(fields.coverCaption),
    bodyHtml: stringValue(fields.bodyHtml),
    status: stringValue(fields.status) === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    authorName: stringValue(fields.authorName),
    publishedAt: timestampValue(fields.publishedAt),
    updatedAt: timestampValue(fields.updatedAt),
  };
}

function firestoreConfig() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId || !apiKey) return null;
  return { projectId, apiKey };
}

export async function getPublishedNews(): Promise<NewsArticle[]> {
  const config = firestoreConfig();
  if (!config) return [];
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/(default)/documents:runQuery?key=${encodeURIComponent(config.apiKey)}`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "news" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "status" },
              op: "EQUAL",
              value: { stringValue: "PUBLISHED" },
            },
          },
          limit: 100,
        },
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error(
        "News query failed:",
        response.status,
        await response.text(),
      );
      return [];
    }
    const results = (await response.json()) as Array<{
      document?: FirestoreDocument;
    }>;
    return results
      .flatMap((result) =>
        result.document ? [articleFromDocument(result.document)] : [],
      )
      .filter((article) => article.slug && article.title)
      .sort((a, b) => {
        const aDate = a.publishedAt ? Date.parse(a.publishedAt) : 0;
        const bDate = b.publishedAt ? Date.parse(b.publishedAt) : 0;
        return bDate - aDate;
      });
  } catch (error) {
    console.error("News query failed:", error);
    return [];
  }
}

export async function getPublishedNewsArticle(
  slug: string,
): Promise<NewsArticle | null> {
  const articles = await getPublishedNews();
  return articles.find((article) => article.slug === slug) ?? null;
}
