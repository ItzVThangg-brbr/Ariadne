"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Download, PackageOpen, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RowActions } from "@/components/lab/vault/row-actions";
import { formatDateTime } from "@/components/lab/vault/format";
import { SmartImage } from "@/components/smart-image";
import { StatusBadge } from "@/components/status-badge";
import { downloadCsv } from "@/lib/csv";
import { specimensToRows } from "@/lib/specimen-csv";
import type { Specimen, SpecimenStatus } from "@/lib/data/types";
import { normalize } from "@/lib/text";
import { cn } from "@/lib/utils";

type Filter = "all" | SpecimenStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "draft", label: "Nháp" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "approved", label: "Đã đăng" },
  { value: "rejected", label: "Bị từ chối" },
];

/** Danh sách kho riêng: lọc theo trạng thái, tìm không dấu, bảng hành động. */
export function VaultList({ specimens }: { specimens: Specimen[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: specimens.length, draft: 0, pending: 0, approved: 0, rejected: 0 };
    for (const s of specimens) c[s.status] += 1;
    return c;
  }, [specimens]);

  const visible = useMemo(() => {
    const tokens = normalize(query).split(/\s+/).filter(Boolean);
    return specimens.filter((s) => {
      if (filter !== "all" && s.status !== filter) return false;
      if (tokens.length === 0) return true;
      const haystack = normalize([s.code, s.name, s.otherNames, s.category, s.siteName].filter(Boolean).join(" "));
      return tokens.every((t) => haystack.includes(t));
    });
  }, [specimens, filter, query]);

  if (specimens.length === 0) {
    return (
      <div className="glass mx-auto flex max-w-lg flex-col items-center gap-3 rounded-2xl p-8 text-center">
        <PackageOpen className="size-10 text-muted-foreground" aria-hidden />
        <h2 className="font-heading text-lg font-semibold">Kho riêng đang trống</h2>
        <p className="text-sm text-muted-foreground">
          Chụp một hiện vật, để AI gợi ý thông tin rồi lưu nháp. Nháp nằm ở đây cho đến khi bạn đăng.
        </p>
        <Link href="/lab/capture" className={buttonVariants({ size: "lg" })}>
          <Camera aria-hidden />
          Chụp mẫu
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="group" aria-label="Lọc theo trạng thái" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => {
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/60 hover:bg-muted",
                )}
              >
                {f.label}
                <span className={cn("text-xs tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {counts[f.value]}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          className="md:ml-auto"
          disabled={visible.length === 0}
          onClick={() => downloadCsv("ariadne-kho-hien-vat.csv", specimensToRows(visible))}
        >
          <Download aria-hidden />
          Xuất CSV ({visible.length})
        </Button>

        <div className="relative w-full md:max-w-xs">
          <Label htmlFor="vault-search" className="sr-only">
            Tìm trong kho riêng
          </Label>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="vault-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, mã, loại, di chỉ..."
            className="h-9 pl-8"
            autoComplete="off"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="glass flex flex-col items-center gap-2 rounded-2xl p-8 text-center">
          <p className="text-sm text-muted-foreground">Không có hiện vật nào khớp bộ lọc.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
          >
            Xóa bộ lọc
          </Button>
        </div>
      ) : (
        <div className="glass overflow-hidden rounded-2xl">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">
                  <span className="sr-only">Ảnh</span>
                </TableHead>
                <TableHead className="hidden sm:table-cell">Mã</TableHead>
                <TableHead>Tên</TableHead>
                <TableHead className="hidden md:table-cell">Loại</TableHead>
                <TableHead className="hidden lg:table-cell">Di chỉ</TableHead>
                <TableHead className="hidden sm:table-cell">Trạng thái</TableHead>
                <TableHead className="hidden md:table-cell">Cập nhật</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((s) => {
                const image = s.images.find((i) => i.isPrimary) ?? s.images[0];
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      {image ? (
                        <SmartImage src={image.url} alt={image.alt || s.name} compact className="size-10 rounded-md" />
                      ) : (
                        <div className="size-10 rounded-md bg-secondary/60" aria-hidden />
                      )}
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">{s.code}</TableCell>
                    <TableCell className="min-w-40 max-w-64 whitespace-normal align-top sm:align-middle">
                      <Link href={`/lab/vault/${s.id}`} className="font-medium hover:text-primary hover:underline">
                        {s.name}
                      </Link>
                      {s.status === "rejected" && s.rejectedReason && (
                        <p className="mt-0.5 text-xs text-destructive">Lý do: {s.rejectedReason}</p>
                      )}
                      {/* Điện thoại: mã, trạng thái và hành động nằm dưới tên */}
                      <div className="mt-1.5 space-y-1.5 sm:hidden">
                        <p className="font-mono text-xs text-muted-foreground">{s.code}</p>
                        <StatusBadge status={s.status} />
                        <RowActions specimen={s} />
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{s.category ?? "Chưa phân loại"}</TableCell>
                    <TableCell className="hidden lg:table-cell">{s.siteName ?? "Chưa rõ vị trí"}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{formatDateTime(s.updatedAt)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <RowActions specimen={s} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
