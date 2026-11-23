import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const amount = Number(searchParams.get("amount")) || 0;
  const orderCode = searchParams.get("orderCode") || "";
  const description = searchParams.get("description") || orderCode;

  const bankId =
    process.env.VIETQR_BANK_ID ||
    process.env.NEXT_PUBLIC_VIETQR_BANK_ID ||
    "MB";
  const accountNo =
    process.env.VIETQR_ACCOUNT_NO ||
    process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO ||
    "";
  const accountName =
    process.env.VIETQR_ACCOUNT_NAME ||
    process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NAME ||
    "";
  const bankLabel =
    process.env.NEXT_PUBLIC_VIETQR_BANK_LABEL ||
    process.env.VIETQR_BANK_LABEL ||
    bankId;

  const qrUrl = `https://img.vietqr.io/image/${bankId}-${accountNo}-qr_only.png?amount=${amount}&addInfo=${encodeURIComponent(
    description,
  )}&accountName=${encodeURIComponent(accountName)}`;

  return NextResponse.json({
    qrUrl,
    bankId,
    bankLabel,
    accountNo,
    accountName,
    amount,
    orderCode,
    description,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      amount?: number;
      orderCode?: string;
      description?: string;
    };
    const amount = Number(body.amount) || 0;
    const orderCode = String(body.orderCode || "");
    const description = String(body.description || orderCode);

    const bankId =
      process.env.VIETQR_BANK_ID ||
      process.env.NEXT_PUBLIC_VIETQR_BANK_ID ||
      "MB";
    const accountNo =
      process.env.VIETQR_ACCOUNT_NO ||
      process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO ||
      "";
    const accountName =
      process.env.VIETQR_ACCOUNT_NAME ||
      process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NAME ||
      "";
    const bankLabel =
      process.env.NEXT_PUBLIC_VIETQR_BANK_LABEL ||
      process.env.VIETQR_BANK_LABEL ||
      bankId;

    const qrUrl = `https://img.vietqr.io/image/${bankId}-${accountNo}-qr_only.png?amount=${amount}&addInfo=${encodeURIComponent(
      description,
    )}&accountName=${encodeURIComponent(accountName)}`;

    return NextResponse.json({
      qrUrl,
      bankId,
      bankLabel,
      accountNo,
      accountName,
      amount,
      orderCode,
      description,
    });
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ" },
      { status: 400 },
    );
  }
}
