"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AiForm } from "@/components/lab/settings/ai-form";
import { CameraSettings } from "@/components/lab/settings/camera-settings";
import type { AiSettingsValues, ThresholdsValues } from "@/components/lab/settings/schemas";
import { SitesManager } from "@/components/lab/settings/sites-manager";
import { ThresholdsForm } from "@/components/lab/settings/thresholds-form";
import type { Site } from "@/lib/data/types";

interface SettingsTabsProps {
  thresholds: ThresholdsValues;
  ai: AiSettingsValues;
  sites: Site[];
  /** Có lỗi khi tải danh sách di chỉ thì hiện thông báo thay vì danh sách. */
  sitesError?: string | null;
}

export function SettingsTabs({ thresholds, ai, sites, sitesError }: SettingsTabsProps) {
  return (
    <Tabs defaultValue="thresholds" className="gap-4">
      {/* Cuộn ngang trên điện thoại */}
      <div className="max-w-full overflow-x-auto pb-1">
        <TabsList className="min-w-max flex-wrap group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="thresholds" className="px-3 py-1.5">
            Ngưỡng cảnh báo
          </TabsTrigger>
          <TabsTrigger value="ai" className="px-3 py-1.5">
            AI và chatbot
          </TabsTrigger>
          <TabsTrigger value="sites" className="px-3 py-1.5">
            Di chỉ
          </TabsTrigger>
          <TabsTrigger value="camera" className="px-3 py-1.5">
            Camera
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="thresholds">
        <ThresholdsForm defaults={thresholds} />
      </TabsContent>
      <TabsContent value="ai">
        <AiForm defaults={ai} />
      </TabsContent>
      <TabsContent value="sites">
        {sitesError ? (
          <div role="alert" className="glass p-5 text-sm text-destructive">
            {sitesError} Hãy tải lại trang để thử lại.
          </div>
        ) : (
          <SitesManager sites={sites} />
        )}
      </TabsContent>
      <TabsContent value="camera">
        <CameraSettings />
      </TabsContent>
    </Tabs>
  );
}
