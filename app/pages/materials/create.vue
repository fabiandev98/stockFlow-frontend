<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import MaterialForm from "~/components/materials/MaterialForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.MATERIALS_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/materials"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.materials.create.title')"
      :description="$t('pages.materials.create.description')"
      back="/materials"
      :back-permission="PERMISSION.MATERIALS_READ"
    />
    <MaterialForm @success="handleSubmit" />
  </div>
</template>
