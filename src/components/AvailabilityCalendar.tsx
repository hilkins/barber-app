"use client";

import { useState } from "react";
import { upsertAvailability, deleteAvailability } from "@/actions/availability";

interface Availability {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

const DAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

const INPUT_STYLE: React.CSSProperties = {
  padding: "0.375rem 0.625rem",
  fontFamily: "var(--font-jost, sans-serif)",
  fontSize: "0.875rem",
  background: "var(--background)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
  color: "var(--foreground)",
  outline: "none",
  width: "7rem",
};

interface Props {
  barberId: string;
  availabilities: Availability[];
}

export default function AvailabilityCalendar({
  barberId,
  availabilities,
}: Props) {
  const [saving, setSaving] = useState(false);

  const avail = (day: number) =>
    availabilities.find((a) => a.day_of_week === day);

  const save = async (day: number, startTime: string, endTime: string) => {
    setSaving(true);
    const existing = avail(day);
    await upsertAvailability({
      barberId,
      dayOfWeek: day,
      startTime,
      endTime,
      id: existing?.id,
    });
    setSaving(false);
    window.location.reload();
  };

  const remove = async (id: string) => {
    setSaving(true);
    await deleteAvailability(id);
    setSaving(false);
    window.location.reload();
  };

  return (
    <div className="space-y-2">
      {DAYS.map((dayName, day) => {
        const a = avail(day);
        return (
          <div
            key={day}
            className="flex items-center gap-3 px-4 py-3"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
            }}
          >
            <span
              className="font-sans text-xs tracking-widest uppercase w-8 shrink-0"
              style={{ color: "var(--muted-foreground)" }}
            >
              {dayName}
            </span>
            {a ? (
              <>
                <span
                  className="font-sans text-sm flex-1"
                  style={{ color: "var(--foreground)" }}
                >
                  {a.start_time.slice(0, 5)} – {a.end_time.slice(0, 5)}
                </span>
                <button
                  onClick={() => remove(a.id)}
                  disabled={saving}
                  className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-40"
                  style={{
                    padding: "0.375rem 0.75rem",
                    background: "oklch(0.95 0.04 25)",
                    border: "1px solid oklch(0.577 0.245 27.325)",
                    borderRadius: "2px",
                    color: "oklch(0.577 0.245 27.325)",
                  }}
                >
                  Supprimer
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  save(day, fd.get("start") as string, fd.get("end") as string);
                }}
                className="flex items-center gap-2 flex-1"
              >
                <input
                  name="start"
                  type="time"
                  defaultValue="09:00"
                  style={INPUT_STYLE}
                />
                <span
                  className="font-sans text-sm"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  –
                </span>
                <input
                  name="end"
                  type="time"
                  defaultValue="18:00"
                  style={INPUT_STYLE}
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
                  style={{
                    padding: "0.375rem 0.75rem",
                    background: "var(--primary)",
                    color: "var(--primary-foreground)",
                    borderRadius: "2px",
                    border: "none",
                  }}
                >
                  Ajouter
                </button>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}
