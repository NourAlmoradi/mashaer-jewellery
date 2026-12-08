"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { FloatingActions } from "./FloatingActions";
import { Splash } from "./Splash";

/**
 * Renders the public site chrome (header, footer, cart drawer, floating actions)
 * around children — except on the admin surface, which has its own dark layout.
 */
export function SiteChrome({
  children,
  showSplash,
}: {
  children: React.ReactNode;
  showSplash: boolean;
}) {
  const pathname = usePathname();
  // The first render decides; a later layout refresh (same-origin) must not cut a running splash.
  const [splash] = useState(showSplash);
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <>
      {/* Before <main>: its exit settles the page through a sibling selector. */}
      {splash && <Splash />}
      <Header overlay={pathname === "/"} />
      <main className="min-h-[60vh]">{children}</main>
      <Footer compact={pathname === "/bespoke"} />
      <CartDrawer />
      {pathname !== "/bespoke" && <FloatingActions />}
    </>
  );
}
