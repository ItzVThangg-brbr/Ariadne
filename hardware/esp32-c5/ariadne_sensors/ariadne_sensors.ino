// ARIADNE: ESP32-C5 đọc 2 DHT11 và ghi lên Firebase Realtime Database, có đăng nhập.
// Dùng cùng luật ở hardware/firebase/database.rules.json (chỉ tài khoản thiết bị được ghi).
// Thư viện: "DHT sensor library" (Adafruit). Điền secrets.h (chép từ secrets.example.h).

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
#include "secrets.h"

DHT dht1(4, DHT11);  // chân DATA: đổi theo mạch thật
DHT dht2(5, DHT11);

const unsigned long SEND_EVERY_MS = 2000;
const unsigned long TOKEN_LIFE_MS = 50UL * 60UL * 1000UL;  // token sống 60 phút, đổi sớm

String idToken;
unsigned long tokenAt = 0;
unsigned long lastSend = 0;

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(500);
}

// Đăng nhập tài khoản thiết bị (Firebase Authentication, Email/Password).
bool signIn() {
  WiFiClientSecure client;
  client.setInsecure();  // nguyên mẫu: không kiểm chứng chỉ máy chủ
  HTTPClient http;
  if (!http.begin(client, String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + API_KEY))
    return false;
  http.addHeader("Content-Type", "application/json");
  String body = String("{\"email\":\"") + DEVICE_EMAIL + "\",\"password\":\"" + DEVICE_PASSWORD +
                "\",\"returnSecureToken\":true}";
  int code = http.POST(body);
  String response = http.getString();
  http.end();
  if (code != 200) {
    Serial.printf("Dang nhap Firebase loi %d\n", code);
    return false;
  }
  int key = response.indexOf("\"idToken\"");
  if (key < 0) return false;
  int start = response.indexOf('"', response.indexOf(':', key) + 1) + 1;
  int end = response.indexOf('"', start);
  idToken = response.substring(start, end);
  tokenAt = millis();
  return idToken.length() > 0;
}

void send(const char* node, DHT& sensor) {
  float h = sensor.readHumidity();
  float t = sensor.readTemperature();
  if (isnan(h) || isnan(t)) return;  // đọc lỗi thì bỏ lượt này

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, String(DATABASE_URL) + "/sensors/" + node + ".json?auth=" + idToken)) return;
  String body = "{\"temperature\":" + String(t, 1) + ",\"humidity\":" + String(h, 0) +
                ",\"updatedAt\":{\".sv\":\"timestamp\"}}";  // Firebase tự ghi giờ máy chủ
  int code = http.PUT(body);
  if (code == 401) idToken = "";  // token hết hạn: đăng nhập lại ở lượt sau
  if (code != 200) Serial.printf("Ghi %s loi %d\n", node, code);
  http.end();
}

void setup() {
  Serial.begin(115200);
  dht1.begin();
  dht2.begin();
  connectWifi();
}

void loop() {
  if (millis() - lastSend < SEND_EVERY_MS) return;
  lastSend = millis();
  connectWifi();
  if (WiFi.status() != WL_CONNECTED) return;
  if (idToken.length() == 0 || millis() - tokenAt > TOKEN_LIFE_MS) {
    if (!signIn()) return;
  }
  send("dht1", dht1);
  send("dht2", dht2);
}
