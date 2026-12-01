import { Badge } from "@/components/ui/badge";
import type { SpecimenStatus } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const STATUS: Record<SpecimenStatus, { label: string; className: string }> = {
  approved: { label: "Đã đăng", className: "border-success text-success" },
  pending: { label: "Chờ duyệt", className: "border-warning text-warning" },
  draft: { label: "Nháp", className: "border-border text-muted-foreground" },
  rejected: { label: "Từ chối", className: "border-destructive text-destructive" },
};

export function StatusBadge({ status }: { status: SpecimenStatus }) {
  const { label, className } = STATUS[status];
  return (
    <Badge variant="outline" className={cn("bg-transparent", className)}>
      {label}
    </Badge>
  );
}
