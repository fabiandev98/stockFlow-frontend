<script setup lang="ts">
import { definePageMeta } from "#imports";
import StockMovementForm from "~/components/inventory/StockMovementForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.STOCK_MOVEMENTS_CREATE],
});
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.inventory.movements_create.title')"
      :description="$t('pages.inventory.movements_create.description')"
      back="/inventory/movements"
      :back-permission="PERMISSION.STOCK_MOVEMENTS_READ"
    />
    <StockMovementForm />
  </div>
</template>
