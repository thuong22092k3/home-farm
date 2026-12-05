import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FarmAdoptionMap } from "../../trees/[slug]/_components/farm-adoption-map";

export default async function Page({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  return <div className="vn-section">
    <Link href="/explore" className="inline-flex items-center gap-2 text-sm font-bold"><ArrowLeft className="size-4" aria-hidden="true" />Tất cả nhà vườn</Link>
    <FarmAdoptionMap farmId={farmId} />
  </div>;
}
