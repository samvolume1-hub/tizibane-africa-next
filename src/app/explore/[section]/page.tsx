import { notFound } from "next/navigation";
import { GuestExplore, isGuestSection } from "@/components/guest-explore";

export const dynamic = "force-dynamic";

export default async function ExploreSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isGuestSection(section)) notFound();
  return <GuestExplore section={section} />;
}
