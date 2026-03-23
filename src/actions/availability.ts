"use server";

import { createAdminClient } from "@/lib/db/client";
import { requireAuth, requireRole } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export async function upsertAvailability(data: {
  barberId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  id?: string;
}) {
  const user = await requireAuth();
  if (!user.roles.includes("barber") && !user.roles.includes("owner"))
    redirect("/");
  const admin = createAdminClient();
  if (data.id) {
    await admin
      .from("availabilities")
      .update({
        day_of_week: data.dayOfWeek,
        start_time: data.startTime,
        end_time: data.endTime,
      })
      .eq("id", data.id);
  } else {
    await admin.from("availabilities").insert({
      barber_id: data.barberId,
      day_of_week: data.dayOfWeek,
      start_time: data.startTime,
      end_time: data.endTime,
    });
  }
  return { success: true };
}

export async function deleteAvailability(id: string) {
  const user = await requireAuth();
  if (!user.roles.includes("barber") && !user.roles.includes("owner"))
    redirect("/");
  const admin = createAdminClient();
  await admin.from("availabilities").delete().eq("id", id);
  return { success: true };
}

export async function upsertException(data: {
  barberId: string;
  date: string;
  unavailableAllDay: boolean;
  startTime?: string;
  endTime?: string;
  note?: string;
  id?: string;
}) {
  await requireRole("barber");
  const admin = createAdminClient();
  const payload = {
    barber_id: data.barberId,
    date: data.date,
    unavailable_all_day: data.unavailableAllDay,
    start_time: data.startTime ?? null,
    end_time: data.endTime ?? null,
    note: data.note ?? null,
  };
  if (data.id) {
    await admin
      .from("availability_exceptions")
      .update(payload)
      .eq("id", data.id);
  } else {
    await admin.from("availability_exceptions").insert(payload);
  }
  return { success: true };
}

export async function deleteException(id: string) {
  await requireRole("barber");
  const admin = createAdminClient();
  await admin.from("availability_exceptions").delete().eq("id", id);
  return { success: true };
}
