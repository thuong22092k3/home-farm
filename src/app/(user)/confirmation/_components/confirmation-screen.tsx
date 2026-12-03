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

type Contract = { id: string; customerId: string; orderId: string; plotId: string; seasonStartedAt?: string; certificateName?: string; status: string };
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
    ["Gói mùa vụ", plan?.name ?? "Chưa cập nhật"],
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
          params: { customerId, page, size: 100 }, signal,
        });
        result.push(...response.data.filter((item) => item.customerId === customerId));
        hasNext = response.hasNext;
        page += 1;
      } while (hasNext);
      return result;
    },
  });
  const contracts = query.data ?? [];
  const contract = contracts.find((item) => item.id === selected) ?? contracts[0];

  return (
    <section className="vn-success">
      <h1>Hợp đồng đồng hành mùa vụ</h1>
      {!customerId ? <p><Link href="/login" className="underline">Đăng nhập</Link> để xem hợp đồng.</p> :
        query.isPending ? <LoadingContent label="Đang tải hợp đồng…" /> :
        query.isError ? <p role="alert">Không tải được hợp đồng. <button type="button" className="underline" onClick={() => query.refetch()}>Thử lại</button></p> :
        !contract ? <p className="mt-5">Chưa có hợp đồng. Hợp đồng xuất hiện sau khi nhà vườn khởi tạo vụ mùa.</p> :
        <>
          {contracts.length > 1 && <label className="mt-5 flex items-center justify-center gap-3 text-sm print:hidden">
            Chọn hợp đồng
            <select value={contract.id} onChange={(event) => setSelected(event.target.value)} className="rounded-lg border border-[#d8e1d3] bg-white py-2.5 ps-3 pe-10">
              {contracts.map((item) => <option key={item.id} value={item.id}>Đơn #{item.orderId.slice(0, 8).toUpperCase()}</option>)}
            </select>
          </label>}
          <ContractPaper key={contract.id} contract={contract} />
        </>}
    </section>
  );
}
