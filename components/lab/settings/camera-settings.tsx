"use client";

import { useState, useSyncExternalStore } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/form-field";
import { getCameraHost, getServerCameraHost, setCameraHost, subscribeCameraHost } from "@/lib/camera";

export function CameraSettings() {
  const host = useSyncExternalStore(subscribeCameraHost, getCameraHost, getServerCameraHost);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? host;

  function save() {
    setCameraHost(value);
    setDraft(null);
    toast.success(value.trim() ? "Đã lưu địa chỉ camera trên trình duyệt này" : "Đã xóa địa chỉ camera đã lưu");
  }

  return (
    <div className="space-y-4">
      <form
        className="glass space-y-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <FormField label="Địa chỉ IP hoặc tên máy của Raspberry Pi (camera)" htmlFor="camera-host">
          <Input
            id="camera-host"
            value={value}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="ví dụ 192.168.1.50"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
          />
        </FormField>
        <p className="text-xs text-muted-foreground">
          Địa chỉ này chỉ lưu trên trình duyệt này, không gửi lên máy chủ. Luồng video lấy từ{" "}
          <code>http://địa-chỉ:81/stream</code>, ảnh tĩnh từ <code>http://địa-chỉ:81/capture</code>.
        </p>
        <Button type="submit">
          <Save /> Lưu địa chỉ
        </Button>
      </form>

      <section className="glass space-y-2 p-5 text-sm" aria-labelledby="cors-title">
        <h3 id="cors-title" className="text-base font-semibold">
          Chạy máy chủ camera trên Raspberry Pi
        </h3>
        <p>
          Dùng tệp <code>hardware/pi-camera/stream_server.py</code>: phát 1280×720, 30 khung/giây, ảnh tĩnh 1920×1080 và đã
          gửi sẵn header <code>Access-Control-Allow-Origin: *</code> để nút chụp lấy được ảnh.
        </p>
        <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">sudo python3 stream_server.py</pre>
        <p className="text-muted-foreground">
          Hướng dẫn tự chạy khi bật máy nằm trong <code>hardware/README.md</code>. Sau đó bấm &quot;Kết nối lại&quot; ở trang
          Giám sát.
        </p>
      </section>

      <section className="glass space-y-2 p-5 text-sm" aria-labelledby="local-title">
        <h3 id="local-title" className="text-base font-semibold">
          Xem video khi web chạy trên https
        </h3>
        <p>
          Camera trên Pi chỉ có <code>http</code>, nên trình duyệt chặn video khi trang web mở bằng <code>https</code>{" "}
          (bản đưa lên mạng). Hãy chạy bản tại chỗ trong cùng mạng với robot: chạy{" "}
          <code>chay-local.bat</code> hoặc <code>npm run start</code>, rồi mở{" "}
          <code>http://localhost:3000/lab/monitor</code>. Số liệu cảm biến vẫn xem được ở bản trên mạng.
        </p>
      </section>
    </div>
  );
}
