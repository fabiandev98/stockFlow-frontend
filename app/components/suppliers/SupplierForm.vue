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
import { useSupplierModule } from "~/composables/useSupplierModule";
import { PERMISSION } from "~/constants/permissions";
import type { Supplier, SupplierPayload } from "~/types/supplier";
import { apiErrorMessage } from "~/utils/api-errors";
import { focusFirstError } from "~/utils/form-errors";

const props = defineProps<{
  supplier?: Supplier;
}>();

const emit = defineEmits<{
  success: [supplier: Supplier];
}>();

const { t } = useI18n();
const toast = useToast();
const { createSupplier, updateSupplier } = useSupplierModule();

const isUpdating = computed<boolean>(() => !!props.supplier);
const isSubmitting = ref<boolean>(false);

const schema = z.object({
  name: z.string().trim().min(2, t("suppliers.form.validation.name")),
  contact_name: z.string().nullable(),
  phone: z.string().nullable(),
  email: z
    .union([z.literal(""), z.email(t("suppliers.form.validation.email"))])
    .nullable(),
});

type Schema = z.output<typeof schema>;

const state = reactive<Schema>({
  name: props.supplier?.name ?? "",
  contact_name: props.supplier?.contact_name ?? null,
  phone: props.supplier?.phone ?? null,
  email: props.supplier?.email ?? null,
});

const { markSaved } = useUnsavedChanges(state);

function nullableText(value: string | null): string | null {
  return value && value.trim() !== "" ? value.trim() : null;
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  isSubmitting.value = true;

  try {
    const payload: SupplierPayload = {
      name: event.data.name.trim(),
      contact_name: nullableText(event.data.contact_name),
      phone: nullableText(event.data.phone),
      email: nullableText(event.data.email),
    };

    const result = isUpdating.value
      ? await updateSupplier(props.supplier!.id, payload)
      : await createSupplier(payload);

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
    <div class="max-w-4xl space-y-6">
      <SharedFormSection
        :title="$t('suppliers.form.section')"
        :description="$t('suppliers.form.section_help')"
      >
        <UFormField :label="$t('suppliers.name')" name="name" required>
          <UInput v-model="state.name" class="w-full" />
        </UFormField>

        <UFormField :label="$t('suppliers.contact_name')" name="contact_name">
          <UInput v-model="state.contact_name" class="w-full" />
        </UFormField>

        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <UFormField :label="$t('suppliers.phone')" name="phone">
            <UInput
              v-model="state.phone"
              type="tel"
              icon="i-lucide-phone"
              class="w-full"
            />
          </UFormField>

          <UFormField :label="$t('suppliers.email')" name="email">
            <UInput
              v-model="state.email"
              type="email"
              icon="i-lucide-mail"
              class="w-full"
            />
          </UFormField>
        </div>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('common.save_changes') : $t('suppliers.form.create')"
      :loading="isSubmitting"
      cancel-to="/suppliers"
      :cancel-permission="PERMISSION.SUPPLIERS_READ"
    />
  </UForm>
</template>
