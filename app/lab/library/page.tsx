import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LibraryView } from "@/components/lab/library/library-view";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor } from "@/lib/data";
import { listCaptures, type Capture } from "@/lib/data/captures";
import { isMock } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";

export const metadata: Metadata = { title: "Thư viện ảnh" };

export default async function LibraryPage() {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor) notFound();

  let initial: Capture[] = [];
  let loadError: string | null = null;
  try {
    initial = await listCaptures(actor);
  } catch (error) {
    console.error("[lab/library]", error);
    loadError = error instanceof DataError ? error.message : "Không tải được thư viện ảnh.";
  }

  return (
    <>
      <PageHeader lab title="Thư viện ảnh robot" description="Ảnh robot chụp khi khảo sát: xem lại, phân tích, tạo hiện vật." />
      <LibraryView initial={initial} userId={actor.id} mockMode={isMock()} loadError={loadError} />
    </>
  );
}
