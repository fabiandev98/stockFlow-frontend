import { FetchError } from "ofetch";
import { HTTP_STATUS } from "~/constants/http-statuses";

type Translate = (key: string) => string;

/**
 * What to tell the user when a request fails. Business rule errors (they carry a
 * `code`) and validation errors come translated from the API, so they are shown
 * as they come; any other message is technical and is replaced.
 */
export function apiErrorMessage(error: unknown, t: Translate): string {
  if (!(error instanceof FetchError)) return t("common.generic_unknown_error");
  if (error.statusCode === undefined) return t("common.connection_error");

  const message = error.data?.message;
  const isForUsers =
    typeof error.data?.code === "string" ||
    error.statusCode === HTTP_STATUS.UNPROCESSABLE_CONTENT;

  if (isForUsers && typeof message === "string" && message.trim() !== "") {
    return message;
  }

  return t("common.generic_unknown_error");
}
