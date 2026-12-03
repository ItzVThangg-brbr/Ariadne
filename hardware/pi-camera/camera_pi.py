#!/usr/bin/env python3
"""Camera ARIADNE cho Raspberry Pi Zero 2 W + IMX219, MỘT file làm cả hai việc:

  1. Stream:   http://<IP Pi>:81/stream   luồng MJPEG xem trực tiếp
               http://<IP Pi>:81/capture  một ảnh JPEG 1920x1080 (nút Chụp trên web dùng cái này)
  2. Nhận tín hiệu từ hub SPIKE (Pybricks): hub in "PHOTO" thì Pi chụp một ảnh lưu vào anh/.

Hub chạy spike-hub/send_photo_signal.py.

  sudo python3 camera_pi.py --no-hub     # chỉ stream, không dùng Bluetooth (thử camera)
  sudo python3 camera_pi.py              # stream + nghe hub

Ảnh lưu ở thư mục anh/ cạnh file này: mau-NGAY-GIO.jpg. Đưa lên web bằng nút tải lên ở trang Thư viện ảnh.
Cổng 81 cần sudo (hoặc chạy bằng ariadne-camera.service). Hạ mức khi giật:
  python3 camera_pi.py --width 640 --height 480 --bitrate 8000000

Cần: sudo apt install -y python3-picamera2 python3-bleak
CHƯA chạy thử trên thiết bị thật.
"""

import argparse
import asyncio
import io
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Condition, Lock, Thread

from picamera2 import Picamera2
from picamera2.encoders import MJPEGEncoder
from picamera2.outputs import FileOutput

HUB_NAME = "Pybricks Hub"  # tên hub trong Pybricks
HUB_CHAR = "c5f50002-8280-46da-89f4-6d8051e4aeef"  # kênh Bluetooth của Pybricks
EVENT_STDOUT = 0x01  # gói thông báo mang chữ hub in ra (print)
SIGNAL = b"PHOTO"  # dòng hub in khi muốn chụp
MIN_GAP = 1.0  # giây, hai tín hiệu sát nhau thì chỉ chụp một ảnh
PHOTO_DIR = Path(__file__).with_name("anh")


# ---------------------------------------------------------------------------
# Camera và luồng stream
class FrameBuffer(io.BufferedIOBase):
    """Giữ khung JPEG mới nhất; mỗi người xem chờ khung kế tiếp."""

    def __init__(self):
        self.frame = None
        self.condition = Condition()

    def write(self, buf):
        with self.condition:
            self.frame = bytes(buf)
            self.condition.notify_all()
        return len(buf)


frames = FrameBuffer()
still_lock = Lock()  # chụp ảnh lớn một lần một người, tránh giành camera
camera = None


def start_camera(width, height, fps, bitrate):
    global camera
    camera = Picamera2()
    frame_us = int(1_000_000 / fps)
    config = camera.create_video_configuration(
        main={"size": (1920, 1080), "format": "YUV420"},  # ảnh chụp
        lores={"size": (width, height), "format": "YUV420"},  # luồng xem
        raw={"size": (1640, 1232)},  # giữ góc nhìn rộng của IMX219
        controls={"FrameDurationLimits": (frame_us, frame_us)},
    )
    camera.configure(config)
    camera.start_recording(MJPEGEncoder(bitrate=bitrate), FileOutput(frames), name="lores")


class Handler(BaseHTTPRequestHandler):
    def _headers(self, content_type, extra=()):
        self.send_response(200)
        # Bắt buộc để website đọc được khung hình (nút Chụp, tự chụp khi robot dừng).
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", content_type)
        for name, value in extra:
            self.send_header(name, value)
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        try:
            if path == "/stream":
                self._stream()
            elif path == "/capture":
                self._capture()
            else:
                self.send_error(404)
        except (BrokenPipeError, ConnectionResetError):
            pass  # người xem đóng trang

    def _stream(self):
        self._headers("multipart/x-mixed-replace; boundary=frame")
        while True:
            with frames.condition:
                if not frames.condition.wait(timeout=5):
                    return  # camera ngừng ra hình
                frame = frames.frame
            self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\n")
            self.wfile.write(f"Content-Length: {len(frame)}\r\n\r\n".encode())
            self.wfile.write(frame + b"\r\n")

    def _capture(self):
        buf = io.BytesIO()
        with still_lock:
            camera.capture_file(buf, name="main", format="jpeg")
        data = buf.getvalue()
        self._headers("image/jpeg", [("Content-Length", str(len(data)))])
        self.wfile.write(data)

    def log_message(self, *args):
        pass


