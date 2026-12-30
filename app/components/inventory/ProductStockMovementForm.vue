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
import type { ProductBatch } from "~/types/purchase";
import type { ProductStockMovementPayload } from "~/types/inventory";
import { apiErrorMessage } from "~/utils/api-errors";
import { formatDisplayDate } from "~/utils/date-format";
import { focusFirstError, requiredId } from "~/utils/form-errors";
import { formatQuantity } from "~/utils/quantity-format";

const WASTE_TYPES = ["waste", "expired"] as const;

type ProductStockMovementFormState = Omit<
  ProductStockMovementPayload,
  "product_batch_id"
> & {
  product_batch_id: number | null;
};

const { t } = useI18n();
const lp = useLocalePath();
const route = useRoute();
const toast = useToast();
const { fetchProductBatches, fetchProductBatchById, createProductStockMovement } = useInventoryModule();
const isSubmitting = ref(false);

// The alerts screen links here with the batch to discard already chosen.
const requestedBatchId = Number(route.query.batch) || null;
const { data: requestedBatch } = await useAsyncData(
  `product-stock-movement-form-batch-${requestedBatchId}`,
  async () =>
    requestedBatchId ? await fetchProductBatchById(requestedBatchId) : null
);

const productBatches = await useRemoteOptions(
  "product-stock-movement-form-batches",
  (filters) => fetchProductBatches({ filters }),
  [requestedBatch.value]
);

const schema = z.object({
  product_batch_id: requiredId(t("inventory.form.validation.batch")),
  type: z.enum(WASTE_TYPES),
  quantity: z
    .number({ error: t("inventory.form.validation.quantity") })
    .gt(0, t("inventory.form.validation.quantity")),
  reason: z.string().trim().min(1, t("inventory.form.validation.reason")),
  movement_date: z.string().nullable(),
});

type Schema = z.output<typeof schema>;

const state = reactive<ProductStockMovementFormState>({
  product_batch_id: requestedBatch.value?.id ?? null,
  type: route.query.type === "expired" ? "expired" : "waste",
  quantity: 1,
  reason: "",
  movement_date: null,
});

const { markSaved } = useUnsavedChanges(state);

const wasteTypes = WASTE_TYPES.map((type) => ({
  label: t(`inventory.movement_types.${type}`),
  description: t(`inventory.form.types_help.${type}`),
  value: type,
}));

const selectedBatch = computed(() => productBatches.find(state.product_batch_id));
const availableQuantity = computed(() => Number(selectedBatch.value?.available_quantity ?? 0));
const exceedsAvailableStock = computed(() => !!selectedBatch.value && state.quantity > availableQuantity.value);
const availableStockLabel = computed(() => formatQuantity(availableQuantity.value));

function batchLabel(batch: ProductBatch): string {
  const product = batch.product?.name ?? `#${batch.product_id}`;
  return `#${batch.id} - ${product} (${formatQuantity(batch.available_quantity)})`;
}

function batchExpiration(batch: ProductBatch): string | undefined {
  return batch.expiration_date
    ? `${t("common.expires_on")}: ${formatDisplayDate(batch.expiration_date)}`
    : undefined;
}

async function onSubmit(event: { data: Schema }) {
  if (exceedsAvailableStock.value) return;

  isSubmitting.value = true;
  try {
    await createProductStockMovement({
      ...event.data,
      product_batch_id: event.data.product_batch_id!,
      reason: event.data.reason.trim(),
      movement_date: event.data.movement_date || null,
    });
    toast.add({ title: t("common.crud.resource_created", { resource: t("inventory.product_waste") }), color: "success" });
    markSaved();
    await navigateTo(lp("/inventory/product-movements"));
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
            :items="wasteTypes"
            variant="card"
            :aria-label="$t('inventory.movement_type')"
            :ui="{ fieldset: 'grid gap-3 sm:grid-cols-2', item: 'cursor-pointer' }"
          />
        </UFormField>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('inventory.form.sections.batch')"
        :description="$t('inventory.form.sections.product_batch_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField :label="$t('inventory.product_batch')" name="product_batch_id" required>
            <SharedRemoteSelect
              v-model="state.product_batch_id"
              :source="productBatches"
              :label="batchLabel"
              :description="batchExpiration"
            />
          </UFormField>

          <UFormField
            :label="$t('inventory.form.quantity')"
            :help="selectedBatch && !exceedsAvailableStock ? $t('inventory.available_quantity_hint', { quantity: availableStockLabel }) : undefined"
            :error="exceedsAvailableStock ? $t('inventory.quantity_exceeds_available', { available: availableStockLabel }) : undefined"
            name="quantity"
            required
          >
            <UInput v-model.number="state.quantity" type="number" min="0.01" step="0.01" class="w-full" />
          </UFormField>
        </div>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('inventory.form.sections.details')"
        :description="$t('inventory.form.sections.details_help')"
      >
        <UFormField :label="$t('inventory.reason')" name="reason" required>
          <UTextarea v-model="state.reason" :rows="2" class="w-full" />
        </UFormField>

        <UFormField
          :label="$t('inventory.movement_date')"
          name="movement_date"
          class="md:max-w-sm"
        >
          <UInput v-model="state.movement_date" type="datetime-local" class="w-full" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="$t('inventory.form.register_waste')"
      :loading="isSubmitting"
      :disabled="exceedsAvailableStock"
      cancel-to="/inventory/product-movements"
      :cancel-permission="PERMISSION.STOCK_MOVEMENTS_READ"
    />
  </UForm>
</template>
