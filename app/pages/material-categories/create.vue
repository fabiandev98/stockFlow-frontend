<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import MaterialCategoryForm from "~/components/materials/MaterialCategoryForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.MATERIAL_CATEGORIES_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/material-categories"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.material_categories.create.title')"
      :description="$t('pages.material_categories.create.description')"
      back="/material-categories"
      :back-permission="PERMISSION.MATERIAL_CATEGORIES_READ"
    />
    <MaterialCategoryForm @success="handleSubmit" />
  </div>
</template>
