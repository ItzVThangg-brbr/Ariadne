"use client";

import { BookOpen, ChevronRight, Compass, ExternalLink, Lightbulb, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { DetailContent, Research } from "@/lib/site-content";
import { cn } from "@/lib/utils";

/**
 * Thẻ kính hiện thông tin chung; bấm vào thì mở to ra một cửa sổ với thông tin chi tiết.
 * `face` là phần hiển thị ngoài thẻ, `children` là phần chi tiết trong cửa sổ.
 *
 * Về hiệu năng: cửa sổ và lớp phủ KHÔNG dùng backdrop-filter. Trang phía sau có rất nhiều ô kính mờ, nên làm mờ nền
 * cả trang ở mỗi khung hình khi cửa sổ đang chuyển động sẽ rất nặng (giật, lag). Thay vào đó lớp phủ là màu tối nhạt
 * và cửa sổ gần như đặc; chuyển động chỉ dùng transform và opacity (chạy trên GPU).
 */
export function ExpandCard({
  face,
  title,
  description,
  children,
  className,
  hint = "Xem chi tiết",
}: {
  face: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger
        render={<button type="button" />}
        className={cn(
          "glass glass-lift flex h-full w-full cursor-pointer flex-col gap-3 p-5 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          className,
        )}
      >
        {face}
        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-primary">
          {hint} <ChevronRight className="size-4" aria-hidden />
        </span>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-[#2b2118]/40 transition-opacity duration-500 ease-out",
            "data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-200",
            "motion-reduce:transition-none",
          )}
        />
        {/* Căn giữa bằng inset-0 + m-auto để không phải dùng transform (transform dành riêng cho chuyển động). */}
        <DialogPrimitive.Popup
          className={cn(
            "fixed inset-0 z-50 m-auto h-fit max-h-[calc(100dvh-8.5rem)] w-[min(42rem,calc(100%-2rem))] overflow-y-auto overscroll-contain rounded-[2rem] p-6 outline-none sm:p-8",
            "surface-pop border border-white/80 text-foreground shadow-[0_30px_80px_rgba(60,30,15,0.35)]",
            "space-y-5 will-change-[transform,opacity] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "data-[starting-style]:translate-y-6 data-[starting-style]:scale-[0.95] data-[starting-style]:opacity-0",
            "data-[ending-style]:translate-y-3 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-200 data-[ending-style]:ease-out",
            "motion-reduce:transition-none",
          )}
        >
          <DialogPrimitive.Close
            aria-label="Đóng"
            className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-white/80 text-muted-foreground transition-colors outline-none hover:bg-white hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>
          <div className="space-y-2 pr-10">
            <DialogPrimitive.Title className="font-heading text-2xl leading-tight font-bold sm:text-3xl">{title}</DialogPrimitive.Title>
            {description && <DialogPrimitive.Description className="text-base text-muted-foreground">{description}</DialogPrimitive.Description>}
          </div>
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Chữ có đánh dấu **từ khóa**: phần nằm giữa hai dấu sao được tô sáng để mắt bắt được ý chính. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="box-decoration-clone rounded-md bg-primary/12 px-1 font-bold text-primary">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

const CALLOUT = {
  example: { icon: Compass, box: "border-primary/25 bg-secondary/60", title: "text-primary" },
  solution: { icon: ShieldCheck, box: "border-success/30 bg-success/10", title: "text-success" },
  caution: { icon: TriangleAlert, box: "border-warning/40 bg-warning/10", title: "text-warning" },
} as const;

const KIND_LABEL: Record<NonNullable<Research["kind"]>, string> = {
  paper: "Bài báo khoa học",
  report: "Báo cáo kỹ thuật",
  charter: "Văn bản quốc tế",
  museum: "Bảo tàng",
  news: "Báo chí",
  web: "Nguồn tổng hợp",
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-extrabold tracking-wide text-primary uppercase">
      <span className="h-4 w-1 rounded-full bg-primary" aria-hidden />
      {children}
    </h3>
  );
}

/**
 * Nội dung chi tiết, đọc từ trên xuống: câu chốt, dữ kiện then chốt, mốc thời gian, các phần có tiêu đề,
 * hộp nhấn mạnh, rồi nguồn tham khảo. `paragraphs` dùng cho nội dung đơn giản (ví dụ thành viên).
 */
export function DetailBody({
  paragraphs,
  content,
  research,
}: {
  paragraphs?: string[];
  content?: DetailContent;
  research?: Research[];
}) {
  return (
    <div className="space-y-6">
      {content?.keyPoint && (
        <p className="flex gap-3 rounded-2xl border-l-4 border-primary bg-primary/8 px-4 py-3 text-base leading-relaxed font-semibold">
          <Lightbulb className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
          <span>
            <Rich text={content.keyPoint} />
          </span>
        </p>
      )}

      {paragraphs && paragraphs.length > 0 && (
        <div className="space-y-3 leading-relaxed text-foreground/90">
          {paragraphs.map((p) => (
            <p key={p}>
              <Rich text={p} />
            </p>
          ))}
        </div>
      )}

      {content?.facts && (
        <dl className="grid gap-3 sm:grid-cols-2">
          {content.facts.map((f) => (
            <div key={f.label} className="rounded-2xl bg-white/75 p-4 ring-1 ring-primary/10">
              <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{f.label}</dt>
              <dd className="mt-1 font-heading text-xl leading-tight font-extrabold text-primary">{f.value}</dd>
              {f.note && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.note}</p>}
            </div>
          ))}
        </dl>
      )}

      {content?.timeline && (
        <section className="space-y-3">
          <SectionTitle>Dòng thời gian</SectionTitle>
          <ol className="relative ml-2 space-y-4 border-l-2 border-primary/25 pl-5">
            {content.timeline.map((t) => (
              <li key={t.when} className="relative">
                <span className="absolute top-1.5 -left-[1.72rem] size-3 rounded-full border-2 border-white bg-primary" aria-hidden />
                <p className="font-heading text-lg leading-none font-extrabold text-primary">{t.when}</p>
                <p className="mt-1 leading-relaxed text-foreground/90">
                  <Rich text={t.text} />
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {content?.sections?.map((s) => (
        <section key={s.title} className="space-y-3">
          <SectionTitle>{s.title}</SectionTitle>
          {s.paragraphs?.map((p) => (
            <p key={p} className="leading-relaxed text-foreground/90">
              <Rich text={p} />
            </p>
          ))}
          {s.bullets && (
            <ul className="space-y-2">
              {s.bullets.map((b) => (
                <li key={b} className="flex gap-2.5 leading-relaxed text-foreground/90">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  <span>
                    <Rich text={b} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {content?.callouts?.map((c) => {
        const tone = CALLOUT[c.tone];
        const Icon = tone.icon;
        return (
          <aside key={c.title} className={cn("space-y-1.5 rounded-2xl border p-4", tone.box)}>
            <h4 className={cn("flex items-center gap-2 text-sm font-extrabold", tone.title)}>
              <Icon className="size-4" aria-hidden /> {c.title}
            </h4>
            <p className="leading-relaxed text-foreground/90">
              <Rich text={c.text} />
            </p>
          </aside>
        );
      })}

      {research && (
        <section className="space-y-3 rounded-2xl bg-white/70 p-4 ring-1 ring-primary/10">
          <h3 className="flex items-center gap-2 text-sm font-extrabold tracking-wide text-primary uppercase">
            <BookOpen className="size-4" aria-hidden /> Nghiên cứu liên quan
            {research.length > 0 && (
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-xs font-bold normal-case">{research.length}</span>
            )}
          </h3>
          {research.length > 0 ? (
            <ol className="space-y-3">
              {research.map((r, i) => (
                <li key={r.title} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 space-y-1 text-sm leading-relaxed">
                    {r.kind && (
                      <span className="inline-block rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-secondary-foreground">
                        {KIND_LABEL[r.kind]}
                      </span>
                    )}
                    <p className="font-semibold">
                      {r.url ? (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-start gap-1 text-primary underline-offset-4 hover:underline"
                        >
                          {r.title} <ExternalLink className="mt-1 size-3.5 shrink-0" aria-hidden />
                        </a>
                      ) : (
                        r.title
                      )}
                    </p>
                    <p className="text-muted-foreground">{r.source}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Đội đang bổ sung các nghiên cứu và tài liệu trích dẫn cho mục này.</p>
          )}
        </section>
      )}
    </div>
  );
}
