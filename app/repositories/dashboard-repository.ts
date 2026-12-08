import { Repository } from "./repository";
import type {
  CostAnalysis,
  CostAnalysisParams,
  DashboardExecutiveSummary,
  DashboardSummary,
  DashboardSummaryParams,
} from "~/types/dashboard";

export class DashboardRepository extends Repository {
  costAnalysis(params: CostAnalysisParams) {
    const query = new URLSearchParams();
    if (params.start_date) query.set("start_date", params.start_date);
    if (params.end_date) query.set("end_date", params.end_date);
    if (params.categories?.length) query.set("categories", params.categories.join(","));
    if (params.global) query.set("filter[global]", params.global);
    if (params.page) query.set("page", String(params.page));
    if (params.per_page) query.set("per_page", String(params.per_page));

    const queryString = query.toString();

    return this.api<CostAnalysis>(`/dashboard/cost-analysis${queryString ? `?${queryString}` : ""}`, { method: "GET" });
  }

  summary(params: DashboardSummaryParams) {
    const query = new URLSearchParams();

    if (params.start_date) query.set("start_date", params.start_date);
    if (params.end_date) query.set("end_date", params.end_date);
    if (params.expiration_window_days) {
      query.set("expiration_window_days", String(params.expiration_window_days));
    }

    const queryString = query.toString();
    const endpoint = queryString
      ? `/dashboard/summary?${queryString}`
      : "/dashboard/summary";

    return this.api<DashboardSummary>(endpoint, {
      method: "GET",
    });
  }

  executiveSummary(params: DashboardSummaryParams) {
    const query = new URLSearchParams();
    if (params.start_date) query.set("start_date", params.start_date);
    if (params.end_date) query.set("end_date", params.end_date);
    if (params.expiration_window_days) query.set("expiration_window_days", String(params.expiration_window_days));
    query.set("compare", "true");

    return this.api<DashboardExecutiveSummary>(`/dashboard/summary?${query.toString()}`, { method: "GET" });
  }
}
