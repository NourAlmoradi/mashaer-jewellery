import type { Db } from "@/lib/supabase/types";
import type { Bilingual, Locale } from "@/types";

export type OfferState = "open" | "expired" | "change_requested" | "bought";
export type Offer = {
  token: string;
  name: Bilingual;
  details: string;
  price: number;
  image: string;
  state: OfferState;
  secondsLeft: number;
  changeNote: string | null;
  /** Sent back with a save, which is refused when the offer has changed since. */
  version: string;
  /** Only for the buyer or an admin. */
  orderId: string | null;
};

type OfferJson = {
  token: string;
  name: Bilingual;
  details: string;
  price: number;
  image_version: string;
  state: OfferState;
  seconds_left: number;
  change_note: string | null;
  version: string;
  order_id: string | null;
};

export const MAX_OFFER_DETAILS = 1000;
export const MAX_CHANGE_NOTE = 600;
export const isOfferToken = (value: string) => /^[0-9a-f]{32}$/.test(value);
export const offerPath = (token: string) => `/bespoke/offer/${token}`;

/** "3 hours 5 minutes" in words. Intl knows the Arabic singular, dual and plural forms. */
export function formatTimeLeft(seconds: number, locale: Locale): string {
  const minutes = Math.ceil(seconds / 60);
  const unit = (value: number, name: "hour" | "minute") =>
    new Intl.NumberFormat(locale === "ar" ? "ar-AE-u-nu-latn" : "en", { style: "unit", unit: name, unitDisplay: "long" }).format(value);
  const parts: string[] = [];
  if (minutes >= 60) parts.push(unit(Math.floor(minutes / 60), "hour"));
  if (minutes % 60 > 0 || minutes === 0) parts.push(unit(minutes % 60, "minute"));
  return parts.join(locale === "ar" ? " و" : " ");
}

/** An offer sits in the cart under this id, so it can never match a catalogue product. */
const CART_PREFIX = "offer:";
export const offerCartId = (token: string) => CART_PREFIX + token;
export const offerTokenOf = (productId: string): string | null =>
  productId.startsWith(CART_PREFIX) ? productId.slice(CART_PREFIX.length) : null;

export function toOffer(json: unknown): Offer {
  const o = json as OfferJson;
  return {
    token: o.token,
    name: o.name,
    details: o.details,
    price: Number(o.price),
    image: `/api/bespoke/offer/${o.token}/image?v=${o.image_version}`,
    state: o.state,
    secondsLeft: Number(o.seconds_left),
    changeNote: o.change_note,
    version: o.version,
    orderId: o.order_id,
  };
}

/** One offer by its link, or null when the link is wrong. Throws when it cannot be read. */
export async function fetchOffer(supabase: Db, token: string): Promise<Offer | null> {
  const { data, error } = await supabase.rpc("get_bespoke_offer", { p_token: token });
  if (error) throw error;
  return data ? toOffer(data) : null;
}

/** The signed-in customer's offers that are not bought yet. */
export async function fetchMyOffers(supabase: Db): Promise<Offer[]> {
  const { data, error } = await supabase.rpc("my_bespoke_offers");
  if (error) throw error;
  return (data as unknown[]).map(toOffer);
}

export type OrderOffer = Offer & { requestId: string | null };

/** Admin: the private offers bought in one order. */
export async function fetchOrderOffers(supabase: Db, orderId: string): Promise<OrderOffer[]> {
  const { data, error } = await supabase.rpc("admin_order_offers", { p_order_id: orderId });
  if (error) throw error;
  return (data as { request_id: string | null }[]).map((o) => ({ ...toOffer(o), requestId: o.request_id }));
}
