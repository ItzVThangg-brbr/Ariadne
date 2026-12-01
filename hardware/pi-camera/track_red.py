#!/usr/bin/env python3
"""Tìm khối đỏ, bảo hub SPIKE dừng, xoay camera vào giữa, chụp ảnh rồi cho đi tiếp.

Chạy thay cho stream_server.py (vẫn có /stream và /capture ở cổng 81):
  sudo systemctl stop ariadne-camera
  sudo python3 track_red.py --no-hub    # chỉ thử nhận màu, không cần hub
  sudo python3 track_red.py             # chạy thật với spike-hub/line_follow.py

Cần: sudo apt install -y python3-picamera2 python3-opencv python3-bleak
CHƯA chạy thử trên thiết bị thật.
"""

import argparse
import asyncio
import time
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import cv2

import stream_server

HUB_NAME = "Pybricks Hub"  # tên hub trong Pybricks
HUB_CHAR = "c5f50002-8280-46da-89f4-6d8051e4aeef"  # kênh lệnh Bluetooth của Pybricks

# Các số cần chỉnh khi thử trên sa bàn
FRAME_W, FRAME_H = 320, 180
MIN_AREA = 300  # khối nhỏ hơn (điểm ảnh) thì bỏ qua; tăng nếu dừng quá sớm
CENTER_BAND = 0.15  # lệch dưới 15% nửa khung coi là đã vào giữa
HOLD_SECONDS = 0.8  # ở giữa đủ lâu thì chụp
TRACK_LIMIT = 8.0  # quá thời gian này thì bỏ qua mẫu
PHOTO_DIR = Path(__file__).with_name("anh")


def find_red(bgr):
    """Trả về (độ lệch ngang -1..1, diện tích) của khối đỏ lớn nhất, hoặc None."""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    # Màu đỏ nằm ở hai đầu thang màu nên phải ghép hai khoảng.
    mask = cv2.inRange(hsv, (0, 120, 60), (10, 255, 255)) | cv2.inRange(hsv, (170, 120, 60), (180, 255, 255))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, None)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    biggest = max(contours, key=cv2.contourArea)
    area = cv2.contourArea(biggest)
    if area < MIN_AREA:
        return None
    x, _, w, _ = cv2.boundingRect(biggest)
    return ((x + w / 2) - bgr.shape[1] / 2) / (bgr.shape[1] / 2), area


def read_frame(camera):
    yuv = camera.capture_array("lores")
    bgr = cv2.cvtColor(yuv, cv2.COLOR_YUV420p2BGR)
    return cv2.resize(bgr, (FRAME_W, FRAME_H))


def save_photo(camera):
    PHOTO_DIR.mkdir(exist_ok=True)
    path = PHOTO_DIR / time.strftime("mau-%Y%m%d-%H%M%S.jpg")
    with stream_server.still_lock:
        camera.capture_file(str(path), name="main", format="jpeg")
    print("Đã chụp", path)


async def track(camera, send):
    seen = 0  # số khung liên tiếp thấy đỏ
    tracking = False
    waiting_clear = False  # vừa chụp xong: đợi khối đỏ khuất rồi mới tìm tiếp
    started = last_seen = 0.0
    centered_since = None

    while True:
        target = find_red(read_frame(camera))
        now = time.monotonic()
        if target:
            last_seen = now

        if waiting_clear:
            if now - last_seen > 1.5:
                waiting_clear = False
        elif not tracking:
            seen = seen + 1 if target else 0
            if seen >= 3:  # tránh dừng vì một khung nhiễu
                print("Thấy khối đỏ, dừng robot")
                await send(b"S")
                tracking, started, centered_since = True, now, None
                await asyncio.sleep(0.4)  # đợi robot đứng hẳn
                continue
        else:
            done = False
            if now - started > TRACK_LIMIT or now - last_seen > 2.0:
                print("Không canh được mẫu, đi tiếp")
                done = True
            elif target:
                offset = target[0]
                if abs(offset) > CENTER_BAND:
                    centered_since = None
                    await send(b"R" if offset > 0 else b"L")
                    await asyncio.sleep(0.25)  # đợi mô-tơ xoay xong, hình hết nhòe
                else:
                    centered_since = centered_since or now
                    await send(b"S")  # giữ hub đứng yên
                    if now - centered_since >= HOLD_SECONDS:
                        save_photo(camera)
                        done = True
            if done:
                await send(b"G")
                tracking, waiting_clear, seen = False, True, 0
                last_seen = time.monotonic()

        await asyncio.sleep(0.1)


async def run(camera, no_hub):
    if no_hub:
        async def show(command):
            print("Lệnh:", command.decode())

        await track(camera, show)
        return

    from bleak import BleakClient, BleakScanner

    print("Đang tìm hub...")
    device = await BleakScanner.find_device_by_name(HUB_NAME, timeout=20)
    if device is None:
        raise SystemExit("Không thấy hub. Bật hub, ngắt Pybricks Code khỏi hub rồi chạy lại.")

    async with BleakClient(device) as client:
        async def send(command):
            try:
                # 0x06 = ghi vào stdin của chương trình đang chạy trên hub
                await client.write_gatt_char(HUB_CHAR, b"\x06" + command, response=True)
            except Exception as error:
                print("Không gửi được lệnh (đã bấm nút chạy trên hub chưa?):", error)

        print("Đã nối hub. Bấm nút giữa trên hub để chạy line_follow.")
        await track(camera, send)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-hub", action="store_true")
    args = parser.parse_args()

    camera = stream_server.start_camera()
    server = ThreadingHTTPServer(("0.0.0.0", 81), stream_server.Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        asyncio.run(run(camera, args.no_hub))
    except KeyboardInterrupt:
        pass
    finally:
        camera.stop_recording()


if __name__ == "__main__":
    main()
