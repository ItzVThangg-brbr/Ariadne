import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SmartImage } from "@/components/smart-image";
import { buttonVariants } from "@/components/ui/button";
import type { Role } from "@/lib/roles";
import { ORGS, PARTNER_LOGOS, PROJECT } from "@/lib/site-content";
import { cn } from "@/lib/utils";

const enter = "animate-in fade-in slide-in-from-bottom-4 duration-700 fill-mode-both motion-reduce:animate-none";

export function Hero({ role }: { role: Role }) {
  return (
    <section id="du-an" className="scroll-mt-28 grid items-center gap-8 pt-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-12">
      <div className="space-y-6">
        <h1 translate="no" className={cn("text-5xl font-extrabold tracking-tight text-primary sm:text-6xl lg:text-7xl", enter)}>
          {PROJECT.name}
        </h1>
        <p className={cn("text-xl font-bold text-balance sm:text-2xl", enter)} style={{ animationDelay: "100ms" }}>
          {PROJECT.tagline}
        </p>
        <p className={cn("max-w-xl leading-relaxed text-muted-foreground", enter)} style={{ animationDelay: "180ms" }}>
          {PROJECT.description}
        </p>

        <div className={cn("flex flex-wrap gap-3", enter)} style={{ animationDelay: "260ms" }}>
          {role === "guest" ? (
            <Link href="/auth?tab=register" className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full px-6 text-base")}>
              Thử ngay <ArrowRight />
            </Link>
          ) : (
            <Link href="/community" className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full px-6 text-base")}>
              Vào cộng đồng <ArrowRight />
            </Link>
          )}
        </div>

        {/* Logo đơn vị đồng hành và cuộc thi, chỉ có logo (kiểu khu nhà tài trợ) */}
        <ul className={cn("flex flex-wrap gap-3 pt-2", enter)} style={{ animationDelay: "340ms" }} aria-label="Đơn vị đồng hành và cuộc thi">
          {PARTNER_LOGOS.map((p) => (
            <li key={p.name} className="h-16 w-28">
              <SmartImage src={p.logo} alt={`Logo ${p.name}`} fit="contain" compact fallback={p.name === ORGS.contest.name ? "HNUE" : undefined} className="size-full bg-transparent" />
            </li>
          ))}
        </ul>
      </div>

      {/* Ảnh robot không nền (PNG trong suốt); các ô và đường nối chỉ bộ phận sẽ thêm sau. */}
      <div className={cn("relative mx-auto w-full max-w-xl", enter)} style={{ animationDelay: "200ms" }}>
        <SmartImage
          src="/images/robot/robot-v4.png"
          alt="Robot ARIADNE phiên bản 4"
          fit="contain"
          priority
          className="aspect-[4/3] w-full bg-transparent [&_img]:drop-shadow-[0_24px_36px_rgba(120,60,30,0.25)]"
        />
      </div>
    </section>
  );
}
