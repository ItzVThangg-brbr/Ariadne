"use client";

import { createContext, useContext, useMemo, useState } from "react";

// Cầu nối giữa biểu mẫu hiện vật và trợ lý AI: biểu mẫu "đăng" nội dung đang điền, trợ lý đọc để tư vấn.
// Tách hai context (hàm ghi và giá trị) để biểu mẫu chỉ cần hàm ghi, không bị vẽ lại mỗi khi nội dung đổi.

type SetSample = (sample: string | null) => void;

const SetSampleContext = createContext<SetSample>(() => {});
const SampleContext = createContext<string | null>(null);

export function LabChatProvider({ children }: { children: React.ReactNode }) {
  const [sample, setSample] = useState<string | null>(null);
  // setSample của useState luôn ổn định nên giá trị này không đổi giữa các lần vẽ.
  const setter = useMemo<SetSample>(() => (s) => setSample(s), []);
  return (
    <SetSampleContext.Provider value={setter}>
      <SampleContext.Provider value={sample}>{children}</SampleContext.Provider>
    </SetSampleContext.Provider>
  );
}

/** Dành cho biểu mẫu: ghi nội dung đang điền. Ngoài LabChatProvider thì không làm gì. */
export const useSetLabChatSample = () => useContext(SetSampleContext);

/** Dành cho trợ lý: đọc nội dung biểu mẫu đang điền (null nếu không có). */
export const useLabChatSample = () => useContext(SampleContext);
