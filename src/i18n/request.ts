import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";

export const LOCALES = ["sv", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Language comes from the user's saved choice (cookie), then the browser, then Swedish. */
export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  let locale: Locale = "sv";
  if (cookieLocale === "en" || cookieLocale === "sv") {
    locale = cookieLocale;
  } else {
    const accept = (await headers()).get("accept-language") ?? "";
    if (/^en\b/i.test(accept)) locale = "en";
  }
  return {
    locale,
    timeZone: "Europe/Stockholm",
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
