import type { ApiEntity } from "../types/base.type";

import type { Plot } from "../plot/plot.res";

export type Diary = ApiEntity & {
  farmerId: string;
  plotId: string;
  activityType: string;
  title?: string;
  description?: string;
  mediaUrls: string[];
  occurredAt: string;
  growthStage?: string;
  confirmedFruitCount?: number;
  fruitObservation?: {
    scope?: "TREE_GROUP";
    observedFruitCount: number;
    sampledTreeCount: number;
    totalTreeCount: number;
    estimatedLotFruitCount?: number;
  };
  fruitCountImageUrl?: string;
  annotatedImageUrl?: string;
  fruitAnalysisId?: string;
  aiAnalysisStatus?: string;
  fruitAnalysisHistory?: Array<{
    id: string;
    imageUrl: string;
    status?: string;
    startedAt?: string;
    fruitCount?: number | null;
    confirmedFruitCount?: number | null;
    annotatedImageUrl?: string | null;
    annotatedImageStatus?: string | null;
  }>;
};

export type IotReading = ApiEntity & {
  plotId: string;
  temperature: number;
  soilMoisture: number;
  lightHours?: number;
  measuredAt: string;
};

export type PlotTimeline = {
  plot: Plot;
  diaries: Diary[];
  iotReadings: IotReading[];
};
