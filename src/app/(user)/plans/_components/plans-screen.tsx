"use client";

import Link from "next/link";
import { useOrdersQuery } from "@/data/api/order/order.hooks";
import { usePlansQuery } from "@/data/api/plan/plan.hooks";
import { useAuthStore } from "@/stores/auth-store";

export function PackageScreen() {
  const user = useAuthStore((state) => state.user);
  const orders = useOrdersQuery(typeof user?.userId === "string" ? user.userId : undefined);
  const plans = usePlansQuery();
  const items = orders.data?.data?.filter((order) => order.status !== "CANCELLED" && order.status !== "REFUNDED") ?? [];
  return <section className="space-y-5">
    <h1 className="text-3xl font-black">Gói đã chọn</h1>
    {!user ? <Link className="vn-btn" href="/login">Đăng nhập</Link> :
      orders.isPending || plans.isPending ? <p role="status">Đang tải gói nhận nuôi…</p> :
      orders.isError || plans.isError ? <p role="alert">Chưa tải được danh sách gói.</p> :
      items.length ? <ul className="divide-y rounded-lg border bg-white">{items.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div><strong>{plans.data?.data?.find((plan) => plan.id === order.planId)?.name ?? "Gói nhận nuôi"}</strong>
            <p className="text-sm">Đơn #{order.id.slice(0, 8)}</p></div>
          <Link className="underline" href={order.status === "PENDING_PAYMENT" ? `/checkout?orderId=${encodeURIComponent(order.id)}` : `/orders/${encodeURIComponent(order.id)}`}>
            {order.status === "PENDING_PAYMENT" ? "Đổi gói theo đơn" : "Xem đơn"}
          </Link>
        </li>
      ))}</ul> : <p>Bạn chưa chọn gói nào. <Link className="underline" href="/explore">Khám phá cây và lô</Link></p>}
  </section>;
}
