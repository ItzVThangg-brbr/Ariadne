"use client";

import { Fragment, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterSelect } from "@/components/filter-select";
import { loadMoreLogsAction } from "@/lib/actions/lab-env";
import type { LogEntry } from "@/lib/data/types";
import { LOG_ACTION_LABELS } from "@/lib/taxonomy";

export interface LogFilters {
  action: string;
  actorQuery: string;
  from: string;
  to: string;
}

interface LogsViewProps {
  filters: LogFilters;
  initialItems: LogEntry[];
  initialCursor: string | null;
  /** Lỗi khi tải trang đầu (nếu có). */
  initialError: string | null;
}

const ACTION_ITEMS = [
  { value: "all", label: "Tất cả hành động" },
  ...Object.entries(LOG_ACTION_LABELS).map(([value, label]) => ({ value, label })),
];

const TIME = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : TIME.format(d);
}

function SkeletonRows() {
  return (
    <div className="space-y-2 p-4" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}

export function LogsView({ filters, initialItems, initialCursor, initialError }: LogsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [navPending, startNav] = useTransition();

  // Ô lọc đang nhập (chỉ áp dụng khi bấm Lọc)
  const [action, setAction] = useState(filters.action || "all");
  const [actorQuery, setActorQuery] = useState(filters.actorQuery);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);

  // Danh sách (trang này được mount lại mỗi khi bộ lọc trên URL đổi, nhờ prop key ở trang cha)
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());

  const hasFilter = Boolean(filters.action || filters.actorQuery || filters.from || filters.to);

  function applyFilters(next: { action: string; actorQuery: string; from: string; to: string }) {
    const params = new URLSearchParams();
    if (next.action && next.action !== "all") params.set("action", next.action);
    if (next.actorQuery.trim()) params.set("actor", next.actorQuery.trim());
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    const qs = params.toString();
    startNav(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  function clearFilters() {
    setAction("all");
    setActorQuery("");
    setFrom("");
    setTo("");
    applyFilters({ action: "all", actorQuery: "", from: "", to: "" });
  }

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setMoreError(null);
    const res = await loadMoreLogsAction({
      action: filters.action || undefined,
      actorQuery: filters.actorQuery || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      cursor,
    });
    setLoadingMore(false);
    if (!res.ok) return setMoreError(res.error);
    setItems((prev) => {
      const seen = new Set(prev.map((i) => i.id));
      return [...prev, ...res.data.items.filter((i) => !seen.has(i.id))];
    });
    setCursor(res.data.nextCursor);
  }

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <form
        className="glass grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.3fr_1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters({ action, actorQuery, from, to });
        }}
      >
        <div className="space-y-1.5">
          <Label>Loại hành động</Label>
          <FilterSelect label="Loại hành động" value={action} onChange={setAction} items={ACTION_ITEMS} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="log-actor">Người thực hiện</Label>
          <Input
            id="log-actor"
            value={actorQuery}
            onChange={(e) => setActorQuery(e.target.value)}
            placeholder="Tìm theo tên"
            maxLength={80}
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="log-from">Từ ngày</Label>
          <Input id="log-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="log-to">Đến ngày</Label>
          <Input id="log-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" disabled={navPending}>
            <Search /> Lọc
          </Button>
          {hasFilter && (
            <Button type="button" variant="outline" onClick={clearFilters} disabled={navPending}>
              Xóa lọc
            </Button>
          )}
        </div>
      </form>

      <div className="glass overflow-hidden p-0" aria-busy={navPending}>
        {navPending ? (
          <SkeletonRows />
        ) : initialError ? (
          <div role="alert" className="space-y-3 p-6 text-center text-sm">
            <p className="text-destructive">{initialError}</p>
            <Button variant="outline" onClick={() => startNav(() => router.refresh())}>
              <RefreshCw /> Thử lại
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {hasFilter ? "Không có dòng nhật ký nào khớp bộ lọc." : "Chưa có hoạt động nào được ghi lại."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8 px-3">
                  <span className="sr-only">Chi tiết</span>
                </TableHead>
                <TableHead>Thời gian</TableHead>
                <TableHead>Người</TableHead>
                <TableHead>Hành động</TableHead>
                <TableHead>Đối tượng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((log) => {
                const hasMeta = Object.keys(log.meta).length > 0;
                const expanded = open.has(log.id);
                return (
                  <Fragment key={log.id}>
                    <TableRow>
                      <TableCell className="px-3">
                        {hasMeta && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-expanded={expanded}
                            aria-controls={`meta-${log.id}`}
                            aria-label={expanded ? "Thu gọn chi tiết" : "Xem chi tiết"}
                            onClick={() => toggle(log.id)}
                          >
                            {expanded ? <ChevronDown /> : <ChevronRight />}
                          </Button>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums">{formatTime(log.createdAt)}</TableCell>
                      <TableCell>{log.actorName ?? <span className="text-muted-foreground">Hệ thống</span>}</TableCell>
                      <TableCell>{LOG_ACTION_LABELS[log.action] ?? log.action}</TableCell>
                      <TableCell className="max-w-64 truncate text-muted-foreground">
                        {log.targetType ? `${log.targetType}${log.targetId ? ` · ${log.targetId}` : ""}` : "—"}
                      </TableCell>
                    </TableRow>
                    {expanded && (
                      <TableRow id={`meta-${log.id}`} className="bg-muted/40 hover:bg-muted/40">
                        <TableCell />
                        <TableCell colSpan={4} className="whitespace-normal">
                          <pre className="max-w-full overflow-x-auto py-1 text-xs">{JSON.stringify(log.meta, null, 2)}</pre>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {moreError && (
        <p role="alert" className="text-center text-sm text-destructive">
          {moreError}
        </p>
      )}
      {!navPending && !initialError && cursor && (
        <div className="text-center">
          <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Đang tải..." : moreError ? "Thử lại" : "Tải thêm"}
          </Button>
        </div>
      )}
      {!navPending && !initialError && items.length > 0 && !cursor && (
        <p className="text-center text-xs text-muted-foreground">Đã hiện hết {items.length} dòng.</p>
      )}
    </div>
  );
}
