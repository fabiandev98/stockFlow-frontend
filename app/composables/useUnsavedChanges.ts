import { onBeforeUnmount, onMounted } from "vue";
import { onBeforeRouteLeave, useConfirmDialog, useI18n } from "#imports";
import useAuthStore from "~/stores/auth-store";

/**
 * Asks for confirmation before leaving a form with changes that were not
 * saved. Call `markSaved` once the form is stored, before navigating away.
 */
export default function useUnsavedChanges(state: object) {
  const { t } = useI18n();
  const confirmDialog = useConfirmDialog();
  const authStore = useAuthStore();

  let saved = JSON.stringify(state);

  function hasChanges(): boolean {
    return JSON.stringify(state) !== saved;
  }

  function markSaved(): void {
    saved = JSON.stringify(state);
  }

  function warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (hasChanges()) event.preventDefault();
  }

  onMounted(() => window.addEventListener("beforeunload", warnBeforeUnload));
  onBeforeUnmount(() =>
    window.removeEventListener("beforeunload", warnBeforeUnload)
  );

  onBeforeRouteLeave(async () => {
    // Someone who logged out, or whose session expired, can not save anyway.
    if (!hasChanges() || !authStore.isLoggedIn) return true;

    const instance = confirmDialog.open({
      title: t("common.unsaved_changes.title"),
      message: t("common.unsaved_changes.message"),
      confirmText: t("common.unsaved_changes.leave"),
      cancelText: t("common.unsaved_changes.stay"),
    });

    return (await instance.result) === true;
  });

  return { markSaved };
}
