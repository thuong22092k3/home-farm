"use client";

import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { useFarmsQuery } from "@/data/api/farm/farm.hooks";
import { usePlansQuery } from "@/data/api/plan/plan.hooks";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Copy, Gift, Leaf, MapPin, PackageCheck, Sprout, UserRound } from "lucide-react";
import { LoadingContent } from "@/components/loading-content";
import { useQuery } from "@tanstack/react-query";
import { getOrdersAPI } from "@/data/api/order/order.api";
import { orderQueryKeys } from "@/data/api/order/order.hooks";
import type { Order } from "@/data/api/order/order.res";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import { useAuthStore } from "@/stores/auth-store";
import { formatVnd, getPlotImage } from "@/lib/helpers/customer-catalog.helper";
import { getOrderStatusLabel, isHandedOver } from "../../orders/_components/order-status";

const metrics = [
  { label: "Chờ thanh toán", icon: Clock3, matches: (order: Order) => order.status === "PENDING_PAYMENT" },
  { label: "Đang chăm sóc", icon: Sprout, matches: (order: Order) => ["CONFIRMED", "GROWING", "READY_TO_HARVEST"].includes(order.status) },
  { label: "Đã bàn giao", icon: PackageCheck, matches: isHandedOver },
  { label: "Hoàn tất", icon: CheckCircle2, matches: (order: Order) => order.status === "COMPLETED" },
];

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

function formatDate(value?: string) {
  const date = Date.parse(value ?? "");
  return Number.isFinite(date) ? dateFormat.format(date) : undefined;
}

