<script setup lang="ts">
import type { ButtonProps } from "@nuxt/ui";

type ButtonColor = NonNullable<ButtonProps["color"]>;
interface Props {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ButtonColor;
}
defineProps<Props>();

const emit = defineEmits<{
  close: [confirmed: boolean];
}>();
</script>

<template>
  <UModal :title="title" :close="false" :dismissible="false">
    <template #header>
      <div class="flex items-center gap-3">
        <div
          v-if="(variant ?? 'error') === 'error'"
          class="flex size-10 shrink-0 items-center justify-center rounded-full bg-error/10 text-error"
        >
          <UIcon name="i-lucide-triangle-alert" class="size-5" />
        </div>
        <span class="text-xl font-bold text-highlighted">{{ title }}</span>
      </div>
    </template>

    <template #body>
      <p class="text-base leading-6 text-toned">
        {{ message }}
      </p>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton
          variant="outline"
          color="brand"
          class="min-h-10 px-4"
          @click="emit('close', false)"
        >
          {{ cancelText ?? $t("common.cancel") }}
        </UButton>
        <UButton :color="variant ?? 'error'" class="min-h-10 px-4" @click="emit('close', true)">
          {{ confirmText ?? $t("common.confirm") }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
