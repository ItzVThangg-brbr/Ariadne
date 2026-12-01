import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabChat } from "@/components/chat/lab-chat";
import { LabChatProvider } from "@/components/chat/lab-chat-bridge";
import { CaptureWizard } from "@/components/lab/capture/capture-wizard";
import { MAX_SHOTS } from "@/components/lab/capture/types";
import { PageHeader } from "@/components/page-header";
import { AI_PROMPT_LABELS } from "@/lib/ai-prompts";
import { requireRole } from "@/lib/auth";
import { getActor, getSettings, listSites } from "@/lib/data";
import { getCaptures, type Capture } from "@/lib/data/captures";
import { isMock } from "@/lib/data/db";

export const metadata: Metadata = { title: "Chụp mẫu" };

export default async function CapturePage({ searchParams }: PageProps<"/lab/capture">) {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor) notFound();

  const [settings, sites] = await Promise.all([getSettings(), listSites(actor)]);
  // Ảnh lấy từ Thư viện ảnh robot (?from=id1,id2). Lỗi thì bỏ qua, vẫn chụp mới được.
  const { from } = await searchParams;
  const ids = typeof from === "string" ? from.split(",").filter(Boolean).slice(0, MAX_SHOTS) : [];
  let library: Capture[] = [];
  if (ids.length > 0) {
    try {
      library = await getCaptures(actor, ids);
    } catch (error) {
      console.error("[lab/capture] không nạp được ảnh thư viện:", error);
    }
  }
  // Danh sách mẫu prompt: khóa lấy từ cài đặt, nhãn tiếng Việt lấy từ AI_PROMPT_LABELS.
  const prompts = Object.keys(settings.aiPrompts).map((key) => ({ key, label: AI_PROMPT_LABELS[key] ?? key }));

  return (
    <>
      <PageHeader lab title="Chụp mẫu & phân tích AI" description="Kết quả lưu vào kho riêng để chỉnh sửa trước khi đăng." />
      {/* Hai cột: biểu mẫu bên trái, trợ lý AI cố định bên phải (màn nhỏ: nút nổi). */}
      <LabChatProvider>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <CaptureWizard
            key={ids.join(",")}
            userId={actor.id}
            mockMode={isMock()}
            sites={sites}
            prompts={prompts}
            library={library}
          />
          <LabChat context="capture" dock />
        </div>
      </LabChatProvider>
    </>
  );
}
