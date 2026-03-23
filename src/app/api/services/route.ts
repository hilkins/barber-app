import { createAdminClient } from "@/lib/db/client";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const salonId = req.nextUrl.searchParams.get("salonId");
  if (!salonId) return NextResponse.json([], { status: 400 });
  const admin = createAdminClient();
  const { data } = await admin
    .from("services")
    .select("id, name, category, description, duration_min, price_cents")
    .eq("salon_id", salonId)
    .eq("is_active", true)
    .order("category")
    .order("name");
  return NextResponse.json(data ?? []);
}
