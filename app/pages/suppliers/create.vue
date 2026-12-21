<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import SupplierForm from "~/components/suppliers/SupplierForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.SUPPLIERS_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/suppliers"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.suppliers.create.title')"
      :description="$t('pages.suppliers.create.description')"
      back="/suppliers"
      :back-permission="PERMISSION.SUPPLIERS_READ"
    />
    <SupplierForm @success="handleSubmit" />
  </div>
</template>
