import { supabaseAdmin } from "@/lib/supabase/admin";
import { BESPOKE_BUCKET } from "@/lib/bespoke";
import { isOfferToken } from "@/lib/offers";

export const runtime = "nodejs";

/** The offer's photo, for whoever holds the link. The bucket itself is private. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isOfferToken(token)) return missing();
  const { data } = await supabaseAdmin.from("bespoke_offers").select("image").eq("token", token).maybeSingle();
  if (!data) return missing();
  const { data: image } = await supabaseAdmin.storage.from(BESPOKE_BUCKET).download(data.image);
  if (!image) return missing();
  // The page adds ?v=<version>, so a replaced photo gets a new address.
  return new Response(await image.arrayBuffer(), {
    headers: { "Content-Type": image.type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
