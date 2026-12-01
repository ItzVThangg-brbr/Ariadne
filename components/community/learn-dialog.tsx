"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink } from "lucide-react";
import { SpecimenChat } from "@/components/chat/specimen-chat";
import { SpecimenGallery } from "@/components/specimen-detail/gallery";
import { InfoTable } from "@/components/specimen-detail/info-table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Specimen } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** Chế độ tìm hiểu: ảnh, thông tin và chatbot của một hiện vật trong một cửa sổ, không rời trang đang xem. */
export function LearnDialog({ specimen: s, className }: { specimen: Specimen; className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" variant="outline" className={cn("w-full", className)} aria-label={`Tìm hiểu về ${s.name}`}>
            <BookOpen aria-hidden />
            Tìm hiểu
          </Button>
        }
      />
      <DialogContent className="max-h-[92dvh] max-w-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 sm:max-w-5xl sm:p-6">
        <div className="space-y-2 pr-8">
          <DialogTitle className="font-heading text-2xl font-bold">{s.name}</DialogTitle>
          <DialogDescription className="sr-only">Hình ảnh, thông tin và hướng dẫn viên AI của hiện vật.</DialogDescription>
          <div className="flex flex-wrap gap-1">
            {s.category && <Badge variant="secondary">{s.category}</Badge>}
            {s.period && <Badge variant="secondary">{s.period}</Badge>}
            {s.siteName && <Badge variant="outline">{s.siteName}</Badge>}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <div className="min-w-0 space-y-4">
            <SpecimenGallery images={s.images} name={s.name} />
            <InfoTable specimen={s} siteSlug={null} />
          </div>
          <div className="min-w-0 space-y-3 lg:sticky lg:top-0">
            <SpecimenChat specimenId={s.id} specimenName={s.name} />
            <Link href={`/community/${s.id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
              <ExternalLink aria-hidden />
              Mở trang đầy đủ (bình luận, thích, phiếu)
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
