"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Printer, ShieldCheck } from "lucide-react";
import { LoadingContent } from "@/components/loading-content";
import { apiClient } from "@/data/api/apiClient";
import { useOrderQuery } from "@/data/api/order/order.hooks";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import { useFarmsQuery } from "@/data/api/farm/farm.hooks";
import { usePlansQuery } from "@/data/api/plan/plan.hooks";
import type { BasePaginationResponse } from "@/data/api/types/base.type";
import { ENDPOINTS } from "@/lib/constants/endpoints.constant";
import { formatVnd } from "@/lib/helpers/customer-catalog.helper";
import { useAuthStore } from "@/stores/auth-store";

type Contract = { id: string; customerId: string; orderId: string; plotId: string; seasonStartedAt?: string; certificateName?: string; status: string; orderStatus?: string };
const dates = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function date(value?: string) {
  const timestamp = Date.parse(value ?? "");
  return Number.isFinite(timestamp) ? dates.format(timestamp) : "Chưa cập nhật";
}

function ContractPaper({ contract }: { contract: Contract }) {
  const order = useOrderQuery(contract.orderId, contract.customerId);
  const plot = usePlotQuery(contract.plotId);
  const farms = useFarmsQuery();
  const plans = usePlansQuery();
  const data = order.data?.customerId === contract.customerId ? order.data : undefined;

  if (order.isPending || plot.isPending || farms.isPending || plans.isPending) return <LoadingContent label="Đang tải thông tin hợp đồng…" />;
  if (!data || !plot.data) return <p role="alert">Không tải được đơn hàng hoặc lô trồng của hợp đồng. <button type="button" className="underline" onClick={() => { void order.refetch(); void plot.refetch(); }}>Thử lại</button></p>;

  const farm = farms.data?.data.find((item) => item.id === plot.data.farmId);
  const plan = plans.data?.data.find((item) => item.id === data.planId);
  const fields = [
    ["Nhà vườn chăm sóc", farm?.name ?? "Chưa cập nhật"],
    ["Gói mùa vụ", data.planName ?? plan?.name ?? "Chưa cập nhật"],
    ["Giá trị đơn", formatVnd(data.total)],
    ["Ngày bắt đầu", date(contract.seasonStartedAt)],
    ["Dự kiến thu hoạch", date(data.harvestDate)],
    ["Giao nhận", data.fulfillmentMethod === "FARM_PICKUP" ? "Nhận tại vườn" : data.fulfillmentMethod === "HOME_DELIVERY" ? "Giao tận nhà" : "Chưa cập nhật"],
  ];
  if (plan?.minimumYieldKg != null) fields.push(["Sản lượng tối thiểu theo gói", plan.minimumYieldKg + " kg"]);

  return (
    <>
      <div className="mt-5 flex justify-end print:hidden"><button type="button" className="vn-btn" onClick={() => window.print()}><Printer aria-hidden="true" />In hợp đồng</button></div>
      <article className="vn-contract-paper">
        <ShieldCheck aria-hidden="true" />
        <small>HỢP ĐỒNG MÙA VỤ</small>
        <h2>{plot.data.cropType}</h2>
        <p className="break-all">Mã hợp đồng <b>{contract.id}</b></p>
        {contract.certificateName && <p>{contract.certificateName}</p>}
        <dl className="mt-6 grid gap-4 border-t pt-5 text-left text-sm sm:grid-cols-2">
          {fields.map(([label, value]) => <div key={label}><dt className="text-[#66796d]">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
        </dl>
      </article>
      <Link className="vn-btn print:hidden" href={"/orders/" + encodeURIComponent(data.id)}>Xem đơn hàng</Link>
    </>
  );
}

export function SuccessScreen() {
  const id = useAuthStore((state) => state.user?.userId);
  const customerId = typeof id === "string" ? id : undefined;
  const [selected, setSelected] = useState("");
  const query = useQuery({
    queryKey: ["customer-contracts", customerId],
    enabled: Boolean(customerId),
    queryFn: async ({ signal }) => {
      const result: Contract[] = [];
      let page = 1;
      let hasNext: boolean;
      do {
        const response = await apiClient.get<BasePaginationResponse<Contract[]>>(ENDPOINTS.CONTRACTS.BASE, {
          params: { page, size: 100 }, signal,
        });
        result.push(...response.data.filter((item) => item.customerId === customerId));
        hasNext = response.hasNext;
        page += 1;
      } while (hasNext);
      return result;
    },
  });
  const contracts = query.data ?? [];
  const current = contracts.filter(isCurrentContract);
  const history = contracts.filter((item) => !isCurrentContract(item));
  const contract = contracts.find((item) => item.id === selected) ?? current[0];

  return (
    <section className="vn-success">
      <h1>Hợp đồng đồng hành mùa vụ</h1>
      {!customerId ? <p><Link href="/login" className="underline">Đăng nhập</Link> để xem hợp đồng.</p> :
        query.isPending ? <LoadingContent label="Đang tải hợp đồng…" /> :
        query.isError ? <p role="alert">Không tải được hợp đồng. <button type="button" className="underline" onClick={() => query.refetch()}>Thử lại</button></p> :
        <>
          <section className="mt-6 space-y-5 text-left print:hidden" aria-label="Danh sách hợp đồng">
            <ContractList title="Hợp đồng hiện tại" items={current} selected={contract?.id}
              empty="Hiện không có hợp đồng đang hiệu lực." onSelect={setSelected} />
            <ContractList title="Lịch sử hợp đồng" items={history} selected={contract?.id}
              empty="Bạn chưa có hợp đồng trong lịch sử." onSelect={setSelected} />
            {contracts.length === 0 && <p className="text-sm">Hợp đồng xuất hiện sau khi nhà vườn khởi tạo vụ mùa. <Link href="/orders" className="underline">Xem đơn hàng</Link></p>}
          </section>
          {contract && <ContractPaper key={contract.id} contract={contract} />}
        </>}
    </section>
  );
}

const endedStatuses: Record<string, string> = {
  COMPLETED: "Đã hoàn tất",
  CANCELLED: "Đã hủy",
  REFUNDED: "Đã hoàn tiền",
  EXPIRED: "Đã hết hạn",
};

function isCurrentContract(contract: Contract) {
  return contract.status === "ACTIVE" && !endedStatuses[contract.orderStatus ?? ""];
}

function ContractList({ title, items, selected, empty, onSelect }: {
  title: string;
  items: Contract[];
  selected?: string;
  empty: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="rounded-lg border bg-white p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {items.length ? (
        <ul className="mt-2 divide-y">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === selected}
                className="flex w-full flex-wrap justify-between gap-2 px-2 py-3 text-left text-sm hover:bg-[#f3f5ee] aria-pressed:bg-[#f3f5ee]"
                onClick={() => onSelect(item.id)}>
                <span><strong>Đơn #{item.orderId.slice(0, 8).toUpperCase()}</strong> · {date(item.seasonStartedAt)}</span>
                <span>{endedStatuses[item.orderStatus ?? ""] ?? endedStatuses[item.status] ?? (isCurrentContract(item) ? "Đang hiệu lực" : "Đã kết thúc")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm">{empty}</p>}
    </section>
  );
}
