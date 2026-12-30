"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ExternalLink,
  Flame,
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
  const amcCount = alerts.filter((a) => a.kind === "amc_schedule").length;
  const extCount = alerts.filter((a) => a.kind !== "amc_schedule").length;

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
      className="w-[92dvw] max-w-2xl rounded-2xl bg-transparent p-0"
    >
      <div className="flex max-h-[86dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Executive Dark Header with Subtle Status Accent */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 bg-slate-900 px-5 py-4 text-white sm:items-center sm:px-6">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 ring-1 ring-amber-400/30">
              <AlertTriangle className="h-5 w-5 text-amber-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  id="near-due-popup-title"
                  className="text-base font-bold tracking-tight text-white sm:text-lg"
                >
                  Action Required
                </h1>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                  {alerts.length} Pending
                </span>
                {overdueCount > 0 && (
                  <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {overdueCount} Overdue
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Upcoming &amp; overdue items within {nearDueDays} days • Check{" "}
                <strong className="text-slate-200">Mark Done</strong> once completed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onAllDoneClose}
            aria-label="Minimize alerts"
            title="Minimize to Dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean Segmented Filter Bar */}
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-200 bg-slate-50/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div
            className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Filter near-due alerts"
          >
            {[
              { id: "all", label: `All (${alerts.length})` },
              { id: "overdue", label: `Overdue (${overdueCount})` },
              { id: "amc", label: `AMC Visits (${amcCount})` },
              { id: "ext", label: `Extinguishers (${extCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === tab.id
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={renewCycle}
              onChange={(e) => setRenewCycle(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-slate-900"
            />
            Auto-advance next due date
          </label>
        </div>

        {/* Clean Scannable Alert List */}
        <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto px-4 py-1 sm:px-6">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No items in this category. Switch tabs above to see remaining alerts.
            </div>
          ) : (
            filtered.map((alert) => {
              const isBusy = busyId === alert.alertId;
              const isOverdue = alert.daysRemaining < 0;
              const isToday = alert.daysRemaining === 0;
              return (
                <div
                  key={alert.alertId}
                  className="group relative flex flex-col gap-3 py-3.5 pl-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Priority Accent Bar */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-3.5 bottom-3.5 left-0 w-1 rounded-full ${
                      isOverdue ? "bg-red-600" : "bg-amber-400"
                    }`}
                  />

                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        alert.kind === "amc_schedule"
                          ? "bg-blue-50 text-blue-600"
                          : alert.kind === "extinguisher_hpt_due"
                          ? "bg-purple-50 text-purple-600"
                          : "bg-orange-50 text-orange-600"
                      }`}
                    >
                      {alert.kind === "amc_schedule" ? (
                        <CalendarClock className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Flame className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {alert.title}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isOverdue
                              ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                              : isToday
                              ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200"
                              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {isOverdue
                            ? `${Math.abs(alert.daysRemaining)}d overdue`
                            : isToday
                            ? "Due Today"
                            : `Due in ${alert.daysRemaining}d`}
                        </span>
                      </div>

                      <p className="mt-0.5 text-xs text-slate-600">
                        {alert.subtitle} • {alert.meta} •{" "}
                        <span className="font-semibold text-slate-800">
                          {formatDisplayDate(alert.dueDate)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-2 pl-11 sm:pl-0">
                    <Link
                      href={
                        alert.kind === "amc_schedule"
                          ? "/schedule"
                          : alert.reportId
                          ? `/reports/${alert.reportId}`
                          : "/reports"
                      }
                      onClick={() => onAllDoneClose()}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                    >
                      Open <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCheckDone(alert)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      )}
                      Mark Done
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Clean Footer */}
        <div className="flex shrink-0 flex-col gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs text-slate-500">
            Alerts disappear permanently once checked <strong className="text-slate-700">Done</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link
              href="/schedule"
              onClick={() => onAllDoneClose()}
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              AMC Schedule
            </Link>
            <Link
              href="/master-report"
              onClick={() => onAllDoneClose()}
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Master Report
            </Link>
            <button
              type="button"
              onClick={onAllDoneClose}
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Review Dashboard
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
