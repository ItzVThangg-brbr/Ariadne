import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SensorCardProps {
  id: number;
  temperature: number | null;
  humidity: number | null;
  /** Số giây kể từ lần cập nhật cuối; null nếu chưa nhận được dữ liệu. */
  ageSeconds: number | null;
  /** false khi quá ngưỡng mất kết nối. */
  connected: boolean;
  /** Ngưỡng an toàn, dùng để tô màu thanh đo. */
  tempRange: { min: number; max: number };
  humidityRange: { min: number; max: number };
  /** Hiện nhãn "Dữ liệu giả lập". */
  simulated?: boolean;
}

function Meter({
  label,
  value,
  scale,
  range,
  unit,
  dim,
}: {
  label: string;
  value: number | null;
  scale: { min: number; max: number };
  range: { min: number; max: number };
  unit: string;
  dim: boolean;
}) {
  const span = scale.max - scale.min;
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - scale.min) / span) * 100));
  const out = value !== null && (value < range.min || value > range.max);
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("font-heading text-3xl font-bold tabular-nums", dim && "text-muted-foreground")}>
        {value === null ? "--" : unit === "%" ? Math.round(value) : value.toFixed(1)}
        <span className="ml-1 text-lg font-medium">{unit === "%" ? "%" : "°C"}</span>
      </p>
      <div
        className="relative h-2 overflow-hidden rounded-full bg-border"
        role="meter"
        aria-label={label}
        aria-valuemin={scale.min}
        aria-valuemax={scale.max}
        aria-valuenow={value ?? undefined}
      >
        {/* vùng an toàn */}
        <div
          className="absolute inset-y-0 bg-success/25"
          style={{ left: `${pct(range.min)}%`, width: `${pct(range.max) - pct(range.min)}%` }}
        />
        {value !== null && (
          <div
            className={cn(
              "relative h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none",
              out ? "bg-warning" : "bg-primary",
              dim && "opacity-40",
            )}
            style={{ width: `${pct(value)}%` }}
          />
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Ngưỡng an toàn {range.min}–{range.max}
        {unit === "%" ? "%" : " °C"}
      </p>
    </div>
  );
}

export function SensorCard({
  id,
  temperature,
  humidity,
  ageSeconds,
  connected,
  tempRange,
  humidityRange,
  simulated,
}: SensorCardProps) {
  const waiting = ageSeconds === null;
  return (
    <div className="glass space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">DHT11 #{id}</h3>
        <div className="flex items-center gap-1.5">
          {simulated && (
            <Badge variant="secondary" className="bg-warning/15 text-warning">
              Dữ liệu giả lập
            </Badge>
          )}
          <Badge
            variant="outline"
            className={cn(
              "bg-transparent",
              waiting
                ? "border-border text-muted-foreground"
                : connected
                  ? "border-success text-success"
                  : "border-destructive text-destructive",
            )}
          >
            {waiting ? "Đang chờ" : connected ? "Kết nối" : "Mất kết nối"}
          </Badge>
        </div>
      </div>
      <Meter
        label="Nhiệt độ"
        value={temperature}
        scale={{ min: 0, max: 50 }}
        range={tempRange}
        unit="°C"
        dim={!connected && !waiting}
      />
      <Meter
        label="Độ ẩm"
        value={humidity}
        scale={{ min: 0, max: 100 }}
        range={humidityRange}
        unit="%"
        dim={!connected && !waiting}
      />
      <p className="text-xs text-muted-foreground" aria-live="off">
        {waiting
          ? "Chưa nhận được dữ liệu từ cảm biến."
          : connected
            ? `Cập nhật ${ageSeconds} giây trước`
            : `Mất kết nối: lần cuối ${formatAge(ageSeconds)} trước`}
      </p>
    </div>
  );
}

function formatAge(seconds: number): string {
  if (seconds < 60) return `${seconds} giây`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút`;
  return `${Math.floor(seconds / 3600)} giờ`;
}
