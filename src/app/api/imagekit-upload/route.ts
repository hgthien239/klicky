import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function POST(request: Request) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;

  if (!apiKey || !privateKey || !urlEndpoint) {
    return NextResponse.json(
      { error: "ImageKit hoặc Firebase chưa được cấu hình trên máy chủ." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!idToken) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập trước khi tải ảnh lên." },
      { status: 401 },
    );
  }

  try {
    const identityResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      },
    );
    if (!identityResponse.ok) {
      return NextResponse.json(
        { error: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại." },
        { status: 401 },
      );
    }
    const identity = (await identityResponse.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };

    const formData = await request.formData();
    const file = formData.get("file");
    const folderValue = formData.get("folder");
    const allowedFolders = new Set([
      "profile",
      "portfolio",
      "reviews",
      "news",
      "messages",
    ]);
    if (typeof folderValue !== "string" || !allowedFolders.has(folderValue)) {
      return NextResponse.json(
        { error: "Thư mục tải ảnh không hợp lệ." },
        { status: 400 },
      );
    }
    const folder = folderValue;
    if (
      folder === "news" &&
      (identity.users?.[0]?.email?.trim().toLowerCase() !==
        "hoangthienphan25@gmail.com" ||
        identity.users?.[0]?.emailVerified !== true)
    ) {
      return NextResponse.json(
        { error: "Chỉ quản trị viên mới được tải ảnh tin tức lên." },
        { status: 403 },
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Không tìm thấy tệp ảnh cần tải lên." },
        { status: 400 },
      );
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Chỉ hỗ trợ ảnh JPG, PNG, WEBP, AVIF hoặc GIF." },
        { status: 415 },
      );
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Ảnh phải có dung lượng tối đa 10 MB." },
        { status: 413 },
      );
    }

    const uploadData = new FormData();
    uploadData.set("file", file, file.name);
    uploadData.set(
      "fileName",
      file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120) ||
        `image-${Date.now()}`,
    );
    uploadData.set("folder", `/klicky/${folder}`);

    const imageKitResponse = await fetch(
      "https://upload.imagekit.io/api/v1/files/upload",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
        },
        body: uploadData,
        cache: "no-store",
      },
    );
    const result = (await imageKitResponse.json()) as {
      url?: string;
      message?: string;
      help?: string;
    };

    if (!imageKitResponse.ok || !result.url) {
      console.error("ImageKit upload failed:", result.message ?? result.help);
      return NextResponse.json(
        { error: "ImageKit không thể tải ảnh lên. Vui lòng thử lại." },
        { status: 502 },
      );
    }

    if (!result.url.startsWith(urlEndpoint.replace(/\/$/, ""))) {
      console.error("ImageKit returned an unexpected URL endpoint.");
      return NextResponse.json(
        { error: "ImageKit trả về đường dẫn ảnh không hợp lệ." },
        { status: 502 },
      );
    }

    return NextResponse.json({ url: result.url });
  } catch (error) {
    console.error("ImageKit upload request failed:", error);
    return NextResponse.json(
      { error: "Không thể tải ảnh lên lúc này. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}
