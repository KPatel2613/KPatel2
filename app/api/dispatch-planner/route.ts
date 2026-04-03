import { NextResponse } from "next/server";
import { deleteById, plannerOverdue, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function GET() {
  const db = await readDb();
  const rows = db.dispatchPlanner.map((x) => ({ ...x, overdue: plannerOverdue(x) }));
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("plan"), status: "pending" as const };
  db.dispatchPlanner.unshift(row);
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const db = await readDb();
  db.dispatchPlanner = upsert(db.dispatchPlanner, body);
  await writeDb(db);
  return NextResponse.json(body);
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.dispatchPlanner = deleteById(db.dispatchPlanner, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
