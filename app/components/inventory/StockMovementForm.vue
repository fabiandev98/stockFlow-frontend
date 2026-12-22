<script setup lang="ts">
import { z } from "zod";
import {
  computed,
  navigateTo,
  reactive,
  ref,
  useAsyncData,
  useI18n,
  useInventoryModule,
  useLocalePath,
  useRemoteOptions,
  useRoute,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { PERMISSION } from "~/constants/permissions";
import type {
  InventoryStockBatch,
  StockMovementPayload,
  StockMovementType,
} from "~/types/inventory";
import { apiErrorMessage } from "~/utils/api-errors";
import { formatDisplayDate } from "~/utils/date-format";
import { focusFirstError, requiredId } from "~/utils/form-errors";
import { formatQuantity } from "~/utils/quantity-format";

const MOVEMENT_TYPES = [
  "waste",
  "expired",
  "adjustment_out",
  "adjustment_in",
  "manual_out",
  "manual_in",
] as const satisfies StockMovementType[];

type MovementType = (typeof MOVEMENT_TYPES)[number];

const DECREASING_TYPES: MovementType[] = ["manual_out", "adjustment_out", "waste", "expired"];

const { t } = useI18n();
const lp = useLocalePath();
const route = useRoute();
const toast = useToast();
const { fetchStockBatches, fetchStockBatchById, createStockMovement } = useInventoryModule();

const isSubmitting = ref<boolean>(false);

// The alerts screen links here with the batch to discard already chosen.
const requestedBatchId = Number(route.query.batch) || null;
const { data: requestedBatch } = await useAsyncData(
  `stock-movement-form-batch-${requestedBatchId}`,
  async () =>
    requestedBatchId ? await fetchStockBatchById(requestedBatchId) : null
);

const stockBatches = await useRemoteOptions(
  "stock-movement-form-batches",
  (filters) =>
    fetchStockBatches({ filters: { status: "available", ...filters } }),
  [requestedBatch.value]
);

const schema = z.object({
  stock_batch_id: requiredId(t("inventory.form.validation.batch")),
  type: z.enum(MOVEMENT_TYPES),
  quantity: z
    .number({ error: t("inventory.form.validation.quantity") })
    .gt(0, t("inventory.form.validation.quantity")),
  reason: z.string().nullable(),
  movement_date: z.string().nullable(),
});

const state = reactive<Omit<StockMovementPayload, "type"> & { type: MovementType }>({
  stock_batch_id: requestedBatch.value?.id ?? null,
  type: route.query.type === "expired" || route.query.type === "waste"
    ? route.query.type
    : "adjustment_out",
  quantity: 1,
  reason: null,
  movement_date: null,
});

const { markSaved } = useUnsavedChanges(state);

const movementTypes = MOVEMENT_TYPES.map((type) => ({
  label: t(`inventory.movement_types.${type}`),
  description: t(`inventory.form.types_help.${type}`),
  value: type,
}));

const selectedBatch = computed<InventoryStockBatch | undefined>(() =>
  stockBatches.find(state.stock_batch_id)
);

const availableQuantity = computed<number>(() =>
  Number(selectedBatch.value?.available_quantity ?? 0)
);

const selectedBatchUnit = computed<string>(() => selectedBatch.value?.material?.unit ?? "");

const exceedsAvailableStock = computed<boolean>(
  () =>
    !!selectedBatch.value &&
    DECREASING_TYPES.includes(state.type) &&
    state.quantity > availableQuantity.value
);

const availableStockLabel = computed<string>(() =>
  formatQuantity(availableQuantity.value, selectedBatchUnit.value)
);

function batchLabel(batch: InventoryStockBatch): string {
  const material = batch.material?.name ?? `#${batch.material_id}`;
  const quantity = formatQuantity(batch.available_quantity);
  const unit = batch.material?.unit ?? "";

  return `#${batch.id} - ${material} (${quantity} ${unit})`;
}

function batchExpiration(batch: InventoryStockBatch): string | undefined {
  return batch.expiration_date
    ? `${t("common.expires_on")}: ${formatDisplayDate(batch.expiration_date)}`
    : undefined;
}

function nullableText(value: string | null): string | null {
  return value && value.trim() !== "" ? value.trim() : null;
}

async function onSubmit() {
  if (exceedsAvailableStock.value) return;

  isSubmitting.value = true;

  try {
    await createStockMovement({
      ...state,
      reason: nullableText(state.reason),
      movement_date: nullableText(state.movement_date),
    });

    toast.add({
      title: t("common.crud.resource_created", {
        resource: t("inventory.movement"),
      }),
      color: "success",
    });

    markSaved();
    await navigateTo(lp("/inventory/movements"));
  } catch (error: unknown) {
    toast.add({
      title: t("common.save_failed"),
      description: apiErrorMessage(error, t),
      color: "error",
    });
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <!-- "relative" keeps the hidden inputs of radios inside the scroll area. -->
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="onSubmit"
    @error="focusFirstError"
  >
    <div class="max-w-4xl space-y-6">
      <SharedFormSection
        :title="$t('inventory.form.sections.what')"
        :description="$t('inventory.form.sections.what_help')"
      >
        <UFormField name="type">
          <URadioGroup
            v-model="state.type"
            :items="movementTypes"
            variant="card"
            :aria-label="$t('inventory.movement_type')"
            :ui="{ fieldset: 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3', item: 'cursor-pointer' }"
          />
        </UFormField>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('inventory.form.sections.batch')"
        :description="$t('inventory.form.sections.batch_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField :label="$t('inventory.batch')" name="stock_batch_id" required>
            <SharedRemoteSelect
              v-model="state.stock_batch_id"
              :source="stockBatches"
              :label="batchLabel"
              :description="batchExpiration"
            />
          </UFormField>

          <UFormField
            :label="selectedBatchUnit ? $t('inventory.form.quantity_with_unit', { unit: selectedBatchUnit }) : $t('inventory.form.quantity')"
            :help="selectedBatch && !exceedsAvailableStock ? $t('inventory.available_quantity_hint', { quantity: availableStockLabel }) : undefined"
            :error="exceedsAvailableStock ? $t('inventory.quantity_exceeds_available', { available: availableStockLabel }) : undefined"
            name="quantity"
            required
          >
            <UInput
              v-model.number="state.quantity"
              type="number"
              min="0.01"
              step="0.01"
              class="w-full"
            />
          </UFormField>
        </div>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('inventory.form.sections.details')"
        :description="$t('inventory.form.sections.details_help')"
      >
        <UFormField
          :label="$t('inventory.movement_date')"
          name="movement_date"
          class="md:max-w-sm"
        >
          <UInput v-model="state.movement_date" type="datetime-local" class="w-full" />
        </UFormField>

        <UFormField :label="$t('inventory.reason')" name="reason">
          <UTextarea v-model="state.reason" :rows="2" class="w-full" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="$t('inventory.form.register')"
      :loading="isSubmitting"
      :disabled="exceedsAvailableStock"
      cancel-to="/inventory/movements"
      :cancel-permission="PERMISSION.STOCK_MOVEMENTS_READ"
    />
  </UForm>
</template>
