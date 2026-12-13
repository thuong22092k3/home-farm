"use client";

import { RequiredMark } from "@/components/form-feedback";
import { MessageCircle } from "lucide-react";
import { useState, type Ref } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ENDPOINTS } from "@/lib/constants/endpoints.constant";
import { apiClient } from "@/data/api/apiClient";

type Message = { id: string; senderId: string; content: string; createdAt: string };

export function OrderConversation({ orderId, viewerId, open, onOpenChange, inputRef }: {
  orderId: string;
  viewerId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inputRef: Ref<HTMLTextAreaElement>;
}) {
  const [content, setContent] = useState("");
  const endpoint = `${ENDPOINTS.ORDERS.BASE}/${encodeURIComponent(orderId)}/conversation`;
  const conversation = useQuery({
    queryKey: ["order-conversation", viewerId, orderId],
    queryFn: () => apiClient.get<Message[]>(endpoint),
    enabled: open,
    refetchInterval: open ? 10_000 : false,
  });
  const send = useMutation({
    retry: false,
    mutationFn: () => apiClient.post(endpoint, { content: content.trim() }),
    onSuccess: () => {
      setContent("");
      return conversation.refetch();
    },
  });

  return (
    <section className="mt-4 rounded-lg border border-[#d8e1d3] bg-white p-4">
      <button type="button" aria-expanded={open} onClick={() => onOpenChange(!open)}
        className="inline-flex items-center gap-2 font-bold text-[#28654c] hover:underline"><MessageCircle className="size-5 shrink-0" aria-hidden="true" />Hỏi nhà vườn</button>
      {open && <div className="mt-4 space-y-3">
        {conversation.isPending && <p role="status">Đang tải tin nhắn…</p>}
        {conversation.isError && <p role="alert">Không tải được hội thoại. <button type="button" className="underline" onClick={() => conversation.refetch()}>Thử lại</button></p>}
        {conversation.isSuccess && !conversation.data.length && <p>Chưa có trao đổi về đơn này.</p>}
        <ul className="max-h-64 space-y-2 overflow-auto text-sm">
          {conversation.data?.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((message) =>
            <li key={message.id} className="rounded bg-[#edf3e8] p-3">
              <p className="font-bold">{message.senderId === viewerId ? "Bạn" : "Nhà vườn"}</p>
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            </li>)}
        </ul>
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (content.trim() && !send.isPending) send.mutate(); }}>
          <label className="block text-sm font-bold"><span>Tin nhắn<RequiredMark /></span>
            <textarea ref={inputRef} rows={3} value={content} onChange={(event) => setContent(event.target.value)}
              required maxLength={2000} disabled={send.isPending} className="mt-1 block w-full rounded border border-[#d8e1d3] p-2 font-normal" />
          </label>
          <button disabled={send.isPending} className="rounded-lg bg-[#153f30] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {send.isPending ? "Đang gửi…" : "Gửi tin nhắn"}
          </button>
          {send.isError && <p role="alert">Không gửi được tin nhắn. Vui lòng thử lại.</p>}
        </form>
      </div>}
    </section>
  );
}
