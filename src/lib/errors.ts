/** Turns database error codes (ERR_…) into a translation key under "errors". */
export function errorKey(message: string | undefined | null): string {
  const m = /ERR_[A-Z_]+/.exec(message ?? "");
  return m ? m[0] : "ERR_UNKNOWN";
}
