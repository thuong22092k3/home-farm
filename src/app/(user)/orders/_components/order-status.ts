import type { Order } from "@/data/api/order/order.res";

export const orderStatusLabels: Record<string, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  AWAITING_FARMER_CONFIRMATION: "Chờ nhà vườn xác nhận",
  PAID: "Đã thanh toán",
  CONFIRMED: "Đã xác nhận",
  GROWING: "Đang chăm sóc",
  READY_TO_HARVEST: "Sắp thu hoạch",
  HARVESTED: "Đã thu hoạch",
  FULFILLING: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
  EXPIRED: "Đã hết hạn",
  REFUNDED: "Đã hoàn tiền",
};

export function isHandedOver(order: Order) {
  return Boolean(order.handedOverAt) && ["HARVESTED", "FULFILLING"].includes(order.status);
}

export function getOrderStatusLabel(order: Order) {
  return isHandedOver(order) ? "Đã bàn giao" : orderStatusLabels[order.status] ?? "Đang cập nhật";
}
