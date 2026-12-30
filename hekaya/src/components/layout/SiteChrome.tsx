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
      <main className="min-h-[60vh]">
        <PageContent>{children}</PageContent>
      </main>
      <Footer compact={pathname === "/bespoke"} />
      <CartDrawer />
      {pathname !== "/bespoke" && <FloatingActions />}
    </>
  );
}

/**
 * Keeps the page from being a direct child of <main>. While the page's files are still loading,
 * React 19.1 resumes a tag at the wrong node, reports error 418 and draws the whole page again.
 */
function PageContent({ children }: { children: React.ReactNode }) {
  return children;
}
