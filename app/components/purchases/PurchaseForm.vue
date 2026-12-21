<script setup lang="ts">
import { z } from "zod";
import { FetchError } from "ofetch";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useMaterialModule,
  useProductModule,
  usePurchaseModule,
  useRemoteOptions,
  useSupplierModule,
  useToast,
  useUnsavedChanges,
} from "#imports";
import type { RemoteOptions } from "~/composables/useRemoteOptions";
import { PERMISSION } from "~/constants/permissions";
import type { Material } from "~/types/material";
import type { Product } from "~/types/product";
import type { Purchase, PurchasePayload } from "~/types/purchase";
import { formatPeso } from "~/utils/currency-format";
import { todayInputDate } from "~/utils/date-format";
import { focusFirstError } from "~/utils/form-errors";

/**
 * A material or product in the search box. Their ids can repeat, so products
 * use the negative of theirs.
 */
interface PurchasableOption {
  id: number;
  name: string;
  detail: string;
}

interface PurchaseFormItem {
  key: number;
  material_id: number | null;
  product_id: number | null;
  quantity: number;
  unit_cost: number;
  expiration_date: string | null;
}

const props = defineProps<{
  purchase?: Purchase;
}>();

const emit = defineEmits<{
  success: [purchase: Purchase];
}>();

const { t } = useI18n();
const toast = useToast();
const { fetchSuppliers } = useSupplierModule();
const { fetchMaterials } = useMaterialModule();
const { fetchProducts } = useProductModule();
const { createPurchase, updatePurchase } = usePurchaseModule();

const isUpdating = computed<boolean>(() => !!props.purchase);
const isSubmitting = ref<boolean>(false);
const nextItemKey = ref<number>(1);

const suppliers = await useRemoteOptions(
  "purchase-form-suppliers",
  (filters) => fetchSuppliers({ filters }),
  [props.purchase?.supplier]
);
const materials = await useRemoteOptions(
  "purchase-form-materials",
  (filters) =>
    fetchMaterials({ filters: { processing_type: "raw", ...filters } }),
  props.purchase?.items?.map((item) => item.material)
);
const products = await useRemoteOptions(
  "purchase-form-products",
  (filters) =>
    fetchProducts({
      filters: { is_composed: false, is_active: true, ...filters },
    }),
  props.purchase?.items?.map((item) => item.product)
);

function toOptions(materialList: Material[], productList: Product[]): PurchasableOption[] {
  return [
    ...materialList.map((material) => ({
      id: material.id,
      name: material.name,
      detail: `${t("purchases.item_types.material")} · ${material.unit}`,
    })),
    ...productList.map((product) => ({
      id: -product.id,
      name: product.name,
      detail: t("purchases.item_types.product"),
    })),
  ];
}

const purchasables: RemoteOptions<PurchasableOption> = {
  initial: {
    items: toOptions(materials.initial.items, products.initial.items),
    total: materials.initial.total + products.initial.total,
  },
  search: async (term) => {
    const [materialPage, productPage] = await Promise.all([
      materials.search(term),
      products.search(term),
    ]);

    return {
      items: toOptions(materialPage.items, productPage.items),
      total: materialPage.total + productPage.total,
    };
  },
  // Choosing one adds a line right away, so the box never shows a selection.
  find: () => undefined,
};

const schema = z.object({
  supplier_id: z.number().nullable(),
  purchase_date: z.string().min(1, t("purchases.validation.purchase_date")),
  notes: z.string().nullable(),
  items: z
    .array(
      z
        .object({
          material_id: z.number().nullable(),
          product_id: z.number().nullable(),
          quantity: z
            .number({ error: t("purchases.validation.quantity") })
            .min(0.01, t("purchases.validation.quantity")),
          unit_cost: z
            .number({ error: t("purchases.validation.unit_cost") })
            .min(0, t("purchases.validation.unit_cost")),
          expiration_date: z.string().nullable(),
        })
        .refine(
          (item) => {
            const material = materials.find(item.material_id);

            return (
              !material?.is_perishable ||
              !!material.default_expiration_days ||
              !!item.expiration_date
            );
          },
          {
            path: ["expiration_date"],
            message: t("purchases.validation.expiration_date"),
          }
        )
    )
    .min(1, t("purchases.validation.items")),
});

