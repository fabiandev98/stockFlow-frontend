<script setup lang="ts">
import { z } from "zod";
import { FetchError } from "ofetch";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useProductModule,
  useRemoteOptions,
  useSaleModule,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { PERMISSION } from "~/constants/permissions";
import type { Product } from "~/types/product";
import type { Sale, SalePayload } from "~/types/sale";
import { formatPeso } from "~/utils/currency-format";
import { todayInputDate } from "~/utils/date-format";
import { focusFirstError } from "~/utils/form-errors";
import { formatQuantity } from "~/utils/quantity-format";

interface SaleFormItem {
  key: number;
  product_id: number;
  quantity: number;
}

const emit = defineEmits<{
  success: [sale: Sale];
}>();

const { t } = useI18n();
const toast = useToast();
const { fetchProducts } = useProductModule();
const { createSale } = useSaleModule();

const isSubmitting = ref<boolean>(false);
const nextItemKey = ref<number>(1);

const products = await useRemoteOptions("sale-form-products", (filters) =>
  fetchProducts({ filters: { is_active: true, in_stock: true, ...filters } })
);

const schema = z.object({
  sale_date: z.string().min(1, t("sales.validation.sale_date")),
  covers: z
    .union([z.literal(""), z.number().int().min(1)], {
      error: t("sales.validation.covers"),
    })
    .nullable(),
  discount_amount: z
    .number({ error: t("sales.validation.discount_amount") })
    .min(0, t("sales.validation.discount_amount")),
  tax_rate: z
    .number({ error: t("sales.validation.tax_rate") })
    .min(0, t("sales.validation.tax_rate"))
    .max(100, t("sales.validation.tax_rate")),
  notes: z.string().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.number(),
        quantity: z
          .number({ error: t("sales.validation.quantity") })
          .int(t("sales.validation.quantity"))
          .min(1, t("sales.validation.quantity")),
      })
    )
    .min(1, t("sales.validation.items")),
});

const state = reactive<{
  sale_date: string;
  covers: number | "" | null;
  discount_amount: number;
  tax_rate: number;
  notes: string | null;
  items: SaleFormItem[];
}>({
  sale_date: todayInputDate(),
  covers: null,
  discount_amount: 0,
  tax_rate: 0,
  notes: null,
  items: [],
});

const { markSaved } = useUnsavedChanges(state);

const subtotalAmount = computed<number>(() =>
  state.items.reduce((total, item) => {
    const product = selectedProduct(item);
    return total + item.quantity * Number(product?.sale_price ?? 0);
  }, 0)
);
const discountExceedsSubtotal = computed<boolean>(
  () => state.discount_amount > subtotalAmount.value
);
const taxableAmount = computed<number>(() =>
  Math.max(0, subtotalAmount.value - state.discount_amount)
);
const taxAmount = computed<number>(
  () => taxableAmount.value * (state.tax_rate / 100)
);
const totalAmount = computed<number>(() => taxableAmount.value + taxAmount.value);
const hasInsufficientStock = computed<boolean>(() =>
  state.items.some((item) => quantityExceedsAvailable(item))
);

function selectedProduct(item: SaleFormItem): Product | undefined {
  return products.find(item.product_id);
}

function productDescription(product: Product): string {
  return `${formatPeso(product.sale_price)} · ${t("products.available_to_sell")}: ${formatQuantity(product.available_to_sell ?? 0, "u")}`;
}

function availableToSell(item: SaleFormItem): number {
  return Number(selectedProduct(item)?.available_to_sell ?? 0);
}

function availableLabel(item: SaleFormItem): string {
  return formatQuantity(availableToSell(item), "u");
}

function quantityExceedsAvailable(item: SaleFormItem): boolean {
  return item.quantity > availableToSell(item);
}

function itemTotal(item: SaleFormItem): string {
  return formatPeso(item.quantity * Number(selectedProduct(item)?.sale_price ?? 0));
}

/** Choosing a product that is already listed adds one more unit of it. */
function addProduct(productId: number): void {
  const item = state.items.find((saleItem) => saleItem.product_id === productId);

  if (item) {
    item.quantity++;
  } else {
    state.items.push({
      key: nextItemKey.value++,
      product_id: productId,
      quantity: 1,
    });
  }
}

function removeItem(index: number): void {
  state.items.splice(index, 1);
}

function nullableText(value: string | null): string | null {
  return value && value.trim() !== "" ? value : null;
}

function payloadFromState(): SalePayload {
  return {
    sale_date: state.sale_date,
    covers: state.covers || null,
    discount_amount: state.discount_amount,
    tax_rate: state.tax_rate,
    notes: nullableText(state.notes),
    items: state.items.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
    })),
  };
}

