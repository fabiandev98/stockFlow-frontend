<script setup lang="ts">
import { z } from "zod";
import { FetchError } from "ofetch";
import {
  computed,
  reactive,
  ref,
  useAsyncData,
  useI18n,
  useMaterialModule,
  useProductCategoryModule,
  useProductModule,
  useToast,
} from "#imports";
import type { Material } from "~/types/material";
import type { Product, ProductPayload } from "~/types/product";
import { formatPeso } from "~/utils/currency-format";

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

const { data: categories } = await useAsyncData("product-form-categories", () =>
  fetchProductCategories({})
);
const { data: materials } = await useAsyncData("product-form-materials", () =>
  fetchMaterials({})
);

const schema = z.object({
  product_category_id: z.number().nullable(),
  name: z.string().min(2),
  sale_price: z.number().min(0),
  is_composed: z.boolean(),
  is_active: z.boolean(),
  compositions: z.array(
    z.object({
      material_id: z.number().nullable(),
      quantity_required: z.number().min(0.01),
      unit: z.string().min(1),
    })
  ),
}).refine(
  (data) =>
    !data.is_composed ||
    (data.compositions.length > 0 &&
      data.compositions.every((composition) => composition.material_id !== null)),
  {
    path: ["compositions"],
    message: "Composed products require at least one material",
  }
).superRefine((data, context) => {
  if (!data.is_composed) return;

  const selectedIds = new Set<number>();
  data.compositions.forEach((composition, index) => {
    if (composition.material_id === null) return;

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

const materialItems = computed<Material[]>(() => materials.value?.data ?? []);
const canAddComposition = computed(() => state.compositions.filter((composition) => composition.material_id !== null).length < materialItems.value.length);
const formattedSalePrice = computed<string>(() => formatPeso(state.sale_price));
const productKind = computed<ProductKind>({
  get: () => (state.is_composed ? "composed" : "simple"),
  set: (value) => {
    state.is_composed = value === "composed";
  },
});
const productKindItems = computed(() => [
  { label: t("products.composed"), value: "composed" },
  { label: t("products.simple"), value: "simple" },
]);
const productKindHelp = computed<string>(() =>
  state.is_composed
    ? t("products.composed_help")
    : t("products.simple_help")
);

function handleMaterialChange({ index, materialId }: { index: number; materialId: number | null }): void {
  const material = materialItems.value.find((item) => item.id === materialId);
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

    emit("success", result);

    if (!isUpdating.value) {
      Object.assign(state, {
        product_category_id: null,
        name: "",
        sale_price: 0,
        is_composed: true,
        is_active: true,
        compositions: [createComposition()],
      });
    }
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
  <UForm :schema="schema" :state="state" class="space-y-5" @submit="onSubmit">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <UFormField name="name">
        <template #label>
          <SharedFormFieldLabel
            :label="$t('products.name')"
            :hint="$t('products.hints.name')"
            required
          />
        </template>
        <UInput v-model="state.name" class="w-full" />
      </UFormField>

      <UFormField :label="$t('products.category')" name="product_category_id">
        <USelect
          v-model="state.product_category_id"
          :items="categories?.data ?? []"
          value-key="id"
          label-key="name"
          class="w-full"
        />
      </UFormField>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
      <UFormField name="sale_price">
        <template #label>
          <SharedFormFieldLabel
            :label="$t('products.sale_price')"
            :hint="$t('products.hints.sale_price')"
            required
          />
        </template>
        <UInput
          v-model.number="state.sale_price"
          type="number"
          min="0"
          step="0.01"
          class="w-full"
        />
      </UFormField>

      <div>
        <p class="text-xs text-neutral-500">
          {{ $t("products.formatted_sale_price") }}
        </p>
        <p class="font-medium">
          {{ formattedSalePrice }}
        </p>
      </div>
    </div>

    <UFormField name="is_active">
      <UCheckbox v-model="state.is_active" :label="$t('products.is_active')" />
    </UFormField>

    <UFormField name="is_composed">
      <template #label>
        <SharedFormFieldLabel
          :label="$t('products.product_type')"
          :hint="$t('products.hints.product_type')"
        />
      </template>
      <USelect
        v-model="productKind"
        :items="productKindItems"
        value-key="value"
        label-key="label"
        class="w-full md:max-w-sm"
      />
      <p class="text-sm text-muted mt-2">
        {{ productKindHelp }}
      </p>
    </UFormField>

    <SharedMaterialCompositionList
      v-if="state.is_composed"
      :items="state.compositions"
      :materials="materialItems"
      :title="$t('products.compositions')"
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

    <UButton type="submit" :loading="isSubmitting" color="primary">
      {{ isUpdating ? $t("common.save_changes") : $t("common.submit") }}
    </UButton>
  </UForm>
</template>
