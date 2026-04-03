import { NextResponse } from "next/server";
import { applyPurchaseReceive, deleteById, readDb, uid, upsert, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json();
  const db = await readDb();
  const row = { ...body, id: uid("po"), createdAt: new Date().toISOString() };
  db.purchaseOrders.unshift(row);
  if (row.status === "received") applyPurchaseReceive(db, row);
  await writeDb(db);
  return NextResponse.json(row);
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const db = await readDb();
    const old = db.purchaseOrders.find((x) => x.id === body.id);
    db.purchaseOrders = upsert(db.purchaseOrders, body);
    if (old && old.status !== "received" && body.status === "received") {
      applyPurchaseReceive(db, body);
    }
    await writeDb(db);
    return NextResponse.json(body);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const db = await readDb();
  db.purchaseOrders = deleteById(db.purchaseOrders, id);
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
