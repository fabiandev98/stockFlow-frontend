<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import ProductForm from "~/components/products/ProductForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.PRODUCTS_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/products"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.products.create.title')"
      :description="$t('pages.products.create.description')"
      back="/products"
      :back-permission="PERMISSION.PRODUCTS_READ"
    />
    <ProductForm @success="handleSubmit" />
  </div>
</template>
