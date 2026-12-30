"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  DatabaseZap,
  FileSpreadsheet,
  Flame,
  Loader2,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { computeNearDueAlerts } from "@/lib/alerts";
import {
  addYearsToPlainDate,
  computeNextDueDate,
  formatDisplayDate,
  getPeriodLabel,
  getTodayPlainDate,
} from "@/lib/dates";
import { seedDatabaseFromDocs } from "@/lib/seed-client";
import type {
  AmcSchedule,
  AppSettings,
  NearDueAlert,
  ServiceReport,
  ServiceReportRow,
} from "@/lib/types";
import NearDuePopup from "./NearDuePopup";
import { useProfile } from "./ProfileContext";

export default function DashboardClient() {
  const supabase = useMemo(() => createClient(), []);
  const { isAdmin, profile } = useProfile();

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [schedules, setSchedules] = useState<AmcSchedule[]>([]);
  const [reports, setReports] = useState<ServiceReport[]>([]);
  const [extRows, setExtRows] = useState<ServiceReportRow[]>([]);
  const [popupOpen, setPopupOpen] = useState(false);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);
  const [queueFilter, setQueueFilter] = useState<"all" | "overdue" | "amc" | "ext">("all");

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [settingsRes, schedRes, repRes, extRes] = await Promise.all([
        supabase.from("app_settings").select("*").eq("org_key", "default").maybeSingle(),
        supabase.from("amc_schedules").select("*").order("next_due_date", { ascending: true }),
        supabase.from("service_reports").select("*").order("inspection_date_from", { ascending: false }),
        supabase
          .from("service_report_rows")
          .select("*")
          .eq("section_type", "fire_extinguishers")
          .order("due_on_date", { ascending: true }),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (schedRes.error) throw schedRes.error;
      if (repRes.error) throw repRes.error;
      if (extRes.error) throw extRes.error;

      setSettings(settingsRes.data);
      setSchedules((schedRes.data ?? []) as AmcSchedule[]);
      setReports((repRes.data ?? []) as ServiceReport[]);
      setExtRows((extRes.data ?? []) as ServiceReportRow[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const nearDueDays = settings?.near_due_days ?? 15;

  const reportsById = useMemo(
    () => Object.fromEntries(reports.map((r) => [r.id, r])),
    [reports]
  );

  const alerts = useMemo(
    () => computeNearDueAlerts(schedules, extRows, reportsById, nearDueDays),
    [schedules, extRows, reportsById, nearDueDays]
  );

  // Auto-open Near-Due pop-up on Dashboard load whenever pending alerts exist
  useEffect(() => {
    if (!loading && !hasAutoOpened && alerts.length > 0) {
      setPopupOpen(true);
      setHasAutoOpened(true);
    }
  }, [loading, hasAutoOpened, alerts.length]);

  async function handleMarkAlertDone(alert: NearDueAlert, renewNextCycle: boolean) {
    const today = getTodayPlainDate();

    if (alert.kind === "amc_schedule") {
      const sched = schedules.find((s) => s.id === alert.sourceId);
      if (!sched) return;

      const nextDate = renewNextCycle
        ? computeNextDueDate(
            sched.next_due_date,
            today,
            sched.frequency,
            sched.due_months,
            sched.custom_interval_days
          )
        : addYearsToPlainDate(sched.next_due_date, 10);

      // Optimistic UI update so the item disappears immediately
      setSchedules((prev) =>
        prev.map((s) =>
          s.id === sched.id
            ? { ...s, last_done_date: today, next_due_date: nextDate }
            : s
        )
      );

      const [{ error: logErr }, { error: updErr }] = await Promise.all([
        supabase.from("amc_schedule_logs").insert({
          schedule_id: sched.id,
          period_label: getPeriodLabel(sched.next_due_date, sched.frequency),
          due_date: sched.next_due_date,
          completed_date: today,
          completed_by: profile?.full_name || "Dashboard Quick Done",
          remarks: "Marked done from Near-Due Alert",
        }),
        supabase
          .from("amc_schedules")
          .update({
            last_done_date: today,
            next_due_date: nextDate,
          })
          .eq("id", sched.id),
      ]);
      if (logErr) {
        await loadData(true);
        throw logErr;
      }
      if (updErr) {
        await loadData(true);
        throw updErr;
      }
    } else if (alert.kind === "extinguisher_due") {
      const row = extRows.find((r) => r.id === alert.sourceId);
      if (!row) return;

      const nextDue = renewNextCycle ? addYearsToPlainDate(today, 2) : row.due_on;
      const nextDueDate = renewNextCycle ? nextDue : row.due_on_date;

      setExtRows((prev) =>
        prev.map((r) =>
          r.id === row.id
            ? {
                ...r,
                refill_on: renewNextCycle ? today : r.refill_on,
                due_on: nextDue,
                due_on_date: nextDueDate,
                due_done_for_date: row.due_on_date,
              }
            : r
        )
      );

      const updatePayload = renewNextCycle
        ? {
            refill_on: today,
            due_on: nextDue,
            due_on_date: nextDue,
            due_done_for_date: row.due_on_date,
          }
        : { due_done_for_date: row.due_on_date };

      const { error: updErr } = await supabase
        .from("service_report_rows")
        .update(updatePayload)
        .eq("id", row.id);
      if (updErr) {
        await loadData(true);
        throw updErr;
      }
    } else if (alert.kind === "extinguisher_hpt_due") {
      const row = extRows.find((r) => r.id === alert.sourceId);
      if (!row) return;

      const nextHpt = renewNextCycle ? addYearsToPlainDate(today, 3) : row.hpt_due;
      const nextHptDate = renewNextCycle ? nextHpt : row.hpt_due_date;

      setExtRows((prev) =>
        prev.map((r) =>
          r.id === row.id
            ? {
                ...r,
                hpt_on: renewNextCycle ? today : r.hpt_on,
                hpt_due: nextHpt,
                hpt_due_date: nextHptDate,
                hpt_done_for_date: row.hpt_due_date,
              }
            : r
        )
      );

      const updatePayload = renewNextCycle
        ? {
            hpt_on: today,
            hpt_due: nextHpt,
            hpt_due_date: nextHpt,
            hpt_done_for_date: row.hpt_due_date,
          }
        : { hpt_done_for_date: row.hpt_due_date };

      const { error: updErr } = await supabase
        .from("service_report_rows")
        .update(updatePayload)
        .eq("id", row.id);
      if (updErr) {
        await loadData(true);
        throw updErr;
      }
    }
  }

  async function handleSeedInitialData() {
    setSeeding(true);
    setError("");
    try {
      await seedDatabaseFromDocs(supabase);
      await loadData();
      setHasAutoOpened(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to import initial data.");
    } finally {
      setSeeding(false);
    }
  }

  const freqCounts = useMemo(() => {
    const counts = { monthly: 0, quarterly: 0, half_yearly: 0, yearly: 0, custom: 0 };
    for (const s of schedules) {
      counts[s.frequency] = (counts[s.frequency] || 0) + 1;
    }
    return counts;
  }, [schedules]);

  const overdueCount = alerts.filter((a) => a.daysRemaining < 0).length;

  const filteredQueue = useMemo(() => {
    return alerts.filter((a) => {
      if (queueFilter === "overdue") return a.daysRemaining < 0;
      if (queueFilter === "amc") return a.kind === "amc_schedule";
      if (queueFilter === "ext") return a.kind !== "amc_schedule";
      return true;
    });
  }, [alerts, queueFilter]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-red-600" />
        <span className="text-sm font-medium">Loading HESA ONE LLP Dashboard...</span>
      </div>
    );
  }

  const isEmptyDb = schedules.length === 0 && reports.length === 0;

  return (
    <div className="space-y-6">
      {/* Executive Near-Due Pop-up */}
      <NearDuePopup
        alerts={alerts}
        nearDueDays={nearDueDays}
        open={popupOpen}
        onMarkDone={handleMarkAlertDone}
        onAllDoneClose={() => setPopupOpen(false)}
      />

      {/* Owner Overview Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-700">
              {settings?.org_name ?? "HESA ONE LLP"}
            </span>
            <span className="text-xs font-medium text-slate-400">•</span>
            <span className="text-xs font-medium text-slate-500">
              Today: {formatDisplayDate(getTodayPlainDate())}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Tracking <strong>{schedules.length}</strong> AMC clients and{" "}
            <strong>{extRows.length}</strong> fire extinguishers •{" "}
            <span className="font-medium text-slate-700">{nearDueDays}-day alert window</span>
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={() => setPopupOpen(true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-xs transition hover:bg-amber-400"
            >
              <BellRing className="h-4 w-4" />
              Review Alerts ({alerts.length})
            </button>
          )}
          <Link
            href="/reports/new"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> New Service Report
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* One-click initial import banner when Supabase tables are empty */}
      {isEmptyDb && isAdmin && (
        <section className="rounded-2xl border-2 border-dashed border-red-300 bg-red-50/70 p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <DatabaseZap className="mt-1 h-6 w-6 shrink-0 text-red-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Import Your Existing AMC Schedule &amp; Dec-26 Service Reports
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Your Supabase database is connected and empty. Click once to load all{" "}
                  <strong>17 AMC clients</strong> (from AMC Scheduled.pdf) and both{" "}
                  <strong>Kokuyo Camlin Dec-26 Unit 1/2 &amp; Vendor Plant reports</strong>{" "}
                  (261 equipment rows).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedInitialData}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <DatabaseZap className="h-4 w-4" />
              )}
              Import HESA ONE LLP Data
            </button>
          </div>
        </section>
      )}

      {/* 4 Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => alerts.length > 0 && setPopupOpen(true)}
          className={`group rounded-2xl border p-5 text-left shadow-xs transition ${
            alerts.length > 0
              ? "border-amber-200 bg-gradient-to-br from-amber-50/70 to-white hover:border-amber-300"
              : "border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Near-Due Alerts
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                alerts.length > 0
                  ? "bg-amber-100 text-amber-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {alerts.length > 0 ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{alerts.length}</p>
          <p className="mt-1 text-xs font-medium text-slate-600">
            {alerts.length > 0
              ? `${overdueCount} overdue • ${alerts.length - overdueCount} due within ${nearDueDays}d`
              : "All near-due items completed"}
          </p>
        </button>

        <Link
          href="/schedule"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              AMC Clients
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <CalendarClock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{schedules.length}</p>
          <p className="mt-1 text-xs text-slate-600">
            {freqCounts.monthly} Monthly • {freqCounts.quarterly} Quarterly •{" "}
            {freqCounts.half_yearly} Half-Yr
          </p>
        </Link>

        <Link
          href="/reports"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Service Reports
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <ClipboardList className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{reports.length}</p>
          <p className="mt-1 text-xs text-slate-600">
            {extRows.length} Fire Extinguishers tracked
          </p>
        </Link>

        <Link
          href="/master-report"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Master Report
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-lg font-bold text-slate-900">Excel &amp; PDF</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 group-hover:underline">
            Export entire report <ArrowRight className="h-3 w-3" />
          </p>
        </Link>
      </div>

      {/* Two-Column Executive Overview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Priority Action Queue */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Priority Action Queue
              </h2>
              <p className="text-xs text-slate-500">
                Mark items Done directly here as inspections or refills finish.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: `All (${alerts.length})` },
                { id: "overdue", label: `Overdue (${overdueCount})` },
                {
                  id: "amc",
                  label: `AMC (${alerts.filter((a) => a.kind === "amc_schedule").length})`,
                },
                {
                  id: "ext",
                  label: `Extinguishers (${alerts.filter((a) => a.kind !== "amc_schedule").length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQueueFilter(t.id as typeof queueFilter)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    queueFilter === t.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <p className="mt-2 font-semibold text-slate-900">
                All caught up!
              </p>
              <p className="text-xs text-slate-500">
                No pending items in this view within {nearDueDays} days.
              </p>
            </div>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {filteredQueue.map((alert) => {
                const isOverdue = alert.daysRemaining < 0;
                return (
                  <div
                    key={alert.alertId}
                    className="relative flex flex-col gap-3 py-3.5 pl-3 sm:flex-row sm:items-center sm:justify-between"
                  >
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
                            : "bg-orange-50 text-orange-600"
                        }`}
                      >
                        {alert.kind === "amc_schedule" ? (
                          <CalendarClock className="h-4 w-4" />
                        ) : (
                          <Flame className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {alert.title}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              isOverdue
                                ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                            }`}
                          >
                            {isOverdue
                              ? `${Math.abs(alert.daysRemaining)}d overdue`
                              : alert.daysRemaining === 0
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

                    <button
                      type="button"
                      onClick={() => handleMarkAlertDone(alert, true)}
                      className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      Mark Done
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: AMC Frequency Mix & Recent Service Reports */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">AMC Portfolio Mix</h2>
              <Link
                href="/schedule"
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {[
                { label: "Monthly", count: freqCounts.monthly, color: "bg-blue-600" },
                { label: "Quarterly", count: freqCounts.quarterly, color: "bg-emerald-600" },
                { label: "Half-Yearly", count: freqCounts.half_yearly, color: "bg-amber-500" },
                { label: "Yearly", count: freqCounts.yearly, color: "bg-purple-600" },
                { label: "Custom", count: freqCounts.custom, color: "bg-slate-600" },
              ].map((item) => {
                const pct =
                  schedules.length > 0
                    ? Math.round((item.count / schedules.length) * 100)
                    : 0;
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="text-slate-900">{item.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${item.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Recent Service Reports</h2>
              <Link
                href="/reports"
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                View all
              </Link>
            </div>
            {reports.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No service reports created yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {reports.slice(0, 4).map((rep) => (
                  <Link
                    key={rep.id}
                    href={`/reports/${rep.id}`}
                    className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-slate-300 hover:bg-white"
                  >
                    <p className="truncate text-xs font-bold text-slate-900">
                      {rep.report_title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-700">
                      {rep.client_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Date: {formatDisplayDate(rep.inspection_date_from)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
