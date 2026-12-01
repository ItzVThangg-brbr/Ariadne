import type { Metadata } from "next";
import { LogsView } from "@/components/lab/logs/logs-view";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor } from "@/lib/data/actor";
import { listLogs } from "@/lib/data/logs";
import type { LogEntry } from "@/lib/data/types";

export const metadata: Metadata = { title: "Nhật ký" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Lấy một tham số truy vấn dạng chuỗi (bỏ qua mảng), cắt độ dài. */
function pick(value: string | string[] | undefined, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export default async function LogsPage({ searchParams }: PageProps<"/lab/logs">) {
  await requireRole("expert");
  const actor = await getActor();
  const sp = await searchParams;

  const action = pick(sp.action, 100);
  const actorQuery = pick(sp.actor, 80);
  const fromRaw = pick(sp.from, 10);
  const toRaw = pick(sp.to, 10);
  const from = DATE_RE.test(fromRaw) ? fromRaw : "";
  const to = DATE_RE.test(toRaw) ? toRaw : "";

  let items: LogEntry[] = [];
  let nextCursor: string | null = null;
  let error: string | null = null;
  try {
    if (!actor) throw new Error("Chưa đăng nhập");
    const page = await listLogs(actor, {
      action: action || undefined,
      actorQuery: actorQuery || undefined,
      from: from || undefined,
      to: to || undefined,
      limit: 30,
    });
    items = page.items;
    nextCursor = page.nextCursor;
  } catch (err) {
    console.error("[lab/logs] Tải nhật ký:", err);
    error = "Không tải được nhật ký. Vui lòng thử lại.";
  }

  return (
    <>
      <PageHeader lab title="Nhật ký hoạt động" description="Lịch sử thao tác trên hệ thống, mới nhất trước." />
      <LogsView
        // Mount lại khi bộ lọc đổi để danh sách và con trỏ phân trang được đặt lại.
        key={`${action}|${actorQuery}|${from}|${to}`}
        filters={{ action, actorQuery, from, to }}
        initialItems={items}
        initialCursor={nextCursor}
        initialError={error}
      />
    </>
  );
}
