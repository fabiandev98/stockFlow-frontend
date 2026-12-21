import { useQueryBuilder } from "#imports";
import { InventoryRepository } from "~/repositories/inventory-repository";
import type {
  InventoryAlerts,
  InventoryMaterial,
  MaterialProcessing,
  MaterialProcessingPayload,
  MaterialProcessingBatchPayload,
  InventoryStockBatch,
  ProductStockMovement,
  ProductStockMovementPayload,
  StockMovement,
  StockMovementPayload,
} from "~/types/inventory";
import type { LaravelPaginationWrapper } from "~/types/pagination";
import type { ProductBatch } from "~/types/purchase";

export function useInventoryModule() {
  const inventoryRepo = new InventoryRepository();
  const { buildQueryString } = useQueryBuilder();

  async function fetchInventoryMaterials(params: {
    page?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<InventoryMaterial>> {
    const queryString = buildQueryString(params);
    return await inventoryRepo.materialSummary(queryString);
  }

  async function fetchInventoryAlerts(
    expirationWindowDays = 7
  ): Promise<InventoryAlerts> {
    return await inventoryRepo.alerts(expirationWindowDays);
  }

  async function fetchExpiredStockBatches(params: {
    page?: number;
    perPage?: number;
    filters?: Record<string, string | number | boolean>;
  }): Promise<LaravelPaginationWrapper<InventoryStockBatch>> {
    const queryString = buildQueryString(params);
    const perPage = params.perPage ? `per_page=${params.perPage}` : "";

    return await inventoryRepo.expiredBatches([queryString, perPage].filter(Boolean).join("&"));
  }

  async function fetchStockBatches(params: {
    page?: number;
    perPage?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<InventoryStockBatch>> {
    const queryString = buildQueryString(params);
    const perPage = params.perPage ? `per_page=${params.perPage}` : "";
    return await inventoryRepo.stockBatches([queryString, perPage].filter(Boolean).join("&"));
  }

  async function fetchStockBatchById(id: number): Promise<InventoryStockBatch> {
    return await inventoryRepo.stockBatchById(id);
  }

  async function fetchStockMovements(params: {
    page?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<StockMovement>> {
    const queryString = buildQueryString(params);
    return await inventoryRepo.stockMovements(queryString);
  }

  async function fetchProductBatches(params: {
    page?: number;
    perPage?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<ProductBatch>> {
    const queryString = buildQueryString(params);
    const perPage = params.perPage ? `per_page=${params.perPage}` : "";
    return await inventoryRepo.productBatches([queryString, perPage].filter(Boolean).join("&"));
  }

  async function fetchProductBatchById(id: number): Promise<ProductBatch> {
    return await inventoryRepo.productBatchById(id);
  }

  async function fetchProductStockMovements(params: {
    page?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<ProductStockMovement>> {
    return await inventoryRepo.productStockMovements(buildQueryString(params));
  }

  async function fetchProductWasteMovements(params: {
    page?: number;
    filters?: Record<string, string | number | boolean>;
    sort?: string;
  }): Promise<LaravelPaginationWrapper<ProductStockMovement>> {
    return await inventoryRepo.productWasteMovements(buildQueryString(params));
  }

  async function createStockMovement(
    payload: StockMovementPayload
  ): Promise<StockMovement> {
    return await inventoryRepo.storeStockMovement(payload);
  }

  async function createMaterialProcessing(
    payload: MaterialProcessingPayload
  ): Promise<MaterialProcessing> {
    return await inventoryRepo.storeMaterialProcessing(payload);
  }

  async function createMaterialProcessingBatch(
    payload: MaterialProcessingBatchPayload
  ): Promise<MaterialProcessing[]> {
    return await inventoryRepo.storeMaterialProcessingBatch(payload);
  }

  async function createProductStockMovement(
    payload: ProductStockMovementPayload
  ): Promise<ProductStockMovement> {
    return await inventoryRepo.storeProductStockMovement(payload);
  }

  return {
    fetchInventoryMaterials,
    fetchInventoryAlerts,
    fetchExpiredStockBatches,
    fetchStockBatches,
    fetchStockBatchById,
    fetchStockMovements,
    fetchProductBatches,
    fetchProductBatchById,
    fetchProductStockMovements,
    fetchProductWasteMovements,
    createStockMovement,
    createMaterialProcessing,
    createMaterialProcessingBatch,
    createProductStockMovement,
  };
}
