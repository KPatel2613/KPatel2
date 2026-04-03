export type InventoryType = "raw" | "packing" | "finished";

export type StockItem = {
  id: string;
  name: string;
  unit: string;
  stock: number;
  rate: number;
  min_stock?: number;
};

export type Product = {
  id: string;
  name: string;
  code: string;
  yieldPercent: number;
};

export type BomLine = {
  materialId: string;
  qty: number;
  rate: number;
};

export type BOM = {
  id: string;
  productId: string;
  raw: BomLine[];
  packing: BomLine[];
  totalCost: number;
  yieldPercent: number;
};

export type ProductionOrder = {
  id: string;
  productId: string;
  batchSize: number;
  lotNo: string;
  status: "confirmed";
  createdAt: string;
};

export type CoaSpec = { parameter: string; value: string; limit: string };

export type COA = {
  id: string;
  productId: string;
  party: string;
  lotNo: string;
  mfgDate: string;
  expDate: string;
  dispatchQty: number;
  dispatchDate: string;
  specs: CoaSpec[];
  pdfBase64?: string;
};

export type Dispatch = {
  id: string;
  productId: string;
  qty: number;
  party: string;
  invoiceNo: string;
  date: string;
  coaId?: string;
};

export type PlannerItem = {
  id: string;
  party: string;
  productId: string;
  qty: number;
  date: string;
  status: "pending" | "completed";
};

export type PurchaseOrder = {
  id: string;
  supplier: string;
  materialType: "raw" | "packing";
  materialId: string;
  qty: number;
  rate: number;
  status: "open" | "received";
  createdAt: string;
};

export type AppDb = {
  rawMaterials: StockItem[];
  packingMaterials: StockItem[];
  finishedGoods: StockItem[];
  products: Product[];
  boms: BOM[];
  productionOrders: ProductionOrder[];
  coas: COA[];
  dispatches: Dispatch[];
  dispatchPlanner: PlannerItem[];
  purchaseOrders: PurchaseOrder[];
  inventoryLog: Array<{ id: string; type: string; note: string; createdAt: string }>;
};
