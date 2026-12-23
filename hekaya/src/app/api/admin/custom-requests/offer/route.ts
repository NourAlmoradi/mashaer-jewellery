import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { BESPOKE_BUCKET, MAX_REFERENCE_BYTES, OFFER_NAMES, isBespokeId, parseBespokeBrief } from "@/lib/bespoke";
import { ensurePrivateBucket, imageExtension, imageType } from "@/lib/bespokeStorage";
import { isBespokeAdmin } from "@/lib/bespokeAdmin";
import { MAX_OFFER_DETAILS, toOffer } from "@/lib/offers";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

/** Creates a request's offer, or renews it for another 24 hours under the same link. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if ((origin && origin !== new URL(req.url).origin) || !(await isBespokeAdmin())) return fail("forbidden", 403);
  const form = await req.formData().catch(() => null);
  const id = String(form?.get("id") ?? "");
  const price = Number(form?.get("price"));
  const details = String(form?.get("details") ?? "").trim();
  if (!form || !isBespokeId(id) || !(price > 0 && price < 1e8) || Math.abs(price * 100 - Math.round(price * 100)) > 1e-6 || details.length > MAX_OFFER_DETAILS) return fail("invalid", 400);

  const { data: row } = await supabaseAdmin.from("contact_messages").select("message").eq("id", id).eq("topic", "custom").maybeSingle();
  const brief = row ? parseBespokeBrief(row.message) : null;
  if (!row || !brief) return fail("not_found", 404);
  const { data: current, error: readError } = await supabaseAdmin.from("bespoke_offers").select("image").eq("request_id", id).maybeSingle();
  if (readError) return fail("save_failed", 502);

  const file = form.get("image");
  let path: string | undefined;
  if (file instanceof File && file.size > 0) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = imageType(bytes);
    if (!type || bytes.length > MAX_REFERENCE_BYTES) return fail("bad_image", 400);
    if (!(await ensurePrivateBucket())) return fail("storage_unavailable", 503);
    path = `offers/${crypto.randomUUID()}.${imageExtension(type)}`;
    const { error } = await supabaseAdmin.storage.from(BESPOKE_BUCKET).upload(path, bytes, { contentType: type, upsert: false });
    if (error) return fail("save_failed", 502);
  } else if (!current) return fail("bad_image", 400);

  // Through the admin's own session: the function checks is_admin() itself.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_bespoke_offer", {
    p_request_id: id, p_name: OFFER_NAMES[brief.piece as keyof typeof OFFER_NAMES], p_price: price, p_details: details, p_image: path, p_version: String(form.get("version") ?? "") || undefined,
  });
  if (error) {
    if (path) await supabaseAdmin.storage.from(BESPOKE_BUCKET).remove([path]);
    if (/has changed/i.test(error.message)) {
      const { data: offers } = await supabase.rpc("admin_bespoke_offers", { p_request_ids: [id] });
      const latest = (offers as Record<string, unknown> | null)?.[id];
      return latest ? NextResponse.json({ error: "changed", offer: toOffer(latest) }, { status: 409, headers }) : fail("save_failed", 502);
    }
    return /already bought/i.test(error.message) ? fail("already_bought", 409) : fail("save_failed", 502);
  }
  if (path && current) await supabaseAdmin.storage.from(BESPOKE_BUCKET).remove([current.image]);

  // Compare-and-set on the message, as in the status route; losing the race only leaves the older status.
  if (brief.status === "new" || brief.status === "discussing") {
    const { data: updated } = await supabaseAdmin.from("contact_messages")
      .update({ message: JSON.stringify({ ...brief, status: "quoted" }) }).eq("id", id).eq("message", row.message).select("id");
    if (updated?.length) brief.status = "quoted";
  }
  return NextResponse.json({ offer: toOffer(data), status: brief.status }, { headers });
}

/** Ends an open offer now. The answer is the offer as it stands, which says so if it was bought first. */
export async function DELETE(req: Request) {
  const origin = req.headers.get("origin");
  if ((origin && origin !== new URL(req.url).origin) || !(await isBespokeAdmin())) return fail("forbidden", 403);
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !isBespokeId(body.id)) return fail("invalid", 400);
  const { data, error } = await (await createClient()).rpc("stop_bespoke_offer", { p_request_id: body.id });
  if (error) return fail("save_failed", 502);
  return NextResponse.json({ offer: toOffer(data) }, { headers });
}
