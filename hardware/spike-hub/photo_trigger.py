# Chương trình Pybricks cho hub SPIKE Prime: robot TỰ báo cho camera (Raspberry Pi) chụp ảnh.
#
# Luồng: hub gặp "lý do chụp" -> dừng robot -> in "PHOTO" (Pybricks gửi qua Bluetooth cho Pi)
#        -> Pi chụp xong gửi lại "D" -> hub cho robot đi tiếp.
# Nếu 6 giây không thấy "D" thì hub tự đi tiếp, robot không bị kẹt.
#
# Lý do chụp (bật, tắt ở nhóm số "Sửa cho đúng" bên dưới):
#   1. Bấm nút PHẢI trên hub          -> chụp ngay (dùng để thử).
#   2. Đủ INTERVAL_S giây              -> chụp định kỳ (đặt 0 để tắt).
#   3. Cảm biến màu thấy miếng ĐỎ      -> chụp tại mốc đánh dấu trên sa bàn (MARKER_RED).
#
# Pi chạy pi-camera/photo_on_signal.py (thay cho track_red.py, hai file không chạy cùng lúc).
# Khác line_follow.py: ở đây hub là bên quyết định chụp, Pi chỉ nghe lệnh và chụp.
# CHƯA chạy thử trên thiết bị thật.

from pybricks.hubs import PrimeHub
from pybricks.parameters import Button, Color, Direction, Port
from pybricks.pupdevices import ColorSensor, Light, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import StopWatch, wait
from uselect import poll
from usys import stdin

# Sửa cho đúng robot của đội (giống line_follow.py)
left = Motor(Port.A, Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
sensor = ColorSensor(Port.F)  # cảm biến màu nhìn xuống sàn
lights = [Light(Port.D), Light(Port.E)]

drive = DriveBase(left, right, wheel_diameter=40, axle_track=120)  # mm

# Các số cần chỉnh khi thử
FOLLOW_LINE = True  # False: robot đứng yên, chỉ dùng để thử việc báo camera
THRESHOLD = 50  # (độ sáng trên nền trắng + trên line đen) / 2
SPEED = 80  # mm/s
KP = 1.5  # robot lắc thì giảm, trượt khỏi line thì tăng; bẻ ngược thì đổi dấu

BUTTON_TRIGGER = True  # nút PHẢI trên hub = chụp ngay
INTERVAL_S = 0  # chụp mỗi chừng này giây khi đang chạy; 0 = tắt
MARKER_RED = False  # True: gặp miếng đỏ trên sa bàn thì chụp
SETTLE_MS = 400  # đợi robot đứng yên hẳn rồi mới báo, ảnh khỏi nhòe
ACK_TIMEOUT = 6000  # ms chờ Pi trả lời "D"
MIN_GAP_MS = 3000  # hai lần chụp cách nhau ít nhất chừng này

hub = PrimeHub()
keyboard = poll()
keyboard.register(stdin)

for light in lights:
    light.on(100)

photos = 0
last_photo = StopWatch()
interval = StopWatch()
was_pressed = False
marker_seen = False


def is_red():
    """Miếng đỏ dưới cảm biến: sắc độ gần 0 hoặc gần 360, đủ đậm và đủ sáng."""
    color = sensor.hsv()
    return (color.h < 15 or color.h > 345) and color.s > 60 and color.v > 30


def request_photo():
    """Dừng robot, báo Pi chụp, chờ Pi xong. Trả về True nếu Pi báo đã chụp."""
    global photos
    drive.stop()
    hub.light.on(Color.BLUE)
    wait(SETTLE_MS)
    while keyboard.poll(0):  # bỏ tín hiệu cũ còn sót
        stdin.read(1)

    print("PHOTO")  # Pybricks gửi dòng này cho Pi qua Bluetooth

    waited = StopWatch()
    done = False
    while waited.time() < ACK_TIMEOUT and not done:
        if keyboard.poll(10) and stdin.read(1) == "D":
            done = True

    photos += 1
    last_photo.reset()
    interval.reset()
    if done:
        hub.display.number(photos % 100)  # số ảnh đã chụp
        hub.light.on(Color.GREEN)
    else:
        hub.display.char("X")  # Pi không trả lời: kiểm tra đã nối Bluetooth và chạy photo_on_signal.py chưa
        hub.light.on(Color.RED)
    wait(300)
    hub.light.on(Color.WHITE)
    return done


hub.display.char("A")  # sẵn sàng
interval.reset()
last_photo.reset()

while True:
    reason = None

    # 1) Nút phải: chỉ tính lúc vừa bấm xuống, giữ nút không chụp liên tục
    pressed = Button.RIGHT in hub.buttons.pressed()
    if BUTTON_TRIGGER and pressed and not was_pressed:
        reason = "nut"
    was_pressed = pressed

    # 2) Định kỳ
    if reason is None and INTERVAL_S > 0 and interval.time() > INTERVAL_S * 1000:
        reason = "dinh-ky"

    # 3) Miếng đỏ: chỉ chụp lúc mới thấy, rời khỏi miếng đỏ mới tính là lần sau
    if MARKER_RED:
        red = is_red()
        if reason is None and red and not marker_seen and last_photo.time() > MIN_GAP_MS:
            reason = "mieng-do"
        marker_seen = red

    # Bấm nút luôn được chụp; lý do tự động phải cách lần trước đủ MIN_GAP_MS
    if reason == "nut" or (reason is not None and last_photo.time() > MIN_GAP_MS):
        request_photo()
    elif reason is not None:
        interval.reset()  # quá sát lần trước: bỏ lượt, tính lại từ giờ

    if FOLLOW_LINE:
        drive.drive(SPEED, KP * (sensor.reflection() - THRESHOLD))

    wait(10)
