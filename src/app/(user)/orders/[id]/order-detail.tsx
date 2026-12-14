"use client";

import { RequiredMark } from "@/components/form-feedback";
import { LoadingContent } from "@/components/loading-content";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, getApiErrorMessage } from "@/data/api/apiClient";
import { ENDPOINTS } from "@/lib/constants/endpoints.constant";
import { QUERY_KEYS } from "@/lib/constants/query-keys.constant";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OrderConversation } from "@/components/order-conversation";
import Image from "next/image";
import { getPlotImage } from "@/lib/helpers/customer-catalog.helper";
import Link from "next/link";
import {
  ArrowLeft,
  CircleAlert,
  MessageCircle,
  PackageCheck,
  Sprout,
} from "lucide-react";
import { useOrderQuery } from "@/data/api/order/order.hooks";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import { formatVnd } from "@/lib/helpers/customer-catalog.helper";
import { useAuthStore } from "@/stores/auth-store";
import { getOrderStatusLabel, isHandedOver } from "../_components/order-status";

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
});
const paymentLabels: Record<string, string> = {
  PENDING: "Chờ thanh toán",
  SUCCEEDED: "Đã thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thanh toán thất bại",
  REFUNDED: "Đã hoàn tiền",
};

type HarvestClaim = {
  id: string;
  status: string;
  description: string;
  updatedAt: string;
  resolution?: string;
  hasPhoto?: boolean;
};

const claimStatusLabels: Record<string, string> = {
  OPEN: "Đã tiếp nhận",
  IN_PROGRESS: "Đang xử lý",
  RESOLVED: "Đã xử lý",
  CLOSED: "Đã đóng",
};

async function prepareClaimPhoto(file: File) {
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Chọn ảnh gốc tối đa 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Không mở được ảnh. Hãy chọn ảnh JPEG, PNG hoặc WebP.");
  });
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Không xử lý được ảnh trên trình duyệt này.");
    for (const limit of [960, 720, 480]) {
      const ratio = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.8, 0.6, 0.4]) {
        const photo = canvas.toDataURL("image/jpeg", quality);
        if (photo.startsWith("data:image/jpeg;base64,") && photo.length <= 23 + 4 * Math.ceil(55 * 1024 / 3))
          return photo;
      }
    }
    throw new Error("Ảnh quá lớn sau khi nén. Hãy chọn ảnh nhỏ hơn.");
  } finally {
    bitmap.close();
  }
}

function formatDate(value?: string) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? dateFormat.format(time) : "Chưa cập nhật";
}

