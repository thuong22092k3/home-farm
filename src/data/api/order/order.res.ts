import type { ApiEntity } from "../types/base.type";

export type Order = ApiEntity & {
  customerId: string;
  plotId: string;
  planId: string;
  planName?: string;
  fulfillmentMethod: "HOME_DELIVERY" | "FARM_PICKUP";
  shippingAddress?: string;
  recipientName?: string;
  recipientPhone?: string;
  total: number;
  status: string;
  paymentExpiresAt?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  handedOverAt?: string;
  refundStatus?: "PENDING" | "SUCCEEDED";
  refundMode?: "MOMO_SANDBOX" | "DEMO";
  refundAmount?: number;
  refundedAt?: string;
  adoptionKind?: "LOT" | "TREE" | "TREE_GROUP";
  adoptionLotId?: string;
  adoptionLotIds?: string[];
  adoptionBasePrice?: number;
  adoptedTreeIds?: string[];
  harvestActual?: { yieldKg: number; fruitCount?: number; batchCount: number; finalized: boolean; imageUrls?: string[] };
  harvestDate: string;
};
