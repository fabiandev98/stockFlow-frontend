<script setup lang="ts" generic="T extends { id: number }">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import type {
  RemoteOptions,
  RemoteOptionsPage,
} from "~/composables/useRemoteOptions";

const SEARCH_DELAY_MS = 250;

/** Selector with a search box that looks for records in the server. */
const props = withDefaults(
  defineProps<{
    modelValue: number | null | undefined;
    source: RemoteOptions<T>;
    /** Text of each option. */
    label: (item: T) => string;
    /** Second line of each option, e.g. its price or stock. */
    description?: (item: T) => string | undefined;
    /** Records already used in other rows: shown, but not selectable. */
    takenIds?: (number | null)[];
    placeholder?: string;
    /** Shown when nothing matches, e.g. if the source leaves some records out. */
    emptyText?: string;
  }>(),
  { description: undefined, takenIds: () => [], placeholder: undefined, emptyText: undefined }
);

const emit = defineEmits<{ "update:modelValue": [id: number] }>();

const term = ref<string>("");
const page = shallowRef<RemoteOptionsPage<T>>(props.source.initial);
const status = ref<"idle" | "searching" | "failed">("idle");

let timer: ReturnType<typeof setTimeout> | undefined;
let lastSearch = 0;

const options = computed(() =>
  page.value.items.map((item) => ({
    value: item.id,
    label: props.label(item),
    description: props.description?.(item),
    disabled: item.id !== props.modelValue && props.takenIds.includes(item.id),
  }))
);
// `null` and not `undefined`: otherwise the menu keeps its own selection, and
// picking the same record twice in a row would do nothing.
const selected = computed(() => (props.modelValue ?? null) as number);
const selectedLabel = computed<string | undefined>(() => {
  const item = props.source.find(props.modelValue);
  return item ? props.label(item) : undefined;
});

// The menu only highlights an option by itself while its own filter is on, and
// without a highlighted option Enter would not pick the result just found.
function highlightFirstOption(): void {
  const searchBox = document.activeElement;
  if (!(searchBox instanceof HTMLInputElement)) return;

  searchBox.dispatchEvent(new KeyboardEvent("keydown", { key: "Home" }));
}

watch(term, (value) => {
  const search = ++lastSearch;
  clearTimeout(timer);

  const text = value.trim();
  if (text === "") {
    page.value = props.source.initial;
    status.value = "idle";
    return;
  }

  // Emptied so that Enter can not pick an option from the previous search.
  page.value = { items: [], total: 0 };
  status.value = "searching";

  timer = setTimeout(async () => {
    try {
      const result = await props.source.search(text);
      if (search !== lastSearch) return;
      page.value = result;
      status.value = "idle";
      await nextTick();
      highlightFirstOption();
    } catch {
      if (search === lastSearch) status.value = "failed";
    }
  }, SEARCH_DELAY_MS);
});

onBeforeUnmount(() => {
  lastSearch++;
  clearTimeout(timer);
});
</script>

<template>
  <USelectMenu
    v-model:search-term="term"
    :model-value="selected"
    :items="options"
    value-key="value"
    ignore-filter
    :search-input="{
      placeholder: $t('common.search_placeholder'),
      icon: 'i-lucide-search',
      loading: status === 'searching',
    }"
    class="w-full"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <span v-if="selectedLabel" class="truncate">{{ selectedLabel }}</span>
    <span v-else class="truncate text-dimmed">
      {{ placeholder ?? $t("common.select_placeholder") }}
    </span>

    <template #empty>
      <template v-if="status === 'searching'">{{ $t("common.searching") }}</template>
      <template v-else-if="status === 'failed'">{{ $t("common.search_failed") }}</template>
      <template v-else>{{ emptyText ?? $t("common.no_results") }}</template>
    </template>

    <template #content-bottom>
      <p
        v-if="page.total > page.items.length"
        class="border-t border-default px-3 py-2 text-xs text-muted"
      >
        {{ $t("common.search_more", { shown: page.items.length, total: page.total }) }}
      </p>
    </template>
  </USelectMenu>
</template>
