import { NextResponse } from "next/server";
import { dashboard, readDb } from "@/lib/db";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ ...db, dashboard: dashboard(db) });
}
