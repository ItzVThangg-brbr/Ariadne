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

### Cách đơn giản nhất: hub chỉ gửi tín hiệu, Pi stream và chụp

| Thiết bị | File | Việc làm |
|---|---|---|
| Hub SPIKE | `spike-hub/send_photo_signal.py` | Mỗi lần chạy chương trình thì gửi một tín hiệu `PHOTO`, không làm gì khác |
| Raspberry Pi | `pi-camera/camera_pi.py` | Stream `/stream`, `/capture` ở cổng 81 **và** chụp ảnh khi nhận tín hiệu |

```bash
sudo apt install -y python3-picamera2 python3-bleak
sudo systemctl stop ariadne-camera          # camera chỉ cho một chương trình dùng
cd ~/ariadne                                # chép camera_pi.py vào đây
sudo python3 camera_pi.py --no-hub          # bước 1: chỉ stream, mở http://<IP Pi>:81/stream xem
sudo python3 camera_pi.py                   # bước 2: stream + nghe hub
```

Bước 2: nạp `send_photo_signal.py` bằng Pybricks Code, **ngắt Pybricks Code khỏi hub**, đợi Pi in
"Đã nối hub", rồi bấm nút giữa trên hub để chạy (mỗi lần chạy chụp một ảnh). Pi in "Đã chụp mau-....jpg", ảnh nằm trong
`~/ariadne/anh/`. Muốn tự chạy khi bật nguồn: trong `ariadne-camera.service` đổi `stream_server.py` thành
`camera_pi.py` và thêm `bluetooth` vào `SupplementaryGroups` (`video bluetooth`).

Hai cách bên dưới (A và B) làm thêm việc bám line, báo lại cho hub; không cần nếu chỉ muốn chụp theo nút.

### Robot tự báo camera chụp ảnh

Hai cách chụp tự động, **chọn một** (camera chỉ cho một chương trình dùng):

| | Ai quyết định chụp | Hub chạy | Pi chạy |
|---|---|---|---|
| A. Bám line + khối đỏ | Pi (thấy khối đỏ bằng camera) | `line_follow.py` | `track_red.py` |
| B. Hub báo camera | Hub (nút, định kỳ hoặc miếng đỏ dưới cảm biến) | `photo_trigger.py` | `photo_on_signal.py` |

Cách B: hub in `PHOTO` (Pybricks gửi qua Bluetooth), Pi chụp rồi gửi lại `D`, hub cho robot đi tiếp.
Quá 6 giây không có `D` thì hub tự đi tiếp.

```bash
sudo apt install -y python3-picamera2 python3-bleak
sudo systemctl stop ariadne-camera
cd ~/ariadne                                    # chép stream_server.py và photo_on_signal.py vào đây
sudo python3 photo_on_signal.py --no-hub        # bước 1: bấm Enter, xem ảnh vào ~/ariadne/anh/
sudo python3 photo_on_signal.py                 # bước 2: chạy thật
```

Trước bước 2: nạp `spike-hub/photo_trigger.py` bằng Pybricks Code, **ngắt Pybricks Code khỏi hub**, đợi Pi báo
"Đã nối hub" rồi bấm nút giữa trên hub. Thử đầu tiên: đặt `FOLLOW_LINE = False` (robot đứng yên), bấm nút
**phải** trên hub, Pi phải in "Đã chụp ..." và hub hiện số ảnh. Sau đó mới bật bám line, `INTERVAL_S` hoặc
`MARKER_RED` ở đầu file. Hub hiện chữ `X` nghĩa là Pi không trả lời. Ảnh đưa lên web bằng nút tải lên ở
trang Thư viện ảnh.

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
