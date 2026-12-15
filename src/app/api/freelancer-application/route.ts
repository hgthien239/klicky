import { NextResponse } from "next/server";
import { STYLE_OPTIONS } from "@/lib/options";
import { ADMIN_EMAILS } from "@/lib/roles";

export const runtime = "nodejs";

const maxLengths = {
  fullName: 100,
  stageName: 80,
  email: 254,
  phone: 30,
  city: 100,
  experience: 100,
  startingPrice: 40,
  portfolioUrl: 500,
  socialUrl: 500,
  bio: 2000,
} as const;

type ApplicationData = Record<keyof typeof maxLengths, string> & {
  services: string[];
  styles: string[];
  honeypot?: string;
};

const allowedServices = ["Chụp ảnh", "Makeup", "Retouch"];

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

function isHttpUrl(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<ApplicationData>;

    // Silently accept automated honeypot submissions without emailing them.
    if (typeof body.honeypot === "string" && body.honeypot.trim()) {
      return NextResponse.json({ ok: true });
    }

    const data = {} as ApplicationData;
    for (const [field, maxLength] of Object.entries(maxLengths)) {
      const value = body[field as keyof typeof maxLengths];
      if (typeof value !== "string") {
        return NextResponse.json(
          { field, error: "Vui lòng điền thông tin này." },
          { status: 400 },
        );
      }
      const trimmed = value.trim();
      if (!trimmed || trimmed.length > maxLength) {
        return NextResponse.json(
          {
            field,
            error: !trimmed
              ? "Vui lòng điền thông tin này."
              : `Thông tin không được vượt quá ${maxLength} ký tự.`,
          },
          { status: 400 },
        );
      }
      data[field as keyof typeof maxLengths] = trimmed;
    }

    if (
      !Array.isArray(body.services) ||
      body.services.length === 0 ||
      body.services.length > allowedServices.length ||
      body.services.some(
        (service) =>
          typeof service !== "string" || !allowedServices.includes(service),
      )
    ) {
      return NextResponse.json(
        { field: "services", error: "Vui lòng chọn ít nhất một dịch vụ hợp lệ." },
        { status: 400 },
      );
    }
    data.services = [...new Set(body.services)];

    if (
      !Array.isArray(body.styles) ||
      body.styles.length > STYLE_OPTIONS.length ||
      body.styles.some(
        (style) =>
          typeof style !== "string" ||
          !STYLE_OPTIONS.includes(style as (typeof STYLE_OPTIONS)[number]),
      )
    ) {
      return NextResponse.json(
        { field: "styles", error: "Danh sách phong cách không hợp lệ." },
        { status: 400 },
      );
    }
    data.styles = [...new Set(body.styles)];

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      return NextResponse.json(
        { field: "email", error: "Vui lòng nhập địa chỉ email hợp lệ." },
        { status: 400 },
      );
    }
    if (data.bio.length < 30) {
      return NextResponse.json(
        { field: "bio", error: "Phần giới thiệu cần có ít nhất 30 ký tự." },
        { status: 400 },
      );
    }
    if (!isHttpUrl(data.portfolioUrl)) {
      return NextResponse.json(
        { field: "portfolioUrl", error: "Vui lòng nhập đường dẫn portfolio hợp lệ." },
        { status: 400 },
      );
    }
    if (!isHttpUrl(data.socialUrl)) {
      return NextResponse.json(
        { field: "socialUrl", error: "Vui lòng nhập đường dẫn mạng xã hội hợp lệ." },
        { status: 400 },
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      console.error(
        "Freelancer email is not configured: missing Resend environment variables.",
      );
      return NextResponse.json(
        {
          error: "Hệ thống gửi email chưa được cấu hình. Vui lòng thử lại sau.",
        },
        { status: 503 },
      );
    }

    const fields = [
      ["Họ và tên", data.fullName],
      ["Tên hiển thị / nghệ danh", data.stageName],
      ["Email", data.email],
      ["Số điện thoại", data.phone],
      ["Thành phố / khu vực", data.city],
      ["Dịch vụ", data.services.join(", ")],
      ["Phong cách", data.styles.length ? data.styles.join(", ") : "Chưa chọn"],
      ["Kinh nghiệm", data.experience],
      ["Mức giá khởi điểm", data.startingPrice],
      ["Portfolio", data.portfolioUrl],
      ["Mạng xã hội", data.socialUrl || "Không cung cấp"],
      ["Giới thiệu", data.bio],
    ] as const;
    const text = fields
      .map(([label, value]) => `${label}:\n${value}`)
      .join("\n\n");
    const html = fields
      .map(
        ([label, value]) =>
          `<p><strong>${escapeHtml(label)}</strong><br/>${escapeHtml(value).replace(/\n/g, "<br/>")}</p>`,
      )
      .join("");

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [...ADMIN_EMAILS],
        reply_to: data.email,
        subject: `Hồ sơ freelancer mới — ${data.stageName}`,
        text,
        html: `<h2>Hồ sơ freelancer mới trên Klicky</h2>${html}`,
      }),
    });

    if (!emailResponse.ok) {
      console.error(
        "Resend rejected freelancer application:",
        await emailResponse.text(),
      );
      return NextResponse.json(
        { error: "Chưa thể gửi hồ sơ lúc này. Vui lòng thử lại sau." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không hợp lệ. Vui lòng kiểm tra và thử lại." },
      { status: 400 },
    );
  }
}