function createItem(item: Partial<PurchaseFormItem>): PurchaseFormItem {
  return {
    key: nextItemKey.value++,
    material_id: item.material_id ?? null,
    product_id: item.product_id ?? null,
    quantity: item.quantity ?? 1,
    unit_cost: item.unit_cost ?? 0,
    expiration_date: item.expiration_date ?? null,
  };
}

const state = reactive<{
  supplier_id: number | null;
  purchase_date: string;
  notes: string | null;
  items: PurchaseFormItem[];
}>({
  supplier_id: props.purchase?.supplier_id ?? null,
  purchase_date: props.purchase?.purchase_date?.slice(0, 10) ?? todayInputDate(),
  notes: props.purchase?.notes ?? null,
  items:
    props.purchase?.items?.map((item) =>
      createItem({
        material_id: item.material_id,
        product_id: item.product_id,
        quantity: Number(item.quantity),
        unit_cost: Number(item.unit_cost),
        expiration_date: item.expiration_date?.slice(0, 10) ?? null,
      })
    ) ?? [],
});

const { markSaved } = useUnsavedChanges(state);

const totalCost = computed<number>(() =>
  state.items.reduce((total, item) => total + item.quantity * item.unit_cost, 0)
);

function selectedMaterial(item: PurchaseFormItem): Material | undefined {
  return materials.find(item.material_id);
}

function itemName(item: PurchaseFormItem): string {
  return (selectedMaterial(item) ?? products.find(item.product_id))?.name ?? "—";
}

function itemDetail(item: PurchaseFormItem): string {
  return item.material_id
    ? t("purchases.item_types.material")
    : t("purchases.item_types.product");
}

/** Products may expire or not; materials only when they are perishable. */
function canExpire(item: PurchaseFormItem): boolean {
  return item.product_id !== null || !!selectedMaterial(item)?.is_perishable;
}

function expirationHelp(item: PurchaseFormItem): string | undefined {
  const material = selectedMaterial(item);
  if (!material) return t("purchases.expiration_optional");

  return material.default_expiration_days
    ? t("purchases.expiration_default", {
        days: material.default_expiration_days,
      })
    : undefined;
}

function itemTotal(item: PurchaseFormItem): string {
  return formatPeso(item.quantity * item.unit_cost);
}

function itemUnit(item: PurchaseFormItem): string {
  return item.product_id ? "u" : selectedMaterial(item)?.unit ?? "";
}

function quantityLabel(item: PurchaseFormItem): string {
  const unit = itemUnit(item);

  return unit ? `${t("purchases.quantity")} (${unit})` : t("purchases.quantity");
}

function selectInitialZero(event: FocusEvent): void {
  const input = event.target;

  if (input instanceof HTMLInputElement && Number(input.value) === 0) {
    input.select();
  }
}

function addItem(optionId: number): void {
  state.items.push(
    createItem(
      optionId > 0 ? { material_id: optionId } : { product_id: -optionId }
    )
  );
}

function removeItem(index: number): void {
  state.items.splice(index, 1);
}

function nullableText(value: string | null): string | null {
  return value && value.trim() !== "" ? value : null;
}

function payloadFromState(): PurchasePayload {
  return {
    supplier_id: state.supplier_id,
    purchase_date: state.purchase_date,
    notes: nullableText(state.notes),
    items: state.items.map((item) => ({
      material_id: item.material_id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_cost: item.unit_cost,
      expiration_date: canExpire(item)
        ? nullableText(item.expiration_date)
        : null,
    })),
  };
}

