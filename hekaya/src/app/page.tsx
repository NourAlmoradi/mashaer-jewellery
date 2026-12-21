import {
  Hero,
  TrustBadges,
  CollectionShowcase,
  FeaturedProducts,
  QRBanner,
  StoryStrip,
  HomeFinalCta,
} from "@/components/home/HomeSections";
import { EmblemDivider } from "@/components/home/EmblemDivider";
import { BespokeInvite } from "@/components/bespoke/BespokeInvite";

export default function HomePage() {
  return (
    <>
      <Hero />
      <TrustBadges />
      <CollectionShowcase />
      <FeaturedProducts />
      <BespokeInvite />
      <EmblemDivider />
      <QRBanner />
      <StoryStrip />
      <HomeFinalCta />
    </>
  );
}
