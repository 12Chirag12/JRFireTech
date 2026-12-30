"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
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
  const { isAdmin } = useProfile();

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [schedules, setSchedules] = useState<AmcSchedule[]>([]);
  const [reports, setReports] = useState<ServiceReport[]>([]);
  const [extRows, setExtRows] = useState<ServiceReportRow[]>([]);
  const [popupOpen, setPopupOpen] = useState(false);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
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
        : sched.next_due_date;

      const { error: logErr } = await supabase.from("amc_schedule_logs").insert({
        schedule_id: sched.id,
        period_label: getPeriodLabel(sched.next_due_date, sched.frequency),
        due_date: sched.next_due_date,
        completed_date: today,
        completed_by: "Dashboard Quick Done",
        remarks: "Marked done from Near-Due Alert",
      });
      if (logErr) throw logErr;

      const { error: updErr } = await supabase
        .from("amc_schedules")
        .update({
          last_done_date: today,
          next_due_date: renewNextCycle ? nextDate : addYearsToPlainDate(sched.next_due_date, 10),
        })
        .eq("id", sched.id);
      if (updErr) throw updErr;
    } else if (alert.kind === "extinguisher_due") {
      const row = extRows.find((r) => r.id === alert.sourceId);
      if (!row) return;

      if (renewNextCycle) {
        const nextDue = addYearsToPlainDate(today, 2);
        const { error: updErr } = await supabase
          .from("service_report_rows")
          .update({
            refill_on: today,
            due_on: nextDue,
            due_on_date: nextDue,
            due_done_for_date: row.due_on_date,
          })
          .eq("id", row.id);
        if (updErr) throw updErr;
      } else {
        const { error: updErr } = await supabase
          .from("service_report_rows")
          .update({ due_done_for_date: row.due_on_date })
          .eq("id", row.id);
        if (updErr) throw updErr;
      }
    } else if (alert.kind === "extinguisher_hpt_due") {
      const row = extRows.find((r) => r.id === alert.sourceId);
      if (!row) return;

      if (renewNextCycle) {
        const nextHpt = addYearsToPlainDate(today, 3);
        const { error: updErr } = await supabase
          .from("service_report_rows")
          .update({
            hpt_on: today,
            hpt_due: nextHpt,
            hpt_due_date: nextHpt,
            hpt_done_for_date: row.hpt_due_date,
          })
          .eq("id", row.id);
        if (updErr) throw updErr;
      } else {
        const { error: updErr } = await supabase
          .from("service_report_rows")
          .update({ hpt_done_for_date: row.hpt_due_date })
          .eq("id", row.id);
        if (updErr) throw updErr;
      }
    }

    await loadData();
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
      {/* Persistent Near-Due Pop-up Dialog */}
      <NearDuePopup
        alerts={alerts}
        nearDueDays={nearDueDays}
        open={popupOpen}
        onMarkDone={handleMarkAlertDone}
        onAllDoneClose={() => setPopupOpen(false)}
      />

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            {settings?.org_name ?? "HESA ONE LLP"} • Near-due threshold:{" "}
            <strong>{nearDueDays} days</strong>
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={() => setPopupOpen(true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              <BellRing className="h-4 w-4 animate-pulse" />
              Open Near-Due Pop-up ({alerts.length})
            </button>
          )}
          <Link
            href="/reports/new"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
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

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            alerts.length > 0
              ? "border-red-200 bg-red-50"
              : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Near-Due Alerts
            </span>
            {alerts.length > 0 ? (
              <AlertTriangle className="h-5 w-5 text-red-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            )}
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {alerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {alerts.length > 0
              ? `${alerts.filter((a) => a.daysRemaining < 0).length} overdue • Pop-up active until Done`
              : "All near-due items completed!"}
          </p>
        </div>

        <Link
          href="/schedule"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              AMC Clients
            </span>
            <CalendarClock className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {schedules.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {freqCounts.monthly} Monthly • {freqCounts.quarterly} Quarterly •{" "}
            {freqCounts.half_yearly} Half-Yr • {freqCounts.yearly} Yearly
          </p>
        </Link>

        <Link
          href="/reports"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Service Reports
            </span>
            <ClipboardList className="h-5 w-5 text-orange-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {reports.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {extRows.length} Fire Extinguishers tracked
          </p>
        </Link>

        <Link
          href="/master-report"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Master Report
            </span>
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900">
            Excel &amp; Print Export
          </p>
          <p className="mt-1 text-xs text-slate-600">
            View all units, plots &amp; export .xlsx
          </p>
        </Link>
      </div>

      {/* Live Near-Due Queue on Page */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Pending Near-Due &amp; Overdue Queue
            </h2>
            <p className="text-xs text-slate-600">
              Check any item below (or in the pop-up) to mark it Done and advance its cycle.
            </p>
          </div>
          <Link
            href="/schedule"
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            Manage full AMC Schedule &rarr;
          </Link>
        </div>

        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            <p className="mt-2 font-semibold text-slate-900">
              Everything is up to date!
            </p>
            <p className="text-xs text-slate-500">
              No AMC visits, Extinguisher refills, or HPT checks are due within {nearDueDays} days.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {alerts.map((alert) => (
              <div
                key={alert.alertId}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 rounded-lg p-2 ${
                      alert.daysRemaining < 0
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {alert.kind === "amc_schedule" ? (
                      <CalendarClock className="h-4 w-4" />
                    ) : (
                      <Flame className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{alert.title}</p>
                    <p className="text-xs text-slate-600">
                      {alert.subtitle} • {alert.meta}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-700">
                      Due: {formatDisplayDate(alert.dueDate)}{" "}
                      <span
                        className={
                          alert.daysRemaining < 0 ? "text-red-600" : "text-amber-700"
                        }
                      >
                        (
                        {alert.daysRemaining < 0
                          ? `${Math.abs(alert.daysRemaining)} days overdue`
                          : alert.daysRemaining === 0
                          ? "Today"
                          : `in ${alert.daysRemaining} days`}
                        )
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleMarkAlertDone(alert, true)}
                  className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 sm:w-auto sm:self-center"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Done
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
