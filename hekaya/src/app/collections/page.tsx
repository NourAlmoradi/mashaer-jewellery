import type { Metadata } from "next";
import { CollectionsGallery } from "@/components/collections/CollectionsGallery";
import { monthSetup } from "@/lib/monthSetup";

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Explore Mashaer's curated jewellery collections — timeless pieces designed to hold a memory.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsPage() {
  return <CollectionsGallery setup={await monthSetup()} />;
}
