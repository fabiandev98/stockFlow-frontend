<script setup lang="ts">
import { z } from "zod";
import type { FormSubmitEvent } from "#ui/types";
import type { Role, NewRole } from "~/types/role";
import { useRoleModule } from "~/composables/useRoleModule";
import {
  computed,
  reactive,
  ref,
  useI18n,
  useToast,
  useUnsavedChanges,
  watch,
} from "#imports";
import { PERMISSION, type Permission } from "~/constants/permissions";
import { apiErrorMessage } from "~/utils/api-errors";
import { focusFirstError } from "~/utils/form-errors";
import RoleFormHierarchy from "./RoleFormHierarchy.vue";
import RoleFormPermissions from "./RoleFormPermissions.vue";

interface Props {
  role?: Role;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  success: [role: Role];
}>();

const { createRole, updateRole } = useRoleModule();
const toast = useToast();
const { t } = useI18n();

const isUpdating = computed<boolean>(() => !!props.role);

const schema = z.object({
  name: z.string().trim().min(3, t("roles.form.validation.name")),
  description: z.string().nullable(),
  permissions: z
    .array(z.enum(Object.values(PERMISSION) as [Permission, ...Permission[]]))
    .min(1, t("roles.select_permissions_min_len")),
  hierarchy: z.number().min(1, t("roles.form.validation.hierarchy")),
});

type Schema = z.output<typeof schema>;

const state = reactive<Schema>({
  name: props.role?.name ?? "",
  description: props.role?.description ?? null,
  permissions: props.role?.permissions ?? [],
  hierarchy: props.role?.hierarchy ?? -1,
});

const isSubmitting = ref<boolean>(false);

const { markSaved } = useUnsavedChanges(state);

// A new role gets its default place once the hierarchy loads: that is not a change.
const stopWatchingDefault = watch(
  () => state.hierarchy,
  (_hierarchy, previous) => {
    if (previous === -1) markSaved();
    stopWatchingDefault();
  }
);

async function onSubmit(event: FormSubmitEvent<Schema>) {
  isSubmitting.value = true;

  try {
    const payload: NewRole = {
      name: event.data.name.trim(),
      description: event.data.description ?? "",
      permissions: event.data.permissions,
      hierarchy: event.data.hierarchy,
    };

    const result = isUpdating.value
      ? await updateRole(props.role!.id, payload)
      : await createRole(payload);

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
  <!-- "relative" keeps the hidden inputs of checkboxes inside the scroll area. -->
  <UForm
    :schema="schema"
    :state="state"
    class="relative space-y-6"
    @submit="onSubmit"
    @error="focusFirstError"
  >
    <SharedFormSection
      :title="$t('roles.form.sections.basics')"
      :description="$t('roles.form.sections.basics_help')"
      class="max-w-4xl"
    >
      <UFormField :label="$t('roles.name')" name="name" required>
        <UInput v-model="state.name" class="w-full" />
      </UFormField>

      <UFormField :label="$t('roles.description')" name="description">
        <UTextarea v-model="state.description" :rows="2" class="w-full" />
      </UFormField>
    </SharedFormSection>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <SharedFormSection
        :title="$t('roles.form.sections.permissions')"
        :description="$t('roles.form.sections.permissions_help')"
        class="lg:col-span-8"
      >
        <RoleFormPermissions v-model="state.permissions" name="permissions" />
      </SharedFormSection>

      <SharedFormSection
        :title="$t('roles.form.sections.hierarchy')"
        :description="$t('roles.form.sections.hierarchy_help')"
        class="lg:col-span-4"
      >
        <UFormField name="hierarchy">
          <RoleFormHierarchy v-model="state.hierarchy" :updating="isUpdating" />
        </UFormField>
      </SharedFormSection>
    </div>

    <SharedFormActions
      :submit-label="isUpdating ? $t('common.save_changes') : $t('roles.form.create')"
      :loading="isSubmitting"
      cancel-to="/roles"
      :cancel-permission="PERMISSION.ROLES_READ"
    />
  </UForm>
</template>
