import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { ContributeForm } from "@/components/contribute/contribute-form";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { getActor, getSpecimen, listSites } from "@/lib/data";
import { isMock } from "@/lib/data/db";
import type { Site, Specimen } from "@/lib/data/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Đóng góp hiện vật" };

export default async function ContributePage({ searchParams }: PageProps<"/community/contribute">) {
  await requireRole("member");
  const actor = await getActor();
  if (!actor) redirect("/auth");

  const params = await searchParams;
  const editId = typeof params.edit === "string" ? params.edit : null;

  let initial: Specimen | null = null;
  let editProblem: string | null = null;
  if (editId) {
    try {
      initial = await getSpecimen(editId, actor);
    } catch {
      initial = null;
    }
    // Chỉ tác giả được sửa, và chỉ khi bài chưa đăng (nháp, chờ duyệt, bị từ chối).
    if (!initial || initial.authorId !== actor.id) {
      initial = null;
      editProblem = "Không tìm thấy bài đóng góp này, hoặc bài không phải của bạn.";
    } else if (initial.status === "approved") {
      initial = null;
      editProblem = "Bài này đã được đăng nên không sửa tại đây được. Hãy liên hệ nhà khảo cổ nếu cần chỉnh.";
    }
  }

  let sites: Site[] = [];
  let sitesFailed = false;
  try {
    sites = await listSites(actor);
  } catch {
    sitesFailed = true;
  }

  const expert = actor.role === "expert";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <Link
        href={editProblem ? "/profile#dong-gop" : "/community"}
        className="inline-flex items-center gap-1 rounded-md text-sm text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden /> {editProblem ? "Về đóng góp của tôi" : "Về cộng đồng"}
      </Link>

      <header className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">{initial ? "Sửa đóng góp" : "Đóng góp hiện vật"}</h1>
        <p className="text-muted-foreground">
          {expert
            ? "Bạn là nhà khảo cổ nên có thể đăng thẳng lên bảo tàng cộng đồng hoặc lưu nháp để hoàn thiện sau."
            : "Chia sẻ hiện vật bạn biết hoặc từng chụp được. Bài sẽ được nhà khảo cổ xem xét trước khi hiện công khai."}
        </p>
      </header>

      {editProblem ? (
        <div role="alert" className="glass space-y-3 p-5 text-sm">
          <p>{editProblem}</p>
          <Link href="/profile#dong-gop" className={cn(buttonVariants({ variant: "outline" }))}>
            Về đóng góp của tôi
          </Link>
        </div>
      ) : (
        <>
          <div className="glass flex gap-3 p-4 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              Cần ít nhất 1 ảnh và tên hiện vật. Chưa biết hiện vật ở hang nào thì để trống di chỉ và ghi chú vị trí.
              {!expert && " Bạn có thể lưu nháp để làm tiếp sau, chỉ khi bấm “Gửi duyệt” bài mới tới nhà khảo cổ."}
            </p>
          </div>

          {sitesFailed && (
            <p role="alert" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
              Chưa tải được danh sách di chỉ. Bạn vẫn có thể đóng góp với phần “Chưa rõ vị trí” và ghi chú vị trí.
            </p>
          )}

          <ContributeForm initial={initial} sites={sites} userId={actor.id} mockMode={isMock()} role={actor.role} />
        </>
      )}
    </div>
  );
}
