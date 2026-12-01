#!/usr/bin/env python3
"""Máy chủ camera ARIADNE cho Raspberry Pi Zero 2 W + IMX219.

  http://<IP Pi>:81/stream   luồng MJPEG 1280x720, 30 khung/giây
  http://<IP Pi>:81/capture  một ảnh JPEG 1920x1080

Cổng 81 là cổng "đặc quyền" trên Linux: chạy bằng sudo hoặc dùng ariadne-camera.service.
Cần: sudo apt install -y python3-picamera2
Hạ mức khi giật: python3 stream_server.py --width 640 --height 480 --bitrate 8000000
"""

import argparse
import io
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Condition, Lock

from picamera2 import Picamera2
from picamera2.encoders import MJPEGEncoder
from picamera2.outputs import FileOutput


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
still_lock = Lock()
camera = None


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


def start_camera(width=1280, height=720, fps=30, bitrate=15_000_000):
    """Bật camera và luồng MJPEG (track_red.py cũng dùng hàm này)."""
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
    return camera


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--bitrate", type=int, default=15_000_000)
    parser.add_argument("--port", type=int, default=81)
    args = parser.parse_args()

    start_camera(args.width, args.height, args.fps, args.bitrate)
    print(f"Camera: http://<IP Pi>:{args.port}/stream  ({args.width}x{args.height}@{args.fps})")
    try:
        ThreadingHTTPServer(("0.0.0.0", args.port), Handler).serve_forever()
    finally:
        camera.stop_recording()


if __name__ == "__main__":
    main()
