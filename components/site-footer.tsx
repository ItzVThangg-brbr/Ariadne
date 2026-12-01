import Link from "next/link";
import { ORGS, PROJECT } from "@/lib/site-content";

export function SiteFooter() {
  return (
    <footer className="px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div className="glass mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-heading text-base font-bold text-primary">{PROJECT.name}</p>
          <p>
            Mã đội {PROJECT.teamCode} · {PROJECT.teamName}
          </p>
          <p>
            {ORGS.hsrl.name} × {ORGS.school.name}
          </p>
        </div>
        <div className="space-y-1 sm:text-right">
          <p>Dự án học sinh · STEM</p>
          <p>
            <Link href={ORGS.school.website} className="underline-offset-4 hover:underline" target="_blank" rel="noreferrer">
              hoangmaistarschool.edu.vn
            </Link>{" "}
            · Hotline {ORGS.school.hotline}
          </p>
        </div>
      </div>
    </footer>
  );
}
