"use client";

import { LoadingContent } from "@/components/loading-content";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  PackageCheck,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import {
  useNotificationsQuery,
  useReadAllNotificationsMutation,
  useReadNotificationMutation,
} from "@/data/api/notification/notification.hooks";
import { useAuthStore } from "@/stores/auth-store";

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

const diaryNotifications = new Set([
  "DIARY_UPDATED",
  "DIARY_MILESTONE",
  "DIARY_PHOTO",
  "DIARY_FRUIT_CONFIRMED",
]);

const descriptions: Record<string, string> = {
  DIARY_UPDATED:
    "Nhà vườn vừa ghi lại một hoạt động chăm sóc cho lô bạn đang theo dõi.",
  DIARY_MILESTONE:
    "Nhà vườn vừa ghi nhận giai đoạn sinh trưởng. Mở nhật ký để xem chi tiết.",
  DIARY_PHOTO: "Mở nhật ký để xem ảnh và ghi chú mới của nhà vườn.",
  DIARY_FRUIT_CONFIRMED:
    "Số quả được xác nhận là số nhìn thấy trong ảnh. Bạn có thể xem ảnh trong nhật ký.",
  HARVEST_UPDATED: "Mở đơn hàng để xem số liệu và ảnh thu hoạch khi có.",
  ORDER_CONFIRMED:
    "Nhà vườn đã tiếp nhận đơn và xác nhận lô trồng bạn đã chọn.",
  PAYMENT_REFUNDED: "Mở đơn hàng để kiểm tra trạng thái và số tiền đã ghi nhận hoàn.",
  PAYMENT_SUCCEEDED:
    "Khoản thanh toán đã được ghi nhận. Bạn có thể kiểm tra giao dịch trong đơn hàng.",
  ORDER_COMPLETED: "Quy trình nhận nuôi của đơn này đã hoàn tất.",
  CONTRACT_ACTIVATED:
    "Vụ mùa đã bắt đầu. Bạn có thể theo dõi lô trồng trong nhật ký sinh trưởng.",
};

export function NotificationsScreen() {
  const userId = useAuthStore((state) => state.user?.userId);
  const notifications = useNotificationsQuery(
    typeof userId === "string" ? userId : undefined,
  );
  const markRead = useReadNotificationMutation();
  const markAllRead = useReadAllNotificationsMutation();
  const [openId, setOpenId] = useState<string | null>(null);
  const items = notifications.data?.data ?? [];
  const canMarkAll =
    items.some((item) => !item.readAt) || notifications.data?.hasNext;

  return (
    <section className="vn-narrow">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
            Thông báo
          </h1>
          <p className="mt-2 text-sm text-[#536a5d]">
            Theo dõi đơn hàng và cập nhật từ nhà vườn.
          </p>
        </div>
        {notifications.isSuccess && items.length > 0 && (
          <button
            type="button"
            onClick={() => markAllRead.mutate()}
            disabled={
              !canMarkAll || markRead.isPending || markAllRead.isPending
            }
            className="inline-flex items-center gap-2 rounded-md border border-[#ccdccc] bg-white px-3 py-2 text-sm font-semibold text-[#245c44] hover:bg-[#eaf1e6] disabled:opacity-50"
          >
            <CheckCheck aria-hidden="true" className="size-4" />
            {markAllRead.isPending
              ? "Đang cập nhật…"
              : "Đánh dấu tất cả đã đọc"}
          </button>
        )}
      </header>

      {typeof userId !== "string" ? (
        <p>
          <Link className="underline" href="/login">
            Đăng nhập
          </Link>{" "}
          để xem thông báo.
        </p>
      ) : notifications.isPending ? (
        <LoadingContent label="Đang tải thông báo…" />
      ) : notifications.isError ? (
        <p role="alert">
          Không tải được thông báo.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => notifications.refetch()}
          >
            Thử lại
          </button>
        </p>
      ) : !items.length ? (
        <p className="rounded-lg border border-[#dbe3d5] bg-white p-6">
          Bạn chưa có thông báo.
        </p>
      ) : (
        <ul className="divide-y divide-[#dbe3d5] overflow-hidden rounded-lg border border-[#dbe3d5] bg-white">
          {items.map((item) => {
            const diary = diaryNotifications.has(item.type);
            const params = new URLSearchParams();
            if (item.data?.plotId) params.set("plotId", item.data.plotId);
            if (item.data?.diaryId) params.set("diaryId", item.data.diaryId);
            if (diary && item.data?.orderId)
              params.set("orderId", item.data.orderId);
            const href = diary
              ? "/journal?" + params
              : item.data?.orderId
                ? "/orders/" + encodeURIComponent(item.data.orderId)
                : undefined;
            const Icon = diary
              ? BookOpen
              : item.type === "PAYMENT_SUCCEEDED"
                ? Wallet
                : item.data?.orderId
                  ? PackageCheck
                  : Bell;
            const date = new Date(item.createdAt);
            const opened = item.id === openId;
            const read =
              Boolean(item.readAt) ||
              (markRead.isSuccess && markRead.variables === item.id);

            function toggle() {
              setOpenId(opened ? null : item.id);
              if (!opened && !read && !markAllRead.isPending)
                markRead.mutate(item.id);
            }

            return (
              <li key={item.id} className={read ? "" : "bg-[#f2f7eb]"}>
                <button
                  type="button"
                  onClick={toggle}
                  aria-expanded={opened}
                  className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-[#edf3e8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#398368] sm:px-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#e4eedf] text-[#28654c]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{item.title}</span>
                    {!Number.isNaN(date.getTime()) && (
                      <time
                        className="mt-1 block text-xs text-[#536a5d]"
                        dateTime={item.createdAt}
                      >
                        {dateFormat.format(date)}
                      </time>
                    )}
                  </span>
                  {!read && (
                    <span className="rounded bg-[#dfeecd] px-2 py-1 text-xs font-semibold text-[#245c44]">
                      Chưa đọc
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden="true"
                    className={
                      "size-4 shrink-0 text-[#536a5d] transition " +
                      (opened ? "rotate-180" : "")
                    }
                  />
                </button>
                {opened && (
                  <div className="space-y-3 px-4 pb-5 text-sm text-[#536a5d] sm:pl-[4.5rem]">
                    <p>{descriptions[item.type] ?? item.title}</p>
                    {href && (
                      <Link
                        href={href}
                        className="inline-flex items-center gap-1 font-bold text-[#28654c] hover:underline"
                      >
                        {diary ? "Xem nhật ký" : "Xem đơn hàng"}
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </Link>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {markAllRead.isSuccess && (
        <p className="mt-3 text-sm text-[#28654c]" role="status">
          Đã đánh dấu tất cả thông báo là đã đọc.
        </p>
      )}
      {(markRead.isError || markAllRead.isError) && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          Không lưu được trạng thái đã đọc. Vui lòng thử lại.
        </p>
      )}
    </section>
  );
}
