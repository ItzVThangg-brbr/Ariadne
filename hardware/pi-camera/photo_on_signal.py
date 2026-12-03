#!/usr/bin/env python3
"""Nghe tín hiệu từ hub SPIKE (Pybricks): hub in "PHOTO" thì Pi chụp ảnh, xong báo lại "D".

Hub chạy spike-hub/photo_trigger.py. Pi chạy file này THAY cho track_red.py hoặc
stream_server.py (camera chỉ cho một chương trình dùng). Vẫn có /stream và /capture ở cổng 81.

  sudo systemctl stop ariadne-camera
  sudo python3 photo_on_signal.py --no-hub     # thử camera: bấm Enter để chụp, chưa cần hub
  sudo python3 photo_on_signal.py              # chạy thật

Ảnh lưu ở ~/ariadne/anh/mau-NGAY-GIO.jpg; đưa lên web bằng nút tải lên ở trang Thư viện ảnh.

Cần: sudo apt install -y python3-picamera2 python3-bleak
CHƯA chạy thử trên thiết bị thật.
"""

import argparse
import asyncio
import time
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import stream_server

HUB_NAME = "Pybricks Hub"  # tên hub trong Pybricks
HUB_CHAR = "c5f50002-8280-46da-89f4-6d8051e4aeef"  # kênh lệnh, thông báo của Pybricks
EVENT_STDOUT = 0x01  # gói thông báo mang chữ hub in ra (print)
WRITE_STDIN = b"\x06"  # tiền tố để ghi vào stdin của chương trình đang chạy trên hub
SIGNAL = b"PHOTO"  # dòng hub in khi muốn chụp
DONE = b"D"  # Pi trả lời hub khi chụp xong

PHOTO_DIR = Path(__file__).with_name("anh")
MIN_GAP = 1.0  # giây, hai tín hiệu sát nhau thì chỉ chụp một ảnh


def save_photo(camera):
    """Chụp một ảnh 1920x1080 (dùng chung khóa với /capture để không giành camera)."""
    PHOTO_DIR.mkdir(exist_ok=True)
    path = PHOTO_DIR / time.strftime("mau-%Y%m%d-%H%M%S.jpg")
    with stream_server.still_lock:
        camera.capture_file(str(path), name="main", format="jpeg")
    print("Đã chụp", path.name, flush=True)
    return path


async def capture_loop(camera, wanted, reply):
    """Mỗi tín hiệu trong hàng chờ: chụp, rồi báo hub."""
    last = 0.0
    while True:
        await wanted.get()
        if time.monotonic() - last < MIN_GAP:
            await reply()  # vẫn báo xong để hub không phải chờ hết giờ
            continue
        try:
            await asyncio.to_thread(save_photo, camera)
        except Exception as error:  # camera lỗi cũng phải trả lời, hub đừng đứng chờ
            print("Chụp lỗi:", error, flush=True)
        last = time.monotonic()
        await reply()


async def run_without_hub(camera):
    print("Bấm Enter để chụp thử, Ctrl+C để thoát.")
    while True:
        await asyncio.to_thread(input)
        await asyncio.to_thread(save_photo, camera)


async def run_with_hub(camera):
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

                async def reply():
                    try:
                        await client.write_gatt_char(HUB_CHAR, WRITE_STDIN + DONE, response=True)
                    except Exception as error:
                        print("Không báo lại được cho hub:", error, flush=True)

                await client.start_notify(HUB_CHAR, on_notify)
                print("Đã nối hub. Bấm nút giữa trên hub để chạy photo_trigger.", flush=True)
                worker = asyncio.create_task(capture_loop(camera, wanted, reply))
                try:
                    while client.is_connected:
                        await asyncio.sleep(1)
                finally:
                    worker.cancel()
            print("Mất kết nối hub, nối lại...", flush=True)
        except Exception as error:
            print("Lỗi Bluetooth:", error, flush=True)
            await asyncio.sleep(3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-hub", action="store_true", help="thử camera bằng phím Enter, không cần hub")
    args = parser.parse_args()

    camera = stream_server.start_camera()
    server = ThreadingHTTPServer(("0.0.0.0", 81), stream_server.Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        asyncio.run(run_without_hub(camera) if args.no_hub else run_with_hub(camera))
    except KeyboardInterrupt:
        pass
    finally:
        camera.stop_recording()


if __name__ == "__main__":
    main()
