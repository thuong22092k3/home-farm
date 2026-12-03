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
  const orders = useOrdersQuery(typeof id === "string" ? id : undefined);
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const visibleOrders = orders.data?.data?.filter((order) =>
    filter === "all" || (filter === "handover" ? isHandedOver(order) : order.status === "COMPLETED"),
  );

  return (
    <section className="vn-narrow">
      <Title eyebrow="THEO DÕI GIAO NHẬN" title="Đơn hàng của tôi" sub="Quản lý đơn OCOP và các đợt giao mùa vụ." />
      <div className="vn-tabs flex-wrap" role="group" aria-label="Lọc đơn hàng">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className="rounded-full border border-[#d8e1d3] bg-white px-4 py-2 text-xs font-bold transition-colors aria-pressed:bg-[#143f30] aria-pressed:text-white"
          >
            {label}{id === "all" && orders.data?.data ? ` ${orders.data?.data.length}` : ""}
          </button>
        ))}
      </div>
      {typeof id !== "string" ? <p>Vui lòng đăng nhập để xem đơn hàng.</p> :
        orders.isPending ? <LoadingContent label="Đang tải đơn hàng…" /> :
        orders.isError ? <p role="alert">Không tải được đơn hàng.</p> :
        !visibleOrders?.length ? <p>Bạn chưa có đơn hàng trong mục này.</p> :
        <div className="vn-orders">{visibleOrders.map((order) => <OrderCard key={order.id} order={order} />)}</div>}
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
