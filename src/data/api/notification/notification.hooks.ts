"use client";

import { QUERY_KEYS } from "@/lib/constants/query-keys.constant";

import { useQuery, useMutation } from "@tanstack/react-query";
import { getUnreadNotificationCountAPI } from "./notification.api";
import { getNotificationsAPI, readAllNotificationsAPI, readNotificationAPI } from "./notification.api";

export const notificationQueryKeys = {
  notifications: (userId?: string) => [QUERY_KEYS.NOTIFICATIONS, { userId }] as const,
};

export const useNotificationsQuery = (userId?: string) => useQuery({ queryKey: notificationQueryKeys.notifications(userId), queryFn: () => getNotificationsAPI({ userId, sortBy: "createdAt", sortDirection: "DESC" }), enabled: Boolean(userId), refetchInterval: 10_000 });

export const useReadNotificationMutation = () => useMutation({
  mutationFn: readNotificationAPI,
  meta: { invalidatesQuery: [QUERY_KEYS.NOTIFICATIONS] },
});

export const useReadAllNotificationsMutation = () => useMutation({
  mutationFn: readAllNotificationsAPI,
  meta: { invalidatesQuery: [QUERY_KEYS.NOTIFICATIONS] },
});

export const useUnreadNotificationCountQuery = (userId?: string) => useQuery({
  queryKey: [QUERY_KEYS.NOTIFICATIONS, "unread-count", userId],
  queryFn: getUnreadNotificationCountAPI,
  enabled: Boolean(userId),
  refetchInterval: 10_000,
});