# ---------------------------------------------------------------------------
# Nhận tín hiệu từ hub
def save_photo():
    """Chụp một ảnh 1920x1080 lưu vào anh/."""
    PHOTO_DIR.mkdir(exist_ok=True)
    now = time.time()
    name = time.strftime("mau-%Y%m%d-%H%M%S", time.localtime(now)) + f"-{int(now * 1000) % 1000:03d}.jpg"
    path = PHOTO_DIR / name
    with still_lock:
        camera.capture_file(str(path), name="main", format="jpeg")
    print("Đã chụp", name, flush=True)


async def listen_hub():
    from bleak import BleakClient, BleakScanner

    loop = asyncio.get_running_loop()
    while True:  # mất kết nối thì nối lại
        print("Đang tìm hub...", flush=True)
        device = await BleakScanner.find_device_by_name(HUB_NAME, timeout=20)
        if device is None:
            print("Không thấy hub. Bật hub, ngắt Pybricks Code khỏi hub. Thử lại sau 3 giây.", flush=True)
            await asyncio.sleep(3)
            continue
        try:
            async with BleakClient(device) as client:
                wanted = asyncio.Queue()
                buffer = bytearray()

                def on_notify(_, data):
                    # Mỗi gói: byte đầu là loại sự kiện, phần sau là chữ hub in ra.
                    # Chữ có thể bị cắt ngang gói nên gom lại rồi tách theo dòng.
                    if len(data) < 2 or data[0] != EVENT_STDOUT:
                        return
                    buffer.extend(data[1:])
                    while b"\n" in buffer:
                        line, _, rest = bytes(buffer).partition(b"\n")
                        buffer[:] = rest
                        if line.strip() == SIGNAL:
                            loop.call_soon_threadsafe(wanted.put_nowait, 1)

                await client.start_notify(HUB_CHAR, on_notify)
                print("Đã nối hub. Bấm nút giữa trên hub để chạy send_photo_signal, mỗi lần chạy chụp một ảnh.", flush=True)
                last = 0.0
                while client.is_connected:
                    try:
                        await asyncio.wait_for(wanted.get(), timeout=1)
                    except asyncio.TimeoutError:
                        continue
                    if time.monotonic() - last < MIN_GAP:
                        continue
                    try:
                        await asyncio.to_thread(save_photo)
                    except Exception as error:  # camera lỗi thì báo, không làm sập chương trình
                        print("Chụp lỗi:", error, flush=True)
                    last = time.monotonic()
            print("Mất kết nối hub, nối lại...", flush=True)
        except Exception as error:
            print("Lỗi Bluetooth:", error, flush=True)
            await asyncio.sleep(3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-hub", action="store_true", help="chỉ stream, không nghe hub")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--bitrate", type=int, default=15_000_000)
    parser.add_argument("--port", type=int, default=81)
    args = parser.parse_args()

    start_camera(args.width, args.height, args.fps, args.bitrate)
    print(f"Camera: http://<IP Pi>:{args.port}/stream  ({args.width}x{args.height}@{args.fps})", flush=True)
    server = ThreadingHTTPServer(("0.0.0.0", args.port), Handler)
    try:
        if args.no_hub:
            server.serve_forever()
        else:
            Thread(target=server.serve_forever, daemon=True).start()
            asyncio.run(listen_hub())
    except KeyboardInterrupt:
        pass
    finally:
        camera.stop_recording()


if __name__ == "__main__":
    main()