async function onSubmit() {
  if (hasInsufficientStock.value || discountExceedsSubtotal.value) {
    toast.add({
      title: t("common.generic_error_title"),
      description: discountExceedsSubtotal.value
        ? t("sales.discount_exceeds_subtotal")
        : t("sales.quantity_exceeds_available"),
      color: "error",
    });

    return;
  }

  isSubmitting.value = true;

  try {
    const result = await createSale(payloadFromState());

    toast.add({
      title: t("common.crud.resource_created", {
        resource: `${t("sales.resource_name")} #${result.id}`,
      }),
      color: "success",
    });

    markSaved();
    emit("success", result);
  } catch (error: unknown) {
    toast.add({
      title: t("common.generic_error_title"),
      description:
        error instanceof FetchError
          ? t("common.generic_error", {
              context: `${error.statusCode} - ${
                error.data?.message ?? error.message
              }`,
            })
          : t("common.generic_unknown_error"),
      color: "error",
    });
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <!-- "relative" keeps hidden inputs inside the scroll area. -->
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="onSubmit"
    @error="focusFirstError"
  >
    <div class="max-w-4xl space-y-6">
      <SharedFormSection
        :title="$t('sales.sections.products')"
        :description="$t('sales.sections.products_help')"
      >
        <UFormField name="items" :label="$t('sales.search_product')" required>
          <SharedRemoteSelect
            :model-value="null"
            :source="products"
            :label="(product) => product.name"
            :description="productDescription"
            :placeholder="$t('sales.search_product_placeholder')"
            :empty-text="$t('sales.no_products_in_stock')"
            icon="i-lucide-search"
            size="lg"
            @update:model-value="addProduct"
          />
        </UFormField>

        <p
          v-if="state.items.length === 0"
          class="rounded-lg border border-dashed border-default p-6 text-center text-sm text-muted"
        >
          {{ $t("sales.no_items") }}
        </p>

        <ul v-else class="divide-y divide-default border-y border-default">
          <li
            v-for="(item, index) in state.items"
            :key="item.key"
            class="flex flex-wrap items-center gap-x-4 gap-y-3 py-4"
          >
            <div class="min-w-0 grow basis-full sm:basis-0">
              <p class="font-medium text-highlighted">
                {{ selectedProduct(item)?.name }}
              </p>
              <p class="mt-0.5 text-sm text-muted">
                {{ $t("sales.price_each", { price: formatPeso(selectedProduct(item)?.sale_price) }) }}
              </p>
              <p
                class="mt-0.5 text-sm"
                :class="quantityExceedsAvailable(item) ? 'text-error' : 'text-muted'"
              >
                {{ $t(quantityExceedsAvailable(item) ? "sales.only_available" : "sales.available", { quantity: availableLabel(item) }) }}
              </p>
            </div>

            <UFormField :name="`items.${index}.quantity`" class="w-36">
              <UInputNumber
                v-model="item.quantity"
                :min="1"
                :color="quantityExceedsAvailable(item) ? 'error' : 'primary'"
                :highlight="quantityExceedsAvailable(item)"
                :aria-label="$t('sales.quantity')"
                size="lg"
                class="w-full"
              />
            </UFormField>

            <p class="ml-auto min-w-24 text-right font-semibold text-highlighted">
              {{ itemTotal(item) }}
            </p>
            <UButton
              type="button"
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              :aria-label="$t('common.delete')"
              @click="removeItem(index)"
            />
          </li>
        </ul>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('sales.sections.payment')"
        :description="$t('sales.sections.payment_help')"
      >
        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <UFormField
            :label="$t('sales.discount_amount')"
            :help="$t('sales.hints.discount_amount')"
            :error="discountExceedsSubtotal ? $t('sales.discount_exceeds_subtotal') : undefined"
            name="discount_amount"
          >
            <UInput
              v-model.number="state.discount_amount"
              type="number"
              min="0"
              step="0.01"
              icon="i-lucide-dollar-sign"
              class="w-full"
            />
          </UFormField>

          <UFormField
            :label="$t('sales.tax_rate')"
            :help="$t('sales.hints.tax_rate')"
            name="tax_rate"
          >
            <UInput
              v-model.number="state.tax_rate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              icon="i-lucide-percent"
              class="w-full"
            />
          </UFormField>
        </div>

        <dl class="space-y-2 border-t border-default pt-4 text-sm">
          <div class="flex justify-between">
            <dt class="text-muted">{{ $t("sales.subtotal_amount") }}</dt>
            <dd>{{ formatPeso(subtotalAmount) }}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-muted">{{ $t("sales.discount_amount") }}</dt>
            <dd>-{{ formatPeso(state.discount_amount) }}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-muted">{{ $t("sales.tax_amount") }}</dt>
            <dd>{{ formatPeso(taxAmount) }}</dd>
          </div>
        </dl>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('sales.sections.details')"
        :description="$t('sales.sections.details_help')"
      >
        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <UFormField :label="$t('sales.sale_date')" name="sale_date" required>
            <UInput v-model="state.sale_date" type="date" class="w-full" />
          </UFormField>

          <UFormField
            :label="$t('sales.covers')"
            :help="$t('sales.hints.covers')"
            name="covers"
          >
            <UInput
              v-model.number="state.covers"
              type="number"
              min="1"
              step="1"
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField :label="$t('sales.notes')" name="notes">
          <UTextarea v-model="state.notes" :rows="2" class="w-full" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="$t('sales.register_sale')"
      :loading="isSubmitting"
      :disabled="hasInsufficientStock || discountExceedsSubtotal"
      cancel-to="/sales"
      :cancel-permission="PERMISSION.SALES_READ"
    >
      <div aria-live="polite">
        <p class="text-xs text-muted">{{ $t("sales.total_amount") }}</p>
        <p class="text-xl font-semibold text-highlighted">
          {{ formatPeso(totalAmount) }}
        </p>
      </div>
    </SharedFormActions>
  </UForm>
</template>
