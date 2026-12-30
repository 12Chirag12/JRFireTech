"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarCheck,
  CheckSquare,
  Edit3,
  FileSpreadsheet,
  History,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  computeNextDueDate,
  diffDaysFromToday,
  formatDisplayDate,
  getPeriodLabel,
  getTodayPlainDate,
} from "@/lib/dates";
import { exportAmcScheduleToExcel } from "@/lib/excel-export";
import { FREQUENCY_META, type FrequencyType } from "@/lib/report-sections";
import type { AmcSchedule, AmcScheduleLog } from "@/lib/types";
import { useProfile } from "./ProfileContext";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type TabFilter = "all" | FrequencyType;

interface ScheduleFormState {
  id?: string;
  sr_no: string;
  company_name: string;
  site_location: string;
  service_scope: string;
  frequency: FrequencyType;
  custom_interval_days: string;
  due_months: number[];
  next_due_date: string;
  last_done_date: string;
  is_active: boolean;
  notes: string;
}

function emptyForm(freq: FrequencyType = "monthly"): ScheduleFormState {
  return {
    sr_no: "",
    company_name: "",
    site_location: "",
    service_scope: "Full AMC Inspection",
    frequency: freq,
    custom_interval_days: "30",
    due_months: FREQUENCY_META[freq].defaultMonths,
    next_due_date: getTodayPlainDate(),
    last_done_date: "",
    is_active: true,
    notes: "",
  };
}

