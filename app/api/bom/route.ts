import { NextResponse } from "next/server";
import { calculateBomTotal, deleteById, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("bom"), totalCost: calculateBomTotal(body) };
  db.boms = [row, ...db.boms.filter((x) => x.productId !== row.productId)];
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const db = await readDb();
  body.totalCost = calculateBomTotal(body);
  db.boms = upsert(db.boms, body);
  await writeDb(db);
  return NextResponse.json(body);
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.boms = deleteById(db.boms, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
