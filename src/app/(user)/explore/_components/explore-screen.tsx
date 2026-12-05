"use client";

import Image from "next/image";
import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { apiClient } from "@/data/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { getFarmsAPI } from "@/data/api/farm/farm.api";
import type { Farm } from "@/data/api/farm/farm.res";
import { FarmDirectory } from "./farm-directory";

const addressFields = [
  { name: "province", label: "Tỉnh / thành phố" },
  { name: "ward", label: "Xã / phường" },
  { name: "hamlet", label: "Thôn / xóm" },
] as const;

type AdministrativeUnit = { code: string; name: string };
const administrativeUnitsUrl = "/api/v1/administrative-units/provinces";

const fieldClass = "mt-1 w-full rounded-md border border-[#cbd5ca] px-3 py-2 font-normal";

export function ExploreScreen() {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"" | "FRUIT" | "VEGETABLE">("");
  const [region, setRegion] = useState(false);
  const [price, setPrice] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [provinceCode, setProvinceCode] = useState("");
  const [resetVersion, setResetVersion] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const farmsQuery = useQuery({
    queryKey: ["explore-farm-options"],
    queryFn: async () => {
      const farms = new Map<string, Farm>();
      for (let page = 1; ; page++) {
        const result = await getFarmsAPI({ page, size: 100, sortBy: "id", sortDirection: "ASC" });
        result.data.forEach((farm) => farms.set(farm.id, farm));
        if (!result.hasNext) break;
      }
      return [...farms.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    },
  });
  const farms = farmsQuery.data ?? [];
  const provincesQuery = useQuery({
    queryKey: ["administrative-provinces"],
    enabled: showFilters,
    queryFn: (): Promise<AdministrativeUnit[]> => apiClient.get(administrativeUnitsUrl),
  });
  const wardsQuery = useQuery({
    queryKey: ["administrative-wards", provinceCode],
    enabled: showFilters && Boolean(provinceCode),
    queryFn: (): Promise<AdministrativeUnit[]> => apiClient.get(`${administrativeUnitsUrl}/${provinceCode}/wards`),
  });
  const priceBelow = Number(price) > 0 ? Number(price) : undefined;
  const filters = { cropCategory: category || undefined, growingRegion: region ? "MEKONG" : undefined, priceBelow, ...details };

  return <section className="vn-section">
    <header className="relative mb-6 flex min-h-44 items-end overflow-hidden rounded-md bg-[#153f30] px-5 py-7 text-white sm:min-h-56 sm:px-9">
      <Image src="/images/orchards/mekong-garden.webp" alt="" fill sizes="100vw" className="object-cover" priority />
      <div className="absolute inset-0 bg-gradient-to-r from-[#102f23]/95 via-[#102f23]/65 to-transparent" />
      <div className="relative">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Khám phá nhà vườn</h1>
        <p className="mt-2 text-sm sm:text-base">Mở sơ đồ vườn để chọn cây hoặc lô bạn muốn nhận nuôi.</p>
      </div>
    </header>
    <form role="search" className="vn-search" style={{ borderRadius: 6, overflow: "hidden" }}
      onSubmit={(event) => { event.preventDefault(); setSearch(input.trim()); }}>
      <Search aria-hidden="true" />
      <input type="search" aria-label="Tìm cây, nhà vườn hoặc vùng trồng" placeholder="Tìm cây, nhà vườn hoặc vùng trồng..." value={input}
        onChange={(event) => { setInput(event.target.value); if (!event.target.value.trim()) setSearch(""); }} />
      <button type="submit">Tìm kiếm</button>
    </form>
    <div className="vn-chips" role="group" aria-label="Lọc cây và nhà vườn">
      <button type="button" aria-pressed={!search && !category && !region && !priceBelow && !Object.keys(details).length} onClick={() => {
        setInput(""); setSearch(""); setCategory(""); setRegion(false); setPrice(""); setDetails({}); setProvinceCode(""); setResetVersion((version) => version + 1);
      }}>Tất cả</button>
      <button type="button" aria-pressed={category === "FRUIT"} onClick={() => setCategory(category === "FRUIT" ? "" : "FRUIT")}>Trái cây</button>
      <button type="button" aria-pressed={category === "VEGETABLE"} onClick={() => setCategory(category === "VEGETABLE" ? "" : "VEGETABLE")}>Rau củ</button>
      <button type="button" aria-pressed={region} onClick={() => setRegion(!region)}>Miền Tây</button>
      <button type="button" aria-pressed={priceBelow === 2_000_000} onClick={() => setPrice(priceBelow === 2_000_000 ? "" : "2000000")}>Dưới 2 triệu</button>
      <button type="button" aria-expanded={showFilters} aria-controls="explore-filters" onClick={() => setShowFilters(!showFilters)}>
        <SlidersHorizontal aria-hidden="true" className="mr-1 inline size-4" />Bộ lọc
      </button>
    </div>
    <div id="explore-filters" hidden={!showFilters} className="mb-5 max-w-lg rounded-md border border-[#cbd5ca] bg-white p-4">
      <form key={resetVersion} className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        setPrice(String(values.get("price") ?? ""));
        const province = provincesQuery.data?.find(({ code }) => code === values.get("province"));
        const ward = wardsQuery.data?.find(({ code }) => code === values.get("ward"));
        values.set("province", province?.name ?? "");
        values.set("ward", ward?.name ?? "");
        const fields = ["farmId", ...addressFields.map(({ name }) => name)];
        const selected = fields.map((name) => [name, String(values.get(name) ?? "").trim()]);
        setDetails(Object.fromEntries(selected.filter(([, value]) => value)));
      }}>
        <label className="text-sm font-bold sm:col-span-2">Nhà vườn
          <select name="farmId" defaultValue={details.farmId ?? ""} className={fieldClass}>
            <option value="">Tất cả nhà vườn</option>
            {farms.map((farm) => (
              <option key={farm.id} value={farm.id}>{farm.name}</option>
            ))}
          </select>
        </label>
        {farmsQuery.isLoading && <p role="status" className="text-sm sm:col-span-2">Đang tải nhà vườn…</p>}
        {farmsQuery.isError && (
          <p role="alert" className="text-sm sm:col-span-2">Chưa tải được nhà vườn.{" "}
            <button type="button" className="underline" onClick={() => farmsQuery.refetch()}>Thử lại</button>
          </p>
        )}
        {addressFields.map(({ name, label }) => {
          if (name === "hamlet") {
            return (
              <label key={name} className="text-sm font-bold">{label}
                <input name={name} defaultValue={details[name] ?? ""} className={fieldClass} />
              </label>
            );
          }
          const isProvince = name === "province";
          const query = isProvince ? provincesQuery : wardsQuery;
          const options = query.data ?? [];
          const placeholder = !isProvince && !provinceCode ? "Chọn tỉnh / thành phố trước"
            : query.isLoading ? "Đang tải…"
              : query.isError ? "Chưa tải được danh mục" : "Tất cả";
          return (
            <div key={name}>
              <label className="block text-sm font-bold">{label}
                <select
                  key={isProvince ? "province" : provinceCode}
                  name={name}
                  value={isProvince ? provinceCode : undefined}
                  onChange={isProvince ? (event) => setProvinceCode(event.target.value) : undefined}
                  disabled={!options.length}
                  className={fieldClass}
                >
                  <option value="">{placeholder}</option>
                  {options.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
                </select>
              </label>
              {query.isError && (
                <button type="button" className="mt-1 text-sm underline" onClick={() => query.refetch()}>Thử lại</button>
              )}
            </div>
          );
        })}
        <label className="flex-1 text-sm font-bold">Giá tối đa (đ/vụ)
          <input key={price} name="price" type="number" min="1" defaultValue={price} placeholder="Nhập mức giá"
            className={fieldClass} />
        </label>
        <button type="submit" className="self-end justify-self-start rounded-md bg-[#153f30] px-4 py-2 text-sm font-bold text-white">Áp dụng</button>
      </form>
    </div>
    {farmsQuery.isPending ? <p role="status">Đang tải nhà vườn…</p> :
      farmsQuery.isError ? <button type="button" className="underline" onClick={() => void farmsQuery.refetch()}>Tải lại nhà vườn</button> :
      <FarmDirectory key={JSON.stringify([search, filters])} farms={farms} search={search} filters={filters} />}
  </section>;
}
