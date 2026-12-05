import { apiClient } from "../apiClient";
import { ENDPOINTS } from "@/lib/constants/endpoints.constant";
import type { PlotTimeline } from "./diary.res";

export const getPlotTimelineAPI = (plotId: string): Promise<PlotTimeline> =>
  apiClient.get(`${ENDPOINTS.PLOTS.BASE}/${encodeURIComponent(plotId)}/timeline`);

export const getOrderTimelineAPI = (id: string): Promise<PlotTimeline> =>
  apiClient.get(`/api/v1/orders/${encodeURIComponent(id)}/timeline`);
