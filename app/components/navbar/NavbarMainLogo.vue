<script setup lang="ts">
defineProps<{
  collapsed?: boolean;
}>();
</script>

<template>
  <NuxtLinkLocale
    to="/home"
    class="flex min-h-11 items-center gap-2.5"
    :class="collapsed ? 'justify-center' : 'px-1'"
    aria-label="AssiStock"
  >
    <img
      src="/brand/assistock-logo-symbol.svg"
      alt=""
      class="size-8 shrink-0 dark:brightness-0 dark:invert"
    >
    <img
      v-if="!collapsed"
      src="/brand/assistock-wordmark.svg"
      alt="AssiStock"
      class="h-6 w-auto dark:brightness-0 dark:invert"
    >
  </NuxtLinkLocale>
</template>
