"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";

interface Service {
  id: string;
  name: string;
  duration_min: number;
  price_cents: number;
}

interface Props {
  barberId: string;
  onSelect: (id: string, name: string, duration: number, price: number) => void;
}

export default function ServiceStep({ barberId, onSelect }: Props) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch services from supabase via a simple API pattern
    fetch(`/api/barbers/${barberId}/services`)
      .then((r) => r.json())
      .then((data) => {
        setServices(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [barberId]);

  if (loading)
    return <div className="text-center py-8 text-gray-500">Chargement...</div>;

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisissez une prestation</h2>
      <div className="grid gap-3">
        {services.map((s) => (
          <Card
            key={s.id}
            className="p-4 cursor-pointer transition-all duration-150 hover:ring-foreground/30 hover:shadow-sm hover:-translate-y-px"
            onClick={() =>
              onSelect(s.id, s.name, s.duration_min, s.price_cents)
            }
          >
            <div className="flex justify-between items-center">
              <div>
                <div className="font-medium">{s.name}</div>
                <div className="text-sm text-gray-500">
                  {s.duration_min} min
                </div>
              </div>
              <div className="font-semibold">
                {(s.price_cents / 100).toFixed(2)} €
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
