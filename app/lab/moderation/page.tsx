import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModerationTabs } from "@/components/lab/moderation/moderation-tabs";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor, listExpertRequests, listFeedback, listPending, listReports } from "@/lib/data";
import { DataError } from "@/lib/data/errors";
import type { ActionResult } from "@/lib/actions/guard";

export const metadata: Metadata = { title: "Kiểm duyệt" };

/** Tải từng phần riêng để một phần lỗi không làm hỏng cả trang. */
async function load<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof DataError) return { ok: false, error: error.message };
    console.error("[moderation page]", error);
    return { ok: false, error: "Có lỗi xảy ra khi tải dữ liệu, vui lòng thử lại." };
  }
}

export default async function ModerationPage() {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor || actor.role !== "expert") redirect("/community");

  const [pending, reports, feedback, requests] = await Promise.all([
    load(() => listPending(actor)),
    load(() => listReports(actor)),
    load(() => listFeedback(actor)),
    load(() => listExpertRequests(actor)),
  ]);

  return (
    <>
      <PageHeader
        lab
        title="Kiểm duyệt cộng đồng"
        description="Nhà khảo cổ kiểm duyệt đóng góp của thành viên; bài của nhà khảo cổ đăng trực tiếp."
      />
      <ModerationTabs pending={pending} reports={reports} feedback={feedback} requests={requests} />
    </>
  );
}
