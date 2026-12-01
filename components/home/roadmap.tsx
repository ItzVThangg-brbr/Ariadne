"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, Hourglass } from "lucide-react";
import { SmartImage } from "@/components/smart-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { VERSIONS, type Metric, type RobotVersion } from "@/lib/site-content";
import { cn } from "@/lib/utils";

function MetricRow({ metric }: { metric: Metric }) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{metric.label}</span>
        {metric.value === null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
            <Hourglass className="size-3" aria-hidden /> Chờ số đo
          </span>
        ) : (
          <span className="font-semibold text-primary">{metric.value}</span>
        )}
      </div>
      {metric.percent !== undefined && (
        <div className="h-2 overflow-hidden rounded-full bg-secondary" role="presentation">
          <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${metric.percent}%` }} />
        </div>
      )}
    </li>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-primary">
        {items.map((it) => (
          <li key={it}>{it}</li>
        ))}
      </ul>
    </section>
  );
}

function VersionDetail({
  version,
  onSelect,
  headerRef,
}: {
  version: RobotVersion;
  onSelect: (id: RobotVersion["id"]) => void;
  headerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const index = VERSIONS.findIndex((v) => v.id === version.id);
  const prev = VERSIONS[index - 1];
  const next = VERSIONS[index + 1];
  const { detail } = version;

  return (
    <>
      {/* Tiêu điểm ban đầu đặt ở đây để hộp thoại mở ra ở đầu nội dung, không nhảy xuống nút cuối. */}
      <SheetHeader ref={headerRef} tabIndex={-1} className="pr-12 outline-none">
        <div className="flex items-center gap-2">
          <Badge>{version.label}</Badge>
          {version.current && <Badge variant="secondary">Hiện tại</Badge>}
        </div>
        <SheetTitle className="font-heading text-2xl">{version.title}</SheetTitle>
        <SheetDescription>{version.summary}</SheetDescription>
      </SheetHeader>

      <div className="space-y-6 px-4 pb-6">
        <SmartImage src={version.image} alt={`Robot ${version.label}`} className="aspect-video rounded-xl" />

        <section className="space-y-2">
          <h3 className="text-base font-semibold">Vấn đề gặp phải</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{detail.challenge}</p>
        </section>

        <DetailList title="Cải tiến" items={detail.changes} />
        <DetailList title="Kết cấu và phần cứng" items={detail.structure} />
        {detail.web && <DetailList title="Nền tảng web" items={detail.web} />}

        <section className="space-y-3">
          <h3 className="text-base font-semibold">Kết quả</h3>
          <ul className="space-y-3">
            {detail.results.map((m) => (
              <MetricRow key={m.label} metric={m} />
            ))}
          </ul>
          {detail.resultsNote && <p className="rounded-xl bg-secondary/70 p-3 text-xs leading-relaxed">{detail.resultsNote}</p>}
        </section>

        <p className="font-heading border-l-2 border-primary pl-3 text-base text-balance">{detail.takeaway}</p>

        <div className="flex justify-between gap-2 border-t pt-4">
          {prev ? (
            <Button variant="outline" onClick={() => onSelect(prev.id)}>
              <ArrowLeft /> {prev.label}
            </Button>
          ) : (
            <span />
          )}
          {next && (
            <Button variant="outline" onClick={() => onSelect(next.id)}>
              {next.label} <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

export function Roadmap() {
  const [activeId, setActiveId] = useState<RobotVersion["id"] | null>(null);
  const active = VERSIONS.find((v) => v.id === activeId);
  const headerRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <ol
        className={cn(
          "relative grid gap-5 md:grid-cols-4 md:gap-4",
          // đường nối dọc (điện thoại) và ngang (máy tính)
          "before:absolute before:top-5 before:bottom-5 before:left-[21px] before:w-0.5 before:rounded-full before:bg-primary/30 md:before:inset-x-6 md:before:top-[21px] md:before:bottom-auto md:before:h-0.5 md:before:w-auto",
        )}
      >
        {VERSIONS.map((v) => (
          <li key={v.id} className="relative pl-14 md:pl-0">
            <span
              className={cn(
                "absolute top-0 left-0 z-10 flex size-11 items-center justify-center rounded-full border-2 border-white bg-white text-sm font-bold text-primary shadow-md md:static md:mb-4",
                v.current && "bg-primary text-primary-foreground ring-4 ring-primary/25",
              )}
              aria-hidden
            >
              {v.label}
            </span>
            <button
              type="button"
              onClick={() => setActiveId(v.id)}
              aria-haspopup="dialog"
              className={cn(
                "glass glass-lift flex h-full w-full cursor-pointer flex-col gap-3 p-5 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                v.current && "ring-2 ring-primary/40",
              )}
            >
              <span className="flex items-center gap-2">
                <span className="text-xs font-semibold text-primary">Phiên bản {v.label.slice(1)}</span>
                {v.current && <Badge className="h-5">Hiện tại</Badge>}
              </span>
              <span className="font-heading text-lg leading-snug font-semibold">{v.title}</span>
              <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground marker:text-primary">
                {v.improvements.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
              {/* Chỉ số nổi bật của phiên bản (kết quả đầu tiên trong phần chi tiết). */}
              <span className="mt-auto flex items-end justify-between gap-3 border-t border-primary/15 pt-3">
                <span className="flex flex-col">
                  <span className="font-heading text-2xl leading-none font-bold text-primary">
                    {v.headline?.value ?? v.detail.results[0].value ?? "Chờ đo"}
                  </span>
                  <span className="mt-1 text-xs text-muted-foreground">{v.headline?.label ?? v.detail.results[0].label}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                  Chi tiết <ChevronRight className="size-4" aria-hidden />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <Sheet open={Boolean(active)} onOpenChange={(open) => !open && setActiveId(null)}>
        <SheetContent
          side="right"
          initialFocus={headerRef}
          className="glass-strong overflow-y-auto overscroll-contain rounded-none data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
        >
          {active && <VersionDetail version={active} onSelect={setActiveId} headerRef={headerRef} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
