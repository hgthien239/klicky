import { NextResponse } from "next/server";

export const runtime = "nodejs";

type HistoryItem = { role: "user" | "model"; text: string };

function firestoreValue(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const fields = value as Record<string, unknown>;
  if ("stringValue" in fields) return fields.stringValue;
  if ("integerValue" in fields) return Number(fields.integerValue);
  if ("doubleValue" in fields) return fields.doubleValue;
  if ("booleanValue" in fields) return fields.booleanValue;
  if ("arrayValue" in fields) {
    const arrayValue = fields.arrayValue as { values?: unknown[] };
    return (arrayValue.values ?? []).map(firestoreValue);
  }
  if ("mapValue" in fields) {
    const mapValue = fields.mapValue as { fields?: Record<string, unknown> };
    return Object.fromEntries(
      Object.entries(mapValue.fields ?? {}).map(([key, item]) => [key, firestoreValue(item)]),
    );
  }
  return undefined;
}

export async function POST(request: Request) {
  let failedStage = "request setup";
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (!apiKey || !projectId) {
      return NextResponse.json({ error: "AI service is not configured" }, { status: 503 });
    }

    const authorization = request.headers.get("authorization") ?? "";
    const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const body = (await request.json()) as { prompt?: string; history?: HistoryItem[] };
    const prompt = body.prompt?.trim();
    if (!prompt || prompt.length > 4000) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    failedStage = "Firestore freelancer lookup";
    const artistResponse = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/artists?pageSize=100`,
      { headers: idToken ? { Authorization: `Bearer ${idToken}` } : {}, cache: "no-store" },
    );
    if (!artistResponse.ok) {
      const details = (await artistResponse.text()).slice(0, 1200);
      throw new Error(`Firestore returned ${artistResponse.status}: ${details}`);
    }
    const artistData = (await artistResponse.json()) as { documents?: { name?: string; fields?: Record<string, unknown> }[] };
    const artists = (artistData.documents ?? []).map((document) => {
      const fields = Object.fromEntries(
        Object.entries(document.fields ?? {}).map(([key, value]) => [key, firestoreValue(value)]),
      );
      return {
        name: fields.stageName,
        city: fields.city,
        district: fields.district,
        services: fields.services,
        styles: fields.styles,
        bio: fields.bio,
        startingPrice: fields.startingPrice,
        ratingAvg: fields.ratingAvg,
        reviewCount: fields.reviewCount,
        packages: fields.packages,
      };
    });

    const history = Array.isArray(body.history)
      ? body.history.slice(-12).filter((item) =>
          (item.role === "user" || item.role === "model") && typeof item.text === "string",
        )
      : [];
    const contents = [
      ...history.map((item) => ({ role: item.role, parts: [{ text: item.text.slice(0, 4000) }] })),
      { role: "user", parts: [{ text: prompt }] },
    ];
    failedStage = "Gemini generateContent";
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
    const geminiRequest = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: `Bạn là Klicky AI, trợ lý bằng tiếng Việt chuyên về nhiếp ảnh và makeup. Có thể tư vấn chọn freelancer dựa trên dữ liệu hồ sơ bên dưới. Chỉ sử dụng dữ liệu hồ sơ cho câu hỏi liên quan, không suy đoán thông tin chưa có.\nDữ liệu freelancer: ${JSON.stringify(artists)}` }],
        },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
      }),
      cache: "no-store" as RequestCache,
    };

    let geminiResponse: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      geminiResponse = await fetch(geminiUrl, geminiRequest);
      const retryable = [429, 500, 502, 503, 504].includes(geminiResponse.status);
      if (geminiResponse.ok || !retryable || attempt === 2) break;

      const retryAfter = Number(geminiResponse.headers.get("retry-after"));
      const delay = retryAfter > 0
        ? Math.min(retryAfter * 1000, 4000)
        : 700 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    if (!geminiResponse) throw new Error("Gemini request did not return a response");
    if (!geminiResponse.ok) {
      const details = (await geminiResponse.text()).slice(0, 1200);
      throw new Error(`Gemini returned ${geminiResponse.status}: ${details}`);
    }
    const result = (await geminiResponse.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
    if (!answer) throw new Error("Gemini returned an empty response");
    return NextResponse.json({ answer });
  } catch (error) {
    console.error(`[Klicky AI] ${failedStage} failed:`, error);
    return NextResponse.json({ error: "AI request failed" }, { status: 502 });
  }
}
