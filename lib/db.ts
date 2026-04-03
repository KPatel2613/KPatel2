import fs from "fs/promises";
import path from "path";
import { AppDb, BOM, COA, Dispatch, PlannerItem, Product, ProductionOrder, PurchaseOrder, StockItem } from "./types";

const DB_PATH = path.join(process.cwd(), "data", "db.json");

export async function readDb(): Promise<AppDb> {
  const raw = await fs.readFile(DB_PATH, "utf-8");
  return JSON.parse(raw);
}

export async function writeDb(db: AppDb) {
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2));
}

export const uid = (prefix: string) => `${prefix}_${Date.now()}_${Math.floor(Math.random() * 9999)}`;

export function upsert<T extends { id: string }>(list: T[], row: T): T[] {
  const index = list.findIndex((x) => x.id === row.id);
  if (index >= 0) {
    list[index] = row;
    return list;
  }
  return [row, ...list];
}

export function deleteById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

export function updateStock(item: StockItem, delta: number) {
  item.stock = Number((item.stock + delta).toFixed(3));
}

export function calculateBomTotal(bom: Pick<BOM, "raw" | "packing">) {
  const rawCost = bom.raw.reduce((sum, x) => sum + x.qty * x.rate, 0);
  const packingCost = bom.packing.reduce((sum, x) => sum + x.qty * x.rate, 0);
  return Number((rawCost + packingCost).toFixed(2));
}

export function generateLotNo(product: Product) {
  const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `${product.code}-${stamp}-${Math.floor(Math.random() * 1000)}`;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function applyProduction(db: AppDb, order: ProductionOrder) {
  const bom = db.boms.find((x) => x.productId === order.productId);
  if (!bom) throw new Error("BOM not found for product");

  for (const line of bom.raw) {
    const mat = db.rawMaterials.find((x) => x.id === line.materialId);
    if (!mat || mat.stock < line.qty * order.batchSize) throw new Error(`Insufficient raw stock: ${line.materialId}`);
  }
  for (const line of bom.packing) {
    const mat = db.packingMaterials.find((x) => x.id === line.materialId);
    if (!mat || mat.stock < line.qty * order.batchSize) throw new Error(`Insufficient packing stock: ${line.materialId}`);
  }

  bom.raw.forEach((line) => {
    const mat = db.rawMaterials.find((x) => x.id === line.materialId)!;
    updateStock(mat, -line.qty * order.batchSize);
  });
  bom.packing.forEach((line) => {
    const mat = db.packingMaterials.find((x) => x.id === line.materialId)!;
    updateStock(mat, -line.qty * order.batchSize);
  });

  const product = db.products.find((x) => x.id === order.productId)!;
  let fg = db.finishedGoods.find((x) => x.id === product.id);
  if (!fg) {
    fg = { id: product.id, name: product.name, unit: "Kg", stock: 0, rate: 0 };
    db.finishedGoods.push(fg);
  }
  updateStock(fg, order.batchSize);

  db.productionOrders.unshift(order);
  db.inventoryLog.unshift({ id: uid("log"), type: "production", note: `Produced ${order.batchSize} ${product.name}`, createdAt: new Date().toISOString() });
}

export function applyDispatch(db: AppDb, dispatch: Dispatch) {
  const fg = db.finishedGoods.find((x) => x.id === dispatch.productId);
  if (!fg || fg.stock < dispatch.qty) throw new Error("Insufficient finished goods stock");
  updateStock(fg, -dispatch.qty);
  db.dispatches.unshift(dispatch);
  db.inventoryLog.unshift({ id: uid("log"), type: "dispatch", note: `Dispatched ${dispatch.qty} ${fg.name}`, createdAt: new Date().toISOString() });
}

export function applyPurchaseReceive(db: AppDb, po: PurchaseOrder) {
  const list = po.materialType === "raw" ? db.rawMaterials : db.packingMaterials;
  const row = list.find((x) => x.id === po.materialId);
  if (!row) throw new Error("Material not found");
  updateStock(row, po.qty);
  db.inventoryLog.unshift({ id: uid("log"), type: "purchase", note: `Received ${po.qty} ${row.name}`, createdAt: new Date().toISOString() });
}

export function plannerOverdue(item: PlannerItem) {
  return item.status === "pending" && new Date(item.date) < new Date(todayIso());
}

export function lowStockCount(db: AppDb) {
  return db.rawMaterials.filter((x) => (x.min_stock ?? 0) > 0 && x.stock <= (x.min_stock ?? 0)).length;
}

export function dashboard(db: AppDb) {
  const calcValue = (rows: StockItem[]) => rows.reduce((sum, x) => sum + x.stock * x.rate, 0);
  const today = todayIso();
  return {
    rawStock: { qty: db.rawMaterials.reduce((s, x) => s + x.stock, 0), value: calcValue(db.rawMaterials) },
    packingStock: { qty: db.packingMaterials.reduce((s, x) => s + x.stock, 0), value: calcValue(db.packingMaterials) },
    finishedStock: { qty: db.finishedGoods.reduce((s, x) => s + x.stock, 0), value: calcValue(db.finishedGoods) },
    pendingDispatch: db.dispatchPlanner.filter((x) => x.status === "pending").length,
    lowStockAlerts: lowStockCount(db),
    todayDispatch: db.dispatches.filter((x) => x.date === today).length,
  };
}