export default function ScheduleClient() {
  const supabase = useMemo(() => createClient(), []);
  const { isAdmin } = useProfile();
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const historyDialogRef = useRef<HTMLDialogElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [schedules, setSchedules] = useState<AmcSchedule[]>([]);
  const [logs, setLogs] = useState<AmcScheduleLog[]>([]);
  const [activeTab, setActiveTab] = useState<TabFilter>("all");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<ScheduleFormState>(emptyForm("monthly"));
  const [modalOpen, setModalOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<AmcSchedule | null>(null);

  const loadSchedules = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [schedRes, logRes] = await Promise.all([
        supabase
          .from("amc_schedules")
          .select("*")
          .order("sr_no", { ascending: true, nullsFirst: false })
          .order("company_name", { ascending: true }),
        supabase
          .from("amc_schedule_logs")
          .select("*")
          .order("completed_date", { ascending: false })
          .limit(200),
      ]);
      if (schedRes.error) throw schedRes.error;
      if (logRes.error) throw logRes.error;
      setSchedules((schedRes.data ?? []) as AmcSchedule[]);
      setLogs((logRes.data ?? []) as AmcScheduleLog[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load AMC schedules.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    const dlg = editDialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) dlg.showModal();
    if (!modalOpen && dlg.open) dlg.close();
  }, [modalOpen]);

  useEffect(() => {
    const dlg = historyDialogRef.current;
    if (!dlg) return;
    if (historyTarget && !dlg.open) dlg.showModal();
    if (!historyTarget && dlg.open) dlg.close();
  }, [historyTarget]);

  const counts = useMemo(() => {
    const c: Record<TabFilter, number> = {
      all: schedules.length,
      monthly: 0,
      quarterly: 0,
      half_yearly: 0,
      yearly: 0,
      custom: 0,
    };
    for (const s of schedules) {
      c[s.frequency] = (c[s.frequency] || 0) + 1;
    }
    return c;
  }, [schedules]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schedules.filter((s) => {
      if (activeTab !== "all" && s.frequency !== activeTab) return false;
      if (!q) return true;
      return (
        s.company_name.toLowerCase().includes(q) ||
        s.site_location.toLowerCase().includes(q) ||
        s.service_scope.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    });
  }, [schedules, activeTab, query]);

  function openAddModal() {
    const defaultFreq: FrequencyType =
      activeTab === "all" ? "monthly" : activeTab;
    setForm({
      ...emptyForm(defaultFreq),
      sr_no: String(schedules.length + 1),
    });
    setModalOpen(true);
  }

  function openEditModal(s: AmcSchedule) {
    setForm({
      id: s.id,
      sr_no: s.sr_no != null ? String(s.sr_no) : "",
      company_name: s.company_name,
      site_location: s.site_location,
      service_scope: s.service_scope,
      frequency: s.frequency,
      custom_interval_days:
        s.custom_interval_days != null ? String(s.custom_interval_days) : "30",
      due_months: s.due_months ?? [],
      next_due_date: s.next_due_date,
      last_done_date: s.last_done_date ?? "",
      is_active: s.is_active,
      notes: s.notes ?? "",
    });
    setModalOpen(true);
  }

  async function handleSaveForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        sr_no: form.sr_no ? Number(form.sr_no) : null,
        company_name: form.company_name.trim(),
        site_location: form.site_location.trim(),
        service_scope: form.service_scope.trim(),
        frequency: form.frequency,
        custom_interval_days:
          form.frequency === "custom" && form.custom_interval_days
            ? Number(form.custom_interval_days)
            : null,
        due_months: form.due_months,
        next_due_date: form.next_due_date,
        last_done_date: form.last_done_date || null,
        is_active: form.is_active,
        notes: form.notes.trim(),
      };

      if (form.id) {
        const { error: updErr } = await supabase
          .from("amc_schedules")
          .update(payload)
          .eq("id", form.id);
        if (updErr) throw updErr;
      } else {
        const { error: insErr } = await supabase
          .from("amc_schedules")
          .insert(payload);
        if (insErr) throw insErr;
      }

      setModalOpen(false);
      await loadSchedules(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckDone(s: AmcSchedule) {
    const today = getTodayPlainDate();
    const nextDate = computeNextDueDate(
      s.next_due_date,
      today,
      s.frequency,
      s.due_months,
      s.custom_interval_days
    );

    setSchedules((prev) =>
      prev.map((item) =>
        item.id === s.id
          ? { ...item, last_done_date: today, next_due_date: nextDate }
          : item
      )
    );

    const [{ error: logErr }, { error: updErr }] = await Promise.all([
      supabase.from("amc_schedule_logs").insert({
        schedule_id: s.id,
        period_label: getPeriodLabel(s.next_due_date, s.frequency),
        due_date: s.next_due_date,
        completed_date: today,
        completed_by: "Schedule Checkbox",
        remarks: `Completed ${FREQUENCY_META[s.frequency].label} visit`,
      }),
      supabase
        .from("amc_schedules")
        .update({
          last_done_date: today,
          next_due_date: nextDate,
        })
        .eq("id", s.id),
    ]);
    if (logErr) {
      setError(logErr.message);
      await loadSchedules(true);
      return;
    }
    if (updErr) {
      setError(updErr.message);
      await loadSchedules(true);
      return;
    }

    loadSchedules(true);
  }

  async function handleDeleteRow(s: AmcSchedule) {
    if (!window.confirm(`Delete AMC schedule for "${s.company_name}"?`)) return;
    setSchedules((prev) => prev.filter((item) => item.id !== s.id));
    const { error: delErr } = await supabase
      .from("amc_schedules")
      .delete()
      .eq("id", s.id);
    if (delErr) {
      setError(delErr.message);
      await loadSchedules(true);
      return;
    }
  }

  function toggleMonth(monthNum: number) {
    setForm((prev) => {
      const exists = prev.due_months.includes(monthNum);
      const updated = exists
        ? prev.due_months.filter((m) => m !== monthNum)
        : [...prev.due_months, monthNum].sort((a, b) => a - b);
      return { ...prev, due_months: updated };
    });
  }

  const tabs: { id: TabFilter; label: string }[] = [
    { id: "all", label: `All (${counts.all})` },
    { id: "monthly", label: `Monthly (${counts.monthly})` },
    { id: "quarterly", label: `Quarterly (${counts.quarterly})` },
    { id: "half_yearly", label: `Half-Yearly (${counts.half_yearly})` },
    { id: "yearly", label: `Yearly (${counts.yearly})` },
    { id: "custom", label: `Custom (${counts.custom})` },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            AMC Schedule
          </h1>
          <p className="text-sm text-slate-600">
            Organized by Monthly, Quarterly, Half-Yearly, Yearly &amp; Custom
            cycles. Check a row when inspected to log &amp; advance the next due date.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={schedules.length === 0}
            onClick={() => exportAmcScheduleToExcel(schedules)}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              Add Client Schedule
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="AMC Frequency Categories"
          className="flex flex-wrap gap-1.5"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <search className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, site, scope..."
            aria-label="Search AMC schedules"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-base text-slate-900 focus:border-red-600 focus:outline-none sm:text-sm"
          />
        </search>
      </div>

      {/* Responsive Mobile Cards (< md) + Sticky Desktop Table (md+) */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-red-600" /> Loading schedules...
        </div>
      ) : (
        <>
          {/* Mobile Card View */}
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No schedules found.
              </div>
            ) : (
              filtered.map((s) => {
                const days = diffDaysFromToday(s.next_due_date);
                const isOverdue = days < 0;
                const isNearDue = days >= 0 && days <= 15;
                return (
                  <article
                    key={s.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                            #{s.sr_no ?? "—"}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                            {FREQUENCY_META[s.frequency]?.label ?? s.frequency}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-base font-bold text-slate-900">
                          {s.company_name}
                        </h2>
                        <p className="text-xs text-slate-600">
                          {s.service_scope}
                          {s.site_location ? ` • ${s.site_location}` : ""}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-slate-900">
                          {formatDisplayDate(s.next_due_date)}
                        </p>
                        <p
                          className={`text-[11px] font-bold ${
                            isOverdue
                              ? "text-red-600"
                              : isNearDue
                              ? "text-amber-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {isOverdue
                            ? `${Math.abs(days)}d overdue`
                            : days === 0
                            ? "Due today"
                            : `In ${days}d`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <span className="block text-[10px] font-bold uppercase text-slate-400">
                          Months
                        </span>
                        {s.due_months?.length
                          ? s.due_months.map((m) => MONTH_NAMES[m - 1]).join(", ")
                          : s.custom_interval_days
                          ? `Every ${s.custom_interval_days}d`
                          : "—"}
                      </div>
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <span className="block text-[10px] font-bold uppercase text-slate-400">
                          Last Done
                        </span>
                        {s.last_done_date ? formatDisplayDate(s.last_done_date) : "—"}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleCheckDone(s)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckSquare className="h-4 w-4" /> Mark Done
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryTarget(s)}
                        aria-label={`History for ${s.company_name}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-100"
                      >
                        <History className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        aria-label={`Edit ${s.company_name}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-blue-600 hover:bg-blue-50"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(s)}
                          aria-label={`Delete ${s.company_name}`}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="amc-schedule-caption"
            className="table-wrapper hidden md:block"
          >
          <table className="text-left text-sm">
            <caption id="amc-schedule-caption" className="sr-only">
              AMC Inspection Schedule by Frequency
            </caption>
            <thead className="bg-slate-900 text-xs font-semibold uppercase tracking-wide text-white">
              <tr>
                <th className="px-3 py-3 text-center">Done</th>
                <th className="px-3 py-3">SR. NO.</th>
                <th className="px-3 py-3">COMPANY NAME</th>
                <th className="px-3 py-3">Site / Location</th>
                <th className="px-3 py-3">Frequency</th>
                <th className="px-3 py-3">Due Months</th>
                <th className="px-3 py-3">Next Due Date</th>
                <th className="px-3 py-3">Last Done</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    No schedules found. Click &ldquo;Add Client Schedule&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const days = diffDaysFromToday(s.next_due_date);
                  const isOverdue = days < 0;
                  const isNearDue = days >= 0 && days <= 15;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleCheckDone(s)}
                          title="Check to mark this period Done and advance Next Due Date"
                          aria-label={`Mark ${s.company_name} done`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border-2 border-slate-300 bg-white text-slate-400 transition hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-600"
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-700">
                        {s.sr_no ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-900">{s.company_name}</p>
                        <p className="text-xs text-slate-500">{s.service_scope}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700">
                        {s.site_location || "—"}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                          {FREQUENCY_META[s.frequency]?.label ?? s.frequency}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {s.due_months?.length
                          ? s.due_months.map((m) => MONTH_NAMES[m - 1]).join(", ")
                          : s.custom_interval_days
                          ? `Every ${s.custom_interval_days}d`
                          : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900">
                            {formatDisplayDate(s.next_due_date)}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              isOverdue
                                ? "text-red-600"
                                : isNearDue
                                ? "text-amber-700"
                                : "text-emerald-700"
                            }`}
                          >
                            {isOverdue
                              ? `${Math.abs(days)}d overdue`
                              : days === 0
                              ? "Due today"
                              : `In ${days}d`}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {s.last_done_date ? formatDisplayDate(s.last_done_date) : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(s)}
                            title="Completion History"
                            aria-label={`History for ${s.company_name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            title="Edit row"
                            aria-label={`Edit ${s.company_name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-blue-600 hover:bg-blue-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(s)}
                              title="Delete row (Admin only)"
                              aria-label={`Delete ${s.company_name}`}
                              className="rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* Add / Edit Schedule Modal */}
      <dialog
        ref={editDialogRef}
        aria-labelledby="sched-modal-title"
        onClose={() => setModalOpen(false)}
        className="w-full max-w-2xl rounded-2xl bg-transparent p-0"
      >
        <div className="flex max-h-[88dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-5 py-4 text-white sm:px-6">
            <div>
              <h1 id="sched-modal-title" className="text-base font-bold">
                {form.id ? "Edit AMC Schedule" : "Add New AMC Schedule"}
              </h1>
              <p className="text-[11px] text-slate-400">
                Configure client site, inspection frequency &amp; next due date
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSaveForm} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <section className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h2 className="border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Client Details
                </h2>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label htmlFor="sched-sr" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      SR. NO.
                    </label>
                    <input
                      id="sched-sr"
                      type="number"
                      value={form.sr_no}
                      onChange={(e) => setForm({ ...form, sr_no: e.target.value })}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                  <div className="sm:col-span-9">
                    <label htmlFor="sched-company" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      COMPANY NAME <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="sched-company"
                      type="text"
                      required
                      value={form.company_name}
                      onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                      placeholder="e.g. KOKUYO CAMLIN"
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label htmlFor="sched-site" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Site / Location
                    </label>
                    <input
                      id="sched-site"
                      type="text"
                      value={form.site_location}
                      onChange={(e) => setForm({ ...form, site_location: e.target.value })}
                      placeholder="Tarapur MIDC / Plot 60"
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label htmlFor="sched-scope" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Service Scope
                    </label>
                    <input
                      id="sched-scope"
                      type="text"
                      value={form.service_scope}
                      onChange={(e) => setForm({ ...form, service_scope: e.target.value })}
                      placeholder="Full AMC Inspection / Smoke Detector"
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h2 className="border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Schedule &amp; Cycle
                </h2>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="sched-freq" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Frequency
                    </label>
                    <select
                      id="sched-freq"
                      value={form.frequency}
                      onChange={(e) => {
                        const nextFreq = e.target.value as FrequencyType;
                        setForm({
                          ...form,
                          frequency: nextFreq,
                          due_months: FREQUENCY_META[nextFreq].defaultMonths,
                        });
                      }}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="half_yearly">Half-Yearly</option>
                      <option value="yearly">Yearly</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="sched-next-due" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Next Due Date <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="sched-next-due"
                      type="date"
                      required
                      value={form.next_due_date}
                      onChange={(e) => setForm({ ...form, next_due_date: e.target.value })}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sched-last-done" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Last Done Date
                    </label>
                    <input
                      id="sched-last-done"
                      type="date"
                      value={form.last_done_date}
                      onChange={(e) => setForm({ ...form, last_done_date: e.target.value })}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                </div>

                {form.frequency === "custom" && (
                  <div>
                    <label htmlFor="sched-interval" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Custom Repeat Interval (Days)
                    </label>
                    <input
                      id="sched-interval"
                      type="number"
                      min={1}
                      value={form.custom_interval_days}
                      onChange={(e) =>
                        setForm({ ...form, custom_interval_days: e.target.value })
                      }
                      className="min-h-[42px] w-44 rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                )}

                <fieldset>
                  <legend className="mb-1.5 text-xs font-semibold text-slate-700">
                    Scheduled Months
                  </legend>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-6">
                    {MONTH_NAMES.map((mName, idx) => {
                      const mNum = idx + 1;
                      const checked = form.due_months.includes(mNum);
                      return (
                        <label
                          key={mNum}
                          className={`flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                            checked
                              ? "border-red-600 bg-red-50 text-red-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMonth(mNum)}
                            className="sr-only"
                          />
                          {mName}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <label htmlFor="sched-notes" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Notes
                </label>
                <textarea
                  id="sched-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </section>
            </div>

            <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Schedule
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Completion History Modal */}
      <dialog
        ref={historyDialogRef}
        aria-labelledby="hist-modal-title"
        onClose={() => setHistoryTarget(null)}
        className="w-full max-w-lg rounded-2xl bg-transparent p-0"
      >
        {historyTarget && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-emerald-400" />
                <h1 id="hist-modal-title" className="text-sm font-bold">
                  Completion Logs — {historyTarget.company_name}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                aria-label="Close history"
                className="rounded-lg p-1 text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto p-5">
              {logs.filter((l) => l.schedule_id === historyTarget.id).length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No completions logged yet. Check the box on the row when visited!
                </p>
              ) : (
                logs
                  .filter((l) => l.schedule_id === historyTarget.id)
                  .map((l) => (
                    <div key={l.id} className="py-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{l.period_label}</span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          Done {formatDisplayDate(l.completed_date)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {l.remarks || "Completed"} • By {l.completed_by || "Staff"}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
