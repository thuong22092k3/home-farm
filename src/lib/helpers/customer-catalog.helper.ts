import type { Farm } from "@/data/api/farm/farm.res";
import type { Plan } from "@/data/api/plan/plan.res";
import type { Plot } from "@/data/api/plot/plot.res";

const cropImages = [
  "/images/orchard-farmer.jpg",
  "/images/family-harvest.jpg",
  "/images/lychee-orchard.jpg",
] as const;

const demoPlotImages: Record<string, string> = {
  "plot-demo-mango": "/images/orchards/mango.webp",
  "plot-demo-pomelo": "/images/orchards/pomelo.webp",
  "plot-demo-coconut": "/images/orchards/coconut.webp",
  "plot-demo-rambutan": "/images/orchards/rambutan.webp",
  "plot-demo-lychee": "/images/orchards/lychee.webp",
  "plot-demo-longan": "/images/orchards/longan.webp",
  "plot-demo-plum": "/images/orchards/plum.webp",
  "plot-demo-avocado": "/images/orchards/avocado.webp",
};

export const formatVnd = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);

export function getPlotImages(plot: Pick<Plot, "id" | "imageUrl" | "imageUrls">) {
  const images = [...new Set([...(plot.imageUrls ?? []), plot.imageUrl].filter(
    (url): url is string => typeof url === "string" && (/^https?:\/\//i.test(url) && URL.canParse(url) || /^\/images\//.test(url)),
  ))];
  if (images.length) return images;
  const demoImage = demoPlotImages[plot.id];
  if (demoImage) return [demoImage];
  const hash = [...plot.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return [cropImages[hash % cropImages.length]];
}

export const getPlotImage = (plot: Pick<Plot, "id" | "imageUrl" | "imageUrls">) => getPlotImages(plot)[0];

export const getFarmName = (farms: Farm[] | undefined, farmId: string) =>
  farms?.find((farm) => farm.id === farmId)?.name ?? "Nhà vườn Vườn Nhà";

export const getPlanPrice = (plot: Plot | undefined, plan: Plan) =>
  Math.round((plot?.price ?? 0) * plan.priceMultiplier);
