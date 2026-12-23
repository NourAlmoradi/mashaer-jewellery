import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requestReference } from "@/lib/bespoke";
import { MAX_CHANGE_NOTE, isOfferToken } from "@/lib/offers";
import { sendAdminAlert, siteUrl } from "@/lib/email/sendAdminAlert";
import { clientIp, rateLimited } from "@/lib/rateLimit";

export const runtime = "nodejs";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The customer asks for a change to the offer. Holding the link is the permission, as for viewing it. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return fail("forbidden", 403);
  if (rateLimited("offer-change", clientIp(req), { limit: 5, windowMs: 10 * 60 * 1000 })) return fail("rate_limited", 429);
  const { token } = await params;
  const body = (await req.json().catch(() => null)) as { note?: unknown } | null;
  const note = typeof body?.note === "string" ? body.note.trim() : "";
  if (!isOfferToken(token) || !note || note.length > MAX_CHANGE_NOTE) return fail("invalid", 400);

  const { data: changed, error } = await supabaseAdmin.rpc("request_offer_change", { p_token: token, p_note: note });
  if (error) return fail("save_failed", 502);
  if (!changed) return fail("not_open", 409);

  // The note is saved and shown in the admin, so a failed email loses nothing.
  const { data: offer } = await supabaseAdmin.from("bespoke_offers").select("id, request_id, expires_at").eq("token", token).maybeSingle();
  if (offer?.request_id)
    await sendAdminAlert({
      subject: `طلب تعديل على العرض ${requestReference(offer.request_id)}`,
      title: "زبون يريد تعديلًا على العرض",
      lines: [requestReference(offer.request_id), note],
      link: `${siteUrl(req)}/admin/custom-requests?request=${offer.request_id}`,
      linkLabel: "فتح الطلب في لوحة المتجر",
      // Each renewal moves expires_at, so a later change request is a new email.
      idempotencyKey: `offer-change-${offer.id}-${Date.parse(offer.expires_at)}`,
    });
  return NextResponse.json({ ok: true });
}
