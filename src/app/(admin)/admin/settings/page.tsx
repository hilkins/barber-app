import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";
import SettingsSection from "@/components/admin/SettingsSection";

export default async function AdminSettingsPage() {
  await requireRole("owner");
  const admin = createAdminClient();

  const { data: salon } = await admin
    .from("salons")
    .select(
      "id, name, address, phone, cancellation_window_hours, opening_hours",
    )
    .limit(1)
    .single();

  const { data: shopClosures } = await admin
    .from("shop_closures")
    .select("id, start_date, end_date, note")
    .eq("salon_id", salon?.id ?? "")
    .order("start_date");

  return (
    <SettingsSection
      salon={{
        id: salon?.id ?? "",
        name: salon?.name ?? null,
        address: salon?.address ?? null,
        phone: salon?.phone ?? null,
        cancellation_window_hours: salon?.cancellation_window_hours ?? 24,
        opening_hours:
          (salon?.opening_hours as Record<
            string,
            { open: string; close: string }
          >) ?? {},
      }}
      salonId={salon?.id ?? ""}
      shopClosures={
        (shopClosures ?? []) as {
          id: string;
          start_date: string;
          end_date: string;
          note: string | null;
        }[]
      }
    />
  );
}
