"use client";

import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import { useState } from "react";

export interface ClientRow {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  created_at: string;
  stamp_count: number;
  completed_bookings: number;
  last_booking_at: string | null;
}

interface Props {
  clients: ClientRow[];
}

const col = createColumnHelper<ClientRow>();

const columns = [
  col.accessor("full_name", {
    header: "Nom",
    cell: (info) =>
      info.getValue() ?? (
        <span style={{ color: "var(--muted-foreground)" }}>—</span>
      ),
  }),
  col.accessor("email", {
    header: "Email",
    cell: (info) => (
      <span style={{ color: "var(--muted-foreground)" }}>
        {info.getValue()}
      </span>
    ),
  }),
  col.accessor("stamp_count", {
    header: "Tampons",
    cell: (info) =>
      info.getValue() > 0 ? (
        <span className="font-medium" style={{ color: "var(--foreground)" }}>
          <span style={{ color: "var(--gold)" }}>★</span> {info.getValue()}
        </span>
      ) : (
        <span style={{ color: "var(--muted-foreground)" }}>0</span>
      ),
  }),
  col.accessor("completed_bookings", {
    header: "Visites",
  }),
  col.accessor("last_booking_at", {
    header: "Dernière visite",
    cell: (info) => {
      const val = info.getValue();
      return val ? (
        format(new Date(val), "d MMM yyyy", { locale: fr })
      ) : (
        <span style={{ color: "var(--muted-foreground)" }}>—</span>
      );
    },
    sortUndefined: "last",
  }),
];

const SORT_ICON: Record<string, string> = {
  asc: " ↑",
  desc: " ↓",
};

export default function ClientsSection({ clients }: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data: clients,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div>
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--foreground)" }}
        >
          Clients
        </h1>
        <span
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          {clients.length} client{clients.length !== 1 ? "s" : ""}
        </span>
      </div>
      <div className="gold-rule mb-8" />

      {clients.length === 0 ? (
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Aucun client enregistré.
        </p>
      ) : (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          {table.getHeaderGroups().map((hg) => (
            <div
              key={hg.id}
              className="grid font-sans text-xs tracking-widest uppercase px-4 py-2.5"
              style={{
                gridTemplateColumns: "2fr 2fr 1fr 1fr 1.5fr",
                background: "var(--muted)",
                color: "var(--muted-foreground)",
                borderBottom: "1px solid var(--border)",
              }}
            >
              {hg.headers.map((header) => (
                <span
                  key={header.id}
                  onClick={header.column.getToggleSortingHandler()}
                  style={{
                    cursor: header.column.getCanSort() ? "pointer" : "default",
                    userSelect: "none",
                    textAlign:
                      header.id === "stamp_count" ||
                      header.id === "completed_bookings"
                        ? "center"
                        : "left",
                  }}
                >
                  {flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  )}
                  {SORT_ICON[header.column.getIsSorted() as string] ?? ""}
                </span>
              ))}
            </div>
          ))}

          {/* Rows */}
          {table.getRowModel().rows.map((row, i) => (
            <div
              key={row.id}
              className="grid px-4 py-3 font-sans text-sm items-center"
              style={{
                gridTemplateColumns: "2fr 2fr 1fr 1fr 1.5fr",
                borderTop: i > 0 ? "1px solid var(--border)" : undefined,
                background: "var(--card)",
              }}
            >
              {row.getVisibleCells().map((cell) => (
                <span
                  key={cell.id}
                  style={{
                    color: "var(--foreground)",
                    textAlign:
                      cell.column.id === "stamp_count" ||
                      cell.column.id === "completed_bookings"
                        ? "center"
                        : "left",
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
