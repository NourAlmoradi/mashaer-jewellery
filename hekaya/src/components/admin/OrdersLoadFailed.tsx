"use client";

import { useT } from "@/lib/useT";
import { useOrdersState } from "@/lib/useOrders";
import { useOrdersStore } from "@/stores/orders.store";
import { LoadFailed } from "@/components/ui/LoadFailed";

/** The admin banner for a failed first orders read, on the screens that show orders. */
export function OrdersLoadFailed() {
  const { t } = useT();
  const failed = useOrdersState() === "failed";
  const refresh = useOrdersStore((s) => s.refresh);
  if (!failed) return null;
  return (
    <LoadFailed
      compact
      dark
      className="mb-6"
      body={t("admin_orders_load_failed")}
      onRetry={refresh}
    />
  );
}
