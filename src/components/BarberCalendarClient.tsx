"use client";

import dynamic from "next/dynamic";

const BarberCalendar = dynamic(() => import("./BarberCalendar"), {
  ssr: false,
  loading: () => (
    <div
      className="h-[600px] flex items-center justify-center font-sans text-sm"
      style={{ color: "var(--muted-foreground)" }}
    >
      Chargement du calendrier…
    </div>
  ),
});

export default BarberCalendar;
