"use client";

import { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import seedData from "@/data/db.json";
import { BomLine, Product, StockItem } from "@/lib/types";

const menu = ["Dashboard", "Raw Materials", "Packing Materials", "Finished Goods", "Products", "BOM", "Production", "COA", "Dispatch", "Dispatch Planner", "Purchase Orders"] as const;
type MenuItem = (typeof menu)[number];
const STORAGE_KEY = "chemflow-lite-db-v1";

const uid = (p: string) => `${p}_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
const today = () => new Date().toISOString().slice(0, 10);

function getDb() {
  if (typeof window === "undefined") return seedData as any;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seedData));
    return seedData as any;
  }
  return JSON.parse(raw);
}

function setDb(db: any) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function computeDashboard(db: any) {
  const calcValue = (rows: any[]) => rows.reduce((s, x) => s + x.stock * x.rate, 0);
  const withOverdue = db.dispatchPlanner.map((x: any) => ({ ...x, overdue: x.status === "pending" && x.date < today() }));
  return {
    ...db,
    dispatchPlanner: withOverdue,
    dashboard: {
      rawStock: { qty: db.rawMaterials.reduce((s: number, x: any) => s + x.stock, 0), value: calcValue(db.rawMaterials) },
      packingStock: { qty: db.packingMaterials.reduce((s: number, x: any) => s + x.stock, 0), value: calcValue(db.packingMaterials) },
      finishedStock: { qty: db.finishedGoods.reduce((s: number, x: any) => s + x.stock, 0), value: calcValue(db.finishedGoods) },
      pendingDispatch: db.dispatchPlanner.filter((x: any) => x.status === "pending").length,
      lowStockAlerts: db.rawMaterials.filter((x: any) => (x.min_stock ?? 0) > 0 && x.stock <= (x.min_stock ?? 0)).length,
      todayDispatch: db.dispatches.filter((x: any) => x.date === today()).length,
    },
  };
}

function adjust(list: any[], id: string, delta: number) {
  const row = list.find((x) => x.id === id);
  if (!row) throw new Error(`Item not found: ${id}`);
  row.stock = Number((row.stock + delta).toFixed(3));
  return row;
}

function mutateDb(db: any, url: string, method: "POST" | "PUT" | "DELETE", body: any) {
  if (url === "/api/raw-materials") {
    if (method === "POST") db.rawMaterials.unshift({ ...body, id: uid("rm") });
    if (method === "PUT") db.rawMaterials = db.rawMaterials.map((x: any) => (x.id === body.id ? body : x));
    if (method === "DELETE") db.rawMaterials = db.rawMaterials.filter((x: any) => x.id !== body.id);
  }
  if (url === "/api/packing-materials") {
    if (method === "POST") db.packingMaterials.unshift({ ...body, id: uid("pm") });
    if (method === "PUT") db.packingMaterials = db.packingMaterials.map((x: any) => (x.id === body.id ? body : x));
    if (method === "DELETE") db.packingMaterials = db.packingMaterials.filter((x: any) => x.id !== body.id);
  }
  if (url === "/api/products") {
    if (method === "POST") db.products.unshift({ ...body, id: uid("prod") });
    if (method === "DELETE") db.products = db.products.filter((x: any) => x.id !== body.id);
  }
  if (url === "/api/bom" && method === "POST") {
    const totalCost = [...body.raw, ...body.packing].reduce((s: number, x: any) => s + x.qty * x.rate, 0);
    db.boms = [{ ...body, id: uid("bom"), totalCost }, ...db.boms.filter((x: any) => x.productId !== body.productId)];
  }
  if (url === "/api/production" && method === "POST") {
    const bom = db.boms.find((x: any) => x.productId === body.productId);
    if (!bom) throw new Error("BOM not found for product");
    bom.raw.forEach((x: any) => {
      const m = db.rawMaterials.find((r: any) => r.id === x.materialId);
      if (!m || m.stock < x.qty * body.batchSize) throw new Error(`Insufficient raw stock: ${x.materialId}`);
    });
    bom.packing.forEach((x: any) => {
      const m = db.packingMaterials.find((r: any) => r.id === x.materialId);
      if (!m || m.stock < x.qty * body.batchSize) throw new Error(`Insufficient packing stock: ${x.materialId}`);
    });
    bom.raw.forEach((x: any) => adjust(db.rawMaterials, x.materialId, -(x.qty * body.batchSize)));
    bom.packing.forEach((x: any) => adjust(db.packingMaterials, x.materialId, -(x.qty * body.batchSize)));
    const p = db.products.find((x: any) => x.id === body.productId);
    let fg = db.finishedGoods.find((x: any) => x.id === body.productId);
    if (!fg) {
      fg = { id: body.productId, name: p?.name ?? body.productId, unit: "Kg", stock: 0, rate: 0 };
      db.finishedGoods.push(fg);
    }
    fg.stock += Number(body.batchSize);
    db.productionOrders.unshift({ id: uid("prd"), productId: body.productId, batchSize: Number(body.batchSize), lotNo: `${p?.code ?? "LOT"}-${today().replaceAll("-", "")}-${Math.floor(Math.random() * 1000)}`, status: "confirmed", createdAt: new Date().toISOString() });
  }
  if (url === "/api/coa" && method === "POST") db.coas.unshift({ ...body, id: uid("coa") });
  if (url === "/api/dispatch-planner") {
    if (method === "POST") db.dispatchPlanner.unshift({ ...body, id: uid("plan"), status: "pending" });
  }
  if (url === "/api/dispatch" && method === "POST") {
    const fg = db.finishedGoods.find((x: any) => x.id === body.productId);
    if (!fg || fg.stock < Number(body.qty)) throw new Error("Insufficient finished goods stock");
    fg.stock -= Number(body.qty);
    const row = { id: uid("dsp"), productId: body.productId, qty: Number(body.qty), party: body.party, invoiceNo: body.invoiceNo, date: body.date || today(), coaId: body.coaId };
    db.dispatches.unshift(row);
    if (body.plannerId) {
      const planner = db.dispatchPlanner.find((x: any) => x.id === body.plannerId);
      if (planner) planner.status = "completed";
    }
    return row;
  }
  if (url === "/api/purchase-orders") {
    if (method === "POST") {
      const row = { ...body, id: uid("po"), createdAt: new Date().toISOString() };
      db.purchaseOrders.unshift(row);
      if (row.status === "received") {
        const list = row.materialType === "raw" ? db.rawMaterials : db.packingMaterials;
        adjust(list, row.materialId, Number(row.qty));
      }
    }
    if (method === "PUT") {
      const old = db.purchaseOrders.find((x: any) => x.id === body.id);
      db.purchaseOrders = db.purchaseOrders.map((x: any) => (x.id === body.id ? body : x));
      if (old?.status !== "received" && body.status === "received") {
        const list = body.materialType === "raw" ? db.rawMaterials : db.packingMaterials;
        adjust(list, body.materialId, Number(body.qty));
      }
    }
  }
  return body;
}

export default function ChemFlowLiteApp() {
  const [tab, setTab] = useState<MenuItem>("Dashboard");
  const [data, setData] = useState<any>(computeDashboard(seedData));
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function loadData() {
    setData(computeDashboard(getDb()));
  }

  useEffect(() => {
    loadData();
  }, []);

  const setToast = (m: string) => {
    setMessage(m);
    setTimeout(() => setMessage(""), 2500);
  };

  async function triggerAutomation(payload: any) {
    const hook = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL;
    if (!hook) return;
    try {
      await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    } catch {
      setToast("Automation webhook failed");
    }
  }

  async function save(url: string, method: "POST" | "PUT" | "DELETE", body: any) {
    setLoading(true);
    try {
      const db = getDb();
      const out = mutateDb(db, url, method, body);
      setDb(db);
      await loadData();
      setToast("Saved successfully");
      setLoading(false);
      return out;
    } catch (error: any) {
      setLoading(false);
      setToast(error.message || "Operation failed");
    }
  }

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r bg-white p-4">
        <h1 className="mb-4 text-xl font-bold text-brand-600">ChemFlow Lite</h1>
        <nav className="space-y-1">
          {menu.map((m) => (
            <button key={m} className={`w-full text-left ${tab === m ? "bg-brand-50 text-brand-600" : "hover:bg-slate-100"}`} onClick={() => setTab(m)}>{m}</button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">
        {message && <div className="mb-3 rounded border border-green-200 bg-green-50 p-2 text-sm">{message}</div>}
        {loading && <div className="mb-3 text-sm text-slate-500">Processing...</div>}
        {tab === "Dashboard" && <Dashboard data={data.dashboard} />}
        {tab === "Raw Materials" && <StockModule title="Raw Materials" rows={data.rawMaterials} hasMin endpoint="/api/raw-materials" onSave={save} />}
        {tab === "Packing Materials" && <StockModule title="Packing Materials" rows={data.packingMaterials} endpoint="/api/packing-materials" onSave={save} />}
        {tab === "Finished Goods" && <SimpleTable title="Finished Goods" rows={data.finishedGoods} cols={["name", "unit", "stock", "rate"]} />}
        {tab === "Products" && <ProductsModule products={data.products} onSave={save} />}
        {tab === "BOM" && <BomModule data={data} onSave={save} />}
        {tab === "Production" && <ProductionModule data={data} onSave={save} />}
        {tab === "COA" && <CoaModule data={data} onSave={save} />}
        {tab === "Dispatch" && <DispatchModule data={data} onSave={save} onAutomate={triggerAutomation} />}
        {tab === "Dispatch Planner" && <PlannerModule data={data} onSave={save} />}
        {tab === "Purchase Orders" && <PurchaseModule data={data} onSave={save} />}
      </main>
    </div>
  );
}

function Dashboard({ data }: { data: any }) {
  const cards = [["Total Raw Material Stock", `${data.rawStock.qty.toFixed(2)} | ₹${data.rawStock.value.toFixed(2)}`], ["Packing Material Stock", `${data.packingStock.qty.toFixed(2)} | ₹${data.packingStock.value.toFixed(2)}`], ["Finished Goods Stock", `${data.finishedStock.qty.toFixed(2)} | ₹${data.finishedStock.value.toFixed(2)}`], ["Pending Dispatch", data.pendingDispatch], ["Low Stock Alerts", data.lowStockAlerts], ["Today Dispatch", data.todayDispatch]];
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{cards.map(([k, v]) => <div key={String(k)} className="rounded-lg border bg-white p-4"><p className="text-sm text-slate-500">{k}</p><p className="mt-2 text-2xl font-semibold">{v}</p></div>)}</div>;
}

function SimpleTable({ title, rows, cols }: { title: string; rows: any[]; cols: string[] }) {
  const [q, setQ] = useState("");
  const filtered = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return <div className="space-y-3"><h2 className="text-xl font-semibold">{title}</h2><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /><table className="w-full overflow-hidden rounded bg-white text-sm"><thead><tr className="border-b bg-slate-100">{cols.map((c) => <th className="p-2 text-left" key={c}>{c}</th>)}</tr></thead><tbody>{filtered.map((r: any) => <tr key={r.id} className="border-b">{cols.map((c) => <td key={c} className="p-2">{String(r[c] ?? "")}</td>)}</tr>)}</tbody></table></div>;
}

function StockModule({ title, rows, endpoint, onSave, hasMin = false }: { title: string; rows: StockItem[]; endpoint: string; onSave: any; hasMin?: boolean }) {
  const [form, setForm] = useState<any>({ name: "", unit: hasMin ? "Kg" : "Nos", stock: 0, rate: 0, min_stock: 0 });
  const [q, setQ] = useState("");
  const filtered = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  return <div className="space-y-3"><h2 className="text-xl font-semibold">{title}</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-6">{Object.keys(form).map((k) => <input key={k} placeholder={k} value={form[k]} onChange={(e) => setForm({ ...form, [k]: ["stock", "rate", "min_stock"].includes(k) ? Number(e.target.value) : e.target.value })} />)}<button className="bg-brand-600 text-white" onClick={() => onSave(endpoint, "POST", form)}>Add</button></div><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /><table className="w-full rounded bg-white text-sm"><thead><tr className="bg-slate-100"><th className="p-2">Name</th><th>Unit</th><th>Stock</th><th>Rate</th>{hasMin && <th>Min</th>}<th>Actions</th></tr></thead><tbody>{filtered.map((r) => <EditableStockRow key={r.id} row={r} hasMin={hasMin} onSave={(x: any) => onSave(endpoint, "PUT", x)} onDelete={() => onSave(endpoint, "DELETE", { id: r.id })} />)}</tbody></table></div>;
}

function EditableStockRow({ row, onSave, onDelete, hasMin }: any) {
  const [edit, setEdit] = useState(row);
  return <tr className="border-b"><td><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></td><td><input value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></td><td><input type="number" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: Number(e.target.value) })} /></td><td><input type="number" value={edit.rate} onChange={(e) => setEdit({ ...edit, rate: Number(e.target.value) })} /></td>{hasMin && <td><input type="number" value={edit.min_stock || 0} onChange={(e) => setEdit({ ...edit, min_stock: Number(e.target.value) })} /></td>}<td className="space-x-2"><button className="bg-blue-100" onClick={() => onSave(edit)}>Save</button><button className="bg-red-100" onClick={onDelete}>Delete</button></td></tr>;
}

function ProductsModule({ products, onSave }: { products: Product[]; onSave: any }) {
  const [form, setForm] = useState({ name: "", code: "", yieldPercent: 95 });
  return <div className="space-y-3"><h2 className="text-xl font-semibold">Products</h2><div className="flex gap-2"><input placeholder="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /><input placeholder="code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /><input type="number" placeholder="yield" value={form.yieldPercent} onChange={(e) => setForm({ ...form, yieldPercent: Number(e.target.value) })} /><button className="bg-brand-600 text-white" onClick={() => onSave("/api/products", "POST", form)}>Add</button></div><SimpleTable title="Product List" rows={products} cols={["name", "code", "yieldPercent"]} /></div>;
}

function BomModule({ data, onSave }: any) {
  const [productId, setProductId] = useState("");
  const [raw, setRaw] = useState<BomLine[]>([]);
  const [packing, setPacking] = useState<BomLine[]>([]);
  const selected = useMemo(() => data.products.find((p: any) => p.id === productId), [productId, data.products]);
  const total = [...raw, ...packing].reduce((s, x) => s + x.qty * x.rate, 0);
  const addLine = (type: "raw" | "packing") => {
    const list = type === "raw" ? data.rawMaterials : data.packingMaterials;
    if (!list.length) return;
    const line = { materialId: list[0].id, qty: 1, rate: list[0].rate };
    type === "raw" ? setRaw([...raw, line]) : setPacking([...packing, line]);
  };
  return <div className="space-y-3"><h2 className="text-xl font-semibold">BOM</h2><select value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">Select product</option>{data.products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><div className="grid grid-cols-1 gap-4 md:grid-cols-2"><BomTable title="Raw Materials" rows={raw} materials={data.rawMaterials} setRows={setRaw} onAdd={() => addLine("raw")} /><BomTable title="Packing Materials" rows={packing} materials={data.packingMaterials} setRows={setPacking} onAdd={() => addLine("packing")} /></div><p>Total Cost: ₹{total.toFixed(2)} | Yield %: {selected?.yieldPercent ?? 0}</p><button className="bg-brand-600 text-white" onClick={() => onSave("/api/bom", "POST", { productId, raw, packing, yieldPercent: selected?.yieldPercent || 0 })}>Save BOM</button><SimpleTable title="BOM Records" rows={data.boms} cols={["productId", "totalCost", "yieldPercent"]} /></div>;
}

function BomTable({ title, rows, materials, setRows, onAdd }: any) {
  return <div className="rounded border bg-white p-3"><div className="mb-2 flex items-center justify-between"><h3 className="font-medium">{title}</h3><button className="bg-slate-200" onClick={onAdd}>+ Add</button></div><div className="space-y-2">{rows.map((r: any, i: number) => <div key={i} className="grid grid-cols-3 gap-2"><select value={r.materialId} onChange={(e) => setRows(rows.map((x: any, idx: number) => idx === i ? { ...x, materialId: e.target.value } : x))}>{materials.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select><input type="number" value={r.qty} onChange={(e) => setRows(rows.map((x: any, idx: number) => idx === i ? { ...x, qty: Number(e.target.value) } : x))} /><input type="number" value={r.rate} onChange={(e) => setRows(rows.map((x: any, idx: number) => idx === i ? { ...x, rate: Number(e.target.value) } : x))} /></div>)}</div></div>;
}

function ProductionModule({ data, onSave }: any) {
  const [productId, setProductId] = useState(data.products[0]?.id || "");
  const [batchSize, setBatchSize] = useState(1);
  const bom = data.boms.find((x: any) => x.productId === productId);
  const warnings = useMemo(() => {
    if (!bom) return ["BOM not found"];
    const w: string[] = [];
    bom.raw.forEach((line: any) => {
      const m = data.rawMaterials.find((x: any) => x.id === line.materialId);
      if (!m || m.stock < line.qty * batchSize) w.push(`Raw insufficient: ${m?.name || line.materialId}`);
    });
    bom.packing.forEach((line: any) => {
      const m = data.packingMaterials.find((x: any) => x.id === line.materialId);
      if (!m || m.stock < line.qty * batchSize) w.push(`Packing insufficient: ${m?.name || line.materialId}`);
    });
    return w;
  }, [bom, batchSize, data]);
  return <div className="space-y-3"><h2 className="text-xl font-semibold">Production Order</h2><div className="flex gap-2"><select value={productId} onChange={(e) => setProductId(e.target.value)}>{data.products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="number" value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))} /><button disabled={warnings.length > 0} className="bg-brand-600 text-white disabled:opacity-50" onClick={() => onSave("/api/production", "POST", { productId, batchSize })}>Confirm Production</button></div>{!!warnings.length && <div className="rounded border border-amber-200 bg-amber-50 p-2 text-sm">{warnings.map((w) => <p key={w}>{w}</p>)}</div>}<SimpleTable title="Production History" rows={data.productionOrders} cols={["lotNo", "productId", "batchSize", "createdAt"]} /></div>;
}

function CoaModule({ data, onSave }: any) {
  const [form, setForm] = useState<any>({ productId: data.products[0]?.id || "", party: "", lotNo: "", mfgDate: "", expDate: "", dispatchQty: 0, dispatchDate: "", specs: [{ parameter: "Appearance", value: "", limit: "Pass" }] });
  const generatePdf = async (coa: any) => {
    const doc = new jsPDF();
    doc.text("Certificate of Analysis", 14, 15);
    doc.text(`Product: ${coa.productId}`, 14, 25);
    doc.text(`Party: ${coa.party}`, 14, 33);
    doc.text(`Lot: ${coa.lotNo}`, 14, 41);
    coa.specs.forEach((s: any, i: number) => doc.text(`${s.parameter}: ${s.value} (${s.limit})`, 14, 52 + i * 8));
    return doc.output("datauristring");
  };
  return <div className="space-y-3"><h2 className="text-xl font-semibold">COA</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{Object.keys(form).filter((k) => k !== "specs").map((k) => <input key={k} placeholder={k} value={form[k]} onChange={(e) => setForm({ ...form, [k]: ["dispatchQty"].includes(k) ? Number(e.target.value) : e.target.value })} />)}</div><div className="space-y-2 rounded border bg-white p-3">{form.specs.map((s: any, i: number) => <div className="grid grid-cols-3 gap-2" key={i}><input value={s.parameter} onChange={(e) => setForm({ ...form, specs: form.specs.map((x: any, idx: number) => idx === i ? { ...x, parameter: e.target.value } : x) })} /><input value={s.value} onChange={(e) => setForm({ ...form, specs: form.specs.map((x: any, idx: number) => idx === i ? { ...x, value: e.target.value } : x) })} /><input value={s.limit} onChange={(e) => setForm({ ...form, specs: form.specs.map((x: any, idx: number) => idx === i ? { ...x, limit: e.target.value } : x) })} /></div>)}<button className="bg-slate-200" onClick={() => setForm({ ...form, specs: [...form.specs, { parameter: "", value: "", limit: "" }] })}>+ Spec</button></div><button className="bg-brand-600 text-white" onClick={async () => { const pdfBase64 = await generatePdf(form); onSave("/api/coa", "POST", { ...form, pdfBase64 }); }}>Generate COA + Save</button><SimpleTable title="COA Records" rows={data.coas} cols={["productId", "party", "lotNo", "dispatchDate"]} /></div>;
}

function DispatchModule({ data, onSave, onAutomate }: any) {
  const [form, setForm] = useState<any>({ productId: data.products[0]?.id || "", qty: 0, party: "", invoiceNo: "", coaId: "", phone: "", date: "" });
  const generateSlip = (row: any) => {
    const doc = new jsPDF();
    doc.text("Dispatch Slip", 14, 15);
    doc.text(`Invoice: ${row.invoiceNo}`, 14, 26);
    doc.text(`Party: ${row.party}`, 14, 34);
    doc.text(`Product: ${row.productId}`, 14, 42);
    doc.text(`Qty: ${row.qty}`, 14, 50);
    doc.save(`dispatch-${row.invoiceNo}.pdf`);
  };
  return <div className="space-y-3"><h2 className="text-xl font-semibold">Dispatch</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{Object.keys(form).map((k) => <input key={k} placeholder={k} value={form[k]} onChange={(e) => setForm({ ...form, [k]: ["qty"].includes(k) ? Number(e.target.value) : e.target.value })} />)}</div><button className="bg-brand-600 text-white" onClick={async () => { const row = await onSave("/api/dispatch", "POST", form); if (row) { generateSlip(row); onAutomate({ type: "dispatch", payload: { party: row.party, product: row.productId, qty: row.qty, invoice: row.invoiceNo, date: row.date, phone: form.phone } }); } }}>Create Dispatch</button><SimpleTable title="Dispatch Records" rows={data.dispatches} cols={["productId", "qty", "party", "invoiceNo", "date"]} /></div>;
}

function PlannerModule({ data, onSave }: any) {
  const [form, setForm] = useState<any>({ party: "", productId: data.products[0]?.id || "", qty: 0, date: "" });
  return <div className="space-y-3"><h2 className="text-xl font-semibold">Dispatch Planner</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-5">{Object.keys(form).map((k) => <input key={k} placeholder={k} value={form[k]} onChange={(e) => setForm({ ...form, [k]: ["qty"].includes(k) ? Number(e.target.value) : e.target.value })} />)}<button className="bg-brand-600 text-white" onClick={() => onSave("/api/dispatch-planner", "POST", form)}>Plan</button></div><table className="w-full rounded bg-white text-sm"><thead><tr className="bg-slate-100"><th className="p-2">Party</th><th>Product</th><th>Qty</th><th>Date</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.dispatchPlanner.map((x: any) => <tr key={x.id} className={`border-b ${x.overdue ? "bg-red-50" : ""}`}><td className="p-2">{x.party}</td><td>{x.productId}</td><td>{x.qty}</td><td>{x.date}</td><td>{x.status}</td><td><button className="bg-blue-100" onClick={() => onSave("/api/dispatch", "POST", { productId: x.productId, qty: x.qty, party: x.party, invoiceNo: `AUTO-${Date.now()}`, plannerId: x.id })}>Convert</button></td></tr>)}</tbody></table></div>;
}

function PurchaseModule({ data, onSave }: any) {
  const [form, setForm] = useState<any>({ supplier: "", materialType: "raw", materialId: "", qty: 0, rate: 0, status: "open" });
  const materials = form.materialType === "raw" ? data.rawMaterials : data.packingMaterials;
  return <div className="space-y-3"><h2 className="text-xl font-semibold">Purchase Orders</h2><div className="grid grid-cols-2 gap-2 md:grid-cols-7"><input placeholder="supplier" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /><select value={form.materialType} onChange={(e) => setForm({ ...form, materialType: e.target.value, materialId: "" })}><option value="raw">raw</option><option value="packing">packing</option></select><select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}><option value="">material</option>{materials.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select><input type="number" placeholder="qty" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} /><input type="number" placeholder="rate" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} /><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="open">open</option><option value="received">received</option></select><button className="bg-brand-600 text-white" onClick={() => onSave("/api/purchase-orders", "POST", form)}>Create</button></div><table className="w-full rounded bg-white text-sm"><thead><tr className="bg-slate-100"><th className="p-2">Supplier</th><th>Type</th><th>Material</th><th>Qty</th><th>Rate</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.purchaseOrders.map((x: any) => <tr key={x.id} className="border-b"><td className="p-2">{x.supplier}</td><td>{x.materialType}</td><td>{x.materialId}</td><td>{x.qty}</td><td>{x.rate}</td><td>{x.status}</td><td>{x.status === "open" && <button className="bg-green-100" onClick={() => onSave("/api/purchase-orders", "PUT", { ...x, status: "received" })}>Mark Received</button>}</td></tr>)}</tbody></table></div>;
}
