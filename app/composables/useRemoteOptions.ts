import { shallowReactive } from "vue";
import { useAsyncData } from "#imports";
import type { LaravelPaginationWrapper } from "~/types/pagination";

type Filters = Record<string, string | number | boolean>;

export interface RemoteOptionsPage<T> {
  items: T[];
  /** How many records match in the server, not just the ones listed. */
  total: number;
}

export interface RemoteOptions<T> {
  /** What the selector lists before the user types anything. */
  initial: RemoteOptionsPage<T>;
  search: (term: string) => Promise<RemoteOptionsPage<T>>;
  /** A record seen so far, to read its price, unit... once it is selected. */
  find: (id: number | null | undefined) => T | undefined;
}

/**
 * Options for `SharedRemoteSelect`. Lists are paginated by the API, so records
 * beyond the first page are only reachable by searching in the server.
 *
 * @param known Records already selected (when editing), which may not be in the first page.
 */
export default async function useRemoteOptions<T extends { id: number }>(
  key: string,
  fetchPage: (filters: Filters) => Promise<LaravelPaginationWrapper<T>>,
  known: (T | null | undefined)[] = []
): Promise<RemoteOptions<T>> {
  const seen = shallowReactive(new Map<number, T>());

  function remember(items: (T | null | undefined)[]): void {
    items.forEach((item) => {
      if (item) seen.set(item.id, item);
    });
  }

  function toPage(
    response: LaravelPaginationWrapper<T> | null | undefined
  ): RemoteOptionsPage<T> {
    const items = response?.data ?? [];
    remember(items);

    return { items, total: response?.meta.total ?? items.length };
  }

  const { data } = await useAsyncData(key, () => fetchPage({}));

  remember(known);
  const initial = toPage(
    data.value as LaravelPaginationWrapper<T> | null | undefined
  );

  return {
    initial,
    search: async (term) => toPage(await fetchPage({ global: term })),
    find: (id) => (id ? seen.get(id) : undefined),
  };
}
