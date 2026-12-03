# Pybricks: gửi tín hiệu cho Raspberry Pi bắt đầu chụp ảnh. Pi chạy pi-camera/camera_pi.py.
from pybricks.tools import wait

print("PHOTO")  # Pybricks gửi dòng này cho Pi qua Bluetooth
wait(500)  # đợi tín hiệu đi hết rồi chương trình mới kết thúc
