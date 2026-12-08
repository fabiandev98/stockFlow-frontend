<script setup lang="ts">
defineProps<{
  loading?: boolean;
}>();

const emit = defineEmits<{
  click: [];
}>();
</script>

<template>
  <UButton
    icon="i-lucide-trash"
    color="error"
    variant="ghost"
    size="sm"
    square
    class="cursor-pointer hover:bg-error/10"
    :loading="loading"
    @click="emit('click')"
  />
</template>

<style scoped></style>