function RentalCard({ order }: { order: Order }) {
  const plot = usePlotQuery(order.plotId);
  const farms = useFarmsQuery();
  const plans = usePlansQuery();
  const farm = farms.data?.data.find((item) => item.id === plot.data?.farmId);
  const plan = plans.data?.data.find((item) => item.id === order.planId);
  const orderedAt = formatDate(order.createdAt);
  const harvest = order.status === "COMPLETED" ? undefined : formatDate(order.harvestDate || plot.data?.expectedHarvestAt);
  async function copyPlotCode() {
    try {
      await navigator.clipboard.writeText(order.plotId);
      toast.success("Đã sao chép mã lô.");
    } catch {
      toast.error("Không thể sao chép mã lô.");
    }
  }

  return <article className="rounded-lg border border-[#dce2d5] bg-white p-4 shadow-sm md:p-5">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e9e1] pb-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <b className="break-all text-sm">{order.plotId}</b>
          <button type="button" onClick={copyPlotCode} className="inline-flex items-center gap-1 rounded-md border border-[#dce2d5] px-1.5 py-1 text-xs text-[#597266]">
            <Copy className="size-3" aria-hidden="true" /> Sao chép
          </button>
        </div>
        {orderedAt && <small className="mt-1 block text-[#718077]">Đặt ngày {orderedAt}</small>}
      </div>
      <span className="rounded-full border border-[#c4d6a4] bg-[#eaf1d0] px-3 py-1.5 text-[10px] font-black uppercase text-[#397958]">{getOrderStatusLabel(order)}</span>
    </header>
    <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
      <div className="relative grid h-32 place-items-center overflow-hidden bg-[#eef5df]">
        {plot.data ? <Image fill sizes="140px" unoptimized src={getPlotImage(plot.data)} alt="" className="object-cover" /> : <Sprout aria-hidden="true" />}
      </div>
      <div>
        {plot.data?.season && <p className="mb-1 text-[10px] font-black tracking-[0.12em] text-[#397958]">{plot.data.season}</p>}
        <h3 className="text-lg font-black">{[plot.data?.cropType ?? "Đơn nhận nuôi", plan?.name].filter(Boolean).join(" · ")}</h3>
        {farm && <p className="mt-2 flex items-center gap-2 text-xs text-[#718077]"><MapPin className="size-4" aria-hidden="true" />{[farm.name, farm.region].filter(Boolean).join(", ")}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {harvest && <span className="flex items-center gap-1 bg-[#f3f5ee] px-2.5 py-1.5 text-xs"><CalendarDays className="size-3.5" aria-hidden="true" /> Dự kiến thu hoạch {harvest}</span>}
          {plan?.minimumYieldKg && <span className="flex items-center gap-1 bg-[#f3f5ee] px-2.5 py-1.5 text-xs"><Leaf className="size-3.5" aria-hidden="true" /> Cam kết tối thiểu {plan.minimumYieldKg} kg</span>}
        </div>
      </div>
    </div>
    <footer className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-[#dce2d5] pt-4">
      <span><small className="block text-[#718077]">Giá thuê trọn vụ</small><b className="text-xl">{formatVnd(order.total)}</b></span>
      <Link href={`/orders/${encodeURIComponent(order.id)}`} className="vn-btn min-h-10 px-4">Xem chi tiết <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </footer>
  </article>;
}

export function AccountScreen() {
  const user = useAuthStore((state) => state.user);
  const customerId = user ? String(user.userId) : undefined;
  const orders = useQuery({
    queryKey: [...orderQueryKeys.orders(customerId), "account-summary"],
    enabled: Boolean(customerId),
    refetchOnWindowFocus: "always",
    queryFn: async () => {
      const first = await getOrdersAPI({ customerId, size: 100, page: 1 });
      const pages = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
        getOrdersAPI({ customerId, size: 100, page: index + 2 }),
      ));
      return [first, ...pages].flatMap(({ data }) => data).filter((order) => order.customerId === customerId);
    },
  });
  const records = orders.data ?? [];
  const rentals = records.filter((order) =>
    ["CONFIRMED", "GROWING", "READY_TO_HARVEST", "HARVESTED", "FULFILLING"].includes(order.status));
  const completedRentals = records.filter((order) => order.status === "COMPLETED");
  const visibleRentals = rentals.length ? rentals : completedRentals;
  const displayName = user?.username.trim();
  const initials = displayName?.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8 lg:mx-0 lg:max-w-none lg:px-0 lg:pt-10">
      <h1 className="mb-6 text-xl font-black text-[#397958]">TÀI KHOẢN CỦA TÔI</h1>
      {user && <article className="mb-6 flex items-center gap-4 rounded-lg border border-[#dce2d5] bg-white p-5 shadow-sm">
        <div className="grid size-16 shrink-0 place-items-center rounded-full bg-[#eaf1d0] text-xl font-black text-[#123f2e]" aria-hidden="true">
          {initials || <UserRound className="size-6" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="break-words text-lg font-black">{displayName ? `Xin chào, ${displayName}!` : "Xin chào!"}</p>
        </div>
        <Link href="/account/profile" aria-label="Xem thông tin cá nhân" className="grid size-10 shrink-0 place-items-center rounded-md bg-[#f3f5ee]">
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </article>}
      {!customerId ? <Link href="/login" className="underline">Đăng nhập để xem tài khoản</Link> :
        orders.isPending ? <LoadingContent label="Đang tải đơn hàng…" /> :
        orders.isError ? <p role="alert">Không tải được đơn hàng. <button type="button" className="underline" onClick={() => orders.refetch()}>Thử lại</button></p> :
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-black">Trạng thái đơn hàng</h2>
            <Link href="/orders" className="text-xs font-bold text-[#397958]">Xem tất cả</Link>
          </div>
          <div className="mb-6 grid grid-cols-2 rounded-lg border border-[#dce2d5] bg-white p-2 sm:grid-cols-4 md:p-4">
            {metrics.map(({ label, icon: Icon, matches }) => <Link href="/orders" key={label} className="flex min-w-0 flex-col items-center px-1 py-3 text-center hover:bg-[#f7f4e9]">
              <span className="mb-2 grid size-10 place-items-center rounded-full bg-[#eef5df] text-[#397958]"><Icon className="size-5" aria-hidden="true" /></span>
              <small className="min-h-8 text-xs text-[#718077]">{label}</small><b className="mt-1 text-xl">{records.filter(matches).length}</b>
            </Link>)}
          </div>
          <section className="mb-6 rounded-lg bg-gradient-to-br from-[#3f9f4d] via-[#7f9b32] to-[#e68b17] p-5 text-white">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">Quyền lợi Mầm Xanh</h2><Gift aria-hidden="true" /></div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div><small>Phiếu ưu đãi</small><span className="mt-1 block text-sm">Chưa cập nhật</span></div>
              <div><small>Điểm xanh</small><span className="mt-1 block text-sm">Chưa cập nhật</span></div>
              <div><small>Cây đang nuôi</small><b className="mt-1 block text-2xl">{new Set(rentals.map((order) => order.plotId)).size}</b></div>
            </div>
          </section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-black">{!rentals.length && completedRentals.length ? "Cây đã thuê" : "Cây đang thuê"}</h2>
            <Link href="/my-garden" className="flex items-center gap-1 text-xs font-bold text-[#397958]">Xem tất cả <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
          {visibleRentals.length ? <div className="mb-6 space-y-3">{visibleRentals.map((order) => <RentalCard key={order.id} order={order} />)}</div> :
            <p className="mb-6 rounded-lg border border-[#dce2d5] bg-white p-4">Bạn chưa có cây đang thuê.</p>}
        </>}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/my-garden"
          className="flex items-center justify-between rounded-md border border-[#dce2d5] bg-white p-4 text-sm font-bold"
        >
          <span className="flex items-center gap-2">
            <Sprout className="size-5" />
            Vườn
          </span>
          <ArrowRight className="size-4" />
        </Link>
        <Link
          href="/account/profile"
          className="flex items-center justify-between rounded-md border border-[#dce2d5] bg-white p-4 text-sm font-bold"
        >
          <span className="flex items-center gap-2">
            <UserRound className="size-5" />
            Thông tin
          </span>
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
