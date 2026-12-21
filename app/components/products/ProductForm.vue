<script setup lang="ts">
import { z } from "zod";
import { FetchError } from "ofetch";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useMaterialModule,
  useProductCategoryModule,
  useProductModule,
  useRemoteOptions,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { PERMISSION } from "~/constants/permissions";
import type { Product, ProductPayload } from "~/types/product";
import { formatPeso } from "~/utils/currency-format";
import { focusFirstError } from "~/utils/form-errors";

interface ProductFormComposition {
  key: number;
  material_id: number | null;
  quantity_required: number;
  unit: string;
}

type ProductKind = "composed" | "simple";

const props = defineProps<{
  product?: Product;
}>();

const emit = defineEmits<{
  success: [product: Product];
}>();

const { t } = useI18n();
const toast = useToast();
const { fetchProductCategories } = useProductCategoryModule();
const { fetchMaterials } = useMaterialModule();
const { createProduct, updateProduct } = useProductModule();

const isUpdating = computed<boolean>(() => !!props.product);
const isSubmitting = ref<boolean>(false);
const nextCompositionKey = ref<number>(1);

const categories = await useRemoteOptions(
  "product-form-categories",
  (filters) => fetchProductCategories({ filters }),
  [props.product?.category]
);
const materials = await useRemoteOptions(
  "product-form-materials",
  (filters) => fetchMaterials({ filters }),
  props.product?.compositions?.map((composition) => composition.material)
);

const schema = z.object({
  product_category_id: z.number().nullable(),
  name: z.string().trim().min(2, t("products.validation.name")),
  sale_price: z
    .number({ error: t("products.validation.sale_price") })
    .min(0, t("products.validation.sale_price")),
  is_composed: z.boolean(),
  is_active: z.boolean(),
  compositions: z.array(
    z.object({
      material_id: z.number().nullable(),
      quantity_required: z
        .number({ error: t("products.validation.quantity") })
        .min(0.01, t("products.validation.quantity")),
      unit: z.string().min(1),
    })
  ),
}).superRefine((data, context) => {
  if (!data.is_composed) return;

  const selectedIds = new Set<number>();
  data.compositions.forEach((composition, index) => {
    if (composition.material_id === null) {
      context.addIssue({
        code: "custom",
        message: t("products.validation.material"),
        path: ["compositions", index, "material_id"],
      });
      return;
    }

    if (selectedIds.has(composition.material_id)) {
      context.addIssue({
        code: "custom",
        message: t("products.duplicate_composition_material"),
        path: ["compositions", index, "material_id"],
      });
    }

    selectedIds.add(composition.material_id);
  });
});

function createComposition(
  composition?: Partial<ProductFormComposition>
): ProductFormComposition {
  return {
    key: nextCompositionKey.value++,
    material_id: composition?.material_id ?? null,
    quantity_required: composition?.quantity_required ?? 1,
    unit: composition?.unit ?? "u",
  };
}

const state = reactive<{
  product_category_id: number | null;
  name: string;
  sale_price: number;
  is_composed: boolean;
  is_active: boolean;
  compositions: ProductFormComposition[];
}>({
  product_category_id: props.product?.product_category_id ?? null,
  name: props.product?.name ?? "",
  sale_price: Number(props.product?.sale_price ?? 0),
  is_composed: props.product?.is_composed ?? true,
  is_active: props.product?.is_active ?? true,
  compositions:
    props.product?.compositions?.map((composition) =>
      createComposition({
        material_id: composition.material_id,
        quantity_required: Number(composition.quantity_required),
        unit: composition.unit,
      })
    ) ?? [createComposition()],
});

const { markSaved } = useUnsavedChanges(state);

const canAddComposition = computed(
  () =>
    state.compositions.filter((composition) => composition.material_id !== null)
      .length < materials.initial.total
);
const formattedSalePrice = computed<string>(() => formatPeso(state.sale_price));
const productKind = computed<ProductKind>({
  get: () => (state.is_composed ? "composed" : "simple"),
  set: (value) => {
    state.is_composed = value === "composed";
  },
});
const productKindItems = computed(() => [
  {
    label: t("products.kind.composed"),
    description: t("products.kind.composed_help"),
    value: "composed",
  },
  {
    label: t("products.kind.simple"),
    description: t("products.kind.simple_help"),
    value: "simple",
  },
]);

