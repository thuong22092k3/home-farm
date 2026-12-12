"use client";

import { QUERY_KEYS } from "@/lib/constants/query-keys.constant";

import { useQuery, useMutation } from "@tanstack/react-query";
import { getNewOrderCountAPI } from "./order.api";
import { createOrderAPI, getOrderAPI, getOrdersAPI, cancelOrderAPI } from "./order.api";
import type { CreateOrderRequest } from "./order.req";
export const orderQueryKeys = {
  orders: (customerId?: string) => [QUERY_KEYS.ORDERS, { customerId }] as const,
};

export const useOrdersQuery = (customerId?: string, filters?: { q?: string; orderView?: string; page: number; size: number }) =>
  useQuery({
    queryKey: [...orderQueryKeys.orders(customerId), ...(filters ? [filters] : [])],
    queryFn: () => getOrdersAPI({ customerId, ...filters }),
    enabled: Boolean(customerId),
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      query.state.data?.data?.some((order) => ["PENDING_PAYMENT", "HARVESTED", "FULFILLING"].includes(order.status))
        ? 5_000
        : false,
  });

export const useCreateOrderMutation = () => useMutation({
  retry: false,
  mutationFn: (data: CreateOrderRequest) => createOrderAPI(data),
  meta: {
    invalidatesQueries: [[QUERY_KEYS.ORDERS], [QUERY_KEYS.PLOTS]],
    successMessage: "Đã tạo đơn nhận nuôi cây.",
    errorMessage: "Không thể tạo đơn. Vui lòng thử lại.",
  },
});

export function useOrderQuery(orderId: string, customerId?: string) {
  return useQuery({
    queryKey: [QUERY_KEYS.ORDERS, "detail", customerId, orderId],
    queryFn: () => getOrderAPI(orderId),
    enabled: Boolean(orderId && customerId),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    refetchInterval: (query) => ["HARVESTED", "FULFILLING"].includes(query.state.data?.status ?? "") ? 3_000 : false,
    retry: false,
  });
}

export const useCancelOrderMutation = () => useMutation({
  mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelOrderAPI(id, reason),
  meta: { invalidatesQueries: [[QUERY_KEYS.ORDERS], [QUERY_KEYS.PLOTS]] },
});

export const useNewOrderCountQuery = (userId?: string) => useQuery({
  queryKey: [QUERY_KEYS.ORDERS, "new-count", userId],
  queryFn: getNewOrderCountAPI,
  enabled: Boolean(userId),
  refetchInterval: 10_000,
});
