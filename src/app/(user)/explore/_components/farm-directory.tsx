"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Farm } from "@/data/api/farm/farm.res";
import { getPlotsAPI } from "@/data/api/plot/plot.api";
import type { PlotFilters } from "@/data/api/plot/plot.req";

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d");
}

const pageSize = 9;
const demoFarmImages: Record<string, string> = {
  "farm-demo-tiengiang": "/images/orchards/mekong-garden.webp",
  "farm-demo-bacgiang": "/images/lychee-orchard.jpg",
  "farm-demo-bentre": "/images/orchards/coconut.webp",
  "farm-demo-sonla": "/images/orchards/northern-garden.webp",
};

export function FarmDirectory({ farms, search, filters }: { farms: Farm[]; search: string; filters: PlotFilters }) {
  const [page, setPage] = useState(1);
  const hasFilters = Object.values(filters).some(Boolean);
  const matches = useQuery({
    queryKey: ["explore-farm-matches", search, filters],
    enabled: Boolean(search || hasFilters),
    queryFn: async () => {
      const ids = new Set<string>();
      for (let page = 1; ; page++) {
        const result = await getPlotsAPI({ ...filters, q: search || undefined, page, size: 100, sortBy: "id", sortDirection: "ASC" });
        result.data.forEach((plot) => ids.add(plot.farmId));
        if (!result.hasNext) return ids;
      }
    },
  });
  if (matches.fetchStatus === "fetching" && matches.isPending) return <p role="status">Đang tìm nhà vườn…</p>;
  if (matches.isError) return <button type="button" className="underline" onClick={() => void matches.refetch()}>Thử tìm lại</button>;

  const results = farms.filter((farm) => {
    if (!search && !hasFilters) return true;
    if (matches.data?.has(farm.id)) return true;
    return !hasFilters && normalize([farm.name, farm.region, farm.province].join(" ")).includes(normalize(search));
  });
  if (!results.length) return <p>Không tìm thấy nhà vườn phù hợp.</p>;

  const pages = Math.ceil(results.length / pageSize);
  const current = Math.min(page, pages);
  return <>
    <p className="mb-4 text-sm text-[#546c5f]">{results.length} nhà vườn</p>
    <ul className="vn-tree-grid gap-y-8">
      {results.slice((current - 1) * pageSize, current * pageSize).map((farm) => (
        <li key={farm.id} className="min-w-0">
          <Link href={`/explore/${encodeURIComponent(farm.id)}`} className="vn-tree-card block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#216246]">
            <div className="bg-[#e8eddf]">
              <Image src={farm.imageUrl || demoFarmImages[farm.id] || "/images/orchard-farmer.jpg"} alt="" fill sizes="(max-width: 480px) 92vw, (max-width: 1000px) 46vw, 31vw" unoptimized />
              {farm.certifications?.[0] && <em>{farm.certifications[0]}</em>}
            </div>
            <small>{farm.region || farm.province || "Việt Nam"}</small>
            <footer className="mt-1 gap-2">
              <h2 className="min-w-0 break-words text-lg font-semibold">{farm.name}</h2>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold sm:text-sm">
                Xem sơ đồ vườn <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </footer>
          </Link>
        </li>
      ))}
    </ul>
    {pages > 1 && <nav aria-label="Phân trang nhà vườn" className="mt-6 flex items-center justify-center gap-4 text-sm">
      <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="underline disabled:opacity-40">Trang trước</button>
      <span>Trang {current} / {pages}</span>
      <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="underline disabled:opacity-40">Trang sau</button>
    </nav>}
  </>;
}
