<script setup lang="ts">
import { definePageMeta } from "#imports";
import MaterialProcessingCompositionForm from "~/components/inventory/MaterialProcessingCompositionForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({ middleware: ["auth-guard"], permissions: [PERMISSION.STOCK_MOVEMENTS_CREATE] });
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.inventory.process_material.title')"
      :description="$t('pages.inventory.process_material.description')"
    />
    <MaterialProcessingCompositionForm />
  </div>
</template>
