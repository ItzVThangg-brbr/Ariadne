// Firebase Realtime Database cho số liệu cảm biến DHT11 (ESP32-C5 ghi ở /sensors/dht1 và /sensors/dht2).
// Chỉ chạy phía client, khởi tạo lười (chỉ nạp SDK khi có người đăng ký nghe).
// Thiếu cấu hình Firebase thì chạy bộ phát số giả lập để giao diện vẫn xem thử được.

export type SensorReading = {
  id: 1 | 2;
  temperature: number;
  humidity: number;
  /** Mốc thời gian cập nhật, epoch mili giây. */
  updatedAt: number;
};

// Phải đọc từng biến NEXT_PUBLIC_* theo tên đầy đủ thì Next mới nhúng được vào bản build.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured: boolean = Boolean(
  config.apiKey && config.databaseURL && config.projectId && config.appId,
);

const SENSOR_PATHS: { id: 1 | 2; key: string }[] = [
  { id: 1, key: "dht1" },
  { id: 2, key: "dht2" },
];

/** Cảm biến không cập nhật quá ngần này thì không tính vào trung bình của readSensorsOnce. */
const ALIVE_MS = 60_000;

// ---------- Giá trị thật ----------

function toNumber(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** Chuẩn hóa mốc thời gian: ESP32 có thể ghi giây hoặc mili giây; không hợp lệ thì dùng giờ nhận. */
function normalizeTime(value: unknown): number {
  const n = toNumber(value);
  if (n === null) return Date.now();
  if (n > 1e12) return n; // mili giây
  if (n > 1e9) return n * 1000; // giây
  return Date.now(); // có vẻ là thời gian chạy của vi điều khiển, không dùng được
}

function parseSnapshot(raw: unknown): SensorReading[] {
  if (!raw || typeof raw !== "object") return [];
  const data = raw as Record<string, unknown>;
  const out: SensorReading[] = [];
  for (const { id, key } of SENSOR_PATHS) {
    const node = data[key];
    if (!node || typeof node !== "object") continue;
    const rec = node as Record<string, unknown>;
    const temperature = toNumber(rec.temperature);
    const humidity = toNumber(rec.humidity);
    if (temperature === null || humidity === null) continue;
    out.push({ id, temperature, humidity, updatedAt: normalizeTime(rec.updatedAt) });
  }
  return out;
}

async function getDb() {
  const [{ getApp, getApps, initializeApp }, { getDatabase }] = await Promise.all([
    import("firebase/app"),
    import("firebase/database"),
  ]);
  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  return getDatabase(app);
}

// ---------- Giá trị giả lập ----------

const MOCK_BASE = [
  { id: 1 as const, temperature: 27.3, humidity: 62 },
  { id: 2 as const, temperature: 26.1, humidity: 66 },
];

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

/** Đi bộ ngẫu nhiên quanh giá trị gốc, kéo nhẹ về gốc để số không trôi quá xa. */
function stepMock(prev: { temperature: number; humidity: number }, base: { temperature: number; humidity: number }) {
  const temperature = prev.temperature + (Math.random() - 0.5) * 0.3 + (base.temperature - prev.temperature) * 0.05;
  const humidity = prev.humidity + (Math.random() - 0.5) * 2 + (base.humidity - prev.humidity) * 0.05;
  return { temperature: clamp(temperature, 5, 45), humidity: clamp(humidity, 20, 95) };
}

function subscribeMock(cb: (readings: SensorReading[]) => void): () => void {
  let state = MOCK_BASE.map((b) => ({ id: b.id, temperature: b.temperature, humidity: b.humidity }));
  const emit = () => {
    state = state.map((s, i) => ({ id: s.id, ...stepMock(s, MOCK_BASE[i]) }));
    const now = Date.now();
    cb(state.map((s) => ({ id: s.id, temperature: s.temperature, humidity: s.humidity, updatedAt: now })));
  };
  emit();
  const timer = setInterval(emit, 2000);
  return () => clearInterval(timer);
}

// ---------- API công khai ----------

/** Đăng ký nghe số liệu; trả về hàm hủy. Mỗi lần có thay đổi, cb nhận danh sách các cảm biến đang có dữ liệu. */
export function subscribeSensors(cb: (readings: SensorReading[]) => void): () => void {
  if (typeof window === "undefined") return () => {};
  if (!isFirebaseConfigured) return subscribeMock(cb);

  let cancelled = false;
  let off: (() => void) | null = null;

  void (async () => {
    try {
      const [db, { onValue, ref }] = await Promise.all([getDb(), import("firebase/database")]);
      if (cancelled) return;
      off = onValue(
        ref(db, "sensors"),
        (snap) => cb(parseSnapshot(snap.val())),
        (error) => console.error("[firebase] Không đọc được cảm biến:", error),
      );
    } catch (error) {
      console.error("[firebase] Không khởi tạo được Firebase:", error);
    }
  })();

  return () => {
    cancelled = true;
    off?.();
  };
}

/** Đọc một lần, trả trung bình các cảm biến còn sống (null nếu không có số liệu). */
export async function readSensorsOnce(): Promise<{ temperature: number | null; humidity: number | null }> {
  let readings: SensorReading[] = [];
  if (!isFirebaseConfigured) {
    readings = await new Promise<SensorReading[]>((resolve) => {
      const stop = subscribeMock((r) => {
        resolve(r);
        // gọi stop sau khi nhận giá trị đầu tiên (chạy ở microtask kế tiếp)
        queueMicrotask(() => stop());
      });
    });
  } else {
    try {
      const [db, { get, ref }] = await Promise.all([getDb(), import("firebase/database")]);
      const snap = await get(ref(db, "sensors"));
      readings = parseSnapshot(snap.val());
    } catch (error) {
      console.error("[firebase] Không đọc được cảm biến:", error);
    }
  }
  const now = Date.now();
  const alive = readings.filter((r) => now - r.updatedAt <= ALIVE_MS);
  if (alive.length === 0) return { temperature: null, humidity: null };
  const avg = (pick: (r: SensorReading) => number) =>
    Math.round((alive.reduce((sum, r) => sum + pick(r), 0) / alive.length) * 10) / 10;
  return { temperature: avg((r) => r.temperature), humidity: avg((r) => r.humidity) };
}
