"use client";

import { Copy, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/lab/moderation/section-state";
import { Button } from "@/components/ui/button";
import type { ProfileView } from "@/lib/data/types";

const SQL_TEMPLATE = "update public.profiles set role = 'expert' where id = '<uuid>';";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Đã sao chép câu SQL.");
  } catch {
    toast.error("Không sao chép được, hãy chọn và sao chép thủ công.");
  }
}

export function RequestsPanel({ requests }: { requests: ProfileView[] }) {
  return (
    <div className="space-y-4">
      <section className="glass-strong space-y-3 rounded-2xl p-4 sm:p-5" aria-labelledby="grant-guide">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 space-y-1">
            <h2 id="grant-guide" className="font-heading text-base font-semibold">
              Cách cấp quyền nhà khảo cổ
            </h2>
            <p className="text-sm text-muted-foreground">
              Website <strong className="text-foreground">không tự cấp quyền</strong>. Việc tick &ldquo;tôi là nhà khảo cổ&rdquo;
              chỉ là một yêu cầu. Sau khi xác minh người đó, hãy vào Supabase, mở SQL Editor và chạy câu lệnh dưới đây
              (thay <code>&lt;uuid&gt;</code> bằng mã thành viên).
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-secondary/70 p-3 text-xs">
            <code>{SQL_TEMPLATE}</code>
          </pre>
          <Button variant="outline" onClick={() => void copyText(SQL_TEMPLATE)}>
            <Copy aria-hidden /> Sao chép
          </Button>
        </div>
      </section>

      {requests.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title="Chưa có yêu cầu quyền nào"
          hint="Thành viên tick “tôi là nhà khảo cổ” khi đăng ký sẽ hiện ở đây."
        />
      ) : (
        <ul className="space-y-3" aria-label="Yêu cầu quyền nhà khảo cổ">
          {requests.map((p) => {
            const sql = SQL_TEMPLATE.replace("<uuid>", p.id);
            return (
              <li key={p.id} className="glass flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium break-words">{p.displayName || "Chưa đặt tên"}</p>
                  <p className="text-xs break-all text-muted-foreground">{p.id}</p>
                  {p.bio && <p className="line-clamp-2 text-sm text-muted-foreground">{p.bio}</p>}
                </div>
                <Button variant="outline" onClick={() => void copyText(sql)}>
                  <Copy aria-hidden /> Sao chép SQL
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
