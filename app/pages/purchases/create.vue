<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import PurchaseForm from "~/components/purchases/PurchaseForm.vue";
import { PERMISSION } from "~/constants/permissions";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.PURCHASES_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/purchases"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.purchases.create.title')"
      :description="$t('pages.purchases.create.description')"
      back="/purchases"
      :back-permission="PERMISSION.PURCHASES_READ"
    />
    <PurchaseForm @success="handleSubmit" />
  </div>
</template>
