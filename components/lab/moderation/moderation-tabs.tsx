"use client";

import { useState } from "react";
import { FeedbackPanel } from "@/components/lab/moderation/feedback-panel";
import { PendingPanel } from "@/components/lab/moderation/pending-panel";
import { ReportsPanel } from "@/components/lab/moderation/reports-panel";
import { RequestsPanel } from "@/components/lab/moderation/requests-panel";
import { ErrorState } from "@/components/lab/moderation/section-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActionResult } from "@/lib/actions/guard";
import type { FeedbackEntry, Page, ProfileView, Report, Specimen } from "@/lib/data/types";

/** Kết quả tải từng phần: một phần lỗi không làm hỏng các phần còn lại. */
type Section<T> = ActionResult<T>;

interface ModerationTabsProps {
  pending: Section<Specimen[]>;
  /** Mọi báo cáo (đang mở và đã xử lý). */
  reports: Section<Report[]>;
  feedback: Section<Page<FeedbackEntry>>;
  requests: Section<ProfileView[]>;
}

function CountBadge({ value }: { value: string | number | null }) {
  if (value === null) return null;
  return (
    <span className="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary tabular-nums">{value}</span>
  );
}

export function ModerationTabs(props: ModerationTabsProps) {
  const [pending, setPending] = useState(props.pending.ok ? props.pending.data : []);
  const [reports, setReports] = useState(props.reports.ok ? props.reports.data : []);
  const [feedback, setFeedback] = useState(props.feedback.ok ? props.feedback.data : { items: [], nextCursor: null });

  const openReports = reports.filter((r) => r.status === "open").length;
  const requestCount = props.requests.ok ? props.requests.data.length : null;

  return (
    <Tabs defaultValue="pending" className="gap-4">
      {/* Cuộn ngang trên điện thoại thay vì làm vỡ bố cục. */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <TabsList className="w-max">
          <TabsTrigger value="pending" className="gap-2 px-3">
            Chờ duyệt <CountBadge value={props.pending.ok ? pending.length : null} />
          </TabsTrigger>
          <TabsTrigger value="reports" className="gap-2 px-3">
            Báo cáo <CountBadge value={props.reports.ok ? openReports : null} />
          </TabsTrigger>
          <TabsTrigger value="feedback" className="gap-2 px-3">
            Góp ý{" "}
            <CountBadge value={props.feedback.ok ? `${feedback.items.length}${feedback.nextCursor ? "+" : ""}` : null} />
          </TabsTrigger>
          <TabsTrigger value="requests" className="gap-2 px-3">
            Yêu cầu quyền <CountBadge value={requestCount} />
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="pending">
        {props.pending.ok ? (
          <PendingPanel items={pending} onResolved={(id) => setPending((list) => list.filter((s) => s.id !== id))} />
        ) : (
          <ErrorState message={props.pending.error} />
        )}
      </TabsContent>

      <TabsContent value="reports">
        {props.reports.ok ? (
          <ReportsPanel
            reports={reports}
            onResolved={(id, status) => setReports((list) => list.map((r) => (r.id === id ? { ...r, status } : r)))}
          />
        ) : (
          <ErrorState message={props.reports.error} />
        )}
      </TabsContent>

      <TabsContent value="feedback">
        {props.feedback.ok ? (
          <FeedbackPanel
            items={feedback.items}
            nextCursor={feedback.nextCursor}
            onLoaded={(page) =>
              setFeedback((cur) => ({
                items: [...cur.items, ...page.items.filter((i) => !cur.items.some((c) => c.id === i.id))],
                nextCursor: page.nextCursor,
              }))
            }
          />
        ) : (
          <ErrorState message={props.feedback.error} />
        )}
      </TabsContent>

      <TabsContent value="requests">
        {props.requests.ok ? <RequestsPanel requests={props.requests.data} /> : <ErrorState message={props.requests.error} />}
      </TabsContent>
    </Tabs>
  );
}
