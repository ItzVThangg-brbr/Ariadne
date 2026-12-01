import type { Metadata } from "next";
import { SettingsTabs } from "@/components/lab/settings/settings-tabs";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { getActor } from "@/lib/data/actor";
import { getSettings } from "@/lib/data/settings";
import { listSites } from "@/lib/data/sites";
import type { Site } from "@/lib/data/types";

export const metadata: Metadata = { title: "Cài đặt" };

export default async function SettingsPage() {
  await requireRole("expert");
  const actor = await getActor();
  const settings = await getSettings();

  let sites: Site[] = [];
  let sitesError: string | null = null;
  try {
    // Nhà khảo cổ nhận tọa độ chính xác.
    sites = await listSites(actor);
  } catch (error) {
    console.error("[lab/settings] Tải di chỉ:", error);
    sitesError = "Không tải được danh sách di chỉ.";
  }

  return (
    <>
      <PageHeader lab title="Cài đặt" description="Ngưỡng cảnh báo, AI, danh sách di chỉ và camera." />
      <SettingsTabs
        thresholds={{
          humidityMin: settings.humidityMin,
          humidityMax: settings.humidityMax,
          tempMin: settings.tempMin,
          tempMax: settings.tempMax,
          staleSeconds: settings.staleSeconds,
        }}
        ai={{ chatDailyLimit: settings.chatDailyLimit, prompts: settings.aiPrompts }}
        sites={sites}
        sitesError={sitesError}
      />
    </>
  );
}
