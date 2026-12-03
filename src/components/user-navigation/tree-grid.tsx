"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Leaf } from "lucide-react";
import { useFarmsQuery } from "@/data/api/farm/farm.hooks";
import type { PlotFilters } from "@/data/api/plot/plot.req";
import { usePlotsQuery } from "@/data/api/plot/plot.hooks";
import { formatVnd, getFarmName, getPlotImage } from "@/lib/helpers/customer-catalog.helper";

export function TreeGrid({ repeat = false, search, filters }: { repeat?: boolean; search?: string; filters?: PlotFilters }) {
  const [page, setPage] = useState(1);
  const plotsQuery = usePlotsQuery({ ...filters, status: "AVAILABLE", q: search || undefined, page: repeat ? page : undefined });
  const farmsQuery = useFarmsQuery();

  if (plotsQuery.isPending || farmsQuery.isPending) {
    return <div className="vn-tree-grid" aria-busy="true" role="status"><span className="sr-only">Đang tải cây và nhà vườn…</span>{Array.from({ length: repeat ? 6 : 3 }, (_, index) => <div className="vn-tree-card min-h-80 animate-pulse bg-[#e8eadf] motion-reduce:animate-none" aria-hidden="true" key={index} />)}</div>;
  }

  if (plotsQuery.isError) {
    return <p role="alert" className="py-10 text-sm text-[#a44f3e]">
      Không tải được danh sách cây. <button type="button" className="underline" onClick={() => plotsQuery.refetch()}>Thử lại</button>
    </p>;
  }

  const plots = plotsQuery.data?.data ?? [];
  const items = repeat ? plots : plots.slice(0, 3);
  if (!items.length) return <p className="py-6 text-sm">{search ? `Không tìm thấy cây mở nhận nuôi phù hợp với “${search}”.` : Object.values(filters ?? {}).some(Boolean) ? "Không có cây phù hợp với bộ lọc." : "Hiện chưa có cây mở nhận nuôi."}</p>;
  return <><div className="vn-tree-grid">{items.map((plot, index) => <Link href={`/trees/${plot.id}`} key={plot.id} className="vn-tree-card"><div style={{ background: ["#e7f1b4", "#ffe2aa", "#d5ebc1"][index % 3] }}><Image src={getPlotImage(plot)} unoptimized alt={plot.cropType} fill sizes="(max-width: 720px) 50vw, 28vw" /><em>{plot.status === "AVAILABLE" ? "Đang mở nhận nuôi" : plot.status}</em><Heart /></div><small>{getFarmName(farmsQuery.data?.data, plot.farmId)}</small><h3>{plot.cropType}</h3><footer><b>{formatVnd(plot.price)}<small>/ vụ</small></b><span><Leaf />{plot.season}</span></footer></Link>)}</div>
    {repeat && (page > 1 || plotsQuery.data?.hasNext) && <nav aria-label="Trang kết quả" className="mt-6 flex flex-wrap items-center gap-4">
      <button type="button" disabled={page === 1} className="rounded-lg border px-3 py-2 disabled:opacity-40" onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page}</span>
      <button type="button" disabled={!plotsQuery.data?.hasNext} className="rounded-lg border px-3 py-2 disabled:opacity-40" onClick={() => setPage(page + 1)}>Trang sau</button>
    </nav>}
  </>;
}
