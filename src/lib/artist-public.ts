type FirestoreDocument = {
  name?: string;
  fields?: Record<string, { stringValue?: string }>;
};

export type PublicArtist = {
  slug: string;
  stageName: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
};

function artistFromDocument(document: FirestoreDocument): PublicArtist | null {
  const fields = document.fields;
  const id = document.name?.split("/").at(-1);
  const slug = fields?.slug?.stringValue || id;
  const stageName = fields?.stageName?.stringValue;
  if (!slug || !stageName) return null;
  return {
    slug,
    stageName,
    bio: fields?.bio?.stringValue ?? "",
    avatarUrl: fields?.avatarUrl?.stringValue ?? "",
    coverUrl: fields?.coverUrl?.stringValue ?? "",
  };
}

async function queryPublicArtists(
  structuredQuery: Record<string, unknown>,
): Promise<FirestoreDocument[]> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId || !apiKey) return [];

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
    cache: "no-store",
  });
  if (!response.ok) return [];
  const results = (await response.json()) as Array<{
    document?: FirestoreDocument;
  }>;
  return results.flatMap(({ document }) => (document ? [document] : []));
}

/** Looks up a public artist profile by its route slug for server metadata. */
export async function getPublicArtistBySlug(
  slug: string,
): Promise<PublicArtist | null> {
  try {
    const matches = await queryPublicArtists({
      from: [{ collectionId: "artists" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "slug" },
          op: "EQUAL",
          value: { stringValue: slug },
        },
      },
      limit: 1,
    });
    const match = matches[0] ? artistFromDocument(matches[0]) : null;
    if (match) return match;

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (!projectId || !apiKey) return null;
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/artists/${encodeURIComponent(slug)}?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, { cache: "no-store" });
    if (!response.ok) return null;
    return artistFromDocument((await response.json()) as FirestoreDocument);
  } catch (error) {
    console.error("Artist metadata lookup failed:", error);
    return null;
  }
}

/** Returns public artist profile slugs for the XML sitemap. */
export async function getPublicArtistSlugs(): Promise<string[]> {
  try {
    const documents = await queryPublicArtists({
      from: [{ collectionId: "artists" }],
      limit: 1000,
    });
    return documents.flatMap((document) => {
      const artist = artistFromDocument(document);
      return artist ? [artist.slug] : [];
    });
  } catch (error) {
    console.error("Artist sitemap query failed:", error);
    return [];
  }
}
