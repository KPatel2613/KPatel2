import { NextResponse } from "next/server";
import { applyProduction, generateLotNo, readDb, uid, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const db = await readDb();
    const product = db.products.find((x) => x.id === body.productId);
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const order = {
      id: uid("prd"),
      productId: body.productId,
      batchSize: Number(body.batchSize),
      lotNo: generateLotNo(product),
      status: "confirmed" as const,
      createdAt: new Date().toISOString(),
    };

    applyProduction(db, order);
    await writeDb(db);
    return NextResponse.json(order);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
