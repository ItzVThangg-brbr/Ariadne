import type { Metadata } from "next";
import { MonitorPanel } from "@/components/lab/monitor/monitor-panel";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Giám sát" };

export default async function MonitorPage() {
  await requireRole("expert");
  const s = await getSettings();

  return (
    <>
      <PageHeader lab title="Giám sát trực tiếp" description="Theo dõi môi trường lúc khảo sát mẫu." />
      <MonitorPanel
        settings={{
          humidityMin: s.humidityMin,
          humidityMax: s.humidityMax,
          tempMin: s.tempMin,
          tempMax: s.tempMax,
          staleSeconds: s.staleSeconds,
        }}
      />
    </>
  );
}
