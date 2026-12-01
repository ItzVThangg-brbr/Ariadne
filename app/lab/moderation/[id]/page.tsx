import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ModerationEdit } from "@/components/lab/moderation/moderation-edit";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { requireRole } from "@/lib/auth";
import { getActor, getSpecimen, listSites } from "@/lib/data";
import { isMock } from "@/lib/data/db";

export const metadata: Metadata = { title: "Sửa đóng góp" };

export default async function ModerationEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor || actor.role !== "expert") redirect("/community");

  const { id } = await params;
  const specimen = await getSpecimen(id, actor);
  if (!specimen) notFound();
  const sites = await listSites(actor);

  return (
    <>
      <PageHeader
        lab
        title={`Sửa: ${specimen.name}`}
        description={`${specimen.code} · đóng góp bởi ${specimen.authorName}`}
      />
      <div className="mb-5 space-y-2">
        <StatusBadge status={specimen.status} />
        {specimen.status === "rejected" && specimen.rejectedReason && (
          <p className="text-sm text-muted-foreground">Lý do từ chối: {specimen.rejectedReason}</p>
        )}
      </div>
      <ModerationEdit specimen={specimen} sites={sites} userId={actor.id} mockMode={isMock()} />
    </>
  );
}
