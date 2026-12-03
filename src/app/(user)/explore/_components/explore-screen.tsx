"use client";

import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Title } from "@/components/user-navigation/shared-ui";
import { TreeGrid } from "@/components/user-navigation/tree-grid";

export function ExploreScreen() {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"" | "FRUIT" | "VEGETABLE">("");
  const [region, setRegion] = useState(false);
  const [price, setPrice] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const priceBelow = Number(price) > 0 ? Number(price) : undefined;
  const filters = { cropCategory: category || undefined, growingRegion: region ? "MEKONG" : undefined, priceBelow };

  return <section className="vn-section">
    <Title eyebrow="BẢN ĐỒ NÔNG TRẠI" title="Tìm một góc vườn dành cho bạn" />
    <form role="search" className="vn-search" style={{ borderRadius: 12, overflow: "hidden" }}
      onSubmit={(event) => { event.preventDefault(); setSearch(input.trim()); }}>
      <Search aria-hidden="true" />
      <input type="search" aria-label="Tìm cây, nhà vườn hoặc vùng trồng" placeholder="Tìm cây, nhà vườn hoặc vùng trồng..." value={input}
        onChange={(event) => { setInput(event.target.value); if (!event.target.value.trim()) setSearch(""); }} />
      <button type="submit">Tìm kiếm</button>
    </form>
    <div className="vn-chips" role="group" aria-label="Lọc cây và nhà vườn">
      <button type="button" aria-pressed={!search && !category && !region && !priceBelow} onClick={() => {
        setInput(""); setSearch(""); setCategory(""); setRegion(false); setPrice("");
      }}>Tất cả</button>
      <button type="button" aria-pressed={category === "FRUIT"} onClick={() => setCategory(category === "FRUIT" ? "" : "FRUIT")}>Trái cây</button>
      <button type="button" aria-pressed={category === "VEGETABLE"} onClick={() => setCategory(category === "VEGETABLE" ? "" : "VEGETABLE")}>Rau củ</button>
      <button type="button" aria-pressed={region} onClick={() => setRegion(!region)}>Miền Tây</button>
      <button type="button" aria-pressed={priceBelow === 2_000_000} onClick={() => setPrice(priceBelow === 2_000_000 ? "" : "2000000")}>Dưới 2 triệu</button>
      <button type="button" aria-expanded={showFilters} aria-controls="explore-filters" onClick={() => setShowFilters(!showFilters)}>
        <SlidersHorizontal aria-hidden="true" className="mr-1 inline size-4" />Bộ lọc
      </button>
    </div>
    <div id="explore-filters" hidden={!showFilters} className="mb-5 max-w-md rounded-xl border border-[#cbd5ca] bg-white p-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        setPrice(String(new FormData(event.currentTarget).get("price") ?? ""));
      }}>
        <label className="flex-1 text-sm font-bold">Giá tối đa (đ/vụ)
          <input key={price} name="price" type="number" min="1" defaultValue={price} placeholder="Nhập mức giá"
            className="mt-1 w-full rounded-lg border border-[#cbd5ca] px-3 py-2 font-normal" />
        </label>
        <button type="submit" className="rounded-lg bg-[#153f30] px-4 py-2 text-sm font-bold text-white">Áp dụng</button>
      </form>
    </div>
    <TreeGrid key={JSON.stringify([search, filters])} repeat search={search} filters={filters} />
  </section>;
}
