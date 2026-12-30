<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useRemoteOptions,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { useMaterialCategoryModule } from "~/composables/useMaterialCategoryModule";
import { useMaterialModule } from "~/composables/useMaterialModule";
import { PERMISSION } from "~/constants/permissions";
import type { Material, MaterialPayload, ProcessedMaterialComponentPayload } from "~/types/material";
import { apiErrorMessage } from "~/utils/api-errors";
import { focusFirstError } from "~/utils/form-errors";

type ProcessingType = "raw" | "processed" | "ready_to_use";

interface ProcessingComponentForm {
  raw_material_id: number | null;
  quantity_per_unit: number;
}

const props = defineProps<{
  material?: Material;
}>();

const emit = defineEmits<{
  success: [material: Material];
}>();

const { t } = useI18n();
const toast = useToast();
const { fetchMaterialCategories } = useMaterialCategoryModule();
const { createMaterial, fetchMaterials, updateMaterial } = useMaterialModule();

const isUpdating = computed<boolean>(() => !!props.material);
const isSubmitting = ref<boolean>(false);

const categories = await useRemoteOptions(
  "material-categories-form",
  (filters) => fetchMaterialCategories({ filters }),
  [props.material?.category]
);
const rawMaterials = await useRemoteOptions(
  "materials-processing-components",
  (filters) =>
    fetchMaterials({ filters: { processing_type: "raw", ...filters } }),
  props.material?.processing_components?.map(
    (component) => component.raw_material
  )
);

const unitItems = ["g", "kg", "ml", "l", "oz", "lb", "u", "box", "pack"].map(
  (value) => ({ label: t(`materials.units.${value}`), value })
);

const processingTypeItems = (["raw", "processed", "ready_to_use"] as const).map(
  (value) => ({
    label: t(`materials.processing_types.${value}`),
    description: t(`materials.form.kinds.${value}`),
    value,
  })
);

const schema = z
  .object({
    material_category_id: z.number().nullable(),
    name: z.string().trim().min(2, t("materials.form.validation.name")),
    processing_type: z.enum(["raw", "processed", "ready_to_use"]),
    unit: z.string().min(1, t("materials.form.validation.unit")),
    minimum_stock: z
      .number({ error: t("materials.form.validation.minimum_stock") })
      .min(0, t("materials.form.validation.minimum_stock")),
    is_perishable: z.boolean(),
    default_expiration_days: z
      .number()
      .int(t("materials.form.validation.default_expiration_days"))
      .min(1, t("materials.form.validation.default_expiration_days"))
      .nullable(),
    processing_components: z.array(
      z.object({
        raw_material_id: z.number().nullable(),
        quantity_per_unit: z
          .number({ error: t("materials.form.validation.quantity") })
          .gt(0, t("materials.form.validation.quantity")),
      })
    ),
  })
  .superRefine((data, context) => {
    if (data.is_perishable && data.default_expiration_days === null) {
      context.addIssue({
        code: "custom",
        message: t("materials.form.validation.default_expiration_days"),
        path: ["default_expiration_days"],
      });
    }

    // Raw and ready to use materials ignore the composition.
    if (data.processing_type !== "processed") return;

    if (data.processing_components.length === 0) {
      context.addIssue({
        code: "custom",
        message: t("materials.form.validation.components"),
        path: ["processing_components"],
      });
    }

    const selectedIds = new Set<number>();
    data.processing_components.forEach((component, index) => {
      const path = ["processing_components", index, "raw_material_id"];

      if (component.raw_material_id === null) {
        context.addIssue({ code: "custom", message: t("materials.form.validation.raw_material"), path });
        return;
      }

      if (selectedIds.has(component.raw_material_id)) {
        context.addIssue({ code: "custom", message: t("materials.duplicate_raw_material"), path });
      }

      selectedIds.add(component.raw_material_id);
    });
  });

type Schema = z.output<typeof schema>;

const state = reactive<{
  material_category_id: number | null;
  name: string;
  processing_type: ProcessingType;
  unit: string;
  minimum_stock: number;
  is_perishable: boolean;
  default_expiration_days: number | null;
  processing_components: ProcessingComponentForm[];
}>({
  material_category_id: props.material?.material_category_id ?? null,
  name: props.material?.name ?? "",
  processing_type: props.material?.processing_type ?? "raw",
  unit: props.material?.unit ?? "u",
  minimum_stock: Number(props.material?.minimum_stock ?? 0),
  is_perishable: props.material?.is_perishable ?? false,
  default_expiration_days: props.material?.default_expiration_days ?? null,
  processing_components:
    props.material?.processing_components?.map((component) => ({
      raw_material_id: component.raw_material_id,
      quantity_per_unit: Number(component.quantity_per_unit),
    })) ?? [],
});

const { markSaved } = useUnsavedChanges(state);

const selectedRawMaterialIds = computed(() => state.processing_components.map((component) => component.raw_material_id));
const canAddProcessingComponent = computed(() => selectedRawMaterialIds.value.filter((id) => id !== null).length < rawMaterials.initial.total);
// A material can not be made from itself.
const unavailableRawMaterialIds = computed(() => [...selectedRawMaterialIds.value, props.material?.id ?? null]);

function rawMaterialUnit(rawMaterialId: number | null): string {
  return rawMaterials.find(rawMaterialId)?.unit ?? "—";
}

