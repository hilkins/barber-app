"use client";

import dynamic from "next/dynamic";

const BarberCalendar = dynamic(() => import("./BarberCalendar"), {
  ssr: false,
  loading: () => (
    <div className="h-[600px] flex items-center justify-center text-sm text-gray-400">
      Chargement du calendrier…
    </div>
  ),
});

export default BarberCalendar;
