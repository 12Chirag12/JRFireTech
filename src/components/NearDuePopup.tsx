"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CalendarClock,
  Flame,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";
import type { NearDueAlert } from "@/lib/types";
import { formatDisplayDate } from "@/lib/dates";

interface NearDuePopupProps {
  alerts: NearDueAlert[];
  nearDueDays: number;
  open: boolean;
  onMarkDone: (alert: NearDueAlert, renewNextCycle: boolean) => Promise<void>;
  onAllDoneClose: () => void;
}

export default function NearDuePopup({
  alerts,
  nearDueDays,
  open,
  onMarkDone,
  onAllDoneClose,
}: NearDuePopupProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "overdue" | "amc" | "ext">("all");
  const [renewCycle, setRenewCycle] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && alerts.length > 0) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, alerts.length]);

  const filtered = alerts.filter((a) => {
    if (filter === "overdue") return a.daysRemaining < 0;
    if (filter === "amc") return a.kind === "amc_schedule";
    if (filter === "ext") return a.kind !== "amc_schedule";
    return true;
  });

  const overdueCount = alerts.filter((a) => a.daysRemaining < 0).length;

  async function handleCheckDone(alert: NearDueAlert) {
    setBusyId(alert.alertId);
    try {
      await onMarkDone(alert, renewCycle);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="near-due-popup-title"
      onCancel={(e) => {
        e.preventDefault();
        onAllDoneClose();
      }}
      onClose={() => onAllDoneClose()}
      {...({ closedby: "any" } as Record<string, string>)}
      className="w-full max-w-3xl rounded-2xl bg-transparent p-0"
    >
      <div className="flex max-h-[90dvh] flex-col overflow-hidden rounded-2xl border-2 border-red-600 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-red-700 via-red-600 to-orange-600 px-4 py-3.5 text-white sm:items-center sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 sm:h-11 sm:w-11">
              <AlertTriangle className="h-5 w-5 text-white sm:h-6 sm:w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  id="near-due-popup-title"
                  className="text-base font-bold leading-snug sm:text-lg"
                >
                  Near-Due &amp; Overdue ({alerts.length})
                </h1>
                {overdueCount > 0 && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-red-700 shadow-xs">
                    {overdueCount} OVERDUE
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-red-100">
                Due within {nearDueDays} days or overdue. Check{" "}
                <strong>Done</strong> to clear an item.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onAllDoneClose}
            aria-label="Close popup for now"
            title="Close for now to view dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter Bar + Renewal Toggle */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div
            className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Filter near-due alerts"
          >
            {[
              { id: "all", label: `All (${alerts.length})` },
              { id: "overdue", label: `Overdue (${overdueCount})` },
              {
                id: "amc",
                label: `AMC Visits (${alerts.filter((a) => a.kind === "amc_schedule").length})`,
              },
              {
                id: "ext",
                label: `Extinguishers (${alerts.filter((a) => a.kind !== "amc_schedule").length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === tab.id
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={renewCycle}
              onChange={(e) => setRenewCycle(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-red-600"
            />
            Auto-advance next cycle on Done
          </label>
        </div>

        {/* Alert List */}
        <div className="flex-1 divide-y divide-slate-200 overflow-y-auto px-4 py-1 sm:px-6">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No alerts in this filter. Switch filter above to complete remaining items.
            </div>
          ) : (
            filtered.map((alert) => {
              const isBusy = busyId === alert.alertId;
              const isOverdue = alert.daysRemaining < 0;
              const isToday = alert.daysRemaining === 0;
              return (
                <div
                  key={alert.alertId}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCheckDone(alert)}
                      aria-label={`Mark ${alert.title} as done`}
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-slate-400 bg-white text-transparent transition hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                      title="Check to mark as Done"
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-slate-600" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                            alert.kind === "amc_schedule"
                              ? "bg-blue-50 text-blue-700"
                              : alert.kind === "extinguisher_hpt_due"
                              ? "bg-purple-50 text-purple-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {alert.kind === "amc_schedule" ? (
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Flame className="h-3 w-3" aria-hidden="true" />
                          )}
                          {alert.kind === "amc_schedule"
                            ? "AMC Visit"
                            : alert.kind === "extinguisher_hpt_due"
                            ? "HPT Due"
                            : "Refill Due"}
                        </span>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isOverdue
                              ? "bg-red-100 text-red-700"
                              : isToday
                              ? "bg-orange-100 text-orange-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {isOverdue
                            ? `${Math.abs(alert.daysRemaining)}d overdue`
                            : isToday
                            ? "Due Today"
                            : `Due in ${alert.daysRemaining}d`}
                        </span>

                        <span className="text-xs font-semibold text-slate-600">
                          {formatDisplayDate(alert.dueDate)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {alert.title}
                      </p>
                      <p className="text-xs text-slate-600">
                        {alert.subtitle} • {alert.meta}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pl-10 sm:flex sm:shrink-0 sm:items-center sm:pl-0">
                    <Link
                      href={
                        alert.kind === "amc_schedule"
                          ? "/schedule"
                          : alert.reportId
                          ? `/reports/${alert.reportId}`
                          : "/reports"
                      }
                      onClick={() => onAllDoneClose()}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCheckDone(alert)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Mark Done
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs text-slate-600">
            <strong>{alerts.length}</strong> near-due item{alerts.length === 1 ? "" : "s"} remaining.
            Items stay active until checked <strong>Done</strong>.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Link
              href="/schedule"
              onClick={() => onAllDoneClose()}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              AMC Schedule
            </Link>
            <Link
              href="/master-report"
              onClick={() => onAllDoneClose()}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Master Report
            </Link>
            <button
              type="button"
              onClick={onAllDoneClose}
              className="col-span-2 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-1"
            >
              Close for now
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
