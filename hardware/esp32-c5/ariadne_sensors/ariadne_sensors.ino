// ARIADNE: ESP32-C5 đọc 2 DHT11 và ghi lên Firebase Realtime Database, có đăng nhập.
// Dùng cùng luật ở hardware/firebase/database.rules.json (chỉ tài khoản thiết bị được ghi).
// Thư viện: "DHT sensor library" (Adafruit). Điền secrets.h (chép từ secrets.example.h).

#include <WiFi.h>              // kết nối Wi-Fi
#include <WiFiClientSecure.h>   // kết nối HTTPS (Firebase chỉ nhận https)
#include <HTTPClient.h>         // gửi yêu cầu HTTP (POST đăng nhập, PUT ghi số liệu)
#include <DHT.h>                // đọc cảm biến DHT11
#include "secrets.h"            // Wi-Fi, khóa Firebase, tài khoản thiết bị (không đưa lên git)

// Hai cảm biến DHT11: số là GPIO nối với chân DATA. Đổi cho khớp mạch thật.
DHT dht1(4, DHT11);  // cảm biến 1 -> GPIO 4
DHT dht2(5, DHT11);  // cảm biến 2 -> GPIO 5

const unsigned long SEND_EVERY_MS = 1000;  // DHT11 đo tối đa 1 lần/giây, không đặt nhỏ hơn
const unsigned long TOKEN_LIFE_MS = 50UL * 60UL * 1000UL;  // token sống 60 phút, đổi sớm

String idToken;               // token đăng nhập Firebase, gắn vào mỗi lần ghi
unsigned long tokenAt = 0;    // thời điểm (millis) lấy token, để biết khi nào đổi mới
unsigned long lastSend = 0;   // thời điểm (millis) của lượt gửi gần nhất

// Nối Wi-Fi nếu chưa nối. Chờ tối đa 40 x 0,5 giây = 20 giây; hết giờ thì bỏ,
// vòng lặp sau sẽ thử lại.
void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;  // đã nối rồi thì không làm gì
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("Dang ket noi Wi-Fi '%s'...\n", WIFI_SSID);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(500);
  if (WiFi.status() == WL_CONNECTED)
    Serial.printf("Da ket noi Wi-Fi, IP %s\n", WiFi.localIP().toString().c_str());
  else
    Serial.println("Ket noi Wi-Fi that bai (kiem tra SSID, mat khau, mang 2.4 GHz)");
}

// Đăng nhập tài khoản thiết bị (Firebase Authentication, Email/Password).
bool signIn() {
  WiFiClientSecure client;
  client.setInsecure();  // nguyên mẫu: không kiểm chứng chỉ máy chủ
  HTTPClient http;
  if (!http.begin(client, String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + API_KEY))
    return false;
  http.addHeader("Content-Type", "application/json");
  // Nội dung gửi: email + mật khẩu của tài khoản thiết bị, xin Firebase trả về token.
  String body = String("{\"email\":\"") + DEVICE_EMAIL + "\",\"password\":\"" + DEVICE_PASSWORD +
                "\",\"returnSecureToken\":true}";
  int code = http.POST(body);
  String response = http.getString();
  http.end();
  if (code != 200) {  // 400 thường là sai khóa API, email hoặc mật khẩu
    Serial.printf("Dang nhap Firebase loi %d\n", code);
    return false;
  }
  // Lấy giá trị "idToken" từ chuỗi JSON trả về bằng cách tìm cặp dấu nháy sau nó
  // (cách này nhẹ, không cần thư viện JSON).
  int key = response.indexOf("\"idToken\"");
  if (key < 0) return false;
  int start = response.indexOf('"', response.indexOf(':', key) + 1) + 1;
  int end = response.indexOf('"', start);
  idToken = response.substring(start, end);
  tokenAt = millis();
  if (idToken.length() > 0) Serial.println("Da dang nhap Firebase");
  return idToken.length() > 0;
}

// Đọc một cảm biến rồi ghi kết quả lên Firebase tại /sensors/<node>
// (ví dụ /sensors/dht1). Mỗi lần ghi đè giá trị cũ, nên web luôn thấy số mới nhất.
void send(const char* node, DHT& sensor) {
  float h = sensor.readHumidity();     // độ ẩm (%)
  float t = sensor.readTemperature();  // nhiệt độ (°C)
  if (isnan(h) || isnan(t)) {  // đọc lỗi thì bỏ lượt này
    Serial.printf("%s: DHT loi (kiem tra chan DATA, nguon, dien tro keo len)\n", node);
    return;
  }
  Serial.printf("%s: %.1f C, %.0f %%\n", node, t, h);

  WiFiClientSecure client;
  client.setInsecure();  // nguyên mẫu: không kiểm chứng chỉ máy chủ
  HTTPClient http;
  // Địa chỉ ghi gồm token (?auth=...) để luật Firebase biết đây là tài khoản thiết bị.
  if (!http.begin(client, String(DATABASE_URL) + "/sensors/" + node + ".json?auth=" + idToken)) return;
  String body = "{\"temperature\":" + String(t, 1) + ",\"humidity\":" + String(h, 0) +
                ",\"updatedAt\":{\".sv\":\"timestamp\"}}";  // Firebase tự ghi giờ máy chủ
  int code = http.PUT(body);
  if (code == 401) idToken = "";  // token hết hạn: đăng nhập lại ở lượt sau
  if (code != 200) Serial.printf("Ghi %s loi %d\n", node, code);
  else Serial.printf("Ghi %s len Firebase OK\n", node);
  http.end();
}

// Chạy một lần khi bật nguồn hoặc nhấn RESET.
void setup() {
  Serial.begin(115200);  // Serial Monitor phải đặt cùng tốc độ 115200
  dht1.begin();
  dht2.begin();
  connectWifi();
}

// Chạy lặp mãi. Mỗi SEND_EVERY_MS: kiểm tra Wi-Fi, lấy token nếu thiếu hoặc sắp hết hạn,
// rồi đọc và gửi lần lượt hai cảm biến.
void loop() {
  if (millis() - lastSend < SEND_EVERY_MS) return;  // chưa tới giờ thì thoát, vòng sau kiểm tra lại
  lastSend = millis();
  connectWifi();                                    // mất Wi-Fi thì nối lại
  if (WiFi.status() != WL_CONNECTED) return;        // vẫn chưa nối được: bỏ lượt này
  if (idToken.length() == 0 || millis() - tokenAt > TOKEN_LIFE_MS) {
    if (!signIn()) return;  // chưa có token hoặc đã hết hạn: đăng nhập lại
  }
  send("dht1", dht1);
  send("dht2", dht2);
}
