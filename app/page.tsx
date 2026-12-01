import { FeedbackForm } from "@/components/home/feedback-form";
import { GuideTabs } from "@/components/home/guide-tabs";
import { Hero } from "@/components/home/hero";
import { Roadmap } from "@/components/home/roadmap";
import {
  IdeaSection,
  ImpactSection,
  LimitsSection,
  OrgSection,
  ProblemSection,
  SectionHeading,
  StepsSection,
  TeamSection,
} from "@/components/home/sections";
import { Reveal } from "@/components/reveal";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const { role } = await getSession();

  return (
    <div className="space-y-24 sm:space-y-28">
      <Hero role={role} />
      <TeamSection />
      <OrgSection />
      <ProblemSection />
      <IdeaSection />
      <StepsSection />

      <section id="hanh-trinh" className="scroll-mt-28">
        <SectionHeading
          title="Hành trình từ V1 đến V4"
          lead="Bốn phiên bản robot, mỗi phiên bản giải quyết một vấn đề của phiên bản trước. Bấm vào từng mốc để xem chi tiết."
        />
        <Reveal>
          <Roadmap />
        </Reveal>
      </section>

      <ImpactSection />
      <LimitsSection />

      <section id="huong-dan" className="scroll-mt-28">
        <SectionHeading title="Hướng dẫn nhanh sử dụng" lead="Chọn vai trò của bạn để xem các bước bắt đầu." />
        <Reveal>
          <GuideTabs />
        </Reveal>
      </section>

      <section id="gop-y" className="mx-auto w-full max-w-2xl scroll-mt-28">
        <SectionHeading title="Câu hỏi và góp ý" lead="Bạn có thắc mắc hoặc ý tưởng giúp ARIADNE tốt hơn? Hãy cho chúng tôi biết." />
        <Reveal>
          <FeedbackForm />
        </Reveal>
      </section>
    </div>
  );
}
