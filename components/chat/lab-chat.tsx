"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Bot, Loader2, RotateCcw, Send, Sparkles, User, X } from "lucide-react";

import { useLabChatSample } from "@/components/chat/lab-chat-bridge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Msg = { id: number; role: "user" | "model"; text: string };

interface ChatResponse {
  ok: boolean;
  reply?: string;
  remaining?: number;
  mock?: boolean;
  error?: string;
}

export type LabChatContext = "capture" | "vault" | "specimen" | "library";

const SUGGESTIONS: Record<LabChatContext, string[]> = {
  capture: [
    "Chụp ảnh hiện vật thế nào cho AI nhận diện tốt?",
    "Làm sao kiểm chứng gợi ý của AI?",
    "Nên mô tả hoa văn và tình trạng ra sao?",
  ],
  vault: [
    "Tóm tắt giúp tôi kho hiện tại.",
    "Hiện vật nào nên hoàn thiện trước khi đăng?",
    "Gợi ý cách phân loại hiện vật trong kho.",
  ],
  specimen: [
    "Hiện vật này còn thiếu thông tin gì?",
    "Gợi ý cách viết phần mô tả.",
    "Nhận định loại và niên đại từ dữ liệu hiện có.",
  ],
  library: [
    "Trong các ảnh này có gì đáng chú ý?",
    "So sánh các ảnh đã chọn giúp tôi.",
    "Ảnh nào cần chụp lại, chụp thế nào?",
  ],
};

const INTRO: Record<LabChatContext, string> = {
  capture: "Hỏi tôi về cách chụp mẫu, đọc gợi ý của AI và điền thông tin hiện vật.",
  vault: "Hỏi tôi về kho của bạn: tóm tắt, sắp xếp, hiện vật nào cần hoàn thiện.",
  specimen: "Hỏi tôi về hiện vật đang sửa: thông tin còn thiếu, cách mô tả, nhận định dè dặt.",
  library: "Chọn tối đa 4 ảnh trong thư viện rồi hỏi, tôi sẽ xem ảnh và phân tích cùng bạn.",
};

