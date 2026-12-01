import {
  Bot,
  Gem,
  Globe,
  Landmark,
  Link2,
  Megaphone,
  MessageCircle,
  Mountain,
  Radio,
  RadioTower,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  bot: Bot,
  gem: Gem,
  globe: Globe,
  landmark: Landmark,
  link: Link2,
  megaphone: Megaphone,
  message: MessageCircle,
  mountain: Mountain,
  radio: Radio,
  tower: RadioTower,
  scan: ScanSearch,
  shield: ShieldCheck,
  sparkles: Sparkles,
  "wifi-off": WifiOff,
  wrench: Wrench,
  zap: Zap,
};

/** Biểu tượng nằm trong ô tròn màu nhạt, dùng chung cho các thẻ ở trang chủ. */
export function IconBadge({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles;
  return (
    <span
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary ${className ?? ""}`}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}
