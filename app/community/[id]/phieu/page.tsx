import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SheetActions } from "@/components/specimen-detail/sheet-actions";
import { formatDate, formatDimensions } from "@/components/specimen-detail/format";
import { getActor, getSpecimen } from "@/lib/data";
import { PROJECT } from "@/lib/site-content";
import { STATUS_TEXT } from "@/lib/specimen-csv";

export const metadata: Metadata = { title: "Phiếu hiện vật" };

/** Phiếu hiện vật một trang để in hoặc lưu PDF. Không in tọa độ và ghi chú vị trí. */
export default async function SpecimenSheetPage({ params }: PageProps<"/community/[id]/phieu">) {
  const { id } = await params;
  const actor = await getActor();
  const s = actor ? await getSpecimen(id, actor) : null;
  if (!s) notFound();

  const env = [
    s.temperature !== null ? `${s.temperature} °C` : null,
    s.humidity !== null ? `độ ẩm ${s.humidity}%` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const rows: [string, string | null | undefined][] = [
    ["Tên gọi khác", s.otherNames],
    ["Loại hình", s.category],
    ["Chất liệu", s.material],
    ["Thời kỳ", s.period],
    ["Niên đại ước tính", s.ageEstimate],
    ["Di chỉ", s.siteName],
    ["Kích thước", formatDimensions(s.dimensions)],
    ["Tình trạng", s.condition],
    ["Hoa văn, chữ khắc", s.decoration],
    ["Chức năng", s.function],
    ["Hoàn cảnh phát hiện", s.provenance],
    ["Môi trường lúc chụp", env || null],
    ["Người ghi", s.authorName],
    ["Ngày tạo", formatDate(s.createdAt)],
    ["Trạng thái", STATUS_TEXT[s.status]],
  ];
  const images = [...s.images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position).slice(0, 4);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/community/${s.id}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Quay lại hiện vật
        </Link>
        <SheetActions specimen={s} />
      </div>

      {/* Luôn nền trắng chữ đen (kể cả giao diện tối) để giống bản in. */}
      <article className="print-sheet space-y-4 rounded-2xl bg-[#fff] p-6 text-[#111] shadow-sm sm:p-8">
        <header className="flex items-start justify-between gap-4 border-b-2 border-[#111] pb-3">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase">{PROJECT.name} · Phiếu hiện vật</p>
            <h1 className="text-2xl font-bold">{s.name}</h1>
          </div>
          <p className="shrink-0 font-mono text-sm">{s.code}</p>
        </header>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {images.map((image, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- bản in, cần tải ngay
              <img
                key={image.id}
                src={image.url}
                alt={image.alt || `${s.name}, ảnh ${i + 1}`}
                className="aspect-[4/3] w-full rounded border border-[#ccc] object-contain"
              />
            ))}
          </div>
        )}

        <table className="w-full border-collapse text-sm">
          <tbody>
            {rows
              .filter(([, v]) => v)
              .map(([label, value]) => (
                <tr key={label} className="border-b border-[#ddd] align-top">
                  <th scope="row" className="w-44 py-1.5 pr-3 text-left font-semibold">
                    {label}
                  </th>
                  <td className="py-1.5">{value}</td>
                </tr>
              ))}
          </tbody>
        </table>

        {s.description && (
          <section>
            <h2 className="mb-1 text-sm font-semibold">Mô tả</h2>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{s.description}</p>
          </section>
        )}

        {s.ai && (
          <p className="text-xs text-[#555]">
            Có sử dụng gợi ý của AI (độ tin cậy {Math.round(s.ai.confidence * 100)}%).{" "}
            {s.ai.verified ? "Nhà khảo cổ đã xác nhận." : "Chưa được nhà khảo cổ xác nhận, chỉ để tham khảo."}
          </p>
        )}
      </article>
    </div>
  );
}
