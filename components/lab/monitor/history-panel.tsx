"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, History, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrendChart } from "@/components/lab/monitor/trend-chart";
import { loadHistoryAction, recordReadingsAction } from "@/lib/actions/history";
import { downloadCsv } from "@/lib/csv";
import type { HistoryPoint, HistoryRange, SensorSample } from "@/lib/data/history";
import { cn } from "@/lib/utils";

// Khai báo lại ở client để không kéo mã server vào bundle (phải khớp HISTORY_RANGES trong lib/data/history.ts).
const RANGES: { value: HistoryRange; label: string; ms: number; bucketMs: number }[] = [
  { value: "1h", label: "1 giờ", ms: 3_600_000, bucketMs: 60_000 },
  { value: "24h", label: "24 giờ", ms: 86_400_000, bucketMs: 600_000 },
  { value: "7d", label: "7 ngày", ms: 7 * 86_400_000, bucketMs: 3_600_000 },
];

const SAVE_EVERY_MS = 60_000;

const timeFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

interface HistoryPanelProps {
  /** Số đo thật đang nhận được; mảng rỗng thì không lưu. */
  liveSamples: SensorSample[];
  tempRange: { min: number; max: number };
  humidityRange: { min: number; max: number };
}

/** Lưu số đo mỗi phút (khi trang đang mở) và xem lại, tải CSV. */
export function HistoryPanel({ liveSamples, tempRange, humidityRange }: HistoryPanelProps) {
  const [range, setRange] = useState<HistoryRange>("1h");
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const samplesRef = useRef<SensorSample[]>([]);
  const lastSavedRef = useRef(0);
  const requestRef = useRef(0);

  const load = useCallback(async (which: HistoryRange) => {
    const id = ++requestRef.current;
    const result = await loadHistoryAction(which).catch(() => ({ ok: false as const, error: "Mất kết nối máy chủ." }));
    if (requestRef.current !== id) return; // đã chọn khoảng khác trong lúc chờ
    if (result.ok) {
      setPoints(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
    setNow(Date.now());
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ, state chỉ đổi sau await
    void load(range);
  }, [range, load]);

  // Lưu số đo: kiểm tra mỗi 5 giây, ghi tối đa một lần mỗi phút.
  useEffect(() => {
    samplesRef.current = liveSamples;
  }, [liveSamples]);
  useEffect(() => {
    const timer = setInterval(() => {
      const samples = samplesRef.current;
      if (samples.length === 0 || Date.now() - lastSavedRef.current < SAVE_EVERY_MS) return;
      lastSavedRef.current = Date.now();
      void recordReadingsAction(samples)
        .then((r) => setSaveError(r.ok ? null : r.error))
        .catch(() => setSaveError("Mất kết nối máy chủ, chưa lưu được số đo."));
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = RANGES.find((r) => r.value === range) ?? RANGES[0];
  const series = (pick: (p: HistoryPoint) => number) =>
    ([1, 2] as const).map((id) => ({
      id,
      points: points.filter((p) => p.sensorId === id).map((p) => ({ t: p.t, value: pick(p) })),
    }));

  function exportCsv() {
    downloadCsv(`ariadne-nhiet-am-${range}.csv`, [
      ["Thời gian", "Thời gian (ISO)", "Cảm biến", "Nhiệt độ (°C)", "Độ ẩm (%)"],
      ...points.map((p) => [
        timeFormat.format(new Date(p.t)),
        new Date(p.t).toISOString(),
        `DHT11 #${p.sensorId}`,
        p.temperature,
        p.humidity,
      ]),
    ]);
  }

  return (
    <section className="glass space-y-4 p-4" aria-labelledby="history-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="history-title" className="flex items-center gap-2 text-base font-semibold">
          <History className="size-4 text-primary" aria-hidden />
          Lịch sử nhiệt độ, độ ẩm
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Khoảng thời gian" className="flex gap-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={range === r.value}
                onClick={() => {
                  setLoading(true);
                  setRange(r.value);
                }}
                className={cn(
                  "h-8 rounded-full border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  range === r.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/60 hover:bg-muted",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              void load(range);
            }}
          >
            {loading ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
            Làm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={points.length === 0}>
            <Download aria-hidden />
            Tải CSV
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          {error}
        </p>
      ) : points.length === 0 && !loading ? (
        <p className="text-sm text-muted-foreground">Chưa có số liệu đã lưu trong khoảng này.</p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <TrendChart
            title="Nhiệt độ"
            unit="°C"
            now={now}
            windowMs={current.ms}
            range={tempRange}
            startLabel={`${current.label} trước`}
            maxGapMs={current.bucketMs * 2.5}
            series={series((p) => p.temperature)}
          />
          <TrendChart
            title="Độ ẩm"
            unit="%"
            decimals={0}
            now={now}
            windowMs={current.ms}
            range={humidityRange}
            startLabel={`${current.label} trước`}
            maxGapMs={current.bucketMs * 2.5}
            series={series((p) => p.humidity)}
          />
        </div>
      )}

      {saveError && (
        <p role="alert" className="text-sm text-destructive">
          {saveError}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Số đo được lưu mỗi phút khi trang Giám sát đang mở. Đóng trang thì trong thời gian đó không ghi.
        {liveSamples.length === 0 && " Hiện chưa nhận được số đo thật nên chưa ghi."}
      </p>
    </section>
  );
}
