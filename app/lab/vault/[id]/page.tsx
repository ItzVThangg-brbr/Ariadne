import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabChat } from "@/components/chat/lab-chat";
import { LabChatProvider } from "@/components/chat/lab-chat-bridge";
import { SpecimenEditor } from "@/components/lab/vault/specimen-editor";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor, getSpecimen, listSites } from "@/lib/data";
import { isMock } from "@/lib/data/db";

export const metadata: Metadata = { title: "Sửa hiện vật" };

export default async function VaultEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor) notFound();

  const { id } = await params;
  const specimen = await getSpecimen(id, actor);
  // Kho riêng: chỉ tác giả được sửa ở đây.
  if (!specimen || specimen.authorId !== actor.id) notFound();
  const sites = await listSites(actor);

  return (
    <>
      <PageHeader lab title="Sửa hiện vật" description={`${specimen.code} · ${specimen.name}`} />
      {/* Hai cột: biểu mẫu bên trái, trợ lý AI cố định bên phải (màn nhỏ: nút nổi). */}
      <LabChatProvider>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <SpecimenEditor specimen={specimen} sites={sites} userId={actor.id} mockMode={isMock()} />
          <LabChat context="specimen" specimenId={specimen.id} dock />
        </div>
      </LabChatProvider>
    </>
  );
}