export function OrderDetail({ id }: { id: string }) {
  const currentUser = useAuthStore((state) => state.user?.userId);
  const customerId = typeof currentUser === "string" ? currentUser : undefined;
  const query = useOrderQuery(id, customerId);
  const order =
    customerId && query.data?.customerId === customerId
      ? query.data
      : undefined;
  const plot = usePlotQuery(order?.plotId ?? "");
  const canPay =
    order?.status === "PENDING_PAYMENT" && Boolean(order.paymentExpiresAt);
  const hasJournal =
    order &&
    [
      "CONFIRMED",
      "GROWING",
      "READY_TO_HARVEST",
      "HARVESTED",
      "FULFILLING",
      "COMPLETED",
    ].includes(order.status);

  const cache = useQueryClient();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [treePage, setTreePage] = useState(0);
  const [checked, setChecked] = useState(false);
  const [showConversation, setShowConversation] = useState(false);
  const conversationInput = useRef<HTMLTextAreaElement>(null);
  const claimInput = useRef<HTMLTextAreaElement>(null);
  const closeFocus = useRef<"conversation" | "claim" | null>(null);
  const [showClaim, setShowClaim] = useState(false);
  const [description, setDescription] = useState("");
  const [claimFile, setClaimFile] = useState<File | null>(null);
  const claimsPath = `${ENDPOINTS.ORDERS.BASE}/${encodeURIComponent(id)}/claim`;
  const claimsKey = [QUERY_KEYS.ORDERS, "harvest-claims", customerId, id];
  const canClaim =
    order && ["HARVESTED", "FULFILLING", "COMPLETED"].includes(order.status);
  const claims = useQuery({
    queryKey: claimsKey,
    enabled: Boolean(canClaim),
    queryFn: () => apiClient.get<HarvestClaim[]>(claimsPath),
  });
  const receipt = useMutation({
    retry: false,
    mutationFn: () =>
      apiClient.patch(
        `/api/v1/shipments/orders/${encodeURIComponent(id)}/receipt`,
        {},
      ),
    onSuccess: () => {
      setReceiptOpen(false);
      return cache.invalidateQueries({ queryKey: [QUERY_KEYS.ORDERS] });
    },
  });
  const claim = useMutation({
    retry: false,
    mutationFn: async () => {
      const photo = claimFile ? await prepareClaimPhoto(claimFile) : undefined;
      return apiClient.post<{ id: string }>(claimsPath, {
        content: description.trim(),
        ...(photo ? { photo } : {}),
      });
    },
    onSuccess: () => {
      setDescription("");
      setClaimFile(null);
      setShowClaim(false);
      void cache.invalidateQueries({ queryKey: claimsKey });
    },
  });
  const handedOver = order && isHandedOver(order);
  const canReceive =
    handedOver && ["PAID", "SUCCEEDED"].includes(order.paymentStatus ?? "");


  return (
    <section className="vn-narrow">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-sm font-bold text-[#28654c] hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Quay lại đơn hàng
      </Link>
      <h1 className="my-5 text-3xl font-black tracking-tight sm:text-4xl">
        Chi tiết đơn hàng
      </h1>
      {!customerId ? (
        <p>
          <Link href="/login" className="underline">
            Đăng nhập
          </Link>{" "}
          để xem đơn hàng.
        </p>
      ) : query.isPending ? (
        <LoadingContent label="Đang tải đơn hàng…" />
      ) : query.isError ? (
        <p role="alert">
          {"code" in query.error && query.error.code === 404 ? (
            "Không tìm thấy đơn hàng này."
          ) : (
            <>
              Không tải được đơn hàng.{" "}
              <button
                type="button"
                onClick={() => query.refetch()}
                className="underline"
              >
                Thử lại
              </button>
            </>
          )}
        </p>
      ) : !order ? (
        <p role="status">Không tìm thấy đơn hàng trong tài khoản của bạn.</p>
      ) : (
        <>
          <article className="rounded-lg border border-[#d8e1d3] bg-white p-5 sm:p-7">
            <header className="flex flex-wrap items-center gap-3 border-b border-[#d8e1d3] pb-4">
              <span className="grid size-11 place-items-center rounded-lg bg-[#e8efce] text-[#28654c]">
                <Sprout className="size-5" aria-hidden="true" />
              </span>
              <h2 className="flex-1 text-xl font-bold">
                {plot.data?.cropType ?? "Đơn nhận nuôi"}
              </h2>
              <span className="rounded-md bg-[#edf3e8] px-2.5 py-1 text-sm font-semibold">
                {getOrderStatusLabel(order)}
              </span>
            </header>
            {plot.data && (
              <div className="relative mt-4 aspect-[3/1] min-h-32 overflow-hidden rounded-lg">
                <Image
                  fill
                  sizes="(max-width: 720px) 100vw, 720px"
                  unoptimized
                  src={getPlotImage(plot.data)}
                  alt={plot.data.cropType}
                  className="object-cover"
                />
              </div>
            )}
            <dl className="my-5 grid gap-5 text-sm sm:grid-cols-2 [&_dd]:mt-1 [&_dt]:font-bold">
              <div>
                <dt>Mã đơn</dt>
                <dd className="break-all">#{order.id}</dd>
              </div>
              <div>
                <dt>Ngày đặt</dt>
                <dd>{formatDate(order.createdAt)}</dd>
              </div>
              <div>
                <dt>Tổng tiền</dt>
                <dd className="font-semibold">{formatVnd(order.total)}</dd>
              </div>
              <div>
                <dt>Thanh toán</dt>
                <dd>
                  {paymentLabels[order.paymentStatus ?? ""] ?? "Chưa cập nhật"}
                </dd>
              </div>
              {order.adoptionKind && (
                <div>
                  <dt>Phạm vi nhận nuôi</dt>
                  <dd>
                    {order.adoptionKind === "TREE_GROUP"
                      ? `${order.adoptedTreeIds?.length ?? 0} cây${(order.adoptionLotIds?.length ?? 0) > 1 ? ` ở ${order.adoptionLotIds?.length} lô` : " cùng lô"}`
                      : order.adoptionKind === "LOT"
                        ? `Cả lô${order.adoptedTreeIds?.length ? ` · ${order.adoptedTreeIds.length} cây` : ""}`
                        : "Một cây"}
                  </dd>
                </div>
              )}
              {order.harvestActual && (
                <div>
                  <dt>
                    {order.harvestActual.finalized
                      ? "Tổng thực thu đã chốt"
                      : "Thực thu đến hiện tại"}
                  </dt>
                  <dd>
                    {order.harvestActual.fruitCount === undefined
                      ? ""
                      : `${order.harvestActual.fruitCount} trái · `}
                    {order.harvestActual.yieldKg.toLocaleString("vi-VN")} kg ·{" "}
                    {order.harvestActual.batchCount} đợt
                  </dd>
                </div>
              )}
              <div>
                <dt>Dự kiến thu hoạch</dt>
                <dd>{formatDate(order.harvestDate)}</dd>
              </div>
              <div>
                <dt>Hình thức nhận</dt>
                <dd>
                  {order.fulfillmentMethod === "HOME_DELIVERY"
                    ? "Giao tận nhà"
                    : order.fulfillmentMethod === "FARM_PICKUP"
                      ? "Nhận tại vườn"
                      : "Chưa cập nhật"}
                </dd>
              </div>
              {order.recipientName && (
                <div>
                  <dt>Người nhận</dt>
                  <dd>
                    {order.recipientName}
                    {order.recipientPhone ? " · " + order.recipientPhone : ""}
                  </dd>
                </div>
              )}
              {order.shippingAddress && (
                <div>
                  <dt>Địa chỉ giao hàng</dt>
                  <dd>{order.shippingAddress}</dd>
                </div>
              )}
            </dl>
            {(order.farmName || order.farm || order.lots?.length || order.adoptedTrees?.length) && (
              <section aria-label="Vị trí vườn trong đơn hàng" className="my-5 rounded-lg bg-[#f2f7ed] p-4">
                <h3 className="font-bold">Vị trí trong vườn</h3>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 [&_dd]:mt-1 [&_dt]:font-semibold">
                  <div><dt>Nhà vườn</dt><dd>{order.farm?.name ?? order.farmName ?? "Chưa có thông tin"}{order.farm?.region ? ` · ${order.farm.region}` : ""}</dd></div>
                  <div><dt>Lô</dt><dd>{order.lots?.length ? order.lots.map((lot) => lot.name).join(", ") : "Không gắn lô riêng"}</dd></div>
                </dl>
                {!!order.adoptedTrees?.length && (() => {
                  const perPage = 20;
                  const pageCount = Math.ceil(order.adoptedTrees.length / perPage);
                  return <div className="mt-4">
                    <h4 className="text-sm font-semibold">Cây trong đơn ({order.adoptedTrees.length})</h4>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                      {order.adoptedTrees.slice(treePage * perPage, (treePage + 1) * perPage).map((tree) => <li key={tree.id} className="rounded-md border border-[#d8e1d3] bg-white px-3 py-2 text-sm">{tree.name ?? tree.cropType ?? tree.id}{tree.lotName ? <span className="text-[#536a5d]"> · Lô {tree.lotName}</span> : null}</li>)}
                    </ul>
                    {pageCount > 1 && <div className="mt-3 flex items-center gap-3 text-sm"><button type="button" className="rounded border px-3 py-1 disabled:opacity-50" disabled={treePage === 0} onClick={() => setTreePage((page) => Math.max(0, page - 1))}>Trang trước</button><span>{treePage + 1}/{pageCount}</span><button type="button" className="rounded border px-3 py-1 disabled:opacity-50" disabled={treePage + 1 >= pageCount} onClick={() => setTreePage((page) => Math.min(pageCount - 1, page + 1))}>Trang sau</button></div>}
                  </div>;
                })()}
              </section>
            )}
            {order.refundStatus && (
            <section className="my-4 rounded-md border border-[#d8e1d3] bg-[#f2f7ed] p-3 text-sm">
              <h3 className="font-bold">{order.refundStatus === "PENDING" ? "Đang xử lý hoàn tiền" : "Đã ghi nhận hoàn tiền"}</h3>
              <p className="mt-1 text-[#536a5d]">
                {order.refundMode === "MOMO_SANDBOX" ? "MoMo Sandbox" : "Thanh toán mô phỏng"}
                {typeof order.refundAmount === "number" && ` · ${formatVnd(order.refundAmount)}`}
                {order.refundedAt && ` · ${formatDate(order.refundedAt)}`}
              </p>
            </section>
          )}
          {!!order.harvestActual?.imageUrls?.length && (
              <section className="my-5">
                <h3 className="mb-2 text-sm font-bold">Ảnh thu hoạch</h3>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {order.harvestActual.imageUrls.map((url, index) => (
                    <a
                      key={url}
                      href={url}
                      className="relative aspect-square overflow-hidden rounded-md"
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Image
                        src={url}
                        alt={`Ảnh thu hoạch ${index + 1}`}
                        fill
                        unoptimized
                        sizes="160px"
                        className="object-cover"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}
            {order.status === "HARVESTED" && !handedOver && (
              <p className="mb-4 text-sm">
                Bạn có thể xác nhận đã nhận nông sản sau khi nhà vườn bàn giao.
              </p>
            )}
            {handedOver && !canReceive && (
              <p className="mb-4 text-sm">
                Đang chờ xác nhận thanh toán để hoàn tất đơn.
              </p>
            )}
            {canReceive && (
              <p className="mb-4 text-sm">
                Khi đã nhận nông sản, hãy xác nhận để hoàn tất đơn hàng.
              </p>
            )}
            {(canPay || hasJournal) && (
              <footer className="flex flex-wrap gap-3 border-t border-[#d8e1d3] pt-4">
                {canPay && (
                  <Link
                    className="vn-btn"
                    href={"/checkout?orderId=" + encodeURIComponent(order.id)}
                  >
                    Tiếp tục thanh toán
                  </Link>
                )}
                {hasJournal && (
                  <Link
                    className="rounded-lg border border-[#d8e1d3] px-3 py-2 text-sm font-bold text-[#28654c] hover:bg-[#edf3e8]"
                    href={`/journal?${new URLSearchParams({ plotId: order.adoptionLotId ?? order.plotId, orderId: order.id })}`}
                  >
                    Xem nhật ký sinh trưởng
                  </Link>
                )}
                {canReceive && (
                  <Dialog
                    open={receiptOpen}
                    onOpenChange={(open) => {
                      if (receipt.isPending) return;
                      if (open) {
                        closeFocus.current = null;
                        setChecked(false);
                        receipt.reset();
                      }
                      setReceiptOpen(open);
                    }}
                  >
                    <DialogTrigger
                      className="vn-btn disabled:opacity-50"
                      disabled={receipt.isPending || receipt.isSuccess}
                    >
                      Đã nhận nông sản
                    </DialogTrigger>
                    <DialogContent
                      showCloseButton={false}
                      className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto bg-white p-5 sm:max-w-md sm:p-6"
                      finalFocus={() => {
                        if (closeFocus.current === "conversation")
                          return conversationInput.current ?? true;
                        if (closeFocus.current === "claim")
                          return claimInput.current ?? true;
                        return true;
                      }}
                    >
                      <DialogHeader>
                        <span className="grid size-10 place-items-center rounded-lg bg-[#edf3e8] text-[#28654c]">
                          <PackageCheck className="size-5" aria-hidden="true" />
                        </span>
                        <DialogTitle className="text-xl font-bold">
                          Bạn đã nhận nông sản chưa?
                        </DialogTitle>
                        <DialogDescription>
                          Hãy kiểm tra nông sản trước khi xác nhận. Xác nhận sẽ
                          chuyển đơn sang Hoàn tất.
                        </DialogDescription>
                      </DialogHeader>
                      <label className="flex items-start gap-3 rounded-lg border border-[#d8e1d3] p-3">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 shrink-0 accent-[#28654c]"
                          checked={checked}
                          disabled={receipt.isPending}
                          onChange={(event) => setChecked(event.target.checked)}
                        />
                        Tôi đã nhận và kiểm tra nông sản.
                      </label>
                      {receipt.isError && (
                        <p role="alert" className="text-red-700">
                          {getApiErrorMessage(
                            receipt.error,
                            "Không xác nhận được. Vui lòng thử lại.",
                          )}
                        </p>
                      )}
                      <div className="space-y-2 border-y border-[#d8e1d3] py-3">
                        <p className="text-sm">
                          Bạn có câu hỏi hoặc gặp vấn đề với đơn này?
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 font-bold text-[#28654c] hover:underline"
                            disabled={receipt.isPending}
                            onClick={() => {
                              closeFocus.current = "conversation";
                              setShowConversation(true);
                              setReceiptOpen(false);
                            }}
                          >
                            <MessageCircle
                              className="size-4"
                              aria-hidden="true"
                            />
                            Hỏi nhà vườn
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 font-bold text-[#28654c] hover:underline"
                            disabled={receipt.isPending}
                            onClick={() => {
                              closeFocus.current = "claim";
                              claim.reset();
                              setShowClaim(true);
                              setReceiptOpen(false);
                            }}
                          >
                            <CircleAlert
                              className="size-4"
                              aria-hidden="true"
                            />
                            Báo vấn đề giao nhận
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <DialogClose
                          className="rounded-lg border border-[#d8e1d3] px-4 py-2 font-bold text-[#28654c]"
                          disabled={receipt.isPending}
                        >
                          Đóng
                        </DialogClose>
                        <button
                          type="button"
                          className="vn-btn disabled:opacity-50"
                          disabled={
                            !checked || receipt.isPending || receipt.isSuccess
                          }
                          onClick={() => receipt.mutate()}
                        >
                          {receipt.isPending
                            ? "Đang xác nhận…"
                            : "Xác nhận đã nhận"}
                        </button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </footer>
            )}
            {receipt.isSuccess && order.status !== "COMPLETED" && (
              <p className="mt-3 text-sm" role="status">
                Đã ghi nhận việc nhận hàng. Hệ thống đang cập nhật trạng thái
                đơn.
              </p>
            )}
          </article>
          <OrderConversation
            key={id}
            orderId={id}
            viewerId={customerId}
            open={showConversation}
            onOpenChange={setShowConversation}
            inputRef={conversationInput}
          />
          {canClaim && (
            <section className="mt-4 rounded-lg border border-[#d8e1d3] bg-white p-4">
              <button
                type="button"
                aria-expanded={showClaim}
                className="inline-flex items-center gap-2 font-bold text-[#28654c] hover:underline"
                onClick={() => {
                  claim.reset();
                  setShowClaim(!showClaim);
                }}
              >
                <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
                Báo vấn đề giao nhận
              </button>
              {showClaim && (
                <form
                  className="mt-3 space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (description.trim() && !claim.isPending) claim.mutate();
                  }}
                >
                  <label className="block text-sm font-bold">
                    <span>Mô tả vấn đề<RequiredMark /></span>
                    <textarea
                      ref={claimInput}
                      rows={3}
                      className="mt-1 block w-full rounded border border-[#d8e1d3] p-2 font-normal"
                      value={description}
                      required
                      maxLength={2000}
                      disabled={claim.isPending}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Ảnh nông sản hoặc bao bì (không bắt buộc)
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={claim.isPending}
                      className="mt-1 block max-w-full text-sm font-normal"
                      onChange={(event) => setClaimFile(event.target.files?.[0] ?? null)} />
                  </label>
                  <button
                    className="vn-btn disabled:opacity-50"
                    disabled={!description.trim() || claim.isPending}
                  >
                    {claim.isPending ? "Đang gửi…" : "Gửi yêu cầu hỗ trợ"}
                  </button>
                </form>
              )}
              <div className="mt-4 border-t border-[#d8e1d3] pt-3">
                <h2 className="font-bold">Theo dõi yêu cầu hỗ trợ</h2>
                {claims.isPending && <p role="status" className="mt-2 text-sm">Đang tải yêu cầu…</p>}
                {claims.isError && <p role="alert" className="mt-2 text-sm">Chưa tải được yêu cầu.{" "}
                  <button type="button" className="underline" onClick={() => void claims.refetch()}>Thử lại</button>
                </p>}
                {claims.isSuccess && !claims.data.length && <p className="mt-2 text-sm text-[#536a5d]">Bạn chưa gửi yêu cầu cho đơn này.</p>}
                <ul className="mt-2 space-y-2">
                  {claims.data?.map((ticket) => <li key={ticket.id} className="rounded-md border border-[#d8e1d3] bg-[#f7f9f4] p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>#{ticket.id.slice(0, 8).toUpperCase()}</strong>
                      <span className="rounded bg-[#e6efe2] px-2 py-0.5 font-semibold">{claimStatusLabels[ticket.status] ?? ticket.status}</span>
                      <span className="text-[#536a5d]">{formatDate(ticket.updatedAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words">{ticket.description}</p>
                    {ticket.hasPhoto && <p className="mt-1 text-[#536a5d]">Có ảnh đính kèm</p>}
                    {ticket.resolution && <p className="mt-2 whitespace-pre-wrap break-words"><strong>Phản hồi hỗ trợ</strong><br />{ticket.resolution}</p>}
                  </li>)}
                </ul>
              </div>
              {claim.data && (
                <p className="mt-3 text-sm" role="status">
                  Đã gửi yêu cầu hỗ trợ #
                  {claim.data.id.slice(0, 8).toUpperCase()}.
                </p>
              )}
              {claim.isError && (
                <p className="mt-3 text-sm text-red-700" role="alert">
                  {getApiErrorMessage(
                    claim.error,
                    "Không gửi được yêu cầu. Vui lòng thử lại.",
                  )}
                </p>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
