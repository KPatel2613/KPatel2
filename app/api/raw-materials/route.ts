import { NextResponse } from "next/server";
import { deleteById, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("rm") };
  db.rawMaterials.unshift(row);
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const db = await readDb();
  db.rawMaterials = upsert(db.rawMaterials, body);
  await writeDb(db);
  return NextResponse.json(body);
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.rawMaterials = deleteById(db.rawMaterials, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
