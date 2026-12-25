export type UserRole = 'seller' | 'storekeeper' | 'admin';

export interface StockItem {
  product_id: number;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  min_stock: number;
}

export interface Movement {
  id: number;
  product_id: number;
  type: 'receipt' | 'sale' | 'writeoff';
  quantity_delta: number;
  reason: string;
  created_at: string;
}

export interface AnalyticsSummary {
  revenue: number;
  profit: number;
  turnover_by_category: {
    category: string;
    sold_qty: number;
    current_stock: number;
    turnover_ratio: number;
  }[];
}
