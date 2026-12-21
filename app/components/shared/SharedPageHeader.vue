<script setup lang="ts">
import { computed } from "vue";
import { useLocalePath } from "#imports";
import type { Permission } from "~/constants/permissions";
import useAuthStore from "~/stores/auth-store";

export interface PageAction {
  label: string;
  to: string;
  icon?: string;
  permission?: Permission;
  /** Shown as a quieter button next to the main one. */
  secondary?: boolean;
}

/**
 * Title, one-line description and main action shown at the top of every
 * screen, so users always know where they are and what they can do next.
 */
const props = defineProps<{
  title: string;
  description?: string;
  /** Buttons such as "New sale"; each one hides without its permission. */
  actions?: PageAction[];
  /** Where the back arrow leads, for forms and detail screens. */
  back?: string;
  /** Hides the back arrow for people who can not open that screen. */
  backPermission?: Permission;
}>();

const lp = useLocalePath();
const { hasPermission } = useAuthStore();

const visibleActions = computed(() =>
  (props.actions ?? []).filter(
    (action) =>
      action.permission === undefined || hasPermission(action.permission)
  )
);

const showBack = computed(
  () =>
    props.back !== undefined &&
    (props.backPermission === undefined || hasPermission(props.backPermission))
);
</script>

<template>
  <header
    class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
  >
    <div class="flex min-w-0 items-start gap-3">
      <UButton
        v-if="showBack && back"
        :to="lp(back)"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        class="mt-0.5 shrink-0"
        :aria-label="$t('common.back')"
      />
      <div class="min-w-0">
        <h1 class="text-2xl font-semibold text-highlighted">{{ title }}</h1>
        <p v-if="description" class="mt-1 text-sm text-muted">
          {{ description }}
        </p>
      </div>
    </div>

    <div
      v-if="visibleActions.length > 0"
      class="flex shrink-0 flex-wrap items-center gap-2"
    >
      <UButton
        v-for="action in visibleActions"
        :key="action.to"
        :to="lp(action.to)"
        :icon="action.icon ?? 'i-lucide-plus'"
        :color="action.secondary ? 'neutral' : 'primary'"
        :variant="action.secondary ? 'soft' : 'solid'"
      >
        {{ action.label }}
      </UButton>
    </div>
  </header>
</template>
