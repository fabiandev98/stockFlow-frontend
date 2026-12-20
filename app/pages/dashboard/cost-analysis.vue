<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { definePageMeta, useDashboardModule, useDashboardPeriod, useLazyAsyncData } from "#imports";
import { PERMISSION } from "~/constants/permissions";
import type { CostAnalysisParams } from "~/types/dashboard";

definePageMeta({ middleware: ["auth-guard"], permissions: [PERMISSION.INVENTORY_READ] });

const { fetchCostAnalysis } = useDashboardModule();
const { selectedPeriod, customStartDate, customEndDate, params } = useDashboardPeriod();
const isClientReady = ref(false);
const searchInput = ref("");
const appliedSearch = ref("");
const currentPage = ref(1);
const entriesPerPage = 25;
const analysisParams = computed<CostAnalysisParams>(() => ({
  ...params.value,
  global: appliedSearch.value || undefined,
  page: currentPage.value,
  per_page: entriesPerPage,
}));

function applySearch(): void {
  appliedSearch.value = searchInput.value.trim();
  currentPage.value = 1;
}

watch(params, () => { currentPage.value = 1; });

onMounted(() => { isClientReady.value = true; });

const { data: analysis, pending } = useLazyAsyncData(
  "cost-analysis",
  () => fetchCostAnalysis(analysisParams.value),
  { watch: [analysisParams], server: false, dedupe: "cancel" },
);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div>
        <h1 class="text-2xl font-semibold text-highlighted">{{ $t("reports.cost_analysis_title") }}</h1>
        <p class="mt-1 text-sm text-muted">{{ $t("reports.cost_analysis_description") }}</p>
      </div>
      <ClientOnly>
        <DashboardPeriodFilters v-model:period="selectedPeriod" v-model:start-date="customStartDate" v-model:end-date="customEndDate" />
        <template #fallback><USkeleton class="h-10 w-56" /></template>
      </ClientOnly>
    </div>

    <UCard v-if="!isClientReady || !analysis">
      <template #header><USkeleton class="h-5 w-40" /></template>
      <USkeleton class="h-72 w-full" />
    </UCard>
    <template v-else>
      <DashboardDataTable
        v-model:search-input="searchInput"
        v-model:current-page="currentPage"
        :analysis="analysis"
        :pending="pending"
        @search="applySearch"
      />

      <UAlert color="info" variant="subtle" icon="i-lucide-info">
        <template #title>{{ $t("reports.cost_analysis_note_title") }}</template>
        <template #description>{{ $t("reports.cost_analysis_note") }}</template>
      </UAlert>
    </template>
  </div>
</template>
