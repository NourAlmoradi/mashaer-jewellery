/** While present, the splash never shows. The site never sets it; the tests do, and so can anyone who opts out. */
export const SPLASH_OFF_COOKIE = "mashaer-splash";

/**
 * True for a page load that enters the site from outside: a typed address, a bookmark, or a link on
 * another site. Links inside the site, reloads of such pages and the site's own redirects are false.
 */
export function entersFromOutside(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site) return site !== "same-origin";
  // Browsers without Fetch Metadata: no referrer, or one from another host.
  const referer = headers.get("referer");
  if (!referer) return true;
  try {
    return new URL(referer).host !== headers.get("host");
  } catch {
    return true;
  }
}
