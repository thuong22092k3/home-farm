"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, Check, Grid2X2, Leaf, Lock, MapPin, Sprout, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/data/api/apiClient";
import { formatVnd } from "@/lib/helpers/customer-catalog.helper";

type Outline = [number, number][];

type Item = {
  id: string;
  name: string;
  kind: "TREE" | "LOT";
  parentPlotId?: string | null;
  cropType: string;
  season?: string;
  imageUrl?: string;
  status?: string;
  price: number;
  available: boolean;
  mapOutline?: Outline | null;
  mapPin?: [number, number] | null;
  mapRow?: number | null;
  mapColumn?: number | null;
};
type FarmMap = { farm: { name: string; region?: string; mapOutline?: Outline | null; imageUrl?: string; certifications?: string[] }; plots: Item[] };

const orchardCover = "/images/orchards/mekong-garden.webp";
const cropPhotos: Record<string, string> = {
  "bưởi": "/images/orchards/pomelo.webp",
  "xoài": "/images/orchards/mango.webp",
  "nhãn": "/images/orchards/longan.webp",
  "chôm chôm": "/images/orchards/rambutan.webp",
};

function photo(url: string | undefined, fallback: string) {
  return url && (url.startsWith("/images/") || /^https?:\/\//i.test(url) && URL.canParse(url)) ? url : fallback;
}

function MapGrid({ items, isLots = false, sortByName = false, render }: { items: Item[]; isLots?: boolean; sortByName?: boolean; render: (item: Item) => ReactNode }) {
  if (sortByName) {
    return <div className={`grid ${isLots ? "gap-5" : "gap-2"} ${isLots ? "lg:grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
      {[...items].sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true, sensitivity: "base" })).map((item) =>
        <div key={item.id} className="min-w-0">{render(item)}</div>,
      )}
    </div>;
  }
  const rows = new Map<number, Item[]>();
  const unplaced: Item[] = [];
  for (const item of items) {
    if (!item.mapRow || !item.mapColumn) {
      unplaced.push(item);
      continue;
    }
    const row = rows.get(item.mapRow) ?? [];
    row.push(item);
    rows.set(item.mapRow, row);
  }
  const columns = Math.max(1, ...Array.from(rows.values()).flat().map((item) => item.mapColumn ?? 1));
  const gap = isLots ? "gap-5" : "gap-2";
  return <div className={`flex min-w-0 flex-col ${gap}`}>
    {Array.from(rows).sort(([a], [b]) => a - b).map(([row, cells]) => (
      <div key={row} aria-label={`Hàng ${row}`} className="overflow-x-auto">
        <div className={`grid ${gap}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(${isLots ? 240 : 64}px, 1fr))` }}>
          {cells.sort((a, b) => (a.mapColumn ?? 0) - (b.mapColumn ?? 0)).map((item) =>
            <div key={item.id} className="min-w-0" style={{ gridColumn: item.mapColumn ?? undefined }}>{render(item)}</div>,
          )}
        </div>
      </div>
    ))}
    {unplaced.length > 0 && <div className={`grid ${gap} ${isLots ? "lg:grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
      {unplaced.map((item) => <div key={item.id} className="min-w-0">{render(item)}</div>)}
    </div>}
  </div>;
}

const legend = [
  { icon: Sprout, label: "Còn trống", style: "border-[#a8b8ac] bg-white text-[#357156]" },
  { icon: Check, label: "Đang chọn", style: "border-[#193c2d] bg-[#193c2d] text-white" },
  { icon: Lock, label: "Chưa thể chọn", style: "border-[#cccfc4] bg-[#e4e4dc] text-[#596057]" },
];

export function FarmAdoptionMap({ farmId, plotId }: { farmId: string; plotId?: string }) {
  const [crop, setCrop] = useState("");
  const [selection, setSelection] = useState<string[]>([]);
  const [viewedLotId, setViewedLotId] = useState("");
  const query = useQuery({
    queryKey: ["farm-adoption-map", farmId],
    queryFn: () => apiClient.get<FarmMap>(`/api/v1/farms/${encodeURIComponent(farmId)}/map`),
    refetchOnWindowFocus: "always",
    refetchInterval: 15_000,
  });
  const { farm, plots = [] } = query.data ?? {};
  const cover = photo(farm?.imageUrl, orchardCover);
  const lots = plots.filter((item) => item.kind === "LOT");
  const independent = plots.filter((item) => item.kind === "TREE" && !item.parentPlotId);
  const crops = [...new Set([...lots, ...independent].map((item) => item.cropType).filter(Boolean))];
  const selectedItems = selection.flatMap((id) => plots.filter((item) => item.id === id && item.available));
  const selected = selectedItems[0];
  const isGroup = selectedItems.length > 1;
  const selectedCount = selected?.kind === "LOT" ? plots.filter((item) => item.parentPlotId === selected.id).length : selectedItems.length;
  const selectedPrice = selectedItems.reduce((sum, item) => sum + item.price, 0);
  const checkoutParams = new URLSearchParams({ plotId: isGroup ? selected?.parentPlotId ?? "" : selected?.id ?? "" });
  if (isGroup) selectedItems.forEach((item) => checkoutParams.append("treeId", item.id));

  function toggle(item: Item) {
    setSelection((previous) => {
      if (previous.includes(item.id)) return previous.filter((id) => id !== item.id);
      const current = plots.find((plot) => plot.id === previous[0] && plot.available);
      if (item.kind === "TREE" && current?.kind === "TREE" && item.parentPlotId && current.parentPlotId)
        return previous.length < 100 ? [...previous, item.id] : previous;
      return [item.id];
    });
  }
  const seasons = [...new Set(plots.map((item) => item.season).filter(Boolean))];
  const visibleLots = lots.filter((lot) => !crop || lot.cropType === crop);
  const visibleTrees = plots.filter((item) => item.kind === "TREE" && (item.parentPlotId
    ? visibleLots.some((lot) => lot.id === item.parentPlotId)
    : !crop || item.cropType === crop));
  const focusedLot = visibleLots.find((lot) => lot.id === viewedLotId) ??
    visibleLots.find((lot) => lot.id === plotId || plots.some((item) => item.id === plotId && item.parentPlotId === lot.id)) ??
    visibleLots[0];
  function viewLot(lot: Item) {
    setViewedLotId(lot.id);
  }

  const drawnLots = visibleLots.filter((lot) => lot.mapOutline?.length);
  const visibleIndependent = visibleTrees.filter((item) => !item.parentPlotId);
  const pinnedTrees = visibleIndependent.filter((tree) => tree.mapPin);

  function treeCell(tree: Item) {
    const inSelectedLot = selected?.kind === "LOT" && selected.id === tree.parentPlotId;
    const active = selection.includes(tree.id) || inSelectedLot;
    const label = tree.status === "RESERVED" ? "Đang giữ chỗ" :
      ["ADOPTED", "GROWING", "HARVESTED"].includes(tree.status ?? "") ? "Đã nhận nuôi" : "Chưa thể chọn";
    const style = active ? "border-[#193c2d] bg-[#193c2d] text-white" :
      tree.available ? "border-[#dcded2] bg-[#faf9f4] hover:border-[#49826a] hover:bg-[#edf4e9]" : "border-[#d3d4c8] bg-[#e4e4dc] text-[#596057]";
    const lotImage = lots.find((lot) => lot.id === tree.parentPlotId)?.imageUrl;
    const treeImage = tree.imageUrl !== lotImage ? photo(tree.imageUrl, "") : "";
    return <button type="button" disabled={!tree.available} aria-pressed={active}
      title={tree.id === plotId ? `${tree.cropType} · Đang xem` : tree.cropType}
      className={`h-full min-h-16 w-full rounded-lg border px-1.5 py-2.5 text-center text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#216246] ${style}`}
      onClick={() => toggle(tree)}>
      {treeImage && <span className="relative mx-auto mb-2 block w-full max-w-28 aspect-video overflow-hidden rounded">
        <Image src={treeImage} alt={tree.name} fill unoptimized sizes="112px" className="object-cover" />
      </span>}
      <span className="flex flex-wrap items-center justify-center gap-1.5">
        {active ? <Check className="size-3.5" aria-hidden="true" /> : tree.available ?
          <Sprout className="size-3.5 text-[#4d866b]" aria-hidden="true" /> : <Lock className="size-3" aria-hidden="true" />}
        <strong className={`break-words ${tree.available ? "" : "line-through"}`}>{tree.name}</strong>
      </span>
      <small className="mt-0.5 block">{active ? "Đã chọn" : tree.available ? formatVnd(tree.price) : label}</small>
    </button>;
  }

  function lotCard(lot: Item) {
    const trees = visibleTrees.filter((tree) => tree.parentPlotId === lot.id);
    const active = selected?.id === lot.id;
    const highlighted = active || selectedItems.some((tree) => tree.parentPlotId === lot.id);
    const cropImage = Object.entries(cropPhotos).find(([name]) => lot.cropType.toLowerCase().startsWith(name))?.[1];
    const lotImage = photo(lot.imageUrl, cropImage ?? cover);
    return <article className={`h-full overflow-hidden rounded-lg border bg-white ${highlighted ? "border-[#193c2d] ring-1 ring-[#193c2d]" : "border-[#e0e0d4]"}`}>
      <div className="relative h-28 overflow-hidden bg-[#d9e4d7] sm:h-36">
        <Image src={lotImage} fill unoptimized alt="" sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#142d21]/70 to-transparent" />
        <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-[#193c2d]">
          <Leaf className="size-3.5" aria-hidden="true" />{lot.cropType}
        </span>
      </div>
      <div className={`space-y-4 p-4 sm:p-5 ${highlighted ? "bg-[#f0f4ec]" : ""}`}>
        <div>
          <h3 className="text-lg font-bold">{lot.name}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[#546b5c]">
            <Sprout className="size-4" aria-hidden="true" />
            Còn trống {trees.filter((tree) => tree.available).length}/{trees.length} cây · {formatVnd(lot.price)}/lô
          </p>
        </div>
      <button type="button" disabled={!lot.available} aria-pressed={active} onClick={() => toggle(lot)}
        className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${active ? "border-[#193c2d] bg-[#193c2d] text-white" : "border-[#c7d4c9] bg-[#eff4ee] disabled:border-[#dedfd4] disabled:bg-[#ecece4] disabled:text-[#63685d]"}`}>
        {active ? <Check className="size-4" aria-hidden="true" /> : <Grid2X2 className="size-4" aria-hidden="true" />}
        {active ? "Đang chọn cả lô" : lot.available ? "Chọn cả lô" : "Cả lô chưa thể chọn"}
      </button>
      {trees.length > 0 && <div className="border-t border-[#dedfd4] pt-4"><MapGrid items={trees} sortByName render={treeCell} /></div>}
      </div>
    </article>;
  }

  return <section id="chon-cay-lo" className="mt-5 scroll-mt-24 overflow-hidden rounded-lg border border-[#dedfd4] bg-white">
    <header className="bg-[#fdfcf8]">
      <div className="relative isolate flex min-h-56 items-end overflow-hidden bg-[#193c2d] px-5 py-7 text-white sm:min-h-64 sm:px-8 sm:py-9">
        <Image src={cover} fill unoptimized priority alt="" sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#102c20]/95 via-[#102c20]/80 to-[#102c20]/20" />
        <div className="relative max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#f2f5eb]">
            {farm?.certifications?.map((certification) => <span key={certification} className="inline-flex items-center gap-1 rounded-md bg-[#edf4ef] px-2 py-1 font-semibold text-[#193c2d]"><Check className="size-3.5" aria-hidden="true" />{certification}</span>)}
            {farm?.region && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{farm.region}</span>}
            {seasons.length === 1 && <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden="true" />Mùa vụ {seasons[0]}</span>}
          </div>
          <h2 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">{farm?.name ?? "Sơ đồ nhà vườn"}</h2>
          <p className="text-sm text-[#f2f5eb]">Chọn nhiều cây trong cùng nhà vườn để thanh toán chung, hoặc chọn cả lô.</p>
        </div>
      </div>
      <div className="space-y-3 px-5 py-4 sm:px-8">
      {query.isPending && <p role="status">Đang tải sơ đồ…</p>}
      {query.isError && <p role="alert">Chưa tải được sơ đồ. <button type="button" className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>}
      {query.isSuccess && plots.length === 0 && <p>Vườn này chưa có lô hoặc cây trên sơ đồ.</p>}
      {plots.length > 0 && <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#dedfd4] bg-[#f5f4ed] p-1" role="group" aria-label="Lọc theo giống cây">
        {["", ...crops].map((value) => <button key={value} type="button" aria-pressed={crop === value} onClick={() => setCrop(value)}
          className={`rounded px-3 py-2 text-sm font-semibold ${crop === value ? "bg-[#193c2d] text-white" : "text-[#546b5c]"}`}>{value || `Tất cả (${lots.length} lô)`}</button>)}
      </div>}
      </div>
    </header>
    {plots.length > 0 && <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[#dedfd4] bg-[#faf9f3] px-5 py-3 text-sm sm:px-8">
        <strong>Chú thích sơ đồ</strong>
        {legend.map(({ icon: Icon, label, style }) => <span key={label} className="inline-flex items-center gap-1.5"><span className={`grid size-5 place-items-center rounded-sm border ${style}`}><Icon className="size-3" aria-hidden="true" /></span>{label}</span>)}
        <strong className="sm:ml-auto">Còn trống {visibleTrees.filter((tree) => tree.available).length}/{visibleTrees.length} cây</strong>
      </div>
      <div className="space-y-5 bg-[#f3f1e7] bg-[radial-gradient(#cbd0bf_1px,transparent_1px)] bg-[size:20px_20px] px-4 py-6 sm:px-8">
        {!crop && lots.length > 0 && <MapGrid items={lots} isLots render={lotCard} />}
        {crop && (focusedLot || pinnedTrees.length > 0) && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2 lg:order-2">
            <section className="rounded-lg border border-[#d6ddce] bg-[#f9faf5] p-4">
              <h3 className="mb-3 font-bold">Sơ đồ nhà vườn</h3>
              {(farm?.mapOutline || drawnLots.length > 0 || pinnedTrees.length > 0) && <svg viewBox="0 0 100 100" aria-label="Ranh giới vườn và vị trí các lô" className="mx-auto block aspect-square w-full max-w-lg rounded-md border border-[#d6ddce] bg-[#eef2e5]">
                {farm?.mapOutline && <polygon points={farm.mapOutline.map((point) => point.join(",")).join(" ")} fill="#e1ebd4" stroke="#678b6c" strokeWidth=".6" strokeDasharray="2 1" />}
                {drawnLots.map((lot) => {
                  const outline = lot.mapOutline ?? [];
                  const x = outline.reduce((sum, point) => sum + point[0], 0) / outline.length;
                  const y = outline.reduce((sum, point) => sum + point[1], 0) / outline.length;
                  const active = focusedLot?.id === lot.id;
                  return <g key={lot.id} role="button" tabIndex={0} aria-label={lot.name} aria-pressed={active} className="cursor-pointer focus-visible:outline-[#216246]"
                    onClick={() => viewLot(lot)}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); viewLot(lot); } }}>
                    <polygon points={outline.map((point) => point.join(",")).join(" ")} fill={active ? "#24593d" : "#bad2a9"} stroke="#24593d" strokeWidth=".7" />
                    <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="3.3" fontWeight="700" fill={active ? "white" : "#153f30"} stroke={active ? "#24593d" : "#bad2a9"} strokeWidth=".8" paintOrder="stroke">{lot.name}</text>
                  </g>;
                })}
                {pinnedTrees.map((tree) => {
                  const [x, y] = tree.mapPin!;
                  const active = selected?.id === tree.id;
                  const select = () => { if (tree.available) toggle(tree); };
                  return <g key={tree.id} role="button" tabIndex={0} aria-pressed={active} aria-disabled={!tree.available}
                    aria-label={`Cây lẻ ${tree.name}`} onClick={select}
                    onKeyDown={(event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); select(); } }}
                    className={tree.available ? "cursor-pointer" : "cursor-not-allowed"}>
                    <title>{tree.name}{tree.available ? "" : " · Chưa thể chọn"}</title>
                    <circle cx={x} cy={y} r="3" fill={active ? "#193c2d" : tree.available ? "#f5f9ec" : "#cccfc4"} stroke="#24593d" strokeWidth=".65" />
                    <circle cx={x} cy={y} r=".85" fill={active ? "#f5f9ec" : "#24593d"} />
                  </g>;
                })}
              </svg>}
              <div className="mt-3 rounded-md bg-[#eef2e5] p-3">
                <MapGrid items={visibleLots} isLots render={(lot) => <button type="button" onClick={() => viewLot(lot)}
                  aria-pressed={focusedLot?.id === lot.id}
                  className={`w-full rounded-md border p-2 text-left text-sm font-semibold ${focusedLot?.id === lot.id ? "border-[#24593d] bg-[#24593d] text-white" : "border-[#d6ddce] bg-white"}`}>
                  <Grid2X2 className="mr-1.5 inline size-4" aria-hidden="true" />{lot.name}
                </button>} />
              </div>
            </section>
          </div>
          <div className="min-w-0 lg:order-1">{focusedLot ? lotCard(focusedLot) : <p className="rounded-md bg-white p-4">Chọn cây lẻ trên sơ đồ hoặc trong danh sách bên dưới.</p>}</div>
        </div>}
        {visibleIndependent.length > 0 && <div className="space-y-3 rounded-md border border-[#dedfd4] bg-white p-4">
          <h3 className="font-semibold">Cây chưa xếp lô</h3>
          <MapGrid items={visibleIndependent} sortByName render={treeCell} />
        </div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#dedfd4] px-5 py-4 sm:px-8">
        <div aria-live="polite">{selected ? <>
          <p className="text-sm text-[#546b5c]">Đang chọn {selectedCount} cây{selected.kind === "LOT" && " trong cả lô"}</p>
          <button type="button" onClick={() => setSelection([])} aria-label={`Bỏ chọn ${selected.name}`} className="mt-1 inline-flex items-center gap-2 rounded-md bg-[#edf2e8] px-2.5 py-1 text-sm font-semibold">{isGroup ? selectedItems.map((item) => item.name).join(", ") : selected.name}<X className="size-4" aria-hidden="true" /></button>
        </> : <p>Chọn một hoặc nhiều cây trong cùng nhà vườn, hoặc chọn cả lô.</p>}</div>
        {selected && <div className="flex flex-wrap items-center gap-4">
          <div><p className="text-sm text-[#546b5c]">Giá cơ bản</p><p className="text-xl font-bold">{formatVnd(selectedPrice)}</p></div>
          <Link href={`/checkout?${checkoutParams}`} className="inline-flex items-center gap-2 rounded-md bg-[#193c2d] px-4 py-3 text-sm font-semibold text-white">Tiếp tục đặt nuôi <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>}
      </div>
    </>}
  </section>;
}
