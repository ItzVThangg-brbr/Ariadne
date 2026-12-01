# Chương trình Pybricks cho hub SPIKE Prime: bám line, nghe lệnh từ Raspberry Pi.
# Lệnh: S = dừng, L / R = xoay camera một nấc, G = camera về giữa và đi tiếp.
# Khi bấm chạy, camera phải đang nhìn THẲNG về trước.
# CHƯA chạy thử trên thiết bị thật.

from pybricks.hubs import PrimeHub
from pybricks.parameters import Direction, Port
from pybricks.pupdevices import ColorSensor, Light, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import StopWatch, wait
from uselect import poll
from usys import stdin

# Sửa cho đúng robot của đội
left = Motor(Port.A, Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
camera = Motor(Port.C)
sensor = ColorSensor(Port.F)  # cảm biến màu nhìn xuống line
lights = [Light(Port.D), Light(Port.E)]

drive = DriveBase(left, right, wheel_diameter=40, axle_track=120)  # mm

# Các số cần chỉnh khi thử
THRESHOLD = 50  # (độ sáng trên nền trắng + trên line đen) / 2
SPEED = 80  # mm/s
KP = 1.5  # robot lắc thì giảm, trượt khỏi line thì tăng; bẻ ngược thì đổi dấu
CAMERA_STEP = 5  # độ mỗi lệnh
CAMERA_DIR = 1  # đổi thành -1 nếu camera xoay ngược hướng mẫu vật
PI_TIMEOUT = 5000  # ms không có lệnh khi đang dừng thì tự đi tiếp

hub = PrimeHub()
keyboard = poll()
keyboard.register(stdin)

camera.reset_angle(0)
for light in lights:
    light.on(100)

angle = 0
stopped = False
clock = StopWatch()


def resume():
    global angle, stopped
    angle = 0
    camera.run_target(200, 0)
    stopped = False


while True:
    while keyboard.poll(0):
        command = stdin.read(1)
        clock.reset()
        if command == "S":
            stopped = True
            drive.stop()
        elif command in ("L", "R") and stopped:
            step = CAMERA_STEP if command == "R" else -CAMERA_STEP
            angle = max(-90, min(90, angle + step * CAMERA_DIR))
            camera.run_target(150, angle, wait=False)
        elif command == "G":
            resume()

    if not stopped:
        drive.drive(SPEED, KP * (sensor.reflection() - THRESHOLD))
    elif clock.time() > PI_TIMEOUT:
        resume()

    wait(10)
