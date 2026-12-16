"use client";
import { RequiredMark } from "@/components/form-feedback";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronUp, Sprout, TriangleAlert } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFarmAPI } from "@/data/api/farm/farm.api";
import { sendGardenMessageAPI } from "@/data/api/message/message.api";
import { API_BASE_URL, apiClient } from "@/data/api/apiClient";
import { QUERY_KEYS } from "@/lib/constants/query-keys.constant";
import { useCreatePaymentIntentMutation } from "@/data/api/payment/payment.hooks";
import type { PaymentProvider } from "@/data/api/payment/payment.req";
import type { Order } from "@/data/api/order/order.res";
import { BackLink, Title } from "@/components/user-navigation/shared-ui";
import {
  useCreateOrderMutation,
  useOrderQuery,
} from "@/data/api/order/order.hooks";
import { usePlansQuery } from "@/data/api/plan/plan.hooks";
import { usePlotQuery } from "@/data/api/plot/plot.hooks";
import {
  formatVnd,
  getPlanPrice,
  getPlotImage,
} from "@/lib/helpers/customer-catalog.helper";
import { changeOrderPlanAPI } from "@/data/api/order/order.api";
import { useAuthStore } from "@/stores/auth-store";
import styles from "./checkout-screen.module.css";

export function CheckoutScreen() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const missingFieldFocus = useRef<HTMLElement | null>(null);
  const user = useAuthStore((state) => state.user);
  const customerId = typeof user?.userId === "string" ? user.userId : undefined;
  const [reservation, setReservation] = useState<Order>();
  const [sessionExpiry, setSessionExpiry] = useState<number>();
  const [provider, setProvider] = useState<PaymentProvider>("VNPAY");
  const [messageOpen, setMessageOpen] = useState(false);
  const [message, setMessage] = useState("");
  const loginHref = `/login?redirect=${encodeURIComponent(`/checkout?${searchParams.toString()}`)}`;
  const sendMessage = useMutation({
    retry: false,
    mutationFn: async ({
      farmId,
      senderId,
      content,
    }: {
      farmId: string;
      senderId: string;
      content: string;
    }) => {
      const farm = await getFarmAPI(farmId);
      if (!farm.farmerId)
        throw new Error("Chưa xác định được chủ vườn của lô này.");
      return sendGardenMessageAPI({
        senderId,
        recipientId: farm.farmerId,
        content,
      });
    },
    onSuccess: () => {
      setMessage("");
      setMessageOpen(false);
      toast.success("Đã gửi tin nhắn cho chủ vườn.");
    },
  });
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [secondsLeft, setSecondsLeft] = useState<number>();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [showCheckoutErrors, setShowCheckoutErrors] = useState(false);
  const orderId = searchParams.get("orderId") ?? reservation?.id ?? "";
  const orderQuery = useOrderQuery(orderId, customerId);
  const loadedOrder =
    orderQuery.data?.id === orderId
      ? orderQuery.data
      : reservation?.id === orderId
        ? reservation
        : undefined;
  const order =
    loadedOrder?.customerId === customerId ? loadedOrder : undefined;
  const plotId =
    order?.adoptionLotId ?? order?.plotId ?? searchParams.get("plotId") ?? "";
  const requestedTreeIds = [...new Set(searchParams.getAll("treeId"))];
  const groupIds =
    order?.adoptionKind === "TREE_GROUP"
      ? (order.adoptedTreeIds ?? [])
      : order
        ? []
        : requestedTreeIds;
  const [selectedPlan, setSelectedPlan] = useState<string>();
  const planId =
    selectedPlan ?? order?.planId ?? searchParams.get("planId") ?? "";
  const plotQuery = usePlotQuery(plotId);
  const plansQuery = usePlansQuery();
  const groupMap = useQuery({
    queryKey: ["checkout-tree-group", plotQuery.data?.farmId, plotId],
    enabled: groupIds.length > 0 && Boolean(plotQuery.data?.farmId),
    queryFn: () =>
      apiClient.get<{
        plots: {
          id: string;
          parentPlotId?: string;
          kind: "LOT" | "TREE";
          name: string;
          cropType?: string;
          season?: string;
          imageUrl?: string;
          price: number;
          available: boolean;
        }[];
      }>(`/api/v1/farms/${encodeURIComponent(plotQuery.data!.farmId)}/map`),
  });
  const groupTrees =
    groupMap.data?.plots.filter(
      (item) =>
        item.kind === "TREE" && item.parentPlotId && groupIds.includes(item.id),
    ) ?? [];
  const groupInvalid =
    !order &&
    groupIds.length > 0 &&
    (groupIds.length < 2 ||
      groupIds.length > 100 ||
      groupTrees.length !== groupIds.length ||
      !groupTrees.some((item) => item.parentPlotId === plotId) ||
      groupTrees.some((item) => !item.available));
  const changePlan = useMutation({
    mutationFn: (planId: string) => changeOrderPlanAPI(orderId, planId),
    onSuccess: async (updated) => {
      setReservation(updated);
      setSelectedPlan(updated.planId);
      await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ORDERS] });
    },
  });
  const createOrder = useCreateOrderMutation();
  const createPayment = useCreatePaymentIntentMutation();
  const plan = plansQuery.data?.data?.find((item) => item.id === planId);
  const expiry = sessionExpiry ?? order?.paymentExpiresAt;
  const pending = order?.status === "PENDING_PAYMENT";

  useEffect(() => {
    const result = searchParams.get("vnpay");
    if (!result) return;
    if (result === "success") {
      toast.success("VNPay đã xác nhận thanh toán thành công.");
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ORDERS] });
    } else if (result === "failed") {
      toast.error("Giao dịch VNPay chưa thành công. Bạn có thể thử lại.");
    } else {
      toast.error("Không xác minh được kết quả trả về từ VNPay.");
    }
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("vnpay");
    window.history.replaceState(null, "", cleanUrl);
  }, [queryClient, searchParams]);

  useEffect(() => {
    if (!orderId || !customerId) return;
    const refreshOnRestore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ORDERS] });
      }
    };
    window.addEventListener("pageshow", refreshOnRestore);
    return () => window.removeEventListener("pageshow", refreshOnRestore);
  }, [orderId, customerId, queryClient]);

  useEffect(() => {
    if (!pending || expiry === undefined) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((expiry - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ORDERS] });
        void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PLOTS] });
      }
    };
    const timer = window.setInterval(tick, 1000);
    tick();
    return () => window.clearInterval(timer);
  }, [expiry, pending, queryClient]);

  const recipientFields = [
    {
      id: "recipient-name",
      label: "Họ và tên",
      value: name,
      savedValue: order?.recipientName,
      setValue: setName,
      type: "text",
      autoComplete: "name",
    },
    {
      id: "recipient-phone",
      label: "Số điện thoại",
      value: phone,
      savedValue: order?.recipientPhone,
      setValue: setPhone,
      type: "tel",
      autoComplete: "tel",
    },
    {
      id: "recipient-address",
      label: "Địa chỉ nhận nông sản",
      value: address,
      savedValue: order?.shippingAddress,
      setValue: setAddress,
      type: "text",
      autoComplete: "street-address",
    },
  ];

  const submit = async () => {
    if (
      changePlan.isPending ||
      submitting.current ||
      !customerId ||
      (orderId && !order)
    )
      return;
    // eslint-disable-next-line react-hooks/purity
    if (order && (!pending || !expiry || expiry <= Date.now())) return;
    if (!order) {
      const firstMissingField = recipientFields.find(
        ({ value }) => !value.trim(),
      );
      if (!plan || firstMissingField) {
        setShowCheckoutErrors(true);
        const field = !plan
          ? (document.querySelector<HTMLInputElement>(
              '#adoption-plans input[name="adoption-plan"]',
            ) ?? document.getElementById("adoption-plans"))
          : firstMissingField
            ? document.getElementById(firstMissingField.id)
            : null;
        if (isMobile && !plan && !summaryOpen) {
          setSummaryOpen(true);
        } else if (isMobile && summaryOpen && plan) {
          missingFieldFocus.current = field;
          setSummaryOpen(false);
        } else {
          field?.focus();
        }
        return;
      }
      if (!plotId || groupInvalid) return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const heldOrder =
        order ??
        (await createOrder.mutateAsync({
          customerId,
          plotId,
          planId,
          ...(groupIds.length ? { treeIds: groupIds } : {}),
          fulfillmentMethod: "HOME_DELIVERY",
          recipientName: name.trim(),
          recipientPhone: phone.trim(),
          shippingAddress: address.trim(),
        }));
      setReservation(heldOrder);
      const returnPage = new URL(window.location.href);
      returnPage.searchParams.set("orderId", heldOrder.id);
      window.history.replaceState(null, "", returnPage);
      const intent = await createPayment.mutateAsync({
        orderId: heldOrder.id,
        provider,
      });
      setSessionExpiry(intent.expiresAt);
      const origin = new URL(API_BASE_URL).origin;
      const sandbox = new URL(intent.checkoutUrl, origin);
      const isLocalSandbox =
        intent.mode === "SANDBOX" &&
        sandbox.origin === origin &&
        sandbox.pathname.startsWith("/api/v1/payments/sandbox/");
      const isMomoSandbox =
        provider === "MOMO" &&
        intent.provider === "MOMO" &&
        intent.mode === "MOMO_SANDBOX" &&
        sandbox.origin === "https://test-payment.momo.vn";
      const isVnpaySandbox =
        provider === "VNPAY" &&
        intent.provider === "VNPAY" &&
        intent.mode === "VNPAY_SANDBOX" &&
        sandbox.origin === "https://sandbox.vnpaytest.vn" &&
        sandbox.pathname === "/paymentv2/vpcpay.html";
      if (!isLocalSandbox && !isMomoSandbox && !isVnpaySandbox) {
        toast.error("Phiên thanh toán không đúng địa chỉ sandbox.");
        return;
      }
      window.location.assign(sandbox.href);
    } catch {
      // TanStack Query reports the error. The order ID remains available for retry.
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (
    orderId &&
    (!customerId ||
      orderQuery.isError ||
      !order ||
      !pending ||
      secondsLeft === 0)
  ) {
    const paid = order?.status === "PAID" || order?.paymentStatus === "PAID";
    if (customerId && paid && order) {
      const orderCode = order.id.slice(0, 8).toUpperCase();
      const paymentMethod =
        order.paymentMethod === "VNPAY"
          ? "VNPay"
          : order.paymentMethod === "MOMO"
            ? "MoMo"
            : "Thanh toán trực tuyến";
      return (
        <section className={styles.successPage} aria-labelledby="payment-success-title">
          <div className={styles.successGlow} aria-hidden="true" />
          <div className={styles.successReceipt}>
            <div className={styles.successMark} aria-hidden="true">
              <span><Check strokeWidth={3} /></span>
            </div>

            <p className={styles.successEyebrow}>Thanh toán hoàn tất</p>
            <h1 id="payment-success-title">Đơn nhận nuôi đã được xác nhận</h1>
            <p className={styles.successLead}>
              Cảm ơn bạn đã đồng hành cùng Home Farm. Nhà vườn sẽ tiếp nhận đơn
              và cập nhật hành trình chăm sóc cây trong Vườn của tôi.
            </p>

            <dl className={styles.successMeta}>
              <div>
                <dt>Mã đơn hàng</dt>
                <dd>#{orderCode}</dd>
              </div>
              <div>
                <dt>Phương thức</dt>
                <dd>{paymentMethod}</dd>
              </div>
              <div>
                <dt>Trạng thái</dt>
                <dd className={styles.paidStatus}>Đã thanh toán</dd>
              </div>
            </dl>

            <div className={styles.successActions}>
              <Link className={styles.primarySuccessAction} href={`/orders/${encodeURIComponent(order.id)}`}>
                Xem chi tiết đơn hàng
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link className={styles.secondarySuccessAction} href="/plans">
                <Sprout aria-hidden="true" />
                Về Vườn của tôi
              </Link>
            </div>

            <p className={styles.successNote}>
              Bạn có thể đóng trang này — giao dịch đã được ghi nhận an toàn.
            </p>
          </div>
        </section>
      );
    }
    return (
      <section className="vn-narrow">
        <h1 className="text-xl font-bold">
          {!customerId
            ? "Đăng nhập để xem đơn"
            : paid
              ? "Đã thanh toán"
              : orderQuery.isPending && !orderQuery.isError
                ? "Đang kiểm tra đơn hàng…"
                : secondsLeft === 0 || order?.status === "EXPIRED"
                  ? "Đơn giữ chỗ đã hết hạn"
                  : order
                    ? "Đơn không còn chờ thanh toán"
                    : "Không thể tải đơn hàng"}
        </h1>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="vn-btn"
            href={!customerId ? loginHref : paid ? "/orders" : "/explore"}
          >
            {!customerId
              ? "Đăng nhập"
              : paid
                ? "Xem đơn hàng"
                : "Quay lại chọn lô"}
          </Link>
          {customerId && orderQuery.isError && (
            <button type="button" onClick={() => void orderQuery.refetch()}>
              Tải lại
            </button>
          )}
        </div>
      </section>
    );
  }
  if (!plotId)
    return (
      <section className="vn-narrow">
        <BackLink href="/explore">Chọn cây và gói mùa vụ</BackLink>
      </section>
    );
  if (
    plotQuery.isPending ||
    plansQuery.isPending ||
    (!order && groupMap.isPending && groupMap.fetchStatus === "fetching")
  )
    return (
      <div className="vn-checkout min-h-[60vh] animate-pulse bg-[#e8eadf]" />
    );
  if (!plotQuery.data || plansQuery.isError)
    return (
      <section className="vn-narrow">
        <Title
          eyebrow="THIẾU THÔNG TIN"
          title="Không tìm thấy cây hoặc gói mùa vụ"
        />
      </section>
    );
  if (groupInvalid)
    return (
      <section className="vn-narrow">
        <BackLink
          href={`/explore/${encodeURIComponent(plotQuery.data.farmId)}`}
        >
          Quay lại chọn cây
        </BackLink>
        <p role="alert">
          Nhóm cây không còn đủ chỗ hoặc không tải được. Vui lòng kiểm tra lại
          sơ đồ.
        </p>
        {groupMap.isError && (
          <button onClick={() => void groupMap.refetch()} className="underline">
            Thử lại
          </button>
        )}
      </section>
    );
  const lotCount =
    order?.adoptionLotIds?.length ??
    new Set(groupTrees.map((item) => item.parentPlotId)).size;
  const groupPrice =
    order?.adoptionBasePrice ??
    groupTrees.reduce((sum, item) => sum + item.price, 0);
  const priceForPlan = (option: NonNullable<typeof plan>) =>
    groupIds.length
      ? Math.round(groupPrice * option.priceMultiplier)
      : getPlanPrice(plotQuery.data, option);
  const planInvalid = !order && showCheckoutErrors && !plan;
  const recipientInvalid =
    !order &&
    showCheckoutErrors &&
    recipientFields.some(({ value }) => !value.trim());
  const total = order?.total ?? (plan ? priceForPlan(plan) : 0);
  const seasonGroups = groupIds.length
    ? [...new Set(groupTrees.map((tree) => tree.parentPlotId ?? plotId))].map(
        (lotId) => {
          const lot = groupMap.data?.plots.find((item) => item.id === lotId);
          const trees = groupTrees.filter(
            (tree) => tree.parentPlotId === lotId,
          );
          return {
            id: lotId,
            name: lot?.name || lot?.cropType || "Lô trồng",
            cropType: lot?.cropType ?? trees[0]?.cropType,
            season: lot?.season ?? trees[0]?.season,
            image: getPlotImage(lot?.imageUrl ? lot : trees[0]),
            trees,
          };
        },
      )
    : [
        {
          id: plotId,
          name: plotQuery.data.name || plotQuery.data.cropType,
          cropType: plotQuery.data.cropType,
          season: plotQuery.data.season,
          image: getPlotImage(plotQuery.data),
          trees: [],
        },
      ];
  const seasonDetails = (
    <div className="my-6 space-y-3" aria-labelledby="checkout-season-heading">
      <h3 id="checkout-season-heading">Thông tin mùa vụ</h3>
      {groupIds.length > 0 && (
        <p className="text-sm text-[#536a5d]">
          {groupIds.length} cây đã chọn{lotCount > 1 ? ` ở ${lotCount} lô` : ""}
        </p>
      )}
      {groupIds.length > 0 && groupMap.isPending && (
        <p role="status" className="text-sm">
          Đang tải thông tin các lô…
        </p>
      )}
      {groupIds.length > 0 && groupMap.isError && (
        <p className="text-sm">
          Chưa tải được thông tin các lô.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void groupMap.refetch()}
          >
            Thử lại
          </button>
        </p>
      )}
      <div className="rounded-md border border-[#d8dfd0] bg-[#f7f9f4] p-3 text-sm text-[#456152]">
        <strong className="block text-[#153f30]">Hình thức nông sản khi nhận</strong>
        Kích thước, màu vỏ và vết rám tự nhiên có thể khác nhau giữa các quả và thay đổi theo mùa. Ảnh cây hoặc lô giúp bạn xem tình trạng vườn trước khi đặt.
      </div>
      <ul className="space-y-3">
        {seasonGroups.map((item) => (
          <li
            key={item.id}
            className="flex gap-4 rounded-lg border border-[#d8dfd0] bg-white p-3 sm:p-4"
          >
            <div className="relative size-20 shrink-0 overflow-hidden rounded-md bg-[#e7eddf] sm:size-24">
              <Image
                src={item.image}
                alt=""
                fill
                unoptimized
                sizes="(max-width: 640px) 80px, 96px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <h4 className="break-words font-semibold">{item.name}</h4>
              {item.cropType && item.cropType !== item.name && (
                <p className="text-sm text-[#536a5d]">{item.cropType}</p>
              )}
              <p className="text-xs text-[#536a5d]">{/^https?:\/\//i.test(item.image) ? "Ảnh từ hồ sơ vườn" : "Ảnh minh họa"}</p>
              {item.season && (
                <p className="text-sm text-[#536a5d]">Mùa vụ {item.season}</p>
              )}
              {item.trees.length > 0 && (
                <p className="break-words text-sm">
                  <strong>{item.trees.length} cây:</strong>{" "}
                  {item.trees.map((tree) => tree.name).join(", ")}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
  const planPicker = (
    <fieldset
      id="adoption-plans"
      tabIndex={-1}
      className="my-5 min-w-0 scroll-mt-28 space-y-2"
      aria-invalid={planInvalid}
      aria-describedby={planInvalid ? "adoption-plan-error" : undefined}
      disabled={busy || changePlan.isPending || (!!order && !pending)}
    >
      <legend className="mb-2 font-bold">Chọn gói nhận nuôi</legend>
      {planInvalid && (
        <p
          id="adoption-plan-error"
          role="alert"
          className="text-sm font-semibold text-red-700"
        >
          Vui lòng chọn gói nhận nuôi.
        </p>
      )}
      {plansQuery.data?.data?.map((option) => (
        <label
          key={option.id}
          className={`flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2.5 has-[:checked]:border-[#286c4e]`}
          style={
            planInvalid
              ? { borderColor: "#dc2626", backgroundColor: "#fffafa" }
              : undefined
          }
        >
          <input
            type="radio"
            name="adoption-plan"
            aria-invalid={planInvalid}
            aria-describedby={planInvalid ? "adoption-plan-error" : undefined}
            checked={planId === option.id}
            onChange={() => {
              if (order) changePlan.mutate(option.id);
              else setSelectedPlan(option.id);
            }}
          />
          <span className="min-w-0 flex-1 text-sm">
            <strong>{option.name}</strong>
            <small className="block">{option.durationMonths} tháng</small>
          </span>
          <strong className="shrink-0 text-sm">
            {formatVnd(priceForPlan(option))}
          </strong>
        </label>
      ))}
      {changePlan.isError && (
        <p role="alert" className="text-sm text-red-700">
          Không đổi được gói. Gói chỉ đổi được khi đơn đang chờ và chưa có giao
          dịch MoMo đang xử lý.
        </p>
      )}
    </fieldset>
  );
  const priceRows = (
    <>
      <p>
        Gói nhận nuôi <b>{plan ? formatVnd(total) : "Chưa chọn"}</b>
      </p>
      <p>
        Phí nền tảng <b>Miễn phí</b>
      </p>
    </>
  );
  const hasSubtotal = Boolean(order || plan);
  const totalLabel = hasSubtotal ? formatVnd(total) : "Chưa chọn gói";
  const paymentReview = (
    <div className="mt-4 space-y-3 rounded-lg border border-[#dbe4d5] bg-[#f7f9f3] p-3 text-sm">
      <h4 className="font-bold">Trước khi thanh toán</h4>
      {plan && (
        <div>
          <div className="font-semibold">{plan.name} · {plan.durationMonths} tháng</div>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[#536a5d]">
            <li>Theo dõi nhật ký chăm sóc cây đã chọn và nhận nông sản theo đơn.</li>
            {typeof plan.minimumYieldKg === "number" && plan.minimumYieldKg > 0 && (
              <li>Sản lượng tối thiểu ghi trong gói: {plan.minimumYieldKg.toLocaleString("vi-VN")} kg.</li>
            )}
            {plan.includesCertificate && <li>Kèm chứng nhận của gói.</li>}
            {plan.includesFarmVisit && <li>Kèm quyền tham quan vườn.</li>}
          </ul>
        </div>
      )}
      <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-950">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700" />
        <div className="min-w-0">
          <div className="font-semibold">Giữ chỗ và hủy đơn</div>
          <div className="mt-1 text-amber-900">
            Đơn chưa thanh toán tự hết hạn sau <strong>15 phút</strong> kể từ lúc đặt.
            Nếu cần hủy sau khi đã thanh toán, hãy liên hệ hỗ trợ để kiểm tra đơn và điều kiện hoàn tiền.
          </div>
        </div>
      </div>
    </div>
  );
  const totalRow = (
    <p className="total">
      Tổng trả trước <b>{totalLabel}</b>
    </p>
  );
  const actions = (
    <>
      {(planInvalid || recipientInvalid) && (
        <p
          role="alert"
          className="my-2 rounded-md bg-[#fef2f2] px-3 py-2 text-sm font-semibold"
          style={{ color: "#b91c1c" }}
        >
          {planInvalid && recipientInvalid
            ? "Chọn gói nhận nuôi và điền thông tin người nhận."
            : planInvalid
              ? "Chọn gói nhận nuôi để tiếp tục."
              : "Điền các ô thông tin người nhận còn thiếu."}
        </p>
      )}
      {customerId ? (
        <button
          type="button"
          className="vn-btn w-full"
          disabled={busy || changePlan.isPending || Boolean(order && !expiry)}
          onClick={submit}
        >
          {busy
            ? "Đang xử lý…"
            : order
              ? "Tiếp tục thanh toán demo"
              : "Đặt đơn và thanh toán demo"}
        </button>
      ) : (
        <Link className="vn-btn w-full" href={loginHref}>
          Đăng nhập để đặt đơn
        </Link>
      )}
      {order && (
        <small>
          Chờ thanh toán
          {secondsLeft !== undefined &&
            ` · Còn ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`}
        </small>
      )}
      {customerId ? (
        <button
          type="button"
          className="vn-btn light"
          aria-expanded={messageOpen && (!isMobile || summaryOpen)}
          disabled={sendMessage.isPending}
          onClick={() => {
            if (isMobile && !summaryOpen) {
              setMessageOpen(true);
              setSummaryOpen(true);
              return;
            }
            setMessageOpen(!messageOpen);
          }}
        >
          Nhắn chủ vườn
        </button>
      ) : (
        <Link className="vn-btn light" href={loginHref}>
          Đăng nhập để nhắn chủ vườn
        </Link>
      )}
    </>
  );
  const messageForm = customerId && messageOpen && (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!message.trim() || !plotQuery.data || sendMessage.isPending) return;
        sendMessage.mutate({
          farmId: plotQuery.data.farmId,
          senderId: customerId,
          content: message.trim(),
        });
      }}
    >
      <label className="block">
        <span>Nội dung tin nhắn<RequiredMark /></span>
        <textarea
          className="mt-1 w-full rounded-md border p-2"
          value={message}
          required
          maxLength={1000}
          onChange={(event) => setMessage(event.target.value)}
          disabled={sendMessage.isPending}
        />
      </label>
      <button
        type="submit"
        className="vn-btn"
        disabled={!message.trim() || sendMessage.isPending}
      >
        {sendMessage.isPending ? "Đang gửi…" : "Gửi tin nhắn"}
      </button>
    </form>
  );
  return (
    <div className={`vn-checkout ${styles.checkout}`}>
      <header className={styles.heading}>
        <BackLink href={`/trees/${encodeURIComponent(plotId)}`}>
          Quay lại cây hoặc lô
        </BackLink>
        <Title
          eyebrow="BƯỚC CUỐI CÙNG"
          title="Đặt cây theo mùa vụ"
          sub={
            groupIds.length
              ? "Hoàn tất để nhận nuôi những cây bạn đã chọn."
              : `Hoàn tất để ${plotQuery.data.cropType} chính thức thuộc về mùa vườn của bạn.`
          }
        />
      </header>
      <section className={styles.details}>
        {seasonDetails}
        <h3>Thông tin người nhận</h3>
        <div className={`vn-form ${styles.recipient}`}>
          {recipientFields.map(
            ({
              id,
              label,
              value,
              savedValue,
              setValue,
              type,
              autoComplete,
            }) => {
              const invalid = !order && showCheckoutErrors && !value.trim();
              return (
                <label key={id} htmlFor={id}>
                  <span>{label}<RequiredMark /></span>
                  <input
                    id={id}
                    type={type}
                    autoComplete={autoComplete}
                    required
                    disabled={Boolean(order) || busy}
                    value={savedValue ?? value}
                    onChange={(event) => setValue(event.target.value)}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? `${id}-error` : undefined}
                    style={
                      invalid
                        ? { borderColor: "#dc2626", backgroundColor: "#fffafa" }
                        : undefined
                    }
                    className="scroll-mt-28"
                  />
                  {invalid && (
                    <span
                      id={`${id}-error`}
                      className="font-normal"
                      style={{ color: "#b91c1c" }}
                    >
                      Vui lòng nhập {label.toLocaleLowerCase("vi-VN")}.
                    </span>
                  )}
                </label>
              );
            },
          )}
        </div>
        <PaymentMethods
          provider={provider}
          onChange={setProvider}
          disabled={busy}
        />
      </section>
      {isMobile ? (
        <Sheet open={summaryOpen} onOpenChange={setSummaryOpen}>
          <div className={`vn-order-summary ${styles.mobileBar}`}>
            <SheetTrigger className={styles.summaryTrigger}>
              <span className="text-sm">Tổng trả trước</span>
              <span className={styles.summaryAmount}>
                <strong className="text-lg">{totalLabel}</strong>
                <span className="flex items-center gap-0.5 text-xs font-semibold">
                  Chọn gói / Tóm tắt{" "}
                  <ChevronUp aria-hidden="true" className="size-4" />
                </span>
              </span>
            </SheetTrigger>
            <SheetTrigger className="vn-btn w-full" disabled={busy || changePlan.isPending}>
              Xem lại trước khi thanh toán
            </SheetTrigger>
            {order && secondsLeft !== undefined && (
              <small>Còn {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")} để thanh toán</small>
            )}
          </div>
          <SheetContent
            side="bottom"
            className="max-h-[90dvh] gap-0 overflow-y-auto overscroll-contain rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)]"
            finalFocus={() => {
              const field = missingFieldFocus.current;
              missingFieldFocus.current = null;
              return field ?? true;
            }}
          >
            <SheetTitle className="px-6 pt-5 pr-12 font-semibold">
              Tóm tắt đơn hàng
            </SheetTitle>
            <div className={`vn-order-summary ${styles.sheetSummary}`}>
              {planPicker}
              {priceRows}
              {totalRow}
              {paymentReview}
              {actions}
              {messageForm}
            </div>
          </SheetContent>
        </Sheet>
      ) : (
        <aside className={`vn-order-summary ${styles.desktopSummary}`}>
          {planPicker}
          {priceRows}
          {totalRow}
          {paymentReview}
          {actions}
          {messageForm}
        </aside>
      )}
    </div>
  );
}

const paymentMethods = [
  { id: "vnpay", provider: "VNPAY", label: "VNPay" },
  // { id: "bank", provider: "MOBILE_BANKING", label: "Mobile Banking" },
  { id: "momo", provider: "MOMO", label: "MoMo" },
] as const;

function PaymentMethods({
  provider,
  onChange,
  disabled,
}: {
  provider: PaymentProvider;
  onChange: (provider: PaymentProvider) => void;
  disabled: boolean;
}) {
  return (
    <fieldset
      disabled={disabled}
      className="mt-6 space-y-2"
      aria-describedby="payment-availability"
    >
      <legend className="mb-2 font-bold">Phương thức thanh toán</legend>
      {paymentMethods.map(({ id, label, provider: value }) => (
        <label
          key={id}
          className="flex cursor-pointer items-center gap-4 rounded-lg border bg-white p-4 has-[:checked]:border-[#286c4e] has-[:checked]:bg-[#edf5e7]"
        >
          <Image
            src={`/payments/${id}.svg`}
            alt=""
            width={64}
            height={40}
            className="shrink-0"
          />
          <span className="min-w-0 flex-1">
            <strong className="block">{label}</strong>
          </span>
          <input
            type="radio"
            name="payment-method"
            value={value}
            checked={provider === value}
            onChange={() => onChange(value)}
            className="size-5 shrink-0 accent-[#286c4e]"
          />
        </label>
      ))}
      <p id="payment-availability" className="text-sm">
        Thanh toán mô phỏng. Quét QR hoặc tiếp tục trên thiết bị tại trang
        sandbox. Không cần thông tin thẻ, đăng nhập ngân hàng hay chuyển tiền.
      </p>
    </fieldset>
  );
}
