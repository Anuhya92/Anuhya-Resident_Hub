/** Board-written content has a default text and an optional Swedish text. Show the one that matches the app language. */
export function pick(locale: string, base: string | null | undefined, sv: string | null | undefined): string {
  const swedish = (sv ?? "").trim();
  return locale === "sv" && swedish ? swedish : (base ?? "");
}
