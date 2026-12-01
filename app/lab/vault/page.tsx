import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabChat } from "@/components/chat/lab-chat";
import { VaultList } from "@/components/lab/vault/vault-list";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor, listByAuthor } from "@/lib/data";

export const metadata: Metadata = { title: "Kho riêng" };

export default async function VaultPage() {
  await requireRole("expert");
  const actor = await getActor();
  if (!actor) notFound();
  // Kho riêng: mỗi nhà khảo cổ một kho, chỉ lấy hiện vật của chính mình.
  const specimens = await listByAuthor(actor.id);

  return (
    <>
      <PageHeader
        lab
        title="Kho khảo cổ riêng"
        description="Mẫu của bạn: chỉnh sửa rồi bấm Đăng để lên cộng đồng ngay, không cần duyệt."
      />
      <VaultList specimens={specimens} />
      <LabChat context="vault" />
    </>
  );
}
