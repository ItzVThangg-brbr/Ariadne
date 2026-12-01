import { Check, ExternalLink, Phone, Trophy } from "lucide-react";
import { DetailBody, ExpandCard } from "@/components/home/expand-card";
import { IconBadge } from "@/components/home/icons";
import { Reveal } from "@/components/reveal";
import { SmartImage } from "@/components/smart-image";
import { TintedIcon } from "@/components/tinted-icon";
import { IDEA, IMPACT, LIMITS, ORGS, PROBLEM, STEPS, STEPS_NOTE, TEAM, TEAM_ACHIEVEMENTS, TEAM_INTRO } from "@/lib/site-content";

export function SectionHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <Reveal className="mb-8 max-w-2xl">
      <div className="space-y-3">
        <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
        {lead && <p className="leading-relaxed text-muted-foreground">{lead}</p>}
      </div>
    </Reveal>
  );
}

function InfoCard({ icon, title, text, delay = 0 }: { icon: string; title: string; text: string; delay?: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <div className="glass glass-lift flex h-full flex-col gap-3 p-5">
        <IconBadge name={icon} />
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
    </Reveal>
  );
}

export function ProblemSection() {
  return (
    <section id="van-de" className="scroll-mt-28">
      <SectionHeading title="Vấn đề cần giải quyết" lead={PROBLEM.lead} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROBLEM.threats.map((t, i) => (
          <Reveal key={t.title} delay={i * 90} className="h-full">
            <ExpandCard
              title={t.title}
              description={t.text}
              face={
                <>
                  <IconBadge name={t.icon} />
                  <h3 className="text-lg font-semibold">{t.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{t.text}</p>
                </>
              }
            >
              <DetailBody content={t.content} research={t.research} />
            </ExpandCard>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-6">
        <ExpandCard
          title={PROBLEM.cave.title}
          description={PROBLEM.cave.text}
          className="sm:p-6"
          face={
            <div className="grid gap-5 sm:grid-cols-[1fr_1.2fr] sm:items-center">
              <SmartImage src={PROBLEM.cave.image} alt="Hang Thẩm Khuyên" className="aspect-video rounded-xl" />
              <div className="space-y-2">
                <h3 className="text-xl font-semibold">{PROBLEM.cave.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{PROBLEM.cave.text}</p>
              </div>
            </div>
          }
        >
          <div className="space-y-1.5">
            <SmartImage src={PROBLEM.cave.image} alt="Hang Thẩm Khuyên" className="aspect-video rounded-2xl" />
            <p className="text-xs text-muted-foreground">{PROBLEM.cave.imageCredit}</p>
          </div>
          <DetailBody content={PROBLEM.cave.content} research={PROBLEM.cave.research} />
        </ExpandCard>
      </Reveal>
      <Reveal className="mt-8">
        <p className="font-heading text-center text-2xl font-semibold text-primary text-balance sm:text-3xl">
          “{PROBLEM.question}”
        </p>
      </Reveal>
    </section>
  );
}

export function IdeaSection() {
  return (
    <section id="y-tuong" className="scroll-mt-28">
      <SectionHeading title="Chúng tôi chọn giải pháp thế nào" lead={IDEA.lead} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {IDEA.criteria.map((c, i) => (
          <InfoCard key={c.title} {...c} delay={i * 80} />
        ))}
      </div>
      <Reveal className="mt-6">
        <div className="glass p-5 sm:p-6">
          <h3 className="mb-4 text-lg font-semibold">Bảng chấm 5 ý tưởng</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-primary/20">
                  <th scope="col" className="py-2 pr-3 text-left">Ý tưởng</th>
                  {["AT", "BT", "LH", "KT", "CP", "Tổng"].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 text-center">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {IDEA.options.map((o) => (
                  <tr key={o.name} className="border-b border-primary/10">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">{o.name}</th>
                    {o.scores.map((n, i) => (
                      <td key={i} className="px-2 py-2 text-center">{n}</td>
                    ))}
                    <td className="px-2 py-2 text-center font-semibold text-primary">{o.scores.reduce((a, b) => a + b, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 rounded-2xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground">{IDEA.result}</p>
        </div>
      </Reveal>
    </section>
  );
}

export function StepsSection() {
  return (
    <section id="cach-hoat-dong" className="scroll-mt-28">
      <SectionHeading title="Cách hoạt động" lead={STEPS_NOTE} />
      <div className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <Reveal key={s.title} delay={i * 110} className="h-full">
            <div className="glass glass-lift relative flex h-full flex-col gap-3 p-5">
              <span className="font-heading absolute top-4 right-5 text-5xl font-bold text-primary/15" aria-hidden>
                {i + 1}
              </span>
              <IconBadge name={s.icon} />
              <h3 className="text-lg font-semibold">
                Bước {i + 1}: {s.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function ImpactSection() {
  return (
    <section id="tac-dong" className="scroll-mt-28">
      <SectionHeading title="Tác động" />
      <div className="grid gap-4 md:grid-cols-3">
        {IMPACT.main.map((m, i) => (
          <InfoCard key={m.title} {...m} delay={i * 90} />
        ))}
      </div>
      <Reveal className="mt-4">
        <div className="glass p-5 sm:p-6">
          <h3 className="text-xl font-semibold">{IMPACT.beyond.title}</h3>
          <p className="mt-1 text-muted-foreground">{IMPACT.beyond.text}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {IMPACT.beyond.tags.map((t) => (
              <li key={t} className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{IMPACT.feedback}</p>
        </div>
      </Reveal>
    </section>
  );
}

export function LimitsSection() {
  const col = (title: string, items: string[]) => (
    <div className="glass p-5 sm:p-6">
      <h3 className="mb-3 text-xl font-semibold">{title}</h3>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section id="huong-di-tiep" className="scroll-mt-28">
      <SectionHeading title="Hạn chế và hướng đi tiếp theo" />
      <Reveal>
        <div className="grid gap-4 md:grid-cols-2">
          {col("Hạn chế hiện tại", LIMITS.limits)}
          {col("Hướng cải tiến", LIMITS.next)}
        </div>
      </Reveal>
    </section>
  );
}

/** Hai chữ cái cuối của tên, ví dụ "Đoàn Diệp Chi" -> "DC". */
function initials(name: string) {
  return name
    .split(" ")
    .slice(-2)
    .map((w) => w[0])
    .join("");
}

export function TeamSection() {
  return (
    <section id="doi-ngu" className="scroll-mt-28">
      <SectionHeading title="Giới thiệu nhóm" lead={TEAM_INTRO} />
      <ul className="-mt-2 mb-6 flex flex-wrap gap-3" aria-label="Thành tích của nhóm">
        {TEAM_ACHIEVEMENTS.map((a, i) => (
          <Reveal key={a} delay={i * 90}>
            <li className="glass flex items-center gap-2.5 rounded-full py-2 pr-5 pl-3 text-sm font-semibold">
              <Trophy className="size-4 shrink-0 text-primary" aria-hidden />
              {a}
            </li>
          </Reveal>
        ))}
      </ul>
      <div className="grid gap-4 sm:grid-cols-3">
        {TEAM.map((m, i) => (
          <Reveal key={m.name} delay={i * 90} className="h-full">
            <ExpandCard
              title={m.name}
              description={`${m.role} · Lớp ${m.grade}`}
              className="items-center text-center"
              face={
                <>
                  <SmartImage src={m.photo} alt={m.name} compact fallback={initials(m.name)} className="size-28 rounded-full" />
                  <div>
                    <h3 className="text-lg font-semibold">{m.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {m.role} · Lớp {m.grade}
                    </p>
                  </div>
                </>
              }
            >
              <SmartImage src={m.photo} alt={m.name} compact fallback={initials(m.name)} className="size-32 rounded-full" />
              <DetailBody paragraphs={m.detail} />
            </ExpandCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function OrgSection() {
  const { hsrl, school } = ORGS;
  return (
    <section id="don-vi" className="scroll-mt-28 space-y-5">
      <SectionHeading title="Đơn vị đồng hành" />

      {/* HSRL: logo to bên trái, giới thiệu bên phải */}
      <Reveal>
        <div className="glass grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:gap-10">
          <SmartImage
            src={hsrl.logo}
            alt="Logo Hung STEM Robotics Lab"
            fit="contain"
            compact
            className="mx-auto aspect-square w-44 bg-transparent md:w-60"
          />
          <div className="space-y-4">
            <h3 className="text-2xl font-bold sm:text-3xl">{hsrl.name}</h3>
            <p className="leading-relaxed text-muted-foreground">{hsrl.intro}</p>
            <ul className="flex flex-wrap gap-2.5">
              {hsrl.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2 rounded-full bg-white/60 py-1.5 pr-4 pl-3 text-sm font-semibold">
                  <Check className="size-4 shrink-0 text-primary" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Reveal>

      {/* Trường: giới thiệu bên trái, ảnh trường bên phải, triết lý giáo dục nằm chung trong ô */}
      <Reveal>
        <div className="glass space-y-8 p-6 sm:p-8">
          <div className="grid items-center gap-6 md:grid-cols-[1.1fr_0.9fr] md:gap-10">
            <div className="space-y-3">
              <h3 className="text-2xl font-bold sm:text-3xl">{school.name}</h3>
              <p className="leading-relaxed text-muted-foreground">{school.intro}</p>
              <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <a href={school.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
                  Website trường <ExternalLink className="size-3.5" aria-hidden />
                </a>
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Phone className="size-3.5" aria-hidden /> {school.hotline}
                </span>
              </p>
            </div>
            <SmartImage src={school.photo} alt="Ảnh trường Ngôi Sao Hoàng Mai" className="aspect-[4/3] rounded-2xl" />
          </div>

          <div className="border-t border-primary/15 pt-8">
            <h4 className="font-heading mb-6 text-xl font-extrabold sm:text-2xl">Triết lý giáo dục</h4>
            <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {school.values.map((v) => (
                <li key={v.title} className="space-y-3">
                  {/* Nhuộm sang màu cam của web, nên SVG gốc màu nào cũng được */}
                  <TintedIcon src={v.icon} label={`Biểu tượng ${v.title}`} className="size-16" />
                  <div>
                    <h5 className="font-heading text-lg leading-tight font-extrabold tracking-wide text-primary uppercase">{v.title}</h5>
                    <p className="text-sm font-semibold">{v.sub}</p>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{v.text}</p>
                </li>
              ))}
              <li className="flex items-center sm:col-span-2 lg:col-span-1">
                <p className="font-heading text-lg leading-relaxed font-bold text-primary italic">{school.quote}</p>
              </li>
            </ul>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
