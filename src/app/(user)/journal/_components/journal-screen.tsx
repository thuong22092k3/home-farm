"use client";

import { LoadingContent } from "@/components/loading-content";

import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import {
  BookOpen,
  Droplets,
  Flower2,
  ImageOff,
  RotateCcw,
  Sprout,
  Thermometer,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  getOrderTimelineAPI,
  getPlotTimelineAPI,
} from "@/data/api/diary/diary.api";
import { diaryQueryKeys } from "@/data/api/diary/diary.hooks";
import { useOrdersQuery } from "@/data/api/order/order.hooks";
import { useAuthStore } from "@/stores/auth-store";

const activeStatuses = new Set([
  "CONFIRMED",
  "GROWING",
  "READY_TO_HARVEST",
  "HARVESTED",
  "FULFILLING",
  "SHIPPING",
  "COMPLETED",
]);
const activityNames: Record<string, string> = {
  WATERING: "Tưới nước",
  PLANTING: "Gieo trồng",
  FERTILIZING: "Bón phân",
  PEST_CHECK: "Kiểm tra sâu bệnh",
  OTHER: "Hoạt động chăm sóc",
};
const growthMilestones = [
  { stage: "GROWING", label: "Đang phát triển", icon: Sprout },
  { stage: "FLOWERING", label: "Đang ra hoa", icon: Flower2 },
  { stage: "FRUITING", label: "Đang đậu quả", icon: Sprout },
  { stage: "NEAR_HARVEST", label: "Gần thu hoạch", icon: Sprout },
] as const;
const formatDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Chưa có thời gian"
    : formatDate.format(date);
}

