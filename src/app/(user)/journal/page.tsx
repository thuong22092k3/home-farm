import { JournalScreen } from "./_components/journal-screen";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    plotId?: string | string[];
    orderId?: string | string[];
    diaryId?: string | string[];
  }>;
}) {
  const { plotId, diaryId, orderId } = await searchParams;
  return (
    <JournalScreen
      key={JSON.stringify([plotId, orderId, diaryId])}
      initialOrderId={typeof orderId === "string" ? orderId : undefined}
      initialPlotId={typeof plotId === "string" ? plotId : undefined}
      diaryId={typeof diaryId === "string" ? diaryId : undefined}
    />
  );
}
