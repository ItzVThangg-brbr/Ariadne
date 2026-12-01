// Tiện ích cho camera IMX219 trên Raspberry Pi Zero 2 W trong mạng LAN (cổng 81: luồng MJPEG /stream, ảnh tĩnh /capture).
// Mã chạy trên Pi: hardware/pi-camera/stream_server.py.
// Địa chỉ camera lưu trên trình duyệt này (localStorage), nếu chưa có thì lấy từ NEXT_PUBLIC_CAM_IP.

const STORAGE_KEY = "ariadne.camHost";
const CHANGE_EVENT = "ariadne:camhost";

/** Bỏ http://, đường dẫn và khoảng trắng; giữ lại host hoặc host:port. */
function cleanHost(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
}

function envHost(): string {
  return cleanHost(process.env.NEXT_PUBLIC_CAM_IP ?? "");
}

/** Địa chỉ camera hiện tại (chuỗi rỗng nếu chưa đặt). Dùng được cả ở server (chỉ trả giá trị môi trường). */
export function getCameraHost(): string {
  if (typeof window === "undefined") return envHost();
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return cleanHost(saved);
  } catch {
    // localStorage bị chặn: dùng giá trị môi trường
  }
  return envHost();
}

/** Giá trị phía server/hydration, dùng làm getServerSnapshot cho useSyncExternalStore. */
export function getServerCameraHost(): string {
  return envHost();
}

/** Lưu địa chỉ camera trên trình duyệt này (rỗng nghĩa là xóa, quay về giá trị môi trường). */
export function setCameraHost(host: string): void {
  if (typeof window === "undefined") return;
  const cleaned = cleanHost(host);
  try {
    if (cleaned) window.localStorage.setItem(STORAGE_KEY, cleaned);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // bỏ qua: không lưu được thì lần sau nhập lại
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Đăng ký nghe thay đổi địa chỉ camera (cùng tab hoặc tab khác). Dùng với useSyncExternalStore. */
export function subscribeCameraHost(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Địa chỉ luồng video MJPEG; rỗng nếu chưa có địa chỉ camera. */
export function getStreamUrl(): string {
  const host = getCameraHost();
  return host ? `http://${host.replace(/:\d+$/, "")}:81/stream` : "";
}

/** Địa chỉ ảnh tĩnh; rỗng nếu chưa có địa chỉ camera. */
export function getSnapshotUrl(): string {
  const host = getCameraHost();
  return host ? `http://${host.replace(/:\d+$/, "")}:81/capture` : "";
}

/** Trang chạy trên https thì trình duyệt chặn tải tài nguyên http (camera trên Pi chỉ có http). */
export function isMixedContentBlocked(): boolean {
  return typeof window !== "undefined" && window.location.protocol === "https:";
}

const CORS_HINT =
  "Máy chủ camera trên Pi phải gửi header Access-Control-Allow-Origin: * cho /stream và /capture (dùng hardware/pi-camera/stream_server.py).";

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh từ khung hình."))),
        "image/jpeg",
        0.92,
      );
    } catch (error) {
      reject(error);
    }
  });
}

/** Chụp khung hình hiện tại từ thẻ <img> của luồng video (img phải có crossOrigin="anonymous"). */
export async function captureFrameFromImage(img: HTMLImageElement): Promise<Blob> {
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!width || !height) throw new Error("Chưa có khung hình nào để chụp. Hãy chờ video hiện lên rồi thử lại.");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ vẽ ảnh.");
  ctx.drawImage(img, 0, 0, width, height);
  try {
    return await canvasToBlob(canvas);
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") {
      throw new Error(`Không lấy được ảnh vì camera chưa cho phép truy cập chéo nguồn (CORS). ${CORS_HINT}`);
    }
    throw error instanceof Error ? error : new Error("Không chụp được khung hình.");
  }
}

/** Lấy một ảnh tĩnh từ camera qua /capture. */
export async function fetchSnapshot(): Promise<Blob> {
  const url = getSnapshotUrl();
  if (!url) throw new Error("Chưa đặt địa chỉ camera. Hãy nhập địa chỉ ở trang Giám sát hoặc Cài đặt.");
  if (isMixedContentBlocked()) {
    throw new Error(
      "Trình duyệt chặn lấy ảnh từ camera (http) khi web chạy trên https. Hãy mở web ở chế độ chạy tại chỗ: http://localhost:3000.",
    );
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${url}?t=${Date.now()}`, { mode: "cors", cache: "no-store", signal: controller.signal });
    if (!res.ok) throw new Error(`Camera trả về lỗi ${res.status}.`);
    return await res.blob();
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Camera không phản hồi (quá 8 giây). Kiểm tra camera đã bật và cùng mạng chưa.");
    }
    if (error instanceof TypeError) {
      throw new Error(`Không lấy được ảnh từ camera. Kiểm tra địa chỉ và mạng. Nếu địa chỉ đúng: ${CORS_HINT}`);
    }
    throw error instanceof Error ? error : new Error("Không lấy được ảnh từ camera.");
  } finally {
    clearTimeout(timer);
  }
}
