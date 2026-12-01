"use server";

import { z } from "zod";
import { listPublished } from "@/lib/data/specimens";
import type { Page, Specimen } from "@/lib/data/types";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";

// Chỉ export hàm async trong file "use server".
const loadMoreSchema = z.object({
  // id di chỉ (không phải slug), "unknown" hoặc bỏ trống = mọi di chỉ
  siteId: z.string().trim().max(64).optional(),
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  period: z.string().trim().max(100).optional(),
  cursor: z.string().trim().max(500).optional(),
});

/** Tải thêm một trang hiện vật đã đăng; người xem lấy từ phiên đăng nhập ở server. */
export async function loadMoreSpecimens(raw: unknown): Promise<ActionResult<Page<Specimen>>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const p = loadMoreSchema.parse(raw);
    return listPublished(
      {
        siteId: p.siteId || undefined,
        q: p.q || undefined,
        category: p.category || undefined,
        period: p.period || undefined,
        cursor: p.cursor || undefined,
      },
      actor,
    );
  });
}
