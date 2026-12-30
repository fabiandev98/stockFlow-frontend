import { z } from "zod";
import type { FormErrorEvent } from "@nuxt/ui";

/**
 * A record chosen in a selector. It starts empty (null), so the form state can
 * hold null while the schema still rejects it with `message`.
 */
export function requiredId(message: string) {
  return z.number().nullable().refine((id) => id !== null, { message });
}

/**
 * For the `error` event of UForm: takes the user to the first invalid field.
 *
 * UForm only checks a field again while typing once the field has lost focus.
 * Until then a fixed error stays on screen and disappears when the user clicks
 * elsewhere, moving everything below it under the pointer, so the click is lost.
 * Telling the form that the invalid fields were visited makes it check them
 * while typing.
 */
export function focusFirstError(event: FormErrorEvent): void {
  const ids = event.errors.flatMap((error) => (error.id ? [error.id] : []));
  const id = ids[0];
  if (!id) return;

  // UForm keeps its fields disabled until this event ends.
  setTimeout(() => {
    ids.forEach((fieldId) =>
      document.getElementById(fieldId)?.dispatchEvent(new FocusEvent("blur"))
    );

    const field = document.getElementById(id);
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
