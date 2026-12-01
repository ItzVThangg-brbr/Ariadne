import { Badge } from "@/components/ui/badge";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Hiện nhãn "Khu khảo cổ · nội bộ" cho các trang /lab. */
  lab?: boolean;
}

export function PageHeader({ title, description, lab }: PageHeaderProps) {
  return (
    <div className="mb-6 space-y-2">
      {lab && <Badge variant="secondary">🔬 Khu khảo cổ · nội bộ</Badge>}
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  );
}