async function onSubmit() {
  isSubmitting.value = true;

  try {
    const payload = payloadFromState();

    const result = isUpdating.value
      ? await updatePurchase(props.purchase!.id, payload)
      : await createPurchase(payload);

    toast.add({
      title: t(
        isUpdating.value
          ? "common.crud.resource_updated"
          : "common.crud.resource_created",
        { resource: t("purchases.resource_name") }
      ),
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
    <div class="max-w-5xl space-y-6">
      <SharedFormSection
        :title="$t('purchases.sections.details')"
        :description="$t('purchases.sections.details_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField :label="$t('purchases.supplier')" name="supplier_id">
            <SharedRemoteSelect
              v-model="state.supplier_id"
              :source="suppliers"
              :label="(supplier) => supplier.name"
            />
          </UFormField>

          <UFormField
            :label="$t('purchases.purchase_date')"
            :help="$t('purchases.hints.purchase_date')"
            name="purchase_date"
            required
          >
            <UInput v-model="state.purchase_date" type="date" class="w-full" />
          </UFormField>
        </div>

        <UFormField :label="$t('purchases.notes')" name="notes">
          <UTextarea v-model="state.notes" :rows="2" class="w-full" />
        </UFormField>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('purchases.sections.items')"
        :description="$t('purchases.sections.items_help')"
      >
        <UFormField name="items" :label="$t('purchases.search_item')" required>
          <SharedRemoteSelect
            :model-value="null"
            :source="purchasables"
            :label="(option) => option.name"
            :description="(option) => option.detail"
            :placeholder="$t('purchases.search_item_placeholder')"
            icon="i-lucide-search"
            size="lg"
            @update:model-value="addItem"
          />
        </UFormField>

        <p
          v-if="state.items.length === 0"
          class="rounded-lg border border-dashed border-default p-6 text-center text-sm text-muted"
        >
          {{ $t("purchases.no_items") }}
        </p>

        <!-- Sized by its own width, which also depends on the side menu. -->
        <ul v-else class="@container divide-y divide-default border-y border-default">
          <li
            v-for="(item, index) in state.items"
            :key="item.key"
            class="grid grid-cols-2 items-start gap-x-4 gap-y-3 py-4 @3xl:grid-cols-[minmax(0,1fr)_7rem_8.5rem_11rem_7rem_2rem]"
          >
            <div class="col-span-2 min-w-0 @3xl:col-span-1 @3xl:pt-6">
              <p class="font-medium text-highlighted">{{ itemName(item) }}</p>
              <p class="mt-0.5 text-sm text-muted">{{ itemDetail(item) }}</p>
            </div>

            <UFormField
              :label="quantityLabel(item)"
              :name="`items.${index}.quantity`"
            >
              <UInput
                v-model.number="item.quantity"
                type="number"
                min="0.01"
                step="0.01"
                class="w-full"
              />
            </UFormField>

            <UFormField
              :label="$t('purchases.unit_cost')"
              :name="`items.${index}.unit_cost`"
            >
              <UInput
                v-model.number="item.unit_cost"
                type="number"
                min="0"
                step="0.01"
                icon="i-lucide-dollar-sign"
                class="w-full"
                @focus="selectInitialZero"
              />
            </UFormField>

            <UFormField
              v-if="canExpire(item)"
              :label="$t('purchases.expires')"
              :help="expirationHelp(item)"
              :name="`items.${index}.expiration_date`"
              class="col-span-2 @3xl:col-span-1"
            >
              <UInput
                v-model="item.expiration_date"
                type="date"
                class="w-full"
              />
            </UFormField>
            <p
              v-else
              class="col-span-2 text-sm text-muted @3xl:col-span-1 @3xl:pt-7"
            >
              {{ $t("purchases.does_not_expire") }}
            </p>

            <p class="self-center font-semibold text-highlighted @3xl:self-start @3xl:pt-7 @3xl:text-right">
              {{ itemTotal(item) }}
            </p>
            <UButton
              type="button"
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              class="justify-self-end @3xl:mt-6"
              :aria-label="$t('common.delete')"
              @click="removeItem(index)"
            />
          </li>
        </ul>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('purchases.save') : $t('purchases.register')"
      :loading="isSubmitting"
      cancel-to="/purchases"
      :cancel-permission="PERMISSION.PURCHASES_READ"
    >
      <div aria-live="polite">
        <p class="text-xs text-muted">{{ $t("purchases.total_cost") }}</p>
        <p class="text-xl font-semibold text-highlighted">
          {{ formatPeso(totalCost) }}
        </p>
      </div>
    </SharedFormActions>
  </UForm>
</template>
