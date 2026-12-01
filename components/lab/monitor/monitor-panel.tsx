"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CircleCheck, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { SensorCard } from "@/components/sensor-card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CameraView } from "@/components/lab/monitor/camera-view";
import { HistoryPanel } from "@/components/lab/monitor/history-panel";
import { TrendChart, type TrendPoint } from "@/components/lab/monitor/trend-chart";
import { logSensorAlertAction } from "@/lib/actions/lab-env";
import { isFirebaseConfigured, subscribeSensors, type SensorReading } from "@/lib/firebase";

export interface MonitorSettings {
  humidityMin: number;
  humidityMax: number;
  tempMin: number;
  tempMax: number;
  staleSeconds: number;
}

type SensorId = 1 | 2;

const SENSOR_IDS: SensorId[] = [1, 2];
const WINDOW_MS =60 * 60 * 1000;
const MAX_POINTS = 1800;
/** Giới hạn tần suất ghi nhật ký cảnh báo ở client: 5 phút cho mỗi loại cảnh báo và mỗi chiều (bắt đầu/hết). */
const LOG_COOLDOWN_MS = 5 * 60 * 1000;
const SOUND_KEY = "ariadne.alertSound";
const SOUND_EVENT = "ariadne:alertsound";

interface Alert {
  /** Dạng "<cảm biến>:<chỉ số>:<loại>", ví dụ "1:humidity:high". */
  key: string;
  text: string;
}

type History = Record<SensorId, { temperature: TrendPoint[]; humidity: TrendPoint[] }>;

const EMPTY_HISTORY: History = {
  1: { temperature: [], humidity: [] },
  2: { temperature: [], humidity: [] },
};

// ---------- Công tắc âm báo (lưu localStorage, mặc định tắt) ----------

function readSoundFlag(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeSoundFlag(onChange: () => void) {
  window.addEventListener(SOUND_EVENT, onChange);
  return () => window.removeEventListener(SOUND_EVENT, onChange);
}

function writeSoundFlag(on: boolean) {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "1" : "0");
  } catch {
    // không lưu được thì chỉ có hiệu lực trong phiên này
  }
  window.dispatchEvent(new Event(SOUND_EVENT));
}

/** Phát hai tiếng bíp ngắn bằng WebAudio. */
function beep(ctx: AudioContext) {
  const t0 = ctx.currentTime;
  [0, 0.28].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t0 + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0 + offset);
    osc.stop(t0 + offset + 0.22);
  });
}

// ---------- Thành phần chính ----------