function addProcessingComponent(): void {
  state.processing_components.push({ raw_material_id: null, quantity_per_unit: 1 });
}

function removeProcessingComponent(index: number): void {
  state.processing_components.splice(index, 1);
}

/** An empty field stays empty instead of becoming 0. */
function setExpirationDays(value: string | number | null | undefined): void {
  state.default_expiration_days =
    value === "" || value === null || value === undefined ? null : Number(value);
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  isSubmitting.value = true;

  try {
    const payload: MaterialPayload = {
      ...event.data,
      name: event.data.name.trim(),
      default_expiration_days: event.data.is_perishable
        ? event.data.default_expiration_days
        : null,
      processing_components: event.data.processing_type === "processed"
        ? event.data.processing_components as ProcessedMaterialComponentPayload[]
        : [],
    };

    const result = isUpdating.value
      ? await updateMaterial(props.material!.id, payload)
      : await createMaterial(payload);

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
        :title="$t('materials.form.sections.kind')"
        :description="$t('materials.form.sections.kind_help')"
      >
        <UFormField name="processing_type">
          <URadioGroup
            v-model="state.processing_type"
            :items="processingTypeItems"
            variant="card"
            :aria-label="$t('materials.processing_type')"
            :ui="{ fieldset: 'grid gap-3 md:grid-cols-3', item: 'cursor-pointer' }"
          />
        </UFormField>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('materials.form.sections.basics')"
        :description="$t('materials.form.sections.basics_help')"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField
            :label="$t('materials.name')"
            :help="$t('materials.hints.name')"
            name="name"
            required
          >
            <UInput v-model="state.name" class="w-full" />
          </UFormField>

          <UFormField :label="$t('materials.category')" name="material_category_id">
            <SharedRemoteSelect
              v-model="state.material_category_id"
              :source="categories"
              :label="(category) => category.name"
            />
          </UFormField>

          <UFormField
            :label="$t('materials.unit')"
            :help="$t('materials.hints.unit')"
            name="unit"
            required
          >
            <USelect
              v-model="state.unit"
              :items="unitItems"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>
        </div>
      </SharedFormSection>

      <SharedFormSection
        v-if="state.processing_type === 'processed'"
        :title="$t('materials.processing_components')"
        :description="$t('materials.processing_components_help')"
      >
        <UFormField name="processing_components">
          <ul
            v-if="state.processing_components.length"
            class="divide-y divide-default border-y border-default"
          >
            <li
              v-for="(component, index) in state.processing_components"
              :key="index"
              class="grid items-start gap-3 py-4 md:grid-cols-[minmax(14rem,2fr)_minmax(10rem,1fr)_auto]"
            >
              <UFormField
                :label="$t('materials.raw_material')"
                :name="`processing_components.${index}.raw_material_id`"
                required
              >
                <SharedRemoteSelect
                  v-model="component.raw_material_id"
                  :source="rawMaterials"
                  :label="(material) => material.name"
                  :taken-ids="unavailableRawMaterialIds"
                />
              </UFormField>

              <UFormField
                :label="$t('materials.quantity_per_processed_unit')"
                :name="`processing_components.${index}.quantity_per_unit`"
                required
              >
                <UInput
                  v-model.number="component.quantity_per_unit"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  class="w-full"
                >
                  <template #trailing>
                    <span class="text-xs text-muted">{{ rawMaterialUnit(component.raw_material_id) }}</span>
                  </template>
                </UInput>
              </UFormField>

              <UButton
                type="button"
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                class="md:mt-6"
                :aria-label="$t('common.delete')"
                @click="removeProcessingComponent(index)"
              />
            </li>
          </ul>
        </UFormField>

        <UButton
          type="button"
          icon="i-lucide-plus"
          variant="soft"
          :disabled="!canAddProcessingComponent"
          @click="addProcessingComponent"
        >
          {{ $t("materials.add_raw_material") }}
        </UButton>
      </SharedFormSection>

      <SharedFormSection
        :title="$t('materials.form.sections.stock')"
        :description="$t('materials.form.sections.stock_help')"
      >
        <UFormField
          :label="$t('materials.minimum_stock')"
          :help="$t('materials.hints.minimum_stock')"
          name="minimum_stock"
          required
          class="md:max-w-sm"
        >
          <UInput
            v-model.number="state.minimum_stock"
            type="number"
            min="0"
            step="0.01"
            class="w-full"
          >
            <template #trailing>
              <span class="text-xs text-muted">{{ state.unit }}</span>
            </template>
          </UInput>
        </UFormField>

        <UFormField name="is_perishable">
          <USwitch
            v-model="state.is_perishable"
            :label="$t('materials.is_perishable')"
            :description="$t('materials.form.is_perishable_help')"
          />
        </UFormField>

        <UFormField
          v-if="state.is_perishable"
          :label="$t('materials.default_expiration_days')"
          :help="$t('materials.hints.default_expiration_days')"
          name="default_expiration_days"
          required
          class="md:max-w-sm"
        >
          <UInput
            :model-value="state.default_expiration_days ?? ''"
            type="number"
            min="1"
            step="1"
            class="w-full"
            @update:model-value="setExpirationDays"
          />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('common.save_changes') : $t('materials.form.create')"
      :loading="isSubmitting"
      cancel-to="/materials"
      :cancel-permission="PERMISSION.MATERIALS_READ"
    />
  </UForm>
</template>
