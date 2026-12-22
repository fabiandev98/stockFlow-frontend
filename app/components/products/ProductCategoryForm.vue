<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useToast,
  useUnsavedChanges,
} from "#imports";
import { useProductCategoryModule } from "~/composables/useProductCategoryModule";
import { PERMISSION } from "~/constants/permissions";
import type {
  ProductCategory,
  ProductCategoryPayload,
} from "~/types/product";
import { apiErrorMessage } from "~/utils/api-errors";
import { focusFirstError } from "~/utils/form-errors";

const props = defineProps<{
  category?: ProductCategory;
}>();

const emit = defineEmits<{
  success: [category: ProductCategory];
}>();

const { t } = useI18n();
const toast = useToast();
const { createProductCategory, updateProductCategory } =
  useProductCategoryModule();

const isUpdating = computed<boolean>(() => !!props.category);
const isSubmitting = ref<boolean>(false);

const schema = z.object({
  name: z.string().trim().min(2, t("product_categories.form.validation.name")),
});

type Schema = z.output<typeof schema>;

const state = reactive<Schema>({
  name: props.category?.name ?? "",
});

const { markSaved } = useUnsavedChanges(state);

async function onSubmit(event: FormSubmitEvent<Schema>) {
  isSubmitting.value = true;

  try {
    const payload: ProductCategoryPayload = {
      name: event.data.name.trim(),
    };

    const result = isUpdating.value
      ? await updateProductCategory(props.category!.id, payload)
      : await createProductCategory(payload);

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
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="onSubmit"
    @error="focusFirstError"
  >
    <div class="max-w-2xl space-y-6">
      <SharedFormSection
        :title="$t('product_categories.form.section')"
        :description="$t('product_categories.form.section_help')"
      >
        <UFormField :label="$t('product_categories.name')" name="name" required>
          <UInput v-model="state.name" class="w-full" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('common.save_changes') : $t('product_categories.form.create')"
      :loading="isSubmitting"
      cancel-to="/product-categories"
      :cancel-permission="PERMISSION.PRODUCT_CATEGORIES_READ"
    />
  </UForm>
</template>
