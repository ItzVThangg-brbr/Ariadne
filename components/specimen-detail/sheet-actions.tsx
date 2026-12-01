"use client";

import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";
import type { Specimen } from "@/lib/data/types";
import { specimensToRows } from "@/lib/specimen-csv";

export function SheetActions({ specimen }: { specimen: Specimen }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => window.print()}>
        <Printer aria-hidden />
        In / Lưu PDF
      </Button>
      <Button type="button" variant="outline" onClick={() => downloadCsv(`${specimen.code}.csv`, specimensToRows([specimen]))}>
        <Download aria-hidden />
        Tải CSV
      </Button>
    </div>
  );
}
