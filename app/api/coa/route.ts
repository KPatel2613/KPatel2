import { NextResponse } from "next/server";
import { deleteById, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("coa") };
  db.coas.unshift(row);
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const db = await readDb();
  db.coas = upsert(db.coas, body);
  await writeDb(db);
  return NextResponse.json(body);
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.coas = deleteById(db.coas, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
