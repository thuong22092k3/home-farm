"use client";

import { LoadingContent } from "@/components/loading-content";

import { useState } from "react";
import Image from "next/image";
import { getPlotImage } from "@/lib/helpers/customer-catalog.helper";
import Link from "next/link";
import { ChevronRight, PackageCheck, Sprout } from "lucide-react";
import { Title } from "@/components/user-navigation/shared-ui";
import { useOrdersQuery } from "@/data/api/order/order.hooks";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import type { Order } from "@/data/api/order/order.res";
import { formatVnd } from "@/lib/helpers/customer-catalog.helper";
import { useAuthStore } from "@/stores/auth-store";
import { getOrderStatusLabel, isHandedOver } from "./order-status";

const filters = [
  { id: "all", label: "Tất cả" },
  { id: "handover", label: "Đã bàn giao" },
  { id: "completed", label: "Hoàn tất" },
] as const;

export function OrdersScreen() {
  const id = useAuthStore((state) => state.user?.userId);
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [q, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const orders = useOrdersQuery(typeof id === "string" ? id : undefined, {
    q: q.trim() || undefined, orderView: filter === "all" ? undefined : filter, page, size: 12,
  });
  const visibleOrders = orders.data?.data;


  return (
    <section className="vn-narrow">
      <Title eyebrow="THEO DÕI GIAO NHẬN" title="Đơn hàng của tôi" sub="Quản lý đơn OCOP và các đợt giao mùa vụ." />
      <label className="my-3 block text-sm font-semibold">Mã đơn
        <input type="search" value={q} placeholder="Tìm theo mã đơn"
          onChange={(event) => { setQuery(event.target.value); setPage(1); }}
          className="mt-1 block w-full rounded-lg border border-[#d8e1d3] bg-white px-3 py-2" />
      </label>
      <div className="vn-tabs flex-wrap" role="group" aria-label="Lọc đơn hàng">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => { setFilter(id); setPage(1); }}
            className="rounded-full border border-[#d8e1d3] bg-white px-4 py-2 text-xs font-bold transition-colors aria-pressed:bg-[#143f30] aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      {typeof id !== "string" ? <p>Vui lòng đăng nhập để xem đơn hàng.</p> :
        orders.isPending ? <LoadingContent label="Đang tải đơn hàng…" /> :
        orders.isError ? <p role="alert">Không tải được đơn hàng.</p> :
        !visibleOrders?.length ? <p>Không tìm thấy đơn hàng phù hợp.</p> :
        <div className="vn-orders">{visibleOrders.map((order) => <OrderCard key={order.id} order={order} />)}</div>}
      {(page > 1 || orders.data?.hasNext) && <nav aria-label="Phân trang đơn hàng" className="my-4 flex items-center gap-3 text-sm">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="vn-btn disabled:opacity-50">Trang trước</button>
        <span>Trang {page}</span>
        <button type="button" disabled={!orders.data?.hasNext} onClick={() => setPage(page + 1)} className="vn-btn disabled:opacity-50">Trang sau</button>
      </nav>}
    </section>
  );
}

function OrderCard({ order }: { order: Order }) {
  const plot = usePlotQuery(order.plotId);
  const Icon = isHandedOver(order) ? PackageCheck : Sprout;
  const harvestDate = Date.parse(order.harvestDate);

  return (
    <article>
      <header className="gap-2">
        <b className="uppercase">{getOrderStatusLabel(order)}</b>
        <small title={order.id}>#{order.id.slice(0, 8).toUpperCase()}</small>
      </header>
      <Link href={"/orders/" + encodeURIComponent(order.id)}
        className="transition-colors hover:bg-[#f4f7ee] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#347858]">
        <i className="relative shrink-0 overflow-hidden">{plot.data ? <Image fill sizes="56px" unoptimized src={getPlotImage(plot.data)} alt="" className="object-cover" /> : <Icon aria-hidden="true" />}</i>
        <span className="min-w-0">
          <b className="break-words">{plot.data?.cropType ?? "Đơn mùa vụ"}</b>
          <small>{formatVnd(order.total)}</small>
          {Number.isFinite(harvestDate) && (
            <em>Dự kiến thu hoạch {new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(harvestDate)}</em>
          )}
        </span>
        <span className="inline-flex! flex-none! items-center gap-1.5 text-sm font-bold text-[#28654c]">
          Xem chi tiết <ChevronRight className="shrink-0" aria-hidden="true" />
        </span>
      </Link>
      {order.status === "PENDING_PAYMENT" && order.paymentExpiresAt && (
        <footer className="px-4 pb-4">
          <Link className="vn-btn" href={`/checkout?orderId=${encodeURIComponent(order.id)}`}>
            Tiếp tục thanh toán
          </Link>
        </footer>
      )}
    </article>
  );
}
