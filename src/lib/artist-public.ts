type FirestoreDocument = {
  name?: string;
  fields?: Record<string, { stringValue?: string }>;
};

/** Returns public artist profile slugs for the XML sitemap. */
export async function getPublicArtistSlugs(): Promise<string[]> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId || !apiKey) return [];

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery?key=${encodeURIComponent(apiKey)}`;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "artists" }],
          limit: 1000,
        },
      }),
      cache: "no-store",
    });
    if (!response.ok) return [];

    const results = (await response.json()) as Array<{
      document?: FirestoreDocument;
    }>;
    return results.flatMap(({ document }) => {
      if (!document) return [];
      const slug = document.fields?.slug?.stringValue;
      const id = document.name?.split("/").at(-1);
      const value = slug || id;
      return value ? [value] : [];
    });
  } catch (error) {
    console.error("Artist sitemap query failed:", error);
    return [];
  }
}
