<script setup lang="ts">
import { definePageMeta, navigateTo, useLocalePath } from "#imports";
import { PERMISSION } from "~/constants/permissions";
import RoleForm from "~/components/roles/RoleForm.vue";

definePageMeta({
  middleware: ["auth-guard"],
  permissions: [PERMISSION.ROLES_CREATE],
});

const lp = useLocalePath();

async function handleSubmit() {
  await navigateTo(lp("/roles"));
}
</script>

<template>
  <div>
    <SharedPageHeader
      :title="$t('pages.roles.create.title')"
      :description="$t('pages.roles.create.description')"
      back="/roles"
      :back-permission="PERMISSION.ROLES_READ"
    />
    <RoleForm @success="handleSubmit" />
  </div>
</template>

<style scoped></style>
