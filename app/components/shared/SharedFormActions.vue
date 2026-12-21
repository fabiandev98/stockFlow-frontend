<script setup lang="ts">
import { computed } from "vue";
import { useLocalePath } from "#imports";
import type { Permission } from "~/constants/permissions";
import useAuthStore from "~/stores/auth-store";

/**
 * Bar with "Cancel" and the main button, always visible at the bottom of the
 * screen. The default slot is for a summary, such as the total of a sale.
 */
const props = defineProps<{
  submitLabel: string;
  loading?: boolean;
  disabled?: boolean;
  /** Where "Cancel" leads; hidden for people who can not open that screen. */
  cancelTo: string;
  cancelPermission?: Permission;
}>();

const lp = useLocalePath();
const { hasPermission } = useAuthStore();

const showCancel = computed(
  () =>
    props.cancelPermission === undefined ||
    hasPermission(props.cancelPermission)
);
</script>

<template>
  <!-- The negative offsets cancel the padding of the page's scroll area. -->
  <div
    class="sticky -bottom-4 z-10 -mx-4 -mb-4 flex flex-wrap items-center gap-3 border-t border-default bg-default px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6"
  >
    <slot />
    <div class="ml-auto flex items-center gap-3">
      <UButton
        v-if="showCancel"
        :to="lp(cancelTo)"
        color="neutral"
        variant="outline"
        size="lg"
        :disabled="loading"
      >
        {{ $t("common.cancel") }}
      </UButton>
      <UButton type="submit" size="lg" :loading="loading" :disabled="disabled">
        {{ submitLabel }}
      </UButton>
    </div>
  </div>
</template>
