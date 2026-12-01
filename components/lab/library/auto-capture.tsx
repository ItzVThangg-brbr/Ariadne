"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Camera, CircleStop, Loader2, Play, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/filter-select";
import {
  captureFrameFromImage,
  fetchSnapshot,
  getServerCameraHost,
  getCameraHost,
  getStreamUrl,
  isMixedContentBlocked,
  subscribeCameraHost,
} from "@/lib/camera";
import type { CaptureSource } from "@/lib/data/captures";
import { INITIAL_STOP_STATE, frameDifference, stepStopDetector } from "@/lib/stop-detector";

type Mode = "stop" | "10" | "30" | "60";

const MODES = [
  { value: "stop", label: "Khi robot dừng lại" },
  { value: "10", label: "Mỗi 10 giây" },
  { value: "30", label: "Mỗi 30 giây" },
  { value: "60", label: "Mỗi 60 giây" },
];

const SAMPLE_MS = 400;
const noopSubscribe = () => () => {};

/** Đọc khung hình hiện tại thành ảnh xám nhỏ để so chuyển động. */
function grayFrame(img: HTMLImageElement, canvas: HTMLCanvasElement): Uint8Array | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !img.naturalWidth) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const gray = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < gray.length; i++) gray[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
  return gray;
}

interface AutoCaptureProps {
  /** Lưu một ảnh vào thư viện. */
  onShot: (file: File, source: CaptureSource) => Promise<void>;
}

/** Xem camera và tự chụp vào thư viện (khi robot dừng hoặc theo chu kỳ). Chỉ chạy khi trang đang mở. */
export function AutoCapture({ onShot }: AutoCaptureProps) {
  const host = useSyncExternalStore(subscribeCameraHost, getCameraHost, getServerCameraHost);
  const blocked = useSyncExternalStore(noopSubscribe, isMixedContentBlocked, () => false);
  const imgRef = useRef<HTMLImageElement>(null);
  const [mode, setMode] = useState<Mode>("stop");
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busyRef = useRef(false);

  const streamUrl = host ? getStreamUrl() : "";
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = streamUrl !== "" && failedUrl === streamUrl;
  const usable = Boolean(streamUrl) && !blocked && !failed;

  const shoot = useCallback(
    async (source: CaptureSource) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      try {
        let blob: Blob;
        try {
          // Ưu tiên ảnh tĩnh độ phân giải cao; không được thì lấy khung hình đang xem.
          blob = await fetchSnapshot();
        } catch (error) {
          if (!imgRef.current) throw error;
          blob = await captureFrameFromImage(imgRef.current);
        }
        await onShot(new File([blob], `robot-${Date.now()}.jpg`, { type: "image/jpeg" }), source);
        setMessage(null);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Không chụp được ảnh.");
        setRunning(false); // dừng để không lặp lại lỗi liên tục
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [onShot],
  );

  useEffect(() => {
    if (!running) return;
    if (mode !== "stop") {
      const timer = setInterval(() => void shoot("interval"), Number(mode) * 1000);
      return () => clearInterval(timer);
    }
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 36;
    let previous: Uint8Array | null = null;
    let state = INITIAL_STOP_STATE;
    const timer = setInterval(() => {
      const img = imgRef.current;
      if (!img) return;
      let frame: Uint8Array | null;
      try {
        frame = grayFrame(img, canvas);
      } catch {
        setMessage("Camera chưa cho phép đọc hình (thiếu header CORS), nên không nhận ra được lúc robot dừng.");
        setRunning(false);
        return;
      }
      if (!frame) return;
      if (previous) {
        const step = stepStopDetector(state, frameDifference(previous, frame), Date.now());
        state = step.state;
        if (step.capture) void shoot("auto-stop");
      }
      previous = frame;
    }, SAMPLE_MS);
    return () => clearInterval(timer);
  }, [running, mode, shoot]);

  return (
    <section className="glass space-y-3 p-4" aria-labelledby="auto-title">
      <h2 id="auto-title" className="flex items-center gap-2 text-base font-semibold">
        <Camera className="size-4 text-primary" aria-hidden />
        Tự chụp từ robot
      </h2>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-black text-neutral-300">
        {usable ? (
          // eslint-disable-next-line @next/next/no-img-element -- luồng MJPEG, không dùng được next/image
          <img
            ref={imgRef}
            src={streamUrl}
            crossOrigin="anonymous"
            alt="Hình trực tiếp từ camera robot"
            className="size-full object-contain"
            onError={() => {
              setFailedUrl(streamUrl);
              setRunning(false);
            }}
          />
        ) : (
          <p className="max-w-sm p-4 text-center text-sm">
            <VideoOff className="mx-auto mb-2 size-8" aria-hidden />
            {blocked
              ? "Web đang chạy https nên không xem được camera. Hãy chạy bản tại chỗ (chay-local.bat)."
              : failed
                ? "Không kết nối được camera. Kiểm tra Pi đã bật, cùng mạng và đúng địa chỉ."
                : "Chưa đặt địa chỉ camera. Đặt ở trang Giám sát hoặc Cài đặt."}
            {failed && (
              <span className="mt-3 block">
                <Button type="button" variant="outline" size="sm" className="text-foreground" onClick={() => setFailedUrl(null)}>
                  Thử lại
                </Button>
              </span>
            )}
          </p>
        )}
        {running && (
          <span className="absolute top-3 left-3 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-[#fff]">
            Đang tự chụp
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Cách tự chụp" value={mode} onChange={(v) => setMode(v as Mode)} items={MODES} />
        <Button
          type="button"
          onClick={() => {
            setMessage(null);
            setRunning((r) => !r);
          }}
          disabled={!usable}
          variant={running ? "destructive" : "default"}
        >
          {running ? <CircleStop aria-hidden /> : <Play aria-hidden />}
          {running ? "Dừng tự chụp" : "Bắt đầu tự chụp"}
        </Button>
        <Button type="button" variant="outline" onClick={() => void shoot("manual")} disabled={!usable || busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
          Chụp một ảnh
        </Button>
      </div>

      {message && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {message}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        “Khi robot dừng lại”: web so các khung hình, thấy hình đang đổi rồi đứng yên khoảng 1,5 giây thì chụp. Chỉ hoạt động khi
        trang này đang mở.
      </p>
    </section>
  );
}
