import { NextResponse } from "next/server";
import { applyDispatch, readDb, todayIso, uid, writeDb } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const db = await readDb();
    const row = {
      id: uid("dsp"),
      productId: body.productId,
      qty: Number(body.qty),
      party: body.party,
      invoiceNo: body.invoiceNo,
      coaId: body.coaId,
      date: body.date || todayIso(),
    };
    applyDispatch(db, row);

    const planner = db.dispatchPlanner.find((x) => x.id === body.plannerId);
    if (planner) planner.status = "completed";

    await writeDb(db);

    if (process.env.N8N_WEBHOOK_URL) {
      await fetch(process.env.N8N_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "dispatch",
          payload: {
            party: row.party,
            product: row.productId,
            qty: row.qty,
            invoice: row.invoiceNo,
            date: row.date,
            phone: body.phone || "",
          },
        }),
      }).catch(() => null);
    }

    return NextResponse.json(row);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
