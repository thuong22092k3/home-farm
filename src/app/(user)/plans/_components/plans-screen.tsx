"use client";

import { Gift, MapPin, Package, ShieldCheck, Sprout, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useOrdersQuery } from "@/data/api/order/order.hooks";
import { usePlansQuery } from "@/data/api/plan/plan.hooks";
import { formatVnd } from "@/lib/helpers/customer-catalog.helper";
import { useAuthStore } from "@/stores/auth-store";

const planIcons: Record<string, { icon: LucideIcon; color: string }> = {
  SEASONAL: { icon: Sprout, color: "bg-[#e7efdc] text-[#386444]" },
  GUARANTEED: { icon: ShieldCheck, color: "bg-[#e0eeec] text-[#28615d]" },
  GIFT: { icon: Gift, color: "bg-[#f6ebdb] text-[#805630]" },
  EXPERIENCE: { icon: MapPin, color: "bg-[#eee8f4] text-[#694f85]" },
};

function PlanIcon({ type }: { type?: string }) {
  const { icon: Icon, color } = (type && planIcons[type]) || {
    icon: Package,
    color: "bg-[#edf0eb] text-[#516657]",
  };

  return (
    <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-lg ${color}`}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}

export function PackageScreen() {
  const [page, setPage] = useState(1);
  const id = useAuthStore((state) => state.user?.userId);
  const customerId = typeof id === "string" ? id : undefined;
  const orders = useOrdersQuery(customerId, { page, size: 20 });
  const plans = usePlansQuery();
  const catalog = plans.data?.data ?? [];
  const availablePlans = catalog.filter((plan) => !["INACTIVE", "DRAFT"].includes(plan.status ?? ""));

  return (
    <section className="space-y-8 py-8 sm:py-10">
      <h1 className="text-3xl font-black">Gói đã chọn</h1>
      <section className="space-y-3" aria-labelledby="ordered-plans">
        <h2 id="ordered-plans" className="text-xl font-semibold">Gói theo đơn hàng</h2>
        {!customerId ? <Link className="vn-btn" href="/login">Đăng nhập để xem đơn</Link> :
          orders.isPending ? <p role="status">Đang tải đơn hàng…</p> :
          orders.isError ? <p role="alert">Chưa tải được đơn hàng. <button type="button" className="underline" onClick={() => void orders.refetch()}>Thử lại</button></p> :
          orders.data.data.length ? (
            <ul className="divide-y rounded-lg border bg-white">
              {orders.data.data.map((order) => {
                const plan = catalog.find((item) => item.id === order.planId);
                const planName = order.planName ?? plan?.name;
                return (
                  <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <PlanIcon type={plan?.type} />
                      <div className="min-w-0">
                        <strong>{planName ?? "Tên gói chưa được lưu"}</strong>
                        <p className="mt-1 text-sm">Đơn #{order.id.slice(0, 8).toUpperCase()} · {formatVnd(order.total)}
                          {order.status === "CANCELLED" && " · Đã hủy"}
                          {order.status === "REFUNDED" && " · Đã hoàn tiền"}
                        </p>
                      </div>
                    </div>
                    <Link className="underline" href={order.status === "PENDING_PAYMENT" ? `/checkout?orderId=${encodeURIComponent(order.id)}` : `/orders/${encodeURIComponent(order.id)}`}>
                      {order.status === "PENDING_PAYMENT" ? "Đổi gói theo đơn" : "Xem đơn"}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p>{page === 1 ? "Bạn chưa chọn gói nào." : "Trang này không còn đơn hàng."}</p>}
        {customerId && (page > 1 || orders.data?.hasNext) && (
          <nav aria-label="Phân trang đơn hàng" className="flex items-center gap-4 text-sm">
            <button type="button" className="underline disabled:opacity-50" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
            <span>Trang {page}</span>
            <button type="button" className="underline disabled:opacity-50" disabled={!orders.data?.hasNext} onClick={() => setPage(page + 1)}>Trang sau</button>
          </nav>
        )}
      </section>
      <section className="space-y-3" aria-labelledby="plan-catalog">
        <h2 id="plan-catalog" className="text-xl font-semibold">Tham khảo các gói nhận nuôi</h2>
        {plans.isPending ? <p role="status">Đang tải danh mục gói…</p> :
          plans.isError ? <p role="alert">Chưa tải được danh mục gói. <button type="button" className="underline" onClick={() => void plans.refetch()}>Thử lại</button></p> :
          availablePlans.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {availablePlans.map((plan) => (
                <li className="flex items-start gap-3 rounded-lg border bg-white p-4" key={plan.id}>
                  <PlanIcon type={plan.type} />
                  <div className="min-w-0">
                    <h3 className="font-semibold">{plan.name}</h3>
                    <p className="mt-1 text-sm">{plan.durationMonths} tháng · {plan.priceMultiplier.toLocaleString("vi-VN")} × giá cây hoặc lô</p>
                    {plan.minimumYieldKg != null && <p className="text-sm">Sản lượng tối thiểu {plan.minimumYieldKg} kg</p>}
                    {plan.includesCertificate && <p className="text-sm">Có giấy chứng nhận</p>}
                    {plan.includesFarmVisit && <p className="text-sm">Có chuyến tham quan vườn</p>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p>Hiện chưa có gói mở đăng ký.</p>}
        <Link className="vn-btn light" href="/explore">Khám phá cây và lô</Link>
      </section>
    </section>
  );
}
