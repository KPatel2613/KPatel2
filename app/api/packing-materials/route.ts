import { NextResponse } from "next/server";
import { deleteById, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("pm") };
  db.packingMaterials.unshift(row);
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const db = await readDb();
  db.packingMaterials = upsert(db.packingMaterials, body);
  await writeDb(db);
  return NextResponse.json(body);
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.packingMaterials = deleteById(db.packingMaterials, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
