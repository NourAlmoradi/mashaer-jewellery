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
import { DawnMirror } from "@/components/birthstones/DawnMirror";
import { BespokeInvite } from "@/components/bespoke/BespokeInvite";
import { monthSetup } from "@/lib/monthSetup";

export default async function HomePage() {
  const setup = await monthSetup();
  return (
    <>
      <Hero />
      <TrustBadges />
      <CollectionShowcase setup={setup} />
      <DawnMirror setup={setup} />
      <FeaturedProducts />
      <BespokeInvite />
      <EmblemDivider />
      <QRBanner />
      <StoryStrip />
      <HomeFinalCta />
    </>
  );
}
