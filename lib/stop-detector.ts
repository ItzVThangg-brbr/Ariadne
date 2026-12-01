// Nhận ra "robot vừa dừng" chỉ từ hình camera: hình đang thay đổi nhiều rồi đứng yên một lúc thì chụp.
// Thuần tính toán (không đụng DOM) để kiểm thử được.

export interface StopDetectorOptions {
  /** Khác biệt trung bình (0-255) từ mức này trở lên coi là đang chuyển động. */
  moveThreshold: number;
  /** Dưới mức này coi là đứng yên. */
  stillThreshold: number;
  /** Phải đứng yên liên tục ngần này mili giây mới chụp. */
  stillMs: number;
}

export const DEFAULT_STOP_OPTIONS: StopDetectorOptions = { moveThreshold: 6, stillThreshold: 3, stillMs: 1500 };

export interface StopState {
  /** Đã thấy chuyển động kể từ lần chụp trước. */
  moved: boolean;
  /** Thời điểm bắt đầu đứng yên; null nếu đang không đứng yên. */
  stillSince: number | null;
}

export const INITIAL_STOP_STATE: StopState = { moved: false, stillSince: null };

/** Độ khác nhau trung bình giữa hai khung xám cùng kích thước. */
export function frameDifference(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

export function stepStopDetector(
  state: StopState,
  difference: number,
  now: number,
  options: StopDetectorOptions = DEFAULT_STOP_OPTIONS,
): { state: StopState; capture: boolean } {
  if (difference >= options.moveThreshold) return { state: { moved: true, stillSince: null }, capture: false };
  if (!state.moved) return { state, capture: false };
  if (difference > options.stillThreshold) return { state: { moved: true, stillSince: null }, capture: false };
  const stillSince = state.stillSince ?? now;
  if (now - stillSince >= options.stillMs) return { state: INITIAL_STOP_STATE, capture: true };
  return { state: { moved: true, stillSince }, capture: false };
}
