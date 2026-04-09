import { createAdminClient } from "@/lib/db/client";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const salonId = req.nextUrl.searchParams.get("salonId");
  if (!salonId) return NextResponse.json([], { status: 400 });
  const admin = createAdminClient();
  const { data } = await admin
    .from("services")
    .select(
      "id, name, description, duration_min, price_cents, sort_order, service_categories(id, name, sort_order)",
    )
    .eq("salon_id", salonId)
    .eq("is_active", true);

  const sorted = (data ?? []).sort((a: any, b: any) => {
    const aCatOrder = a.service_categories?.sort_order ?? 999;
    const bCatOrder = b.service_categories?.sort_order ?? 999;
    if (aCatOrder !== bCatOrder) return aCatOrder - bCatOrder;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });

  return NextResponse.json(
    sorted.map((s: any) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      duration_min: s.duration_min,
      price_cents: s.price_cents,
      category_name: s.service_categories?.name ?? null,
    })),
  );
}
