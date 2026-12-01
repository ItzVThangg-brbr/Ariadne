"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Camera, RefreshCw, Save, VideoOff } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  getCameraHost,
  getServerCameraHost,
  getStreamUrl,
  isMixedContentBlocked,
  setCameraHost,
  subscribeCameraHost,
} from "@/lib/camera";
import { cn } from "@/lib/utils";

type Status = "connecting" | "live" | "error";

const noopSubscribe = () => () => {};

const STATUS_TEXT: Record<Status, string> = {
  connecting: "Đang kết nối...",
  live: "Đã kết nối",
  error: "Không kết nối được",
};

export function CameraView() {
  const host = useSyncExternalStore(subscribeCameraHost, getCameraHost, getServerCameraHost);
  // Trên máy chủ luôn là false để khớp lần render đầu ở trình duyệt.
  const blocked = useSyncExternalStore(noopSubscribe, isMixedContentBlocked, () => false);
  const [status, setStatus] = useState<Status>("connecting");
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);

  const streamUrl = host ? getStreamUrl() : "";
  const inputValue = draft ?? host;

  function reconnect() {
    setStatus("connecting");
    setReloadKey((k) => k + 1);
  }

  function saveHost() {
    setCameraHost(inputValue);
    setDraft(null);
    reconnect();
    toast.success(inputValue.trim() ? "Đã lưu địa chỉ camera trên trình duyệt này" : "Đã xóa địa chỉ camera đã lưu");
  }

  return (
    <div className="glass space-y-3 p-4">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-black text-neutral-300">
        {blocked ? (
          <div className="max-w-md space-y-2 p-5 text-center text-sm">
            <VideoOff className="mx-auto size-9" aria-hidden />
            <p className="font-medium text-[#fff]">Chưa xem được video ở chế độ này</p>
            <p>
              Video camera chỉ xem được khi mở web ở chế độ chạy tại chỗ (http) trong cùng mạng với robot: chạy{" "}
              <code className="rounded bg-white/15 px-1">chay-local.bat</code> hoặc{" "}
              <code className="rounded bg-white/15 px-1">npm run start</code> rồi mở{" "}
              <code className="rounded bg-white/15 px-1">http://localhost:3000/lab/monitor</code>.
            </p>
            <p className="text-neutral-400">Số liệu cảm biến bên cạnh vẫn hoạt động bình thường.</p>
          </div>
        ) : streamUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- luồng MJPEG, không tối ưu được bằng next/image */}
            <img
              key={`${streamUrl}-${reloadKey}`}
              src={streamUrl}
              crossOrigin="anonymous"
              alt="Luồng video trực tiếp từ camera IMX219 trên robot"
              className={cn("size-full object-contain", status === "error" && "hidden")}
              onLoad={() => setStatus("live")}
              onError={() => setStatus("error")}
            />
            {status === "error" && (
              <div className="max-w-md space-y-2 p-5 text-center text-sm">
                <VideoOff className="mx-auto size-9" aria-hidden />
                <p className="font-medium text-[#fff]">Không kết nối được camera</p>
                <p>
                  Kiểm tra camera đã bật, cùng mạng với máy này và địa chỉ đúng. Nếu địa chỉ đúng mà vẫn lỗi, camera có
                  thể thiếu header CORS (xem hướng dẫn ở Cài đặt, mục Camera).
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-1 p-5 text-center text-sm">
            <Camera className="mx-auto size-9" aria-hidden />
            <p>Chưa đặt địa chỉ camera. Nhập địa chỉ ở ô bên dưới.</p>
          </div>
        )}
        {!blocked && streamUrl && status === "live" ? (
          <Badge variant="destructive" className="absolute top-3 left-3 bg-destructive text-[#fff]">
            <span aria-hidden>●</span> LIVE
          </Badge>
        ) : (
          <Badge variant="secondary" className="absolute top-3 left-3 bg-neutral-600 text-[#fff]">
            Chưa kết nối
          </Badge>
        )}
        <span
          className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-[#fff]"
          role="status"
        >
          {blocked ? "Bị chặn (https)" : streamUrl ? STATUS_TEXT[status] : "Chưa đặt địa chỉ"}
        </span>
      </div>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          saveHost();
        }}
      >
        <div className="min-w-48 flex-1 space-y-1.5">
          <Label htmlFor="cam-host">Địa chỉ camera (IP hoặc tên máy)</Label>
          <Input
            id="cam-host"
            value={inputValue}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="ví dụ 192.168.1.50"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <Button type="submit" variant="outline">
          <Save /> Lưu
        </Button>
        <Button type="button" variant="outline" onClick={reconnect} disabled={!streamUrl || blocked}>
          <RefreshCw /> Kết nối lại
        </Button>
        <Link href="/lab/capture" className={buttonVariants()}>
          <Camera /> Chụp mẫu
        </Link>
      </form>
    </div>
  );
}
