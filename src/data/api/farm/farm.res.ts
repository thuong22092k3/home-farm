import type { ApiEntity } from "../types/base.type";

import type { Plot } from "../plot/plot.res";

export type Farm = ApiEntity & {
  imageUrl?: string;
  name: string;
  region: string;
  province?: string;
  district?: string;
  ward?: string;
  certifications: string[];
  farmerId: string;
  latitude?: number;
  longitude?: number;
};

export type FarmDetail = Farm & { plots: Plot[] };
