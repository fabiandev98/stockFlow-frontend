<script setup lang="ts">
/** A titled card that groups related fields of a form. */
defineProps<{
  title: string;
  description?: string;
}>();
</script>

<template>
  <section class="rounded-xl border border-default bg-elevated p-4 sm:p-6">
    <h2 class="font-semibold text-highlighted">{{ title }}</h2>
    <p v-if="description" class="mt-1 text-sm text-muted">{{ description }}</p>
    <div class="mt-5 space-y-5">
      <slot />
    </div>
  </section>
</template>
