"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Bot, ChevronDown, ChevronUp, Loader2, RotateCcw, Send, User } from "lucide-react";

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

/** Khung chat hướng dẫn viên AI cho một hiện vật. Lịch sử chỉ giữ trong state, không lưu DB. */
export function SpecimenChat({ specimenId, specimenName }: { specimenId: string; specimenName: string }) {
  const [open, setOpen] = useState(true);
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

  // Tự cuộn xuống tin mới nhất.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, error, open]);

  const suggestions = [
    `${specimenName} được dùng để làm gì?`,
    "Hiện vật này có niên đại khoảng bao lâu?",
    "Hoa văn hoặc chất liệu có gì đặc biệt?",
  ];

  async function send(text: string, historySource: Msg[], appendUser: boolean) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setPending(true);
    if (appendUser) {
      setMessages((prev) => [...prev, { id: nextId.current++, role: "user", text: message }]);
    }
    const history = historySource.slice(-10).map((m) => ({ role: m.role, text: m.text }));
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specimenId, message, history }),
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
    // Lịch sử gửi đi là các tin trước tin đang hỏi.
    const before = messages;
    setInput("");
    void send(text, before, true);
  }

  function retry() {
    if (!error) return;
    // Tin của người dùng đã nằm trong danh sách; lịch sử gửi đi bỏ tin cuối đó.
    const last = messages[messages.length - 1];
    const before = last?.role === "user" ? messages.slice(0, -1) : messages;
    void send(error.retryText, before, false);
  }

  const limitReached = error?.limit === true || remaining === 0;

  return (
    <section aria-label={`Trò chuyện về ${specimenName}`} className="glass-strong rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Bot className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold">Hỏi hướng dẫn viên AI</h2>
            {remaining !== null && (
              <p className="text-xs text-muted-foreground">Còn {remaining} tin hôm nay</p>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "Thu gọn khung trò chuyện" : "Mở khung trò chuyện"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        </Button>
      </div>

      <div id={panelId} hidden={!open} className="mt-3 space-y-3">
        {mock && (
          <p className="rounded-lg bg-amber-100/70 px-3 py-1.5 text-xs text-amber-900">
            Chế độ thử: chưa kết nối Gemini
          </p>
        )}

        <div
          ref={listRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Cuộc trò chuyện"
          className="max-h-80 min-h-24 space-y-3 overflow-y-auto rounded-xl bg-white/40 p-3"
        >
          {messages.length === 0 && !pending && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Bạn muốn biết gì về hiện vật này? Thử một câu hỏi mẫu:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={pending || limitReached}
                    onClick={() => submit(s)}
                    className="rounded-full border border-primary/30 bg-white/60 px-3 py-1.5 text-left text-xs text-foreground transition-colors outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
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
                  m.role === "user" ? "bg-primary/90 text-primary-foreground" : "bg-white/80 text-foreground",
                )}
              >
                <span className="sr-only">{m.role === "user" ? "Bạn: " : "Hướng dẫn viên: "}</span>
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
          className="space-y-2"
        >
          <Label htmlFor={inputId} className="sr-only">
            Câu hỏi của bạn về hiện vật
          </Label>
          <div className="flex items-end gap-2">
            <Textarea
              id={inputId}
              value={input}
              maxLength={500}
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
              className="max-h-32 min-h-10 flex-1 resize-none bg-white/60"
            />
            <Button
              type="submit"
              size="icon-lg"
              aria-label="Gửi câu hỏi"
              disabled={pending || limitReached || !input.trim()}
            >
              <Send aria-hidden="true" />
            </Button>
          </div>
        </form>

        <p className="text-xs text-muted-foreground">AI có thể sai, hãy kiểm tra thông tin.</p>
      </div>
    </section>
  );
}
