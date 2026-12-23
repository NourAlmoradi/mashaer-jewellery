import type { Metadata } from "next";
import { OfferView } from "@/components/bespoke/OfferView";

export const metadata: Metadata = {
  title: "عرضك الخاص | Your private offer",
  robots: { index: false, follow: false },
};

export default async function OfferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <OfferView token={token} />;
}