const LG_QUERY = "(min-width: 1024px)";
const subscribeLg = (cb: () => void) => {
  const mq = window.matchMedia(LG_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/**
 * Trợ lý AI cho nhà khảo cổ. Mặc định là nút tròn nổi ở góc dưới phải, bấm mở khung chat kính.
 * Với `dock`: từ màn hình rộng (lg) khung chat nằm cố định ở cột phải của trang (đặt trong lưới 2 cột),
 * màn nhỏ vẫn là nút nổi.
 * Ngữ cảnh (chụp mẫu / kho / một hiện vật) do server dựng từ dữ liệu của chính người dùng; nếu trang có
 * biểu mẫu đang điền (LabChatProvider) thì trợ lý còn đọc được nội dung đó. Lịch sử chỉ giữ trong state.
 */
export function LabChat({
  context,
  specimenId,
  captureIds,
  dock = false,
}: {
  context: LabChatContext;
  specimenId?: string;
  /** Chỉ dùng cho context "library": ảnh đang chọn. */
  captureIds?: string[];
  dock?: boolean;
}) {
  const needsImages = context === "library" && !captureIds?.length;
  const isWide = useSyncExternalStore(
    subscribeLg,
    () => window.matchMedia(LG_QUERY).matches,
    () => false,
  );
  const docked = dock && isWide;
  const sample = useLabChatSample();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ text: string; retryText: string; limit: boolean } | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [mock, setMock] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const inputId = useId();
  const panelId = useId();

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, error, open]);

  // Esc đóng khung.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string, historySource: Msg[], appendUser: boolean) {
    const message = text.trim();
    if (!message || pending) return;
    if (needsImages) {
      setError({ text: "Hãy chọn ít nhất một ảnh trong thư viện trước khi hỏi.", retryText: message, limit: false });
      return;
    }
    setError(null);
    setPending(true);
    if (appendUser) setMessages((prev) => [...prev, { id: nextId.current++, role: "user", text: message }]);
    const history = historySource.slice(-12).map((m) => ({ role: m.role, text: m.text }));
    try {
      const res = await fetch(context === "library" ? "/api/library-chat" : "/api/lab-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          context === "library"
            ? { captureIds, message, history }
            : { context, specimenId, message, history, sample: sample ?? undefined },
        ),
      });
      const data = (await res.json().catch(() => null)) as ChatResponse | null;
      if (!res.ok || !data?.ok || typeof data.reply !== "string") {
        setError({
          text: data?.error ?? "Không gửi được tin nhắn, vui lòng thử lại.",
          retryText: message,
          limit: res.status === 429,
        });
        return;
      }
      const reply = data.reply;
      setMessages((prev) => [...prev, { id: nextId.current++, role: "model", text: reply }]);
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (data.mock) setMock(true);
    } catch {
      setError({ text: "Mất kết nối mạng, vui lòng thử lại.", retryText: message, limit: false });
    } finally {
      setPending(false);
    }
  }

  function submit(text: string) {
    const before = messages;
    if (needsImages) {
      void send(text, before, false); // chỉ báo lỗi, giữ nguyên chữ đang gõ
      return;
    }
    setInput("");
    void send(text, before, true);
  }

  function retry() {
    if (!error) return;
    const last = messages[messages.length - 1];
    const before = last?.role === "user" ? messages.slice(0, -1) : messages;
    void send(error.retryText, before, false);
  }

  const limitReached = error?.limit === true || remaining === 0;

  return (
    <div
      className={cn(
        "fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6",
        // Cột phải của lưới 2 cột: cao bằng hàng biểu mẫu bên trái.
        dock && "lg:static lg:right-auto lg:bottom-auto lg:z-auto lg:block lg:self-stretch",
      )}
    >
      {/* Khung chat: luôn có trong DOM để chạy hiệu ứng đóng mở */}
      <section
        id={panelId}
        aria-label="Trợ lý khảo cổ"
        aria-hidden={!open && !docked}
        inert={!open && !docked}
        className={cn(
          "glass-strong flex max-h-[min(34rem,calc(100dvh-8rem))] w-[min(24rem,calc(100vw-2rem))] origin-bottom-right flex-col gap-3 rounded-[1.75rem] p-4 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          // Cao bằng cột (hàng biểu mẫu); biểu mẫu dài thì khung dừng ở chiều cao màn hình và bám theo khi cuộn.
          dock && "lg:sticky lg:top-24 lg:h-full lg:max-h-[calc(100dvh-8rem)] lg:min-h-[30rem] lg:w-full",
          open || docked ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-4 scale-90 opacity-0",
        )}
      >
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base leading-tight font-extrabold">Trợ lý khảo cổ</h2>
              <p className="text-xs text-muted-foreground">
                {context === "library" && captureIds?.length
                  ? `Đang xem ${captureIds.length} ảnh đã chọn`
                  : remaining !== null
                    ? `Còn ${remaining} tin hôm nay`
                    : "Gợi ý của AI, bạn quyết định"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Đóng trợ lý"
            className={cn(dock && "lg:hidden")}
            onClick={() => setOpen(false)}
          >
            <X aria-hidden="true" />
          </Button>
        </header>

        {mock && (
          <p className="rounded-lg bg-amber-100/70 px-3 py-1.5 text-xs text-amber-900">Chế độ thử: chưa kết nối Gemini</p>
        )}

        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Cuộc trò chuyện"
          className="min-h-32 flex-1 space-y-3 overflow-y-auto rounded-2xl bg-white/45 p-3"
        >
          {messages.length === 0 && !pending && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{INTRO[context]}</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS[context].map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={pending || limitReached}
                    onClick={() => submit(s)}
                    className="rounded-full border border-primary/30 bg-white/70 px-3 py-1.5 text-left text-xs transition-colors outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={cn("flex gap-2", m.role === "user" && "flex-row-reverse")}>
              <span
                className={cn(
                  "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                  m.role === "user" ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                )}
                aria-hidden="true"
              >
                {m.role === "user" ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
              </span>
              <p
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap",
                  m.role === "user" ? "bg-primary/90 text-primary-foreground" : "bg-white/85 text-foreground",
                )}
              >
                <span className="sr-only">{m.role === "user" ? "Bạn: " : "Trợ lý: "}</span>
                {m.text}
              </p>
            </div>
          ))}

          {pending && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Đang trả lời...
            </p>
          )}

          {error && (
            <div role="alert" className="space-y-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <p>{error.text}</p>
              {!error.limit && (
                <Button type="button" variant="outline" size="sm" onClick={retry} disabled={pending}>
                  <RotateCcw aria-hidden="true" />
                  Thử lại
                </Button>
              )}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!limitReached) submit(input);
          }}
          className="space-y-1.5"
        >
          <Label htmlFor={inputId} className="sr-only">
            Câu hỏi của bạn
          </Label>
          <div className="flex items-end gap-2">
            <Textarea
              id={inputId}
              value={input}
              maxLength={600}
              rows={2}
              disabled={limitReached}
              placeholder={limitReached ? "Bạn đã hết lượt hôm nay" : "Nhập câu hỏi... (Enter để gửi)"}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // Enter gửi, Shift+Enter xuống dòng (bỏ qua khi đang gõ tiếng Việt bằng bộ gõ).
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!limitReached) submit(input);
                }
              }}
              className="max-h-28 min-h-10 flex-1 resize-none bg-white/70"
            />
            <Button type="submit" size="icon-lg" aria-label="Gửi câu hỏi" disabled={pending || limitReached || !input.trim()}>
              <Send aria-hidden="true" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">AI có thể sai, hãy kiểm chứng trước khi dùng.</p>
        </form>
      </section>

      {/* Nút tròn mở/đóng */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Đóng trợ lý khảo cổ" : "Mở trợ lý khảo cổ"}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          dock && "lg:hidden",
          "glass-strong group flex size-14 items-center justify-center rounded-full text-primary transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-95 motion-reduce:transition-none",
        )}
      >
        <span className="relative size-6">
          <Sparkles
            className={cn("absolute inset-0 size-6 transition-all duration-500", open ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100")}
            aria-hidden="true"
          />
          <X
            className={cn("absolute inset-0 size-6 transition-all duration-500", open ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0")}
            aria-hidden="true"
          />
        </span>
      </button>
    </div>
  );
}
