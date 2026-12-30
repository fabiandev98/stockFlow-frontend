<script setup lang="ts">
import { definePageMeta } from "#imports";
import ProductStockMovementForm from "~/components/inventory/ProductStockMovementForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({ middleware: ["auth-guard"], permissions: [PERMISSION.STOCK_MOVEMENTS_CREATE] });
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.inventory.product_movements_create.title')"
      :description="$t('pages.inventory.product_movements_create.description')"
      back="/inventory/product-movements"
      :back-permission="PERMISSION.STOCK_MOVEMENTS_READ"
    />
    <ProductStockMovementForm />
  </div>
</template>
