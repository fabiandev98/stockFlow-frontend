<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "#imports";
import type { TableColumn } from "@nuxt/ui";
import type { CostAnalysis, CostAnalysisDetail, CostAnalysisEntry } from "~/types/dashboard";
import { formatPeso } from "~/utils/currency-format";
import { formatReadableDate } from "~/utils/date-format";
import { formatQuantity } from "~/utils/quantity-format";

const props = withDefaults(defineProps<{
  analysis: CostAnalysis;
  pending?: boolean;
}>(), {
  pending: false,
});
const emit = defineEmits<{ search: [] }>();
const searchInput = defineModel<string>("searchInput", { required: true });
const currentPage = defineModel<number>("currentPage", { required: true });
const { locale, t } = useI18n();
const expanded = ref<Record<string, boolean>>({});

watch(() => props.analysis.entries, () => { expanded.value = {}; });

const columns = computed<TableColumn<CostAnalysisEntry>[]>(() => [
  { id: "expand", header: "", enableSorting: false },
  { accessorKey: "occurred_on", header: t("dashboard.table.date"), enableSorting: false },
  { id: "category", header: t("reports.category"), enableSorting: false },
  { accessorKey: "operation_name", header: t("reports.cost_item"), enableSorting: false },
  { id: "quantity", header: t("purchases.quantity"), enableSorting: false, footer: () => "" },
  { accessorKey: "total_cost", header: t("reports.cost_total"), enableSorting: false, footer: () => "" },
]);

const detailColumns = computed<TableColumn<CostAnalysisDetail>[]>(() => [
  { accessorKey: "item_name", header: t("reports.cost_item"), enableSorting: false },
  { id: "batch", header: t("inventory.batch"), enableSorting: false },
  { id: "quantity", header: t("purchases.quantity"), enableSorting: false },
  { accessorKey: "unit_cost", header: t("purchases.unit_cost"), enableSorting: false },
  { accessorKey: "total_cost", header: t("reports.cost_total"), enableSorting: false },
]);
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="font-semibold">{{ $t("reports.cost_detail") }}</h2>
          <p class="mt-1 text-sm text-muted">{{ $t("reports.cost_detail_description") }}</p>
        </div>
        <form class="flex w-full gap-2 sm:w-auto" @submit.prevent="emit('search')">
          <UInput v-model="searchInput" class="min-w-0 flex-1 sm:w-72" icon="i-lucide-search" :placeholder="$t('reports.search_cost_entries')" />
          <UButton type="submit" icon="i-lucide-search" :loading="pending" :disabled="pending">{{ $t("common.search") }}</UButton>
        </form>
      </div>
    </template>

    <UTable v-model:expanded="expanded" :data="props.analysis.entries" :columns="columns" :loading="pending" :empty="$t('reports.no_cost_entries')" :expanded-options="{ getRowCanExpand: (row) => row.original.details.length > 1 }">
      <template #expand-cell="{ row }">
        <UButton v-if="row.getCanExpand()" color="neutral" variant="ghost" size="xs" :icon="row.getIsExpanded() ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" :aria-label="row.getIsExpanded() ? 'Collapse details' : 'Expand details'" @click="row.toggleExpanded()" />
      </template>
      <template #occurred_on-cell="{ row }"><span class="text-muted">{{ formatReadableDate(row.original.occurred_on, locale) }}</span></template>
      <template #category-cell="{ row }"><UBadge color="neutral" variant="subtle">{{ $t(`reports.cost_categories.${row.original.category}`) }}</UBadge></template>
      <template #operation_name-cell="{ row }"><span class="font-medium text-highlighted">{{ row.original.operation_name }}</span></template>
      <template #quantity-cell="{ row }"><span class="text-muted">{{ row.original.operation_quantity ? formatQuantity(row.original.operation_quantity) : "-" }}</span></template>
      <template #total_cost-cell="{ row }"><span class="font-semibold" :class="Number(row.original.total_cost) < 0 ? 'text-mint-900' : 'text-highlighted'">{{ formatPeso(row.original.total_cost) }}</span></template>
      <template #quantity-footer><span class="font-semibold text-highlighted">{{ $t("dashboard.table.total") }}</span></template>
      <template #total_cost-footer><span class="font-semibold text-highlighted">{{ formatPeso(props.analysis.summary.table_total) }}</span></template>
      <template #expanded="{ row }">
        <UTable :data="row.original.details" :columns="detailColumns">
          <template #batch-cell="{ row: detailRow }"><span class="text-muted">{{ detailRow.original.batch_id ? `#${detailRow.original.batch_id}` : "-" }}</span></template>
          <template #quantity-cell="{ row: detailRow }">{{ formatQuantity(detailRow.original.quantity, detailRow.original.unit) }}</template>
          <template #unit_cost-cell="{ row: detailRow }">{{ formatPeso(detailRow.original.unit_cost) }}</template>
          <template #total_cost-cell="{ row: detailRow }"><span class="font-medium">{{ formatPeso(detailRow.original.total_cost) }}</span></template>
        </UTable>
      </template>
    </UTable>

    <div v-if="props.analysis.entries_meta.total > props.analysis.entries_meta.per_page" class="mt-4 flex justify-end">
      <UPagination v-model:page="currentPage" :items-per-page="props.analysis.entries_meta.per_page" :total="props.analysis.entries_meta.total" />
    </div>
  </UCard>
</template>
