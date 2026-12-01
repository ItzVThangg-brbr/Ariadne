"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, PlugZap, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { captureFrameFromImage, fetchSnapshot, getCameraHost, getSnapshotUrl, getStreamUrl, isMixedContentBlocked, setCameraHost } from "@/lib/camera";

interface CameraSourceProps {
  /** Gọi khi chụp được một khung hình. */
  onCapture: (file: File) => void;
  /** Hết chỗ cho thêm ảnh. */
  full: boolean;
}

const CAPTURE_FAIL =
  "Không lấy được ảnh từ camera. Có thể trình duyệt đang chặn camera dùng http trên trang https, hoặc camera chưa bật CORS. " +
  "Hãy mở bản chạy tại chỗ (http://localhost:3000) trên máy cùng mạng Wi-Fi với camera, hoặc dùng tab Tải ảnh lên.";

/** Nguồn ảnh từ camera robot (Pi + IMX219, luồng MJPEG) qua thẻ <img>. */
export function CameraSource({ onCapture, full }: CameraSourceProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [host, setHost] = useState("");
  const [hostInput, setHostInput] = useState("");
  const [mixedBlocked, setMixedBlocked] = useState(false);
  const [connected, setConnected] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [streamError, setStreamError] = useState(false);
  const [streamKey, setStreamKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Đọc địa chỉ camera và kiểu trang chỉ sau khi mount (localStorage, window).
  useEffect(() => {
    const current = getCameraHost();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc từ localStorage chỉ có ở trình duyệt
    setHost(current);
    setHostInput(current);
    setMixedBlocked(isMixedContentBlocked());
  }, []);

  function connect() {
    const next = hostInput.trim();
    if (!next) {
      setError("Hãy nhập địa chỉ IP của camera (ví dụ 192.168.1.50).");
      return;
    }
    setCameraHost(next);
    setHost(next);
    setError(null);
    setStreamError(false);
    setStreamReady(false);
    setStreamKey((k) => k + 1);
    setConnected(true);
  }

  async function snap() {
    const img = imgRef.current;
    if (!img || busy) return;
    setBusy(true);
    setError(null);
    try {
      let blob: Blob;
      try {
        blob = await captureFrameFromImage(img);
      } catch {
        // Cách dự phòng: tải ảnh tĩnh từ /capture của camera.
        blob = await fetchSnapshot();
      }
      onCapture(new File([blob], `camera-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" }));
    } catch {
      setError(CAPTURE_FAIL);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {mixedBlocked && (
        <p role="alert" className="flex gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Trang này chạy bằng https nên trình duyệt có thể chặn camera dùng http. Nếu không thấy hình, hãy mở bản chạy tại chỗ
            (http://localhost:3000) trên máy cùng mạng với camera.
          </span>
        </p>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          connect();
        }}
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="camera-host">Địa chỉ camera (Raspberry Pi)</Label>
          <Input
            id="camera-host"
            value={hostInput}
            onChange={(e) => setHostInput(e.target.value)}
            placeholder="192.168.1.50"
            autoComplete="off"
            inputMode="url"
          />
        </div>
        <Button type="submit" variant="outline" size="lg">
          <PlugZap aria-hidden />
          {connected ? "Kết nối lại" : "Kết nối"}
        </Button>
      </form>

      <div className="relative aspect-4/3 overflow-hidden rounded-xl border border-border bg-secondary/50">
        {connected && host ? (
          // eslint-disable-next-line @next/next/no-img-element -- luồng MJPEG từ camera, không dùng được next/image
          <img
            key={streamKey}
            ref={imgRef}
            src={getStreamUrl()}
            alt="Hình trực tiếp từ camera robot"
            crossOrigin="anonymous"
            onLoad={() => {
              setStreamReady(true);
              setStreamError(false);
            }}
            onError={() => {
              setStreamReady(false);
              setStreamError(true);
            }}
            className="size-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
            <Camera className="size-8 opacity-60" aria-hidden />
            Nhập địa chỉ camera rồi bấm Kết nối để xem hình trực tiếp.
          </div>
        )}
        {connected && !streamReady && !streamError && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/60 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Đang kết nối camera...
          </div>
        )}
        {streamError && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/80 p-4 text-center text-sm">
            <TriangleAlert className="size-6 text-destructive" aria-hidden />
            <p>Không nhận được hình từ camera. Kiểm tra camera đã bật, cùng mạng Wi-Fi và đúng địa chỉ.</p>
            <p className="text-xs text-muted-foreground break-all">Địa chỉ ảnh tĩnh: {getSnapshotUrl()}</p>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="button" size="lg" onClick={() => void snap()} disabled={!connected || busy || full} aria-busy={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
        {full ? "Đã đủ số ảnh" : "Chụp"}
      </Button>
    </div>
  );
}
