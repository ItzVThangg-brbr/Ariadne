import { cn } from "@/lib/utils";

export interface TrendPoint {
  t: number;
  value: number;
}

interface TrendChartProps {
  title: string;
  unit: string;
  decimals?: number;
  /** Điểm theo từng cảm biến (1 và 2). */
  series: { id: 1 | 2; points: TrendPoint[] }[];
  /** Mốc "bây giờ" (epoch ms). */
  now: number;
  windowMs: number;
  /** Ngưỡng an toàn, vẽ đường nét đứt nếu nằm trong khung. */
  range: { min: number; max: number };
  /** Nhãn mốc bên trái trục thời gian. */
  startLabel?: string;
  /** Hai điểm cách nhau quá ngần này thì ngắt nét (không nối qua lúc không có số liệu). */
  maxGapMs?: number;
}

/** Chia chuỗi điểm thành các đoạn liền nhau theo khoảng trống thời gian. */
function segments(points: TrendPoint[], maxGapMs: number): TrendPoint[][] {
  const out: TrendPoint[][] = [];
  for (const p of points) {
    const current = out[out.length - 1];
    if (current && p.t - current[current.length - 1].t <= maxGapMs) current.push(p);
    else out.push([p]);
  }
  return out;
}

const W = 600;
const H = 140;
const COLORS: Record<1 | 2, string> = { 1: "var(--chart-1)", 2: "var(--chart-3)" };

/** Biểu đồ đường mini tự vẽ bằng SVG (không dùng thư viện). */
export function TrendChart({ title, unit, decimals = 1, series, now, windowMs, range, startLabel = "60 phút trước", maxGapMs = Infinity }: TrendChartProps) {
  const start = now - windowMs;
  const visible = series.map((s) => ({ ...s, points: s.points.filter((p) => p.t >= start) }));
  const all = visible.flatMap((s) => s.points.map((p) => p.value));
  const hasData = all.length > 0;

  let min = hasData ? Math.min(...all) : range.min;
  let max = hasData ? Math.max(...all) : range.max;
  if (max - min < 2) {
    const mid = (max + min) / 2;
    min = mid - 1;
    max = mid + 1;
  }
  const pad = (max - min) * 0.15;
  min -= pad;
  max += pad;

  const x = (t: number) => ((t - start) / windowMs) * W;
  const y = (v: number) => H - ((v - min) / (max - min)) * H;
  const fmt = (v: number) => v.toFixed(decimals);

  const summary = visible
    .map((s) => {
      const last = s.points[s.points.length - 1];
      return last ? `cảm biến ${s.id}: ${fmt(last.value)} ${unit}` : `cảm biến ${s.id}: chưa có dữ liệu`;
    })
    .join("; ");

  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-3 text-xs text-muted-foreground">
          {visible.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: COLORS[s.id] }} aria-hidden />
              DHT11 #{s.id}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="flex gap-2">
        <div
          className="flex w-10 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground tabular-nums"
          aria-hidden
        >
          <span>{fmt(max)}</span>
          <span>{fmt(min)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`${title}, từ ${startLabel} đến bây giờ. ${summary}`}
            className="h-36 w-full rounded-md bg-white/40"
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {[range.min, range.max].map(
              (v) =>
                v > min &&
                v < max && (
                  <line
                    key={v}
                    x1={0}
                    x2={W}
                    y1={y(v)}
                    y2={y(v)}
                    stroke="var(--warning)"
                    strokeWidth={1}
                    strokeDasharray="5 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ),
            )}
            {visible.flatMap((s) =>
              segments(s.points, maxGapMs).map((seg) => {
                // Đoạn chỉ có một điểm: vẽ một vạch rất ngắn để vẫn nhìn thấy.
                const pts = seg.length > 1 ? seg : [seg[0], { t: seg[0].t + windowMs / 300, value: seg[0].value }];
                return (
                  <polyline
                    key={`${s.id}-${seg[0].t}`}
                    fill="none"
                    stroke={COLORS[s.id]}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    points={pts.map((p) => `${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")}
                  />
                );
              }),
            )}
          </svg>
          <div className={cn("mt-1 flex justify-between text-[11px] text-muted-foreground")} aria-hidden>
            <span>{startLabel}</span>
            <span>Bây giờ</span>
          </div>
        </div>
      </div>
      {!hasData && <p className="text-xs text-muted-foreground">Chưa có số liệu. Biểu đồ sẽ vẽ dần khi trang đang mở.</p>}
    </figure>
  );
}
