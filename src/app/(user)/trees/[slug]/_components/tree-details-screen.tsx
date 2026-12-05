"use client";

import { FarmAdoptionMap } from "./farm-adoption-map";
import { useState } from "react";
import Image from "next/image";
import { CalendarDays, Leaf, MapPin, MessageCircle, ShieldCheck, Star, UserRound } from "lucide-react";
import { BackLink, Button } from "@/components/user-navigation/shared-ui";
import { useFarmsQuery } from "@/data/api/farm/farm.hooks";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import { formatVnd, getFarmName, getPlotImages } from "@/lib/helpers/customer-catalog.helper";

export function TreeDetailScreen({ plotId }: { plotId: string }) {
  const [activeImage, setActiveImage] = useState(0);
  const plotQuery = usePlotQuery(plotId);
  const farmsQuery = useFarmsQuery();

  if (plotQuery.isPending) return <section className="vn-section min-h-[60vh] animate-pulse bg-[#e8eadf]" />;
  if (plotQuery.isError) return <section className="vn-section"><BackLink href="/explore">Quay lại khám phá</BackLink><h1>Không tìm thấy cây này</h1></section>;

  const plot = plotQuery.data;
  const farmName = getFarmName(farmsQuery.data?.data, plot.farmId);
  const harvestDate = Date.parse(plot.expectedHarvestAt);
  const harvest = Number.isFinite(harvestDate) ? new Intl.DateTimeFormat("vi-VN", { month: "2-digit", year: "numeric" }).format(harvestDate) : "Chưa cập nhật";
  const images = getPlotImages(plot);
  const visibleImage = activeImage < images.length ? activeImage : 0;
  return <section className="vn-section"><BackLink href="/explore">Khám phá / {plot.cropType}</BackLink><div className="vn-detail"><div className="flex min-w-0 flex-col"><div className="relative min-h-72 flex-1 overflow-hidden bg-[#edf3e8]">
    <Image src={images[visibleImage]} alt={plot.cropType + " · ảnh " + (visibleImage + 1)} fill unoptimized sizes="(max-width: 720px) 100vw, 50vw" className="object-cover" />
  </div>{images.length > 1 && <div className="flex flex-wrap gap-2 bg-white p-3" aria-label="Ảnh cây và lô trồng">
    {images.map((src, index) => <button key={src} type="button" onClick={() => setActiveImage(index)}
      aria-label={`Xem ảnh ${index + 1}`} aria-pressed={visibleImage === index}
      className="relative h-14 w-20 overflow-hidden rounded outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-[#28654c]">
      <Image src={src} alt="" fill sizes="80px" unoptimized className="object-cover" />
    </button>)}
  </div>}</div><div className="vn-detail-copy"><p className="vn-tags">{plot.status}　·　ĐÃ XÁC MINH</p><div className="vn-tree-heading">
      <h1>{plot.cropType}</h1>
      <p className="text-sm leading-relaxed text-[#617268] [overflow-wrap:anywhere]">Mã cây {plot.id}</p>
      <p className="flex items-start gap-2 text-sm leading-relaxed"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{farmName}</p>
    </div><div className="vn-stars"><Star />Mùa vụ {plot.season}</div><p>Cây được nhà vườn xác minh và cập nhật minh bạch qua nhật ký chăm sóc. Bạn nhận quyền theo dõi toàn bộ mùa vụ sau khi hoàn tất đăng ký.</p><div className="vn-metrics"><span><Leaf /><small>MÙA VỤ</small><b>{plot.season}</b></span><span><CalendarDays /><small>THU HOẠCH</small><b>{harvest}</b></span><span><ShieldCheck /><small>TRẠNG THÁI</small><b>{plot.status}</b></span></div><article className="vn-farmer"><UserRound/> <span><small>NHÀ VƯỜN CHĂM SÓC</small><b>{farmName}</b></span><button><MessageCircle /></button></article><div className="vn-buy"><span><small>Giá cơ bản theo vụ</small><b>{formatVnd(plot.price)}</b></span><a className="vn-btn" href="#chon-cay-lo">Chọn cây hoặc lô</a></div></div></div><FarmAdoptionMap farmId={plot.farmId} plotId={plot.id} /></section>;
}
