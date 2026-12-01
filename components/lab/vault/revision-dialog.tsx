"use client";

import { useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { listRevisionsAction } from "@/lib/actions/specimens";
import type { SpecimenRevision } from "@/lib/data/types";
import { formatDateTime } from "@/components/lab/vault/format";

type State = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; items: SpecimenRevision[] };

/** Hộp thoại lịch sử chỉnh sửa của một hiện vật; tải dữ liệu khi mở. */
export function RevisionDialog({ specimenId, name }: { specimenId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function load() {
    setState({ kind: "loading" });
    try {
      const result = await listRevisionsAction(specimenId);
      setState(result.ok ? { kind: "ready", items: result.data } : { kind: "error", message: result.error });
    } catch {
      setState({ kind: "error", message: "Không tải được lịch sử, vui lòng thử lại." });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <DialogTrigger
        render={<Button type="button" variant="ghost" size="icon-sm" aria-label={`Lịch sử chỉnh sửa: ${name}`} title="Lịch sử chỉnh sửa" />}
      >
        <History aria-hidden />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Lịch sử chỉnh sửa</DialogTitle>
          <DialogDescription className="break-words">{name}</DialogDescription>
        </DialogHeader>

        {(state.kind === "loading" || state.kind === "idle") && (
          <div className="space-y-2" role="status" aria-label="Đang tải lịch sử">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {state.kind === "error" && (
          <div className="space-y-2" role="alert">
            <p className="text-sm text-destructive">{state.message}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw aria-hidden />
              Thử lại
            </Button>
          </div>
        )}

        {state.kind === "ready" &&
          (state.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có chỉnh sửa nào được ghi lại.</p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {state.items.map((rev) => (
                <li key={rev.id} className="rounded-lg border border-border p-2.5">
                  <p className="text-sm">{rev.summary}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {rev.editorName} · {formatDateTime(rev.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          ))}
      </DialogContent>
    </Dialog>
  );
}
