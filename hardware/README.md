# Phần cứng ARIADNE

| Bộ phận | Thiết bị | Mã |
|---|---|---|
| Di chuyển, xoay camera | LEGO SPIKE Prime + Pybricks | trên hub |
| Camera | IMX219 + Raspberry Pi Zero 2 W | `pi-camera/` |
| Nhiệt độ, độ ẩm | 2 DHT11 + ESP32-C5 | `esp32-c5/` |
| Luật bảo vệ số liệu | Firebase Realtime Database | `firebase/` |

Mã ở đây **chưa chạy thử trên thiết bị thật**. Chạy thử rồi mới dùng trong buổi thi, và giữ lại bản đang chạy được.

## 1. Camera trên Raspberry Pi

```bash
sudo apt install -y python3-picamera2
mkdir -p ~/ariadne            # chép stream_server.py vào đây
sudo python3 ~/ariadne/stream_server.py
```

Trên máy cùng mạng mở `http://<IP Pi>:81/stream` và `http://<IP Pi>:81/capture`.
Trên web, nhập địa chỉ camera chỉ gồm IP (ví dụ `192.168.1.50`).

Tự chạy khi bật nguồn (sửa tên người dùng trong tệp `.service` nếu không phải `pi`):

```bash
sudo cp ariadne-camera.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ariadne-camera
journalctl -u ariadne-camera -f
```

Giật hoặc treo (Pi chỉ có 512 MB RAM): `--width 640 --height 480 --bitrate 8000000`.

### Bám line và chụp khối đỏ

Gồm `spike-hub/line_follow.py` (nạp lên hub bằng Pybricks) và `pi-camera/track_red.py` (chạy trên Pi,
để cùng thư mục với `stream_server.py`).

```bash
sudo apt install -y python3-opencv python3-bleak
sudo systemctl stop ariadne-camera        # camera chỉ cho một chương trình dùng
cd ~/ariadne
sudo python3 track_red.py --no-hub        # bước 1: đưa khối đỏ trước camera, xem lệnh in ra
sudo python3 track_red.py                 # bước 2: chạy thật
```

Trước bước 2: nạp `line_follow.py`, **ngắt Pybricks Code khỏi hub**, đợi Pi báo đã nối rồi bấm nút giữa trên hub.
Ảnh lưu trong `~/ariadne/anh/`, đưa lên web bằng nút tải lên ở trang Thư viện ảnh.

## 2. Khóa quyền ghi số liệu Firebase

Làm đúng thứ tự, nếu đổi luật trước thì mạch đang chạy sẽ không ghi được nữa.

1. Firebase Console → Authentication → bật **Email/Password** → tạo một người dùng cho thiết bị, chép **User UID**.
2. Trong `esp32-c5/ariadne_sensors/`, chép `secrets.example.h` thành `secrets.h` và điền.
3. Nạp `ariadne_sensors.ino` cho ESP32-C5 (đổi chân 4, 5 nếu mạch khác), xem Serial Monitor không báo lỗi.
4. Thay `THAY_BANG_UID_THIET_BI` trong `firebase/database.rules.json` bằng UID ở bước 1, dán vào
   Realtime Database → Rules → Publish.
5. Mở trang Giám sát: số vẫn cập nhật là xong.

Nên tắt đăng ký tài khoản mới trong Authentication → Settings → User actions.

## 3. Cơ sở dữ liệu web

Chạy `../supabase/sql/50-history-library.sql` trong SQL Editor của Supabase (một lần), để có lịch sử
nhiệt ẩm và thư viện ảnh.