function JournalImage({ url, alt = "Ảnh hoạt động chăm sóc" }: { url: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    event.currentTarget.scrollTop = drag.current.top - (event.clientY - drag.current.y);
  }
  return failed ? (
    <p className="flex items-center gap-2 rounded-lg bg-[#edf2e7] p-3 text-sm text-[#536a5d]">
      <ImageOff className="size-4" aria-hidden="true" />
      Ảnh hiện không tải được.
    </p>
  ) : (
    <>
      <button type="button" onClick={() => { setZoom(1); setOpen(true); }} aria-label="Mở ảnh và phóng to"
        className="block max-w-full rounded-md focus-visible:outline-2 focus-visible:outline-[#28654c]">
        {/* eslint-disable-next-line @next/next/no-img-element -- Private S3 images may use a signed redirect. */}
        <img className="max-h-96 max-w-full rounded-md object-contain" src={url} alt={alt} loading="lazy"
          referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        <span className="mt-1 block text-left text-xs font-semibold text-[#28654c]">Bấm ảnh để xem phóng to</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton className="!max-h-[94dvh] !max-w-[96vw] grid-rows-[auto_auto_minmax(0,1fr)] gap-3 overflow-hidden p-3 sm:!max-w-[96vw]">
          <DialogTitle className="min-w-0 pr-10 text-sm">{alt}</DialogTitle>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Thu nhỏ ảnh" disabled={zoom <= 0.5} onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))} className="rounded-md border p-2 disabled:opacity-40"><ZoomOut className="size-4" /></button>
            <span className="min-w-14 text-center text-xs">{Math.round(zoom * 100)}%</span>
            <button type="button" aria-label="Phóng to ảnh" disabled={zoom >= 3} onClick={() => setZoom((value) => Math.min(3, value + 0.25))} className="rounded-md border p-2 disabled:opacity-40"><ZoomIn className="size-4" /></button>
            <button type="button" onClick={() => setZoom(1)} className="ml-1 inline-flex items-center gap-1 rounded-md border px-2 py-2 text-xs"><RotateCcw className="size-3" /> Đặt lại</button>
          </div>
          <div className="min-h-0 min-w-0 cursor-grab overflow-auto rounded-md bg-black/5 p-2 active:cursor-grabbing" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- S3-hosted journal image. */}
            <img src={url} alt={alt} draggable={false} referrerPolicy="no-referrer" className="mx-auto h-auto max-w-none origin-top select-none transition-[width]" style={{ width: `${zoom * 100}%` }} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function JournalScreen({
  initialPlotId,
  initialOrderId,
  diaryId,
}: {
  initialPlotId?: string;
  initialOrderId?: string;
  diaryId?: string;
}) {
  const userId = useAuthStore((state) => state.user?.userId);
  const orders = useOrdersQuery(
    typeof userId === "string" ? userId : undefined,
  );
  const targets = [
    ...new Map(
      orders.data?.data
        .filter((order) => activeStatuses.has(order.status) && order.plotId)
        .map((order) => {
          const group = order.adoptionKind === "TREE_GROUP";
          const target = {
            key: group ? order.id : order.plotId,
            plotId: order.adoptionLotId ?? order.plotId,
            orderId: group ? order.id : undefined,
            treeCount: group ? order.adoptedTreeIds?.length : undefined,
          };
          return [target.key, target] as const;
        }),
    ).values(),
  ];
  const [selected, setSelected] = useState<string>();
  const selectedTarget =
    targets.find((target) => target.key === selected) ??
    targets.find(
      (target) => initialOrderId && target.orderId === initialOrderId,
    ) ??
    targets.find((target) => target.plotId === initialPlotId) ??
    targets[0];
  const timelines = useQueries({
    queries: targets.map((target) => ({
      queryKey: target.orderId
        ? ["order-timeline", target.orderId, userId]
        : [...diaryQueryKeys.timeline(target.plotId), userId],
      queryFn: () =>
        target.orderId
          ? getOrderTimelineAPI(target.orderId)
          : getPlotTimelineAPI(target.plotId),
      refetchInterval:
        target.key === selectedTarget?.key ? 10_000 : (false as const),
    })),
  });
  const timeline = timelines[targets.indexOf(selectedTarget)];
  const data = timeline?.data;
  const plotName = data?.plot.cropType;
  const entries = [...(data?.diaries ?? [])].sort((a, b) =>
    (b.occurredAt ?? b.createdAt).localeCompare(a.occurredAt ?? a.createdAt),
  );
  const latestStage = entries.find((entry) =>
    growthMilestones.some(({ stage }) => stage === entry.growthStage),
  )?.growthStage;
  const focusedId = entries.some((entry) => entry.id === diaryId)
    ? diaryId
    : undefined;
  useEffect(() => {
    if (focusedId)
      document
        .getElementById("diary-" + focusedId)
        ?.scrollIntoView({ block: "nearest" });
  }, [focusedId]);
  const reading = [...(data?.iotReadings ?? [])].sort((a, b) =>
    (b.measuredAt ?? b.createdAt).localeCompare(a.measuredAt ?? a.createdAt),
  )[0];

  return (
    <section className="pt-6 sm:pt-9">
      <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
        Nhật ký sinh trưởng
      </h1>
      <p className="mb-5 mt-3 text-sm text-[#536a5d] sm:text-base">
        Xem hoạt động chăm sóc và số đo cảm biến cho lô bạn đã nhận nuôi.
      </p>
      {typeof userId !== "string" ? (
        <p>
          <Link href="/login" className="underline">
            Đăng nhập
          </Link>{" "}
          để xem nhật ký.
        </p>
      ) : orders.isPending ? (
        <LoadingContent label="Đang tải lô đã nhận nuôi…" />
      ) : orders.isError ? (
        <p role="alert">
          Không tải được danh sách lô.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => orders.refetch()}
          >
            Thử lại
          </button>
        </p>
      ) : !selectedTarget ? (
        <p className="rounded-lg bg-white p-5">
          Nhật ký sẽ xuất hiện sau khi nhà vườn xác nhận đơn nhận nuôi.
        </p>
      ) : (
        <>
          <label className="my-5 flex flex-wrap items-center gap-3 text-sm font-bold">
            Lô đang theo dõi
            <select
              value={selectedTarget.key}
              onChange={(event) => setSelected(event.target.value)}
              className="rounded-lg border border-[#dbe3d5] bg-white py-2.5 ps-3 pe-10 font-normal"
            >
              {targets.map((target, index) => (
                <option key={target.key} value={target.key}>
                  {timelines[index]?.data?.plot.cropType ?? "Cây hoặc lô"} ·{" "}
                  {target.treeCount ? `${target.treeCount} cây · ` : ""}
                  {target.key.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          {timeline?.isPending && <LoadingContent label="Đang tải nhật ký…" />}
          {timeline?.isError && (
            <p role="alert">
              Không tải được nhật ký.{" "}
              <button
                type="button"
                className="underline"
                onClick={() => timeline.refetch()}
              >
                Thử lại
              </button>
            </p>
          )}
          {data && (
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_15rem]">
              <div className="space-y-4">
                {latestStage && (
                  <section
                    aria-label="Mốc sinh trưởng"
                    className="rounded-lg border border-[#dbe3d5] bg-white p-4 sm:p-5"
                  >
                    <h2 className="mb-3 font-bold">Mốc sinh trưởng</h2>
                    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {growthMilestones.map(({ stage, label, icon: Icon }) => {
                        const entry = entries.find(
                          (item) => item.growthStage === stage,
                        );
                        const latest = stage === latestStage;
                        return (
                          <li
                            key={stage}
                            className={`rounded-md border p-2 text-sm ${latest ? "border-[#8fb49f] bg-[#e8f2e7]" : "border-[#dbe3d5] bg-[#f8faf5]"}`}
                          >
                            {entry ? (
                              <a
                                href={`#diary-${entry.id}`}
                                className="block rounded-sm focus-visible:outline-2 focus-visible:outline-[#28654c]"
                              >
                                <span className="flex items-center gap-1.5 font-semibold">
                                  <Icon
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                  />
                                  {label}
                                </span>
                                <span className="mt-1 block text-xs text-[#536a5d]">
                                  {latest
                                    ? "Cập nhật gần nhất"
                                    : displayDate(
                                        entry.occurredAt ?? entry.createdAt,
                                      )}
                                </span>
                              </a>
                            ) : (
                              <>
                                <span className="font-semibold">{label}</span>
                                <span className="mt-1 block text-xs text-[#536a5d]">
                                  Chưa ghi nhận
                                </span>
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                )}
                {entries.length ? (
                  entries.map((entry) => {
                    const focused = diaryId === entry.id;
                    const stage = growthMilestones.find(
                      (milestone) => milestone.stage === entry.growthStage,
                    )?.label;
                    const history = Array.isArray(entry.fruitAnalysisHistory)
                      ? entry.fruitAnalysisHistory
                      : [];
                    const currentRunInHistory = history.some(
                      (run) => run.id === entry.fruitAnalysisId,
                    );
                    const analysisRuns = [
                      ...history,
                      ...(entry.fruitCountImageUrl && !currentRunInHistory
                        ? [{
                            id: entry.fruitAnalysisId ?? "current",
                            imageUrl: entry.fruitCountImageUrl,
                            status: entry.aiAnalysisStatus,
                            fruitCount: undefined,
                            confirmedFruitCount: entry.confirmedFruitCount,
                            annotatedImageUrl: entry.annotatedImageUrl,
                          }]
                        : []),
                    ];
                    const analyzedImageUrls = new Set(
                      analysisRuns.flatMap((run) =>
                        [run.imageUrl, run.annotatedImageUrl].filter(
                          (url): url is string => typeof url === "string",
                        ),
                      ),
                    );
                    const photos = [
                      ...new Set(
                        (entry.mediaUrls ?? []).filter(
                          (url) =>
                            typeof url === "string" &&
                            /^https?:\/\//i.test(url) &&
                            URL.canParse(url) &&
                            !analyzedImageUrls.has(url),
                        ),
                      ),
                    ];
                    return (
                      <article
                        className={
                          "scroll-mt-24 space-y-3 rounded-lg border bg-white p-5 " +
                          (focused
                            ? "border-[#428368] ring-1 ring-[#428368]"
                            : "border-[#dbe3d5]")
                        }
                        key={entry.id}
                        id={"diary-" + entry.id}
                      >
                        <div className="flex items-start gap-3">
                          <BookOpen
                            aria-hidden="true"
                            className="mt-1 size-5 shrink-0 text-[#28654c]"
                          />
                          <div>
                            <h2 className="font-bold">
                              {entry.title ||
                                activityNames[entry.activityType] ||
                                "Cập nhật từ nhà vườn"}
                            </h2>
                            <p className="text-sm text-[#536a5d]">
                              {plotName} ·{" "}
                              {displayDate(entry.occurredAt ?? entry.createdAt)}
                            </p>
                          </div>
                        </div>
                        {stage && (
                          <p className="text-sm font-semibold text-[#28654c]">
                            {stage}
                          </p>
                        )}
                        {entry.description && (
                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {entry.description}
                          </p>
                        )}
                        {entry.fruitObservation && (
                          <section
                            aria-label="Quan sát trái trong lô"
                            className="space-y-2 rounded-md border border-[#ccdac5] bg-[#f3f7ed] p-4 text-sm"
                          >
                            <p className="font-semibold">
                              {entry.fruitObservation.observedFruitCount} trái
                              quan sát được trên{" "}
                              {entry.fruitObservation.sampledTreeCount}/
                              {entry.fruitObservation.totalTreeCount} cây
                            </p>
                            {entry.fruitObservation.estimatedLotFruitCount !==
                              undefined && (
                              <>
                                <p className="font-semibold">
                                  Ước tính khoảng{" "}
                                  {
                                    entry.fruitObservation
                                      .estimatedLotFruitCount
                                  }{" "}
                                  trái{" "}
                                  {entry.fruitObservation.scope === "TREE_GROUP"
                                    ? "cho nhóm cây trong đơn"
                                    : "cho cả lô"}
                                </p>
                                <p className="text-[#536a5d]">
                                  Ước tính từ số cây được kiểm tra. Sản lượng có
                                  thể thay đổi đến ngày thu hoạch và số này
                                  không phải cam kết giao hàng.
                                </p>
                              </>
                            )}
                          </section>
                        )}
                        {analysisRuns.length > 0 && (
                          <section className="space-y-3" aria-label="Ảnh phân tích quả theo từng lần">
                            <h3 className="font-semibold">Ảnh gốc và ảnh bounding box</h3>
                            {analysisRuns.map((run, index) => (
                              <div key={run.id || `${run.imageUrl}-${index}`} className="rounded-md border border-[#dbe3d5] p-3">
                                <p className="mb-2 text-sm font-semibold">Ảnh tải lên lần {index + 1}</p>
                                <div className="grid gap-4 md:grid-cols-2">
                                  <figure className="min-w-0">
                                    <figcaption className="mb-2 text-sm text-[#536a5d]">Ảnh gốc</figcaption>
                                    <JournalImage url={run.imageUrl} alt={`Ảnh gốc lần phân tích ${index + 1}`} />
                                  </figure>
                                  {run.annotatedImageUrl ? (
                                    <figure className="min-w-0">
                                      <figcaption className="mb-2 text-sm text-[#536a5d]">Ảnh bounding box tương ứng</figcaption>
                                      <JournalImage url={run.annotatedImageUrl} alt={`Ảnh bounding box lần phân tích ${index + 1}`} />
                                      <p className="mt-2 text-xs text-[#536a5d]">Khung xanh là các quả AI nhận diện trên ảnh gốc này.</p>
                                    </figure>
                                  ) : (
                                    <div className="flex min-h-24 items-center rounded-md bg-[#f3f7ed] p-3 text-sm text-[#536a5d]">Lần phân tích này chưa có ảnh bounding box.</div>
                                  )}
                                </div>
                                {typeof run.confirmedFruitCount === "number" && (
                                  <p className="mt-2 text-sm text-[#28654c]">Nhà vườn đã xác nhận {run.confirmedFruitCount} quả trên ảnh này.</p>
                                )}
                              </div>
                            ))}
                          </section>
                        )}
                        {photos.map((url) => {
                          const attachment = new URL(url);
                          const file =
                            attachment.pathname === "/api/journal-media" &&
                            attachment.searchParams
                              .get("image")
                              ?.endsWith(".bin");
                          return file ? (
                            <a
                              key={url}
                              href={url}
                              className="block break-all text-sm font-semibold text-[#28654c] underline"
                            >
                              Tải tệp{" "}
                              {attachment.searchParams.get("filename") ||
                                "đính kèm"}
                            </a>
                          ) : (
                            <figure key={url}>
                              <JournalImage
                                url={url}
                                alt={url === entry.annotatedImageUrl ? "Ảnh YOLO có khung đánh dấu quả" : "Ảnh nhật ký chăm sóc"}
                              />
                              {url === entry.annotatedImageUrl && (
                                <figcaption className="mt-2 text-sm text-[#28654c]">
                                  Ảnh YOLO đánh dấu các quả được nhận diện ·
                                  Khung xanh là dự đoán của AI
                                </figcaption>
                              )}
                              {url === entry.fruitCountImageUrl &&
                                typeof entry.confirmedFruitCount ===
                                  "number" && (
                                  <figcaption className="mt-2 text-sm text-[#28654c]">
                                    {entry.confirmedFruitCount} quả nhìn thấy
                                    trong ảnh · Nhà vườn đã xác nhận
                                  </figcaption>
                                )}
                            </figure>
                          );
                        })}
                      </article>
                    );
                  })
                ) : (
                  <p className="rounded-lg bg-white p-5">
                    Nhà vườn chưa đăng nhật ký cho lô này.
                  </p>
                )}
              </div>
              <aside className="rounded-lg bg-[#153f30] p-5 text-white">
                <h2 className="font-bold">Số đo mới nhất</h2>
                {reading ? (
                  <div className="mt-3 space-y-2 text-sm">
                    {Number.isFinite(reading.soilMoisture) && (
                      <p className="flex items-center gap-2">
                        <Droplets className="size-4" aria-hidden="true" />
                        Độ ẩm đất {reading.soilMoisture}%
                      </p>
                    )}
                    {Number.isFinite(reading.temperature) && (
                      <p className="flex items-center gap-2">
                        <Thermometer className="size-4" aria-hidden="true" />
                        Nhiệt độ {reading.temperature}°C
                      </p>
                    )}
                    <p className="text-white/75">
                      {displayDate(reading.measuredAt ?? reading.createdAt)}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-white/75">
                    Chưa có số đo cho lô này.
                  </p>
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </section>
  );
}
