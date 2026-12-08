export interface DashboardPeriod {
  start_date: string;
  end_date: string;
  expiration_window_days: number;
}

export interface DashboardSalesMetrics {
  total: string;
  count: number;
  items_sold: number;
}

export interface DashboardProfitabilityMetrics {
  gross_sales: string;
  discounts: string;
  net_sales: string;
  taxes: string;
  cogs: string;
  gross_profit: string;
  food_cost_percentage: string;
  gross_margin_percentage: string;
  waste_cost: string;
  actual_food_cost: string;
  actual_food_cost_percentage: string;
  adjusted_gross_profit: string;
}

export interface DashboardPurchaseMetrics {
  total: string;
  count: number;
  items_purchased: number;
}

export interface DashboardInventoryMetrics {
  low_stock_materials: number;
  inventory_value: string;
  expired_batches: number;
  expiring_batches: number;
}

export interface DashboardTopProduct {
  product_id: number;
  product_name: string;
  quantity: string;
  total: string;
}

export interface DashboardDailyMetric {
  date: string;
  total: string;
  count: number;
  items: string;
}

export interface DashboardTopSupplier {
  supplier_id: number | null;
  supplier_name: string | null;
  purchases_count: number;
  total: string;
}

export interface DashboardSummary {
  period: DashboardPeriod;
  sales: DashboardSalesMetrics;
  profitability: DashboardProfitabilityMetrics;
  purchases: DashboardPurchaseMetrics;
  inventory: DashboardInventoryMetrics;
  top_products: DashboardTopProduct[];
  sales_by_day: DashboardDailyMetric[];
  purchases_by_day: DashboardDailyMetric[];
  top_suppliers: DashboardTopSupplier[];
}

export interface DashboardExecutiveSummary {
  current: DashboardSummary;
  previous: DashboardSummary;
}

export interface DashboardSummaryParams {
  start_date?: string;
  end_date?: string;
  expiration_window_days?: number;
}

export type CostAnalysisCategory = "sales" | "production" | "waste" | "adjustments" | "purchases";

export interface CostAnalysisSummary {
  selected_total: string;
  table_total: string;
  operating_cost: string;
  net_sales: string;
  food_cost_percentage: string | null;
}

export interface CostAnalysisCategoryTotal {
  key: CostAnalysisCategory;
  total: string;
}

export interface CostAnalysisDetail {
  item_name: string;
  batch_id: number | null;
  quantity: string;
  unit: string;
  unit_cost: string;
  total_cost: string;
}

export interface CostAnalysisEntry {
  operation_key: string;
  operation_source: string;
  operation_id: number;
  operation_name: string;
  operation_quantity: string | null;
  occurred_on: string;
  category: CostAnalysisCategory;
  type: string;
  reference_id: number;
  total_cost: string;
  details: CostAnalysisDetail[];
}

export interface CostAnalysis {
  period: Pick<DashboardPeriod, "start_date" | "end_date">;
  selected_categories: CostAnalysisCategory[];
  summary: CostAnalysisSummary;
  categories: CostAnalysisCategoryTotal[];
  entries: CostAnalysisEntry[];
  entries_meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
  };
}

export interface CostAnalysisParams extends Pick<DashboardSummaryParams, "start_date" | "end_date"> {
  categories?: CostAnalysisCategory[];
  global?: string;
  page?: number;
  per_page?: number;
}
