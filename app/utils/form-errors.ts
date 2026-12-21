import type { FormErrorEvent } from "@nuxt/ui";

/** For the `error` event of UForm: takes the user to the first invalid field. */
export function focusFirstError(event: FormErrorEvent): void {
  const id = event.errors.find((error) => error.id)?.id;
  if (!id) return;

  // UForm keeps its fields disabled until this event ends.
  setTimeout(() => {
    const field = document.getElementById(id);
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
