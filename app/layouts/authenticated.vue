<script setup lang="ts">
import { useAuthenticatedMenu } from "#imports";
import NavbarAuthenticated from "~/components/navbar/NavbarAuthenticated.vue";
import NavbarMainLogo from "~/components/navbar/NavbarMainLogo.vue";
import UserMenu from "~/components/user/UserAuthMenu.vue";

const { processed } = useAuthenticatedMenu();
</script>

<template>
  <main>
    <UMain as="section">
      <UDashboardGroup unit="px">
        <UDashboardSidebar id="default" collapsible :default-size="264" :collapsed-size="72">
          <template #header="{ collapsed }">
            <NavbarMainLogo :collapsed="collapsed" />
          </template>
          <template #default="{ collapsed }">
            <UNavigationMenu
              :collapsed="collapsed"
              :items="processed"
              orientation="vertical"
              tooltip
              popover
              color="primary"
            />
          </template>
          <template #footer>
            <UserMenu />
          </template>
        </UDashboardSidebar>
        <UDashboardPanel id="content">
          <template #header>
            <NavbarAuthenticated />
          </template>
          <template #body>
            <slot />
          </template>
        </UDashboardPanel>
      </UDashboardGroup>
    </UMain>
  </main>
</template>

<style scoped></style>
