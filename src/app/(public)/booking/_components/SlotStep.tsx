"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { format, addDays } from "date-fns";
import { fr } from "date-fns/locale";

interface Slot {
  start: string;
  startISO: string;
  endISO: string;
}

interface Props {
  barberId: string;
  duration: number;
  onSelect: (startISO: string, display: string) => void;
}

export default function SlotStep({ barberId, duration, onSelect }: Props) {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);

  const loadSlots = (date: Date) => {
    setSelectedDate(date);
    setLoading(true);
    const dateStr = format(date, "yyyy-MM-dd");
    fetch(
      `/api/slots?barberId=${barberId}&date=${dateStr}&duration=${duration}`,
    )
      .then((r) => r.json())
      .then((data) => {
        setSlots(data);
        setLoading(false);
      });
  };

  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisissez un créneau</h2>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {days.map((d) => (
          <button
            key={d.toISOString()}
            onClick={() => loadSlots(d)}
            className={`flex-shrink-0 px-3 py-2 rounded-lg text-sm font-medium border ${format(d, "yyyy-MM-dd") === format(selectedDate, "yyyy-MM-dd") ? "bg-black text-white border-black" : "bg-white border-gray-200 hover:border-gray-400"}`}
          >
            <div>{format(d, "EEE", { locale: fr })}</div>
            <div>{format(d, "d MMM", { locale: fr })}</div>
          </button>
        ))}
      </div>
      {loading && (
        <div className="text-center py-4 text-gray-500">Chargement...</div>
      )}
      {!loading && slots.length === 0 && (
        <div className="text-center py-4 text-gray-400">
          Aucun créneau disponible ce jour
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {slots.map((s) => (
          <Button
            key={s.startISO}
            variant="outline"
            className="hover:border-foreground/40 transition-all duration-150"
            onClick={() =>
              onSelect(
                s.startISO,
                `${format(selectedDate, "d MMMM", { locale: fr })} à ${s.start}`,
              )
            }
          >
            {s.start}
          </Button>
        ))}
      </div>
    </div>
  );
}
