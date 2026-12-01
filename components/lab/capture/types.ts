/** Một ảnh đã chụp hoặc chọn ở bước 1 (chưa tải lên). */
export interface Shot {
  id: string;
  file: File;
  /** URL xem trước (object URL), phải revoke khi bỏ ảnh. */
  url: string;
  source: "camera" | "upload";
}

export interface PromptOption {
  key: string;
  label: string;
}

/** Số ảnh tối đa của một hiện vật. */
export const MAX_SHOTS = 8;

/** Độ dài tối đa của ghi chú về mẫu ở bước chụp. */
export const NOTE_MAX = 500;
