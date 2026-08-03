"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  ClipboardList,
  ArrowUpDown,
  Inbox,
  Download,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDadCareStore } from "@/lib/dadcare/store";
import { buildDoseLog, lastNDays } from "@/lib/dadcare/dose-log";
import { formatDateShort, formatTime12 } from "@/lib/dadcare/utils";
import { StatusBadge } from "@/components/dadcare/shared/medicine-ui";
import type { DoseStatus } from "@/lib/dadcare/types";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | DoseStatus;
type SortKey = "date-desc" | "date-asc" | "name-asc" | "name-desc" | "status" | "time-asc";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "Taken", label: "Taken" },
  { id: "Pending", label: "Pending" },
  { id: "Missed", label: "Missed" },
];

export function HistoryPage() {
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("date-desc");

  // Compute dose log for the last 30 days.
  const allRows = useMemo(() => {
    if (medicines.length === 0) return [];
    return buildDoseLog(medicines, history, lastNDays(30));
  }, [medicines, history]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = allRows.filter((r) => {
      const matchesQuery =
        !q ||
        r.medicineName.toLowerCase().includes(q) ||
        r.dosage.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      return matchesQuery && matchesStatus;
    });

    out = [...out].sort((a, b) => {
      switch (sort) {
        case "date-desc":
          return a.date !== b.date ? (a.date < b.date ? 1 : -1) : timeCmp(a, b);
        case "date-asc":
          return a.date !== b.date ? (a.date > b.date ? 1 : -1) : timeCmp(a, b);
        case "name-asc":
          return a.medicineName.localeCompare(b.medicineName) || timeCmp(a, b);
        case "name-desc":
          return b.medicineName.localeCompare(a.medicineName) || timeCmp(a, b);
        case "status":
          return statusOrder(a.status) - statusOrder(b.status) || timeCmp(a, b);
        case "time-asc":
          return timeCmp(a, b);
        default:
          return 0;
      }
    });
    return out;
  }, [allRows, query, statusFilter, sort]);

  const counts = useMemo(() => {
    const c = { all: allRows.length, Taken: 0, Pending: 0, Missed: 0 };
    for (const r of allRows) c[r.status]++;
    return c;
  }, [allRows]);

  function exportCsv() {
    const header = ["Date", "Medicine", "Dosage", "Type", "Status", "Scheduled Time", "Time Taken"];
    const lines = rows.map((r) =>
      [
        r.date,
        `"${r.medicineName.replace(/"/g, '""')}"`,
        `"${r.dosage.replace(/"/g, '""')}"`,
        r.type,
        r.status,
        r.scheduledTime,
        r.timeTaken ?? "",
      ].join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dadcare-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Medication History</h1>
          <p className="text-sm text-muted-foreground">
            Browse, search, and filter the last 30 days of doses.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={exportCsv}
          disabled={rows.length === 0}
          className="gap-1.5"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Summary chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUS_FILTERS.map((f) => (
          <Card
            key={f.id}
            className={cn(
              "cursor-pointer p-4 transition-all hover:-translate-y-0.5",
              statusFilter === f.id && "ring-2 ring-primary",
            )}
            onClick={() => setStatusFilter(f.id)}
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {f.label}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {counts[f.id as keyof typeof counts]}
            </p>
          </Card>
        ))}
      </div>

      {/* Search + sort */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by medicine name, dosage, or type…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">Newest first</SelectItem>
                <SelectItem value="date-asc">Oldest first</SelectItem>
                <SelectItem value="name-asc">Name (A–Z)</SelectItem>
                <SelectItem value="name-desc">Name (Z–A)</SelectItem>
                <SelectItem value="status">Status</SelectItem>
                <SelectItem value="time-asc">Scheduled time</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-3xl bg-primary/10 text-primary">
              <Inbox className="h-8 w-8" />
            </span>
            <h3 className="mt-4 text-lg font-semibold">
              {allRows.length === 0 ? "No history yet" : "No results"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {allRows.length === 0
                ? "Once you add medicines and start tracking doses, your history will appear here."
                : "Try adjusting your search or filter."}
            </p>
          </div>
        ) : (
          <div className="max-h-[600px] overflow-auto scrollbar-dadcare">
            <Table>
              <TableHeader>
                <TableRow className="sticky top-0 bg-card">
                  <TableHead>Date</TableHead>
                  <TableHead>Medicine</TableHead>
                  <TableHead className="hidden sm:table-cell">Dosage</TableHead>
                  <TableHead className="hidden md:table-cell">Scheduled</TableHead>
                  <TableHead className="hidden md:table-cell">Time Taken</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, delay: Math.min(i * 0.01, 0.3) }}
                    className="border-b border-border/60 transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="font-medium">
                      {formatDateShort(r.date)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{r.medicineName}</span>
                        <span className="hidden rounded-md bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground sm:inline">
                          {r.type}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {r.dosage}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatTime12(r.scheduledTime)}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {r.timeTaken ? formatTime12(r.timeTaken) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                  </motion.tr>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {rows.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Showing {rows.length} of {allRows.length} doses from the last 30 days.
        </p>
      )}
    </div>
  );
}

function timeCmp(
  a: { scheduledTime: string },
  b: { scheduledTime: string },
): number {
  return a.scheduledTime < b.scheduledTime ? -1 : a.scheduledTime > b.scheduledTime ? 1 : 0;
}

function statusOrder(s: DoseStatus): number {
  return s === "Taken" ? 0 : s === "Pending" ? 1 : 2;
}