export function MonitorPanel({ settings }: { settings: MonitorSettings }) {
  const [readings, setReadings] = useState<Partial<Record<SensorId, SensorReading>>>({});
  const [history, setHistory] = useState<History>(EMPTY_HISTORY);
  const [now, setNow] = useState(() => Date.now());
  const soundOn = useSyncExternalStore(subscribeSoundFlag, readSoundFlag, () => false);
  const audioRef = useRef<AudioContext | null>(null);
  const prevKeysRef = useRef<Set<string>>(new Set());
  const lastLogRef = useRef<Map<string, number>>(new Map());

  // Nghe số liệu cảm biến (Firebase hoặc giả lập).
  useEffect(() => {
    return subscribeSensors((list) => {
      setReadings((prev) => {
        const next = { ...prev };
        for (const r of list) next[r.id] = r;
        return next;
      });
      setHistory((prev) => {
        const next: History = { 1: { ...prev[1] }, 2: { ...prev[2] } };
        const cutoff = Date.now() - WINDOW_MS;
        for (const r of list) {
          const h = next[r.id];
          const t = Date.now();
          const trim = (arr: TrendPoint[], value: number) => {
            const last = arr[arr.length - 1];
            const added = last && t - last.t < 1000 ? arr : [...arr, { t, value }];
            return added.filter((p) => p.t >= cutoff).slice(-MAX_POINTS);
          };
          h.temperature = trim(h.temperature, r.temperature);
          h.humidity = trim(h.humidity, r.humidity);
        }
        return next;
      });
    });
  }, []);

  // Đồng hồ 1 giây: cập nhật "x giây trước" và phát hiện mất kết nối.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const sensorIds = SENSOR_IDS;

  const ageOf = useCallback(
    (id: SensorId): number | null => {
      const r = readings[id];
      return r ? Math.max(0, Math.round((now - r.updatedAt) / 1000)) : null;
    },
    [readings, now],
  );

  // Danh sách cảnh báo hiện tại theo ngưỡng cài đặt.
  const alerts = useMemo<Alert[]>(() => {
    const out: Alert[] = [];
    for (const id of sensorIds) {
      const r = readings[id];
      if (!r) continue;
      const age = Math.max(0, Math.round((now - r.updatedAt) / 1000));
      if (age > settings.staleSeconds) {
        out.push({ key: `${id}:connection:offline`, text: `Cảm biến #${id} mất kết nối (quá ${settings.staleSeconds} giây không có dữ liệu).` });
        continue;
      }
      const h = Math.round(r.humidity);
      if (h < settings.humidityMin) {
        out.push({ key: `${id}:humidity:low`, text: `Cảm biến #${id}: độ ẩm ${h}% thấp hơn ngưỡng ${settings.humidityMin}%.` });
      } else if (h > settings.humidityMax) {
        out.push({ key: `${id}:humidity:high`, text: `Cảm biến #${id}: độ ẩm ${h}% cao hơn ngưỡng ${settings.humidityMax}%.` });
      }
      const t = r.temperature;
      if (t < settings.tempMin) {
        out.push({ key: `${id}:temperature:low`, text: `Cảm biến #${id}: nhiệt độ ${t.toFixed(1)} °C thấp hơn ngưỡng ${settings.tempMin} °C.` });
      } else if (t > settings.tempMax) {
        out.push({ key: `${id}:temperature:high`, text: `Cảm biến #${id}: nhiệt độ ${t.toFixed(1)} °C cao hơn ngưỡng ${settings.tempMax} °C.` });
      }
    }
    return out;
  }, [readings, now, settings, sensorIds]);

  // Chữ ký các cảnh báo: chỉ đổi khi tập cảnh báo đổi (không đổi theo từng giây).
  const alertSig = alerts
    .map((a) => a.key)
    .sort()
    .join("|");

  // Khi trạng thái cảnh báo đổi: ghi nhật ký (giới hạn tần suất) và phát âm báo nếu đang bật.
  useEffect(() => {
    const current = new Set(alertSig ? alertSig.split("|") : []);
    const prev = prevKeysRef.current;
    const started = [...current].filter((k) => !prev.has(k));
    const ended = [...prev].filter((k) => !current.has(k));
    prevKeysRef.current = current;

    const send = (key: string, phase: "start" | "end") => {
      const nowMs = Date.now();
      const logKey = `${key}:${phase}`;
      const last = lastLogRef.current.get(logKey) ?? 0;
      if (nowMs - last < LOG_COOLDOWN_MS) return;
      lastLogRef.current.set(logKey, nowMs);
      const [sensor, metric, kind] = key.split(":");
      void logSensorAlertAction({ sensorId: Number(sensor), metric, kind, phase }).catch(() => {
        // ghi nhật ký hỏng không được làm hỏng trang giám sát
      });
    };
    started.forEach((k) => send(k, "start"));
    ended.forEach((k) => send(k, "end"));

    if (started.length > 0 && audioRef.current && audioRef.current.state === "running") {
      try {
        beep(audioRef.current);
      } catch {
        // bỏ qua lỗi âm thanh
      }
    }
  }, [alertSig]);

  function toggleSound(on: boolean) {
    if (on) {
      // Tạo AudioContext ngay trong thao tác của người dùng thì trình duyệt mới cho phát tiếng.
      try {
        const Ctor: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          audioRef.current ??= new Ctor();
          void audioRef.current.resume();
          beep(audioRef.current); // phát thử để người dùng biết âm lượng
        }
      } catch {
        // không có WebAudio: công tắc vẫn lưu nhưng sẽ không có tiếng
      }
    }
    writeSoundFlag(on);
  }

  const tempRange = { min: settings.tempMin, max: settings.tempMax };
  const humidityRange = { min: settings.humidityMin, max: settings.humidityMax };

  return (
    <div className="space-y-4">
      {!isFirebaseConfigured && (
        <p className="glass px-4 py-2.5 text-sm" role="note">
          <strong>Dữ liệu giả lập:</strong> chưa cấu hình Firebase nên số liệu cảm biến đang được tạo ngẫu nhiên để xem
          thử giao diện.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <CameraView />

        <div className="space-y-4">
          {sensorIds.map((id) => {
            const r = readings[id];
            const age = ageOf(id);
            return (
              <SensorCard
                key={id}
                id={id}
                temperature={r?.temperature ?? null}
                humidity={r?.humidity ?? null}
                ageSeconds={age}
                connected={age !== null && age <= settings.staleSeconds}
                tempRange={tempRange}
                humidityRange={humidityRange}
                simulated={!isFirebaseConfigured}
              />
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="glass space-y-5 p-4" aria-labelledby="trend-title">
          <h2 id="trend-title" className="text-base font-semibold">
            Diễn biến 1 giờ gần nhất
          </h2>
          <TrendChart
            title="Nhiệt độ"
            unit="°C"
            now={now}
            windowMs={WINDOW_MS}
            range={tempRange}
            series={sensorIds.map((id) => ({ id, points: history[id].temperature }))}
          />
          <TrendChart
            title="Độ ẩm"
            unit="%"
            decimals={0}
            now={now}
            windowMs={WINDOW_MS}
            range={humidityRange}
            series={sensorIds.map((id) => ({ id, points: history[id].humidity }))}
          />
          <p className="text-xs text-muted-foreground">
            Biểu đồ trực tiếp. Số liệu được lưu lại ở mục Lịch sử bên dưới. Đường nét đứt là ngưỡng an toàn.
          </p>
        </section>

        <section className="glass space-y-3 p-4" aria-labelledby="alert-title">
          <h2 id="alert-title" className="flex items-center gap-2 text-base font-semibold">
            {alerts.length > 0 ? (
              <TriangleAlert className="size-4 text-warning" aria-hidden />
            ) : (
              <CircleCheck className="size-4 text-success" aria-hidden />
            )}
            Cảnh báo
          </h2>
          <div aria-live="polite" className="text-sm">
            {alerts.length > 0 ? (
              <ul className="space-y-1.5">
                {alerts.map((a) => (
                  <li key={a.key} className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2 text-warning">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{a.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                Mọi số đo đang trong ngưỡng an toàn (độ ẩm {settings.humidityMin}–{settings.humidityMax}%, nhiệt độ{" "}
                {settings.tempMin}–{settings.tempMax} °C).
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 border-t pt-3">
            <Switch id="alert-sound" checked={soundOn} onCheckedChange={toggleSound} aria-label="Bật âm báo khi có cảnh báo mới" />
            <Label htmlFor="alert-sound" className="cursor-pointer">
              {soundOn ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
              Âm báo khi có cảnh báo mới
            </Label>
          </div>
        </section>
      </div>

      <HistoryPanel
        // Chỉ lưu số thật (không lưu số giả lập) của cảm biến còn đang gửi dữ liệu.
        liveSamples={
          isFirebaseConfigured
            ? sensorIds.flatMap((id) => {
                const r = readings[id];
                const age = ageOf(id);
                return r && age !== null && age <= settings.staleSeconds
                  ? [{ sensorId: id, temperature: r.temperature, humidity: r.humidity }]
                  : [];
              })
            : []
        }
        tempRange={tempRange}
        humidityRange={humidityRange}
      />
    </div>
  );
}
