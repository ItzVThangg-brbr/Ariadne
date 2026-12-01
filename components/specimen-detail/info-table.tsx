import Link from "next/link";
import { Bot, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Specimen } from "@/lib/data/types";
import { formatDate, formatDimensions } from "./format";

interface Row {
  label: string;
  value: React.ReactNode;
}

interface InfoTableProps {
  specimen: Specimen;
  /** Slug di chỉ để liên kết về danh sách cộng đồng đã lọc; null thì chỉ hiện tên. */
  siteSlug: string | null;
}

/** Bảng mô tả gọn: trường rỗng bị ẩn, không bao giờ hiện "null". */
export function InfoTable({ specimen: s, siteSlug }: InfoTableProps) {
  const has = (v: string | null | undefined): v is string => typeof v === "string" && v.trim() !== "";

  const siteValue = has(s.siteName) ? (
    siteSlug ? (
      <Link href={`/community?site=${encodeURIComponent(siteSlug)}`} className="text-primary underline-offset-4 hover:underline">
        {s.siteName}
      </Link>
    ) : (
      s.siteName
    )
  ) : null;

  const env: string[] = [];
  if (typeof s.temperature === "number") env.push(`${s.temperature}°C`);
  if (typeof s.humidity === "number") env.push(`độ ẩm ${s.humidity}%`);

  const candidates: { label: string; value: React.ReactNode }[] = [
    { label: "Mã kiểm kê", value: s.code },
    { label: "Tên hiện vật", value: s.name },
    { label: "Tên gọi khác", value: has(s.otherNames) ? s.otherNames : null },
    { label: "Loại hình", value: has(s.category) ? s.category : null },
    { label: "Chất liệu", value: has(s.material) ? s.material : null },
    { label: "Thời kỳ", value: has(s.period) ? s.period : null },
    { label: "Niên đại", value: has(s.ageEstimate) ? s.ageEstimate : null },
    { label: "Di chỉ", value: siteValue },
    { label: "Ghi chú vị trí", value: has(s.locationNote) ? s.locationNote : null },
    { label: "Kích thước", value: formatDimensions(s.dimensions) },
    { label: "Tình trạng", value: has(s.condition) ? s.condition : null },
    { label: "Hoa văn, chữ khắc", value: has(s.decoration) ? s.decoration : null },
    { label: "Chức năng", value: has(s.function) ? s.function : null },
    { label: "Hoàn cảnh phát hiện", value: has(s.provenance) ? s.provenance : null },
    { label: "Môi trường lúc chụp", value: env.length > 0 ? env.join(", ") : null },
    { label: "Người đóng góp", value: has(s.authorName) ? s.authorName : null },
    { label: "Ngày đăng", value: formatDate(s.publishedAt) },
  ];
  const rows: Row[] = candidates.filter((r) => r.value !== null && r.value !== "");

  return (
    <div className="space-y-4">
      {has(s.description) && <p className="text-sm leading-relaxed whitespace-pre-wrap">{s.description}</p>}

      <dl className="divide-y divide-border/60 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[7.5rem_1fr] gap-x-3 py-2 sm:grid-cols-[9rem_1fr]">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="min-w-0 break-words">{r.value}</dd>
          </div>
        ))}
      </dl>

      {s.ai && (
        <div className="rounded-xl bg-secondary/60 p-3 text-sm ring-1 ring-white/70">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            <Bot className="size-4 text-primary" aria-hidden />
            Gợi ý bởi AI, độ tin cậy {Math.round(s.ai.confidence * 100)}%
          </p>
          <p className="mt-2">
            {s.ai.verified ? (
              <Badge variant="outline" className="border-success text-success">
                <ShieldCheck aria-hidden /> Đã được nhà khảo cổ xác nhận
              </Badge>
            ) : (
              <Badge variant="outline" className="border-warning text-warning">
                <ShieldAlert aria-hidden /> Chưa được nhà khảo cổ xác nhận
              </Badge>
            )}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Kết quả AI chỉ mang tính tham khảo, chỉ có giá trị khi được nhà khảo cổ xác nhận.
          </p>
        </div>
      )}
    </div>
  );
}
