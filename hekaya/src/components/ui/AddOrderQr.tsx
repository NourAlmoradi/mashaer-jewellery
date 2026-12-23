"use client";

import { useState } from "react";
import { toast } from "sonner";
import { addOrderQr } from "@/lib/supabase/orders";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/useT";
import type { Order, QrChoice } from "@/types";

/** Whether an order placed without QR can still get one. Mirrors `add_order_qr`, which enforces it. */
export const canAddOrderQr = (order: Order) =>
  order.qrTokens.length === 0 && order.status !== "cancelled";

/** Buttons that add the QR to an existing order: one, or a choice when the order has several pieces. */
export function AddOrderQr({
  order,
  buttonClassName,
  onAdded,
}: {
  order: Order;
  buttonClassName: string;
  onAdded: () => Promise<void>;
}) {
  const { t, locale } = useT();
  const [saving, setSaving] = useState(false);
  const pieces = order.items.reduce((sum, item) => sum + item.qty, 0);

  const add = async (choice: Exclude<QrChoice, "none">) => {
    setSaving(true);
    try {
      await addOrderQr(createClient(), order.id, choice, locale);
      await onAdded();
      toast.success(t("qr_added"));
    } catch {
      toast.error(t("qr_add_failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap justify-center gap-3">
      <button type="button" disabled={saving} onClick={() => add("per_order")} className={buttonClassName}>
        {pieces > 1 ? t("qr_per_order") : t("qr_add_free")}
      </button>
      {pieces > 1 && (
        <button type="button" disabled={saving} onClick={() => add("per_piece")} className={buttonClassName}>
          {t("qr_per_piece")}
        </button>
      )}
    </div>
  );
}
