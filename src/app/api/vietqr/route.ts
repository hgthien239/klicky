import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { amount?: number; orderCode?: string };
    const amount = Math.round(Number(body.amount));
    const orderCode = String(body.orderCode ?? "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 24);
    if (!Number.isFinite(amount) || amount < 1000 || amount > 500_000_000 || !orderCode) {
      return NextResponse.json({ error: "Thông tin thanh toán không hợp lệ." }, { status: 400 });
    }
    const bankId = process.env.VIETQR_BANK_ID;
    const accountNo = process.env.VIETQR_ACCOUNT_NO;
    if (!bankId || !accountNo) return NextResponse.json({ qrUrl: null, configured: false });
    const params = new URLSearchParams({ amount: String(amount), addInfo: `KLICKY ${orderCode}`, accountName: process.env.VIETQR_ACCOUNT_NAME ?? "" });
    const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?${params.toString()}`;
    return NextResponse.json({ qrUrl, configured: true });
  } catch {
    return NextResponse.json({ error: "Không thể tạo mã thanh toán." }, { status: 400 });
  }
}
