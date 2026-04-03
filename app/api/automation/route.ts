import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const body = await req.json();
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) return NextResponse.json({ ok: false, message: "N8N_WEBHOOK_URL not configured" }, { status: 400 });

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return NextResponse.json({ ok: response.ok });
}
