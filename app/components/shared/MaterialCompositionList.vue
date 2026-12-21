<script setup lang="ts">
import { computed } from "vue";
import type { RemoteOptions } from "~/composables/useRemoteOptions";
import type { Material } from "~/types/material";

type MaterialCompositionItem = {
  key: number;
  material_id: number | null;
  [key: string]: number | string | null;
};

const props = withDefaults(defineProps<{
  items: MaterialCompositionItem[];
  materials: RemoteOptions<Material>;
  title: string;
  description?: string;
  addLabel: string;
  materialLabel: string;
  quantityLabel: string;
  unitLabel: string;
  actionLabel: string;
  quantityKey: string;
  fieldPrefix?: string;
  canAdd?: boolean;
  preventDuplicates?: boolean;
  minimum?: number;
  step?: number;
}>(), {
  canAdd: true,
  preventDuplicates: false,
  minimum: 0.001,
  step: 0.001,
  fieldPrefix: "",
  description: undefined,
});

const emit = defineEmits<{
  add: [];
  remove: [index: number];
  "update:items": [items: MaterialCompositionItem[]];
  "material-change": [payload: { index: number; materialId: number | null }];
}>();

const count = computed(() => props.items.length);

const takenIds = computed(() =>
  props.preventDuplicates ? props.items.map((item) => item.material_id) : []
);

function updateItem(index: number, changes: Partial<MaterialCompositionItem>): void {
  emit("update:items", props.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item));
}

function updateMaterial(index: number, materialId: number | null): void {
  updateItem(index, { material_id: materialId });
  emit("material-change", { index, materialId });
}

function updateQuantity(index: number, quantity: number): void {
  updateItem(index, { [props.quantityKey]: quantity });
}

function materialUnit(materialId: number | null): string | null {
  return props.materials.find(materialId)?.unit ?? null;
}

function fieldName(index: number, field: string): string | undefined {
  return props.fieldPrefix ? `${props.fieldPrefix}.${index}.${field}` : undefined;
}
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-default bg-elevated">
    <div class="flex items-center justify-between gap-3 border-b border-default px-4 py-4 sm:px-5">
      <div>
        <div class="flex items-center gap-2">
          <h2 class="font-semibold text-highlighted">{{ title }}</h2>
          <UBadge color="neutral" variant="subtle">{{ count }}</UBadge>
        </div>
        <p v-if="description" class="mt-1 text-sm text-muted">{{ description }}</p>
      </div>
      <UButton type="button" icon="i-lucide-plus" variant="soft" :disabled="!canAdd" @click="emit('add')">
        {{ addLabel }}
      </UButton>
    </div>

    <div class="hidden grid-cols-[minmax(13rem,1fr)_10rem_5rem_2.5rem] gap-3 border-b border-default bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted md:grid sm:px-5">
      <span>{{ materialLabel }}</span>
      <span>{{ quantityLabel }}</span>
      <span>{{ unitLabel }}</span>
      <span class="sr-only">{{ actionLabel }}</span>
    </div>

    <div
      v-for="(item, index) in items"
      :key="item.key"
      class="grid gap-3 border-b border-default px-4 py-4 last:border-b-0 md:grid-cols-[minmax(13rem,1fr)_10rem_5rem_2.5rem] md:items-start sm:px-5"
    >
      <UFormField :name="fieldName(index, 'material_id')">
        <span class="mb-1 block text-sm font-medium text-toned md:hidden">{{ materialLabel }}</span>
        <SharedRemoteSelect
          :model-value="item.material_id"
          :source="materials"
          :label="(material) => material.name"
          :taken-ids="takenIds"
          :aria-label="materialLabel"
          @update:model-value="updateMaterial(index, $event)"
        />
      </UFormField>
      <UFormField :name="fieldName(index, quantityKey)">
        <span class="mb-1 block text-sm font-medium text-toned md:hidden">{{ quantityLabel }}</span>
        <UInput
          :model-value="Number(item[quantityKey] ?? 0)"
          type="number"
          :min="minimum"
          :step="step"
          class="w-full"
          :aria-label="quantityLabel"
          @update:model-value="updateQuantity(index, Number($event))"
        />
      </UFormField>
      <div class="flex items-center md:min-h-8">
        <span class="mr-2 text-sm font-medium text-toned md:hidden">{{ unitLabel }}</span>
        <span class="rounded-md bg-muted px-2.5 py-1 text-sm font-medium text-toned">
          {{ materialUnit(item.material_id) ?? "—" }}
        </span>
      </div>
      <div class="flex justify-end md:justify-center">
        <UButton
          type="button"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          class="cursor-pointer hover:bg-error/10"
          :disabled="items.length === 1"
          :aria-label="actionLabel"
          @click="emit('remove', index)"
        />
      </div>
    </div>
  </section>
</template>
