"use client";

import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { getFarmAPI } from "@/data/api/farm/farm.api";
import { getPlotImage } from "@/lib/helpers/customer-catalog.helper";
import Link from "next/link";
import { ArrowRight, Plus, Sprout } from "lucide-react";
import { LoadingContent } from "@/components/loading-content";
import { usePlotTimelineQuery } from "@/data/api/diary/diary.hooks";
import { useOrdersQuery } from "@/data/api/order/order.hooks";
import type { Order } from "@/data/api/order/order.res";
import { useAuthStore } from "@/stores/auth-store";
import { getOrderStatusLabel } from "../../orders/_components/order-status";

const gardenStatuses = new Set(["CONFIRMED", "GROWING", "READY_TO_HARVEST", "HARVESTED", "FULFILLING", "COMPLETED"]);

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function GardenPlot({ order }: { order: Order }) {
  const timeline = usePlotTimelineQuery(order.plotId);
  const plot = timeline.data?.plot;
  const farm = useQuery({
    queryKey: ["farm-detail", plot?.farmId],
    queryFn: () => getFarmAPI(plot!.farmId),
    enabled: Boolean(plot?.farmId),
  });
  const image = [plot?.imageUrl, farm.data?.imageUrl].find((url) =>
    typeof url === "string" && (/^https:\/\//i.test(url) && URL.canParse(url) || /^\/(?!\/)/.test(url)),
  );
  const latestDiary = timeline.data?.diaries.reduce<(typeof timeline.data.diaries)[number] | undefined>(
    (latest, item) => !latest || item.occurredAt > latest.occurredAt ? item : latest,
    undefined,
  );
  const expectedHarvest = Date.parse(order.harvestDate || plot?.expectedHarvestAt || "");
  const reading = timeline.data?.iotReadings.reduce<(typeof timeline.data.iotReadings)[number] | undefined>(
    (latest, item) => !latest || (item.measuredAt ?? item.createdAt) > (latest.measuredAt ?? latest.createdAt) ? item : latest,
    undefined,
  );

  if (timeline.isPending) return <LoadingContent label="Đang tải thông tin lô trồng…" />;
  if (timeline.isError) return <p role="alert">Không tải được thông tin lô. <button type="button" className="underline" onClick={() => timeline.refetch()}>Thử lại</button></p>;

  return (
    <article className="overflow-hidden rounded-lg border border-[#d8e1d3] bg-white">
      <figure className="relative aspect-[2/1] bg-[#edf3e8]">
        <Image fill unoptimized={Boolean(image)} sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover" src={image ?? getPlotImage(timeline.data.plot)} alt={image ? (farm.data?.name ?? plot?.cropType ?? "Lô trồng") : ""} />
        {!image && <figcaption className="absolute bottom-2 right-2 rounded bg-white px-2 py-1 text-xs">Ảnh minh họa</figcaption>}
      </figure>
      <div className="p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <Sprout aria-hidden="true" className="mt-1 size-6 text-[#347858]" />
        <div>
          <h2 className="text-xl font-bold">{timeline.data.plot.cropType}</h2>
          <p className="mt-1 text-sm text-[#536a5d]">{getOrderStatusLabel(order)} · Đơn #{order.id.slice(0, 8).toUpperCase()}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm [&_dt]:text-[#536a5d] [&_dd]:font-semibold">
        {farm.data && <div><dt>Nhà vườn</dt><dd>{[farm.data.name, farm.data.region].filter(Boolean).join(" · ")}</dd></div>}
        {plot?.season && <div><dt>Mùa vụ</dt><dd>{plot.season}</dd></div>}
        {Number.isFinite(expectedHarvest) && !["HARVESTED", "FULFILLING", "COMPLETED"].includes(order.status) &&
          <div><dt>Dự kiến thu hoạch</dt><dd>{dateFormat.format(expectedHarvest)}</dd></div>}
        {(latestDiary?.growthStage || latestDiary?.title) && <div><dt>Cập nhật chăm sóc</dt><dd>{latestDiary.title ?? latestDiary.growthStage}</dd></div>}
      </dl>
      <div className="my-5 border-y border-[#d8e1d3] py-4 text-sm">
        {reading ? <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {Number.isFinite(reading.temperature) && <div><dt>Nhiệt độ</dt><dd className="font-bold">{reading.temperature}°C</dd></div>}
          {Number.isFinite(reading.soilMoisture) && <div><dt>Độ ẩm đất</dt><dd className="font-bold">{reading.soilMoisture}%</dd></div>}
          {Number.isFinite(reading.lightHours) && <div><dt>Ánh sáng</dt><dd className="font-bold">{reading.lightHours} giờ</dd></div>}
        </dl> : <p>Chưa có số đo cảm biến cho lô này.</p>}
      </div>
      <Link href={"/journal?plotId=" + encodeURIComponent(order.plotId)}
        className="inline-flex items-center gap-2 text-sm font-bold text-[#28654c] hover:underline">
        Xem nhật ký sinh trưởng <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
      {" · "}
      <Link href={`/orders/${encodeURIComponent(order.id)}`} className="text-sm font-bold text-[#28654c] hover:underline">Xem đơn hàng</Link>
      </div>
    </article>
  );
}

export function GardenScreen() {
  const id = useAuthStore((state) => state.user?.userId);
  const customerId = typeof id === "string" ? id : undefined;
  const orders = useOrdersQuery(customerId);
  const eligible = (orders.data?.data ?? []).filter((order) =>
    order.customerId === customerId && order.plotId && gardenStatuses.has(order.status),
  );
  const plots = [...new Map(eligible.map((order) => [order.plotId, order])).values()];

  return (
    <section className="vn-section">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Vườn của tôi</h1>
        <Link href="/explore" className="vn-btn"><Plus aria-hidden="true" className="size-4" />Nhận nuôi thêm</Link>
      </header>
      {!customerId ? <p><Link href="/login" className="underline">Đăng nhập</Link> để xem vườn của bạn.</p> :
        orders.isPending ? <LoadingContent label="Đang tải vườn của bạn…" /> :
        orders.isError ? <p role="alert">Không tải được vườn. <button type="button" className="underline" onClick={() => orders.refetch()}>Thử lại</button></p> :
        !plots.length ? <p className="rounded-lg bg-white p-5">Chưa có lô được nhà vườn xác nhận.</p> :
        <div className="grid gap-4 lg:grid-cols-2">{plots.map((order) => <GardenPlot key={order.plotId} order={order} />)}</div>}
    </section>
  );
}
