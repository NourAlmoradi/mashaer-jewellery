import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchOrderById } from "@/lib/supabase/orders";
import { sendAdminAlert, siteUrl } from "@/lib/email/sendAdminAlert";
import { clientIp, rateLimited } from "@/lib/rateLimit";

export const runtime = "nodejs";

/** Tells the owner that a customer added a QR to an existing order, so its card is not left out of the parcel. */
export async function POST(req: Request) {
  if (rateLimited("order-qr-email", clientIp(req), { limit: 10, windowMs: 10 * 60 * 1000 }))
    return NextResponse.json({ ok: false }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { orderId?: unknown } | null;
  if (typeof body?.orderId !== "string") return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const order = user && (await fetchOrderById(supabase, body.orderId).catch(() => null));
  // RLS lets an admin read every order; only the buyer's own addition is news to the owner.
  if (!order || order.userId !== user.id || order.qrTokens.length === 0) return NextResponse.json({ ok: false }, { status: 404 });

  const shipped = order.status === "shipped" || order.status === "delivered";
  const ok = await sendAdminAlert({
    subject: `إضافة QR إلى الطلب ${order.id}`,
    title: "زبون أضاف QR بعد الشراء",
    lines: [
      `الطلب: ${order.id} · ${order.customerName}`,
      `عدد بطاقات QR: ${order.qrTokens.length}`,
      shipped ? "الطلب مشحون، فالبطاقة لم تُرسل معه." : "الطلب لم يُشحن بعد. أضف البطاقة إلى الطرد.",
    ],
    link: `${siteUrl(req)}/admin/orders`,
    linkLabel: "فتح الطلبات",
    idempotencyKey: `order-qr-${order.id}`,
  });
  return NextResponse.json({ ok });
}
