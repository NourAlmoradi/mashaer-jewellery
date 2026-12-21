import type { Locale } from "@/types";

export const LOCALE_COOKIE = "mashaer-locale";

/** What a visitor sees until they pick a language with the switcher. */
export const DEFAULT_LOCALE: Locale = "en";

export function localeFromCookie(value: string | undefined): Locale {
  return value === "ar" || value === "en" ? value : DEFAULT_LOCALE;
}
