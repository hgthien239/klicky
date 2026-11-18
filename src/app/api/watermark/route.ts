import { NextResponse } from "next/server";
import sharp from "sharp";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Thiếu tệp ảnh." }, { status: 400 });
    if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Chỉ chấp nhận tệp hình ảnh." }, { status: 415 });
    if (file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "Ảnh vượt quá giới hạn 15 MB." }, { status: 413 });

    const input = Buffer.from(await file.arrayBuffer());
    const metadata = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
    if (!metadata.width || !metadata.height) return NextResponse.json({ error: "Tệp ảnh không hợp lệ." }, { status: 400 });
    const width = Math.min(metadata.width, 1800);
    const height = Math.max(1, Math.round(metadata.height * width / metadata.width));
    const watermark = Buffer.from(
      `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="wm" width="520" height="260" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><text x="0" y="135" font-family="Arial,sans-serif" font-size="34" font-weight="700" letter-spacing="7" fill="#ffffff" fill-opacity="0.32">KLICKY PREVIEW</text></pattern></defs><rect width="100%" height="100%" fill="url(#wm)"/></svg>`
    );
    const output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .composite([{ input: watermark, gravity: "center", blend: "over" }])
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return new NextResponse(new Uint8Array(output), {
      status: 200,
      headers: { "Content-Type": "image/jpeg", "Content-Disposition": "inline; filename=klicky-preview.jpg", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("watermark error", error);
    return NextResponse.json({ error: "Không thể xử lý ảnh xem trước." }, { status: 500 });
  }
}
