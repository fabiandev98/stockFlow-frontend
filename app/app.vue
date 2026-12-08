<script setup lang="ts">
import { useHead, useLocaleHead } from "#imports";

// Info directly taken from: https://i18n.nuxtjs.org/docs/guide/seo#requirements
const i18nHead = useLocaleHead();

useHead({
  titleTemplate: (title) => title ? `${title} · AssiStock` : "AssiStock",
  link: [
    { rel: "icon", type: "image/svg+xml", href: "/brand/assistock-logo-symbol.svg" },
    { rel: "preconnect", href: "https://fonts.googleapis.com" },
    { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "anonymous" },
    { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap" },
  ],
});
</script>
<template>
  <UApp>
    <Head>
      <template v-for="link in i18nHead.link" :key="link.key">
        <Link
          :id="link.key"
          :rel="link.rel"
          :href="link.href"
          :hreflang="link.hreflang"
        />
      </template>
      <template v-for="meta in i18nHead.meta" :key="meta.key">
        <Meta
          :id="meta.key"
          :property="meta.property"
          :content="meta.content"
        />
      </template>
    </Head>
    <NuxtLoadingIndicator />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
