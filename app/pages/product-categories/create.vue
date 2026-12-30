<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import ProductCategoryForm from "~/components/products/ProductCategoryForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.PRODUCT_CATEGORIES_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/product-categories"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.product_categories.create.title')"
      :description="$t('pages.product_categories.create.description')"
      back="/product-categories"
      :back-permission="PERMISSION.PRODUCT_CATEGORIES_READ"
    />
    <ProductCategoryForm @success="handleSubmit" />
  </div>
</template>
