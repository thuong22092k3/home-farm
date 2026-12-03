import { JournalScreen } from "./_components/journal-screen";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ plotId?: string | string[]; diaryId?: string | string[] }>;
}) {
  const { plotId, diaryId } = await searchParams;
  return <JournalScreen initialPlotId={typeof plotId === "string" ? plotId : undefined} diaryId={typeof diaryId === "string" ? diaryId : undefined} />;
}