function handleMaterialChange({ index, materialId }: { index: number; materialId: number | null }): void {
  const material = materials.find(materialId);
  if (material) {
    state.compositions[index].unit = material.unit;
  }
}

function updateCompositions(compositions: ProductFormComposition[]): void { state.compositions = compositions; }

function addComposition(): void {
  if (!canAddComposition.value) return;

  state.compositions.push(createComposition());
}

function removeComposition(index: number): void {
  if (state.compositions.length === 1) return;
  state.compositions.splice(index, 1);
}

function payloadFromState(): ProductPayload {
  return {
    product_category_id: state.product_category_id,
    name: state.name,
    sale_price: state.sale_price,
    is_composed: state.is_composed,
    is_active: state.is_active,
    compositions: state.is_composed
      ? state.compositions.map((composition) => ({
          material_id: composition.material_id,
          quantity_required: composition.quantity_required,
          unit: composition.unit,
        }))
      : [],
  };
}

async function onSubmit() {
  isSubmitting.value = true;

  try {
    const payload = payloadFromState();

    const result = isUpdating.value
      ? await updateProduct(props.product!.id, payload)
      : await createProduct(payload);

    toast.add({
      title: t(
        isUpdating.value
          ? "common.crud.resource_updated"
          : "common.crud.resource_created",
        { resource: result.name }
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
  <!-- "relative" keeps the hidden inputs of radios and switches inside the scroll area. -->
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="onSubmit"
    @error="focusFirstError"
  >
    <div class="max-w-4xl space-y-6">
      <SharedFormSection
        :title="$t('products.sections.kind')"
        :description="$t('products.sections.kind_help')"
      >
        <UFormField name="is_composed">
          <URadioGroup
            v-model="productKind"
            :items="productKindItems"
            variant="card"
            :aria-label="$t('products.product_type')"
            :ui="{ fieldset: 'grid gap-3 sm:grid-cols-2', item: 'cursor-pointer' }"
          />
        </UFormField>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('products.sections.basics')"
        :description="$t('products.sections.basics_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField
            :label="$t('products.name')"
            :help="$t('products.hints.name')"
            name="name"
            required
          >
            <UInput v-model="state.name" class="w-full" />
          </UFormField>

          <UFormField
            :label="$t('products.category')"
            name="product_category_id"
          >
            <SharedRemoteSelect
              v-model="state.product_category_id"
              :source="categories"
              :label="(category) => category.name"
            />
          </UFormField>

          <UFormField
            :label="$t('products.sale_price')"
            :help="`${formattedSalePrice} · ${$t('products.hints.sale_price')}`"
            name="sale_price"
            required
          >
            <UInput
              v-model.number="state.sale_price"
              type="number"
              min="0"
              step="0.01"
              icon="i-lucide-dollar-sign"
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField name="is_active">
          <USwitch
            v-model="state.is_active"
            :label="$t('products.is_active')"
            :description="$t('products.is_active_help')"
          />
        </UFormField>
      </SharedFormSection>

      <SharedMaterialCompositionList
        v-if="state.is_composed"
        :items="state.compositions"
        :materials="materials"
        :title="$t('products.compositions')"
        :description="$t('products.compositions_help')"
        :add-label="$t('products.add_composition')"
        :material-label="$t('products.material')"
        :quantity-label="$t('products.quantity_required')"
        :unit-label="$t('products.unit')"
        :action-label="$t('common.delete')"
        quantity-key="quantity_required"
        field-prefix="compositions"
        :can-add="canAddComposition"
        prevent-duplicates
        :minimum="0.01"
        :step="0.01"
        @add="addComposition"
        @remove="removeComposition"
        @update:items="updateCompositions"
        @material-change="handleMaterialChange"
      />
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('products.save') : $t('products.create')"
      :loading="isSubmitting"
      cancel-to="/products"
      :cancel-permission="PERMISSION.PRODUCTS_READ"
    />
  </UForm>
</template>
