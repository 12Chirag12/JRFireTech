"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Edit3,
  FileSpreadsheet,
  Loader2,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { diffDaysFromToday, formatDisplayDate, parsePlainDate } from "@/lib/dates";
import { exportMasterReportToExcel } from "@/lib/excel-export";
import {
  REPORT_SECTIONS,
  SECTION_MAP,
  type ColumnDef,
  type SectionType,
} from "@/lib/report-sections";
import type {
  AmcSchedule,
  AppSettings,
  ServiceReport,
  ServiceReportRow,
} from "@/lib/types";
import { useProfile } from "./ProfileContext";

function getCellValue(row: ServiceReportRow, col: ColumnDef): string {
  if (col.storage === "top") {
    return String((row as unknown as Record<string, unknown>)[col.key] ?? "");
  }
  return String(row.details?.[col.key] ?? "");
}

export default function MasterReportClient() {
  const supabase = useMemo(() => createClient(), []);
  const { isAdmin } = useProfile();
  const editDialogRef = useRef<HTMLDialogElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [reports, setReports] = useState<ServiceReport[]>([]);
  const [rows, setRows] = useState<ServiceReportRow[]>([]);
  const [schedules, setSchedules] = useState<AmcSchedule[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [reportFilter, setReportFilter] = useState<string>("all");
  const [sectionFilter, setSectionFilter] = useState<"all" | SectionType>("all");
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [dueFilter, setDueFilter] = useState<"all" | "near_due" | "overdue">("all");

  // Edit modal
  const [editingRow, setEditingRow] = useState<ServiceReportRow | null>(null);
  const [editUnit, setEditUnit] = useState("");
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [repRes, rowRes, schedRes, setRes] = await Promise.all([
        supabase
          .from("service_reports")
          .select("*")
          .order("inspection_date_from", { ascending: false }),
        supabase
          .from("service_report_rows")
          .select("*")
          .order("section_type", { ascending: true })
          .order("row_order", { ascending: true }),
        supabase.from("amc_schedules").select("*").order("sr_no", { ascending: true }),
        supabase.from("app_settings").select("*").eq("org_key", "default").maybeSingle(),
      ]);

      if (repRes.error) throw repRes.error;
      if (rowRes.error) throw rowRes.error;
      if (schedRes.error) throw schedRes.error;

      setReports((repRes.data ?? []) as ServiceReport[]);
      setRows((rowRes.data ?? []) as ServiceReportRow[]);
      setSchedules((schedRes.data ?? []) as AmcSchedule[]);
      setSettings(setRes.data as AppSettings | null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Master Report.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    const dlg = editDialogRef.current;
    if (!dlg) return;
    if (editingRow && !dlg.open) dlg.showModal();
    if (!editingRow && dlg.open) dlg.close();
  }, [editingRow]);

  const reportsById = useMemo(
    () => Object.fromEntries(reports.map((r) => [r.id, r])),
    [reports]
  );

  const nearDueDays = settings?.near_due_days ?? 15;

  const allUnits = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (reportFilter !== "all" && r.report_id !== reportFilter) continue;
      if (r.unit_or_plot) set.add(r.unit_or_plot);
    }
    return Array.from(set);
  }, [rows, reportFilter]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (reportFilter !== "all" && r.report_id !== reportFilter) return false;
      if (sectionFilter !== "all" && r.section_type !== sectionFilter) return false;
      if (unitFilter !== "all" && r.unit_or_plot !== unitFilter) return false;

      if (dueFilter !== "all") {
        const dueDays = r.due_on_date ? diffDaysFromToday(r.due_on_date) : 9999;
        const hptDays = r.hpt_due_date ? diffDaysFromToday(r.hpt_due_date) : 9999;
        const minDays = Math.min(dueDays, hptDays);
        if (dueFilter === "overdue" && minDays >= 0) return false;
        if (dueFilter === "near_due" && minDays > nearDueDays) return false;
      }

      if (!q) return true;
      const rep = reportsById[r.report_id];
      const detailsText = Object.values(r.details || {}).join(" ");
      return (
        r.id_no.toLowerCase().includes(q) ||
        r.location_or_area.toLowerCase().includes(q) ||
        r.unit_or_plot.toLowerCase().includes(q) ||
        r.fe_type.toLowerCase().includes(q) ||
        r.remarks.toLowerCase().includes(q) ||
        detailsText.toLowerCase().includes(q) ||
        (rep?.client_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    rows,
    reportFilter,
    sectionFilter,
    unitFilter,
    dueFilter,
    query,
    nearDueDays,
    reportsById,
  ]);

  function openEditModal(row: ServiceReportRow) {
    const sec = SECTION_MAP[row.section_type];
    const vals: Record<string, string> = {};
    for (const col of sec.columns) {
      vals[col.key] = getCellValue(row, col);
    }
    setEditingRow(row);
    setEditUnit(row.unit_or_plot);
    setEditValues(vals);
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingRow) return;
    setSaving(true);
    setError("");
    try {
      const sec = SECTION_MAP[editingRow.section_type];
      const topFields: Record<string, unknown> = {
        unit_or_plot: editUnit.trim() || sec.defaultUnit,
        sr_no: editValues.sr_no ?? "",
        id_no: editValues.id_no ?? "",
        location_or_area: editValues.location_or_area ?? "",
        remarks: editValues.remarks ?? "",
      };
      const details: Record<string, string> = {};
      for (const col of sec.columns) {
        const val = editValues[col.key] ?? "";
        if (col.storage === "top") topFields[col.key] = val;
        else details[col.key] = val;
      }

      if (editingRow.section_type === "fire_extinguishers") {
        const duePlain = parsePlainDate(editValues.due_on);
        const hptPlain = parsePlainDate(editValues.hpt_due);
        topFields.due_on_date = duePlain ? duePlain.toString() : null;
        topFields.hpt_due_date = hptPlain ? hptPlain.toString() : null;
      }

      topFields.details = details;

      const { error: updErr } = await supabase
        .from("service_report_rows")
        .update(topFields)
        .eq("id", editingRow.id);
      if (updErr) throw updErr;

      setEditingRow(null);
      await loadMasterData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save row.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRow(row: ServiceReportRow) {
    if (
      !window.confirm(
        `Delete ${SECTION_MAP[row.section_type].shortTitle} row #${row.id_no || row.sr_no} (${row.location_or_area})?`
      )
    ) {
      return;
    }
    const { error: delErr } = await supabase
      .from("service_report_rows")
      .delete()
      .eq("id", row.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadMasterData();
  }

  const activeEditSection = editingRow ? SECTION_MAP[editingRow.section_type] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Master Report
          </h1>
          <p className="text-sm text-slate-600">
            View, filter, edit, or delete across all reports, units, plots &amp; all 11
            equipment sections — and export everything to Excel (.xlsx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              exportMasterReportToExcel(
                filteredRows,
                reportsById,
                schedules,
                "HESA_ONE_Master_Report",
                settings,
                nearDueDays
              )
            }
            disabled={filteredRows.length === 0 && schedules.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Printer className="h-4 w-4" />
            Print Master View
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="no-print rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="no-print grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <search className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, location, remark..."
            aria-label="Search master report"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-base sm:text-xs"
          />
        </search>

        <select
          aria-label="Filter by Service Report"
          value={reportFilter}
          onChange={(e) => {
            setReportFilter(e.target.value);
            setUnitFilter("all");
          }}
          className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-base font-medium text-slate-700 sm:text-xs"
        >
          <option value="all">All Reports ({reports.length})</option>
          {reports.map((rep) => (
            <option key={rep.id} value={rep.id}>
              {rep.report_title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Equipment Section"
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as "all" | SectionType)}
          className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-base font-medium text-slate-700 sm:text-xs"
        >
          <option value="all">All 11 Equipment Sections</option>
          {REPORT_SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Unit or Plot"
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-base font-medium text-slate-700 sm:text-xs"
        >
          <option value="all">All Units / Plots</option>
          {allUnits.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Due Status"
          value={dueFilter}
          onChange={(e) =>
            setDueFilter(e.target.value as "all" | "near_due" | "overdue")
          }
          className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-base font-medium text-slate-700 sm:text-xs"
        >
          <option value="all">All Due Statuses</option>
          <option value="near_due">Near-Due &amp; Overdue ({nearDueDays}d)</option>
          <option value="overdue">Overdue Only</option>
        </select>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>
          Showing <strong>{filteredRows.length}</strong> of {rows.length} total
          equipment records
        </span>
        <span className="no-print text-slate-500">
          Excel export includes Master Summary + dedicated sheet per equipment type + AMC Schedule
        </span>
      </div>

      {/* Master Table (Mobile Cards < md, Sticky Table md+) */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-red-600" /> Loading Master Report...
        </div>
      ) : (
        <>
          <div className="no-print space-y-3 md:hidden">
            {filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No matching records found.
              </div>
            ) : (
              filteredRows.map((row) => {
                const rep = reportsById[row.report_id];
                const sec = SECTION_MAP[row.section_type];
                return (
                  <article
                    key={row.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                            {sec?.shortTitle ?? row.section_type}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {row.unit_or_plot}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {row.id_no ? `#${row.id_no} • ` : ""}
                          {row.location_or_area}
                        </p>
                        <p className="text-xs font-medium text-emerald-700">
                          {rep?.client_name ?? "Report"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          aria-label={`Edit row ${row.id_no || row.sr_no}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-blue-600 hover:bg-blue-50"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row)}
                            aria-label={`Delete row ${row.id_no || row.sr_no}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-[10px] font-bold uppercase text-slate-400">Type / Cap.</dt>
                        <dd className="font-medium text-slate-800">
                          {row.fe_type
                            ? `${row.fe_type} ${row.fe_capacity}`
                            : row.details?.type || row.details?.valve_type || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase text-slate-400">Due on</dt>
                        <dd className="font-semibold text-slate-800">
                          {row.due_on ? formatDisplayDate(row.due_on) : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase text-slate-400">HPT on</dt>
                        <dd className="font-medium text-slate-800">
                          {row.hpt_on ? formatDisplayDate(row.hpt_on) : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase text-slate-400">HPT Due</dt>
                        <dd className="font-semibold text-slate-800">
                          {row.hpt_due ? formatDisplayDate(row.hpt_due) : "—"}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-[10px] font-bold uppercase text-slate-400">Remark</dt>
                        <dd className="text-slate-700">{row.remarks || "—"}</dd>
                      </div>
                    </dl>
                  </article>
                );
              })
            )}
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="master-table-caption"
            className="table-wrapper hidden md:block print:block"
          >
          <table className="text-left text-xs">
            <caption id="master-table-caption" className="sr-only">
              Consolidated Master Inspection Report
            </caption>
            <thead className="bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="px-3 py-3 whitespace-nowrap">Client / Report</th>
                <th className="px-3 py-3 whitespace-nowrap">Section</th>
                <th className="px-3 py-3 whitespace-nowrap">Unit / Plot</th>
                <th className="px-3 py-3 whitespace-nowrap">SR. NO</th>
                <th className="px-3 py-3 whitespace-nowrap">ID NO.</th>
                <th className="px-3 py-3 whitespace-nowrap">Location / Area</th>
                <th className="px-3 py-3 whitespace-nowrap">Type / Cap.</th>
                <th className="px-3 py-3 whitespace-nowrap">Refill on</th>
                <th className="px-3 py-3 whitespace-nowrap">Due on</th>
                <th className="px-3 py-3 whitespace-nowrap">HPT on</th>
                <th className="px-3 py-3 whitespace-nowrap">HPT Due</th>
                <th className="px-3 py-3 whitespace-nowrap">Status / Details</th>
                <th className="px-3 py-3 whitespace-nowrap">Remark</th>
                <th className="no-print px-3 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-sm text-slate-500">
                    No matching records found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const rep = reportsById[row.report_id];
                  const sec = SECTION_MAP[row.section_type];
                  const dueDays = row.due_on_date ? diffDaysFromToday(row.due_on_date) : 9999;
                  const hptDays = row.hpt_due_date ? diffDaysFromToday(row.hpt_due_date) : 9999;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Link
                          href={`/reports/${row.report_id}`}
                          className="font-bold text-slate-900 hover:text-red-600 hover:underline"
                        >
                          {rep?.client_name ?? "Report"}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {sec?.shortTitle ?? row.section_type}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                        {row.unit_or_plot}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{row.sr_no || "—"}</td>
                      <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                        {row.id_no || "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.location_or_area}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.fe_type
                          ? `${row.fe_type} ${row.fe_capacity}`
                          : row.details?.type || row.details?.valve_type || "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.refill_on ? formatDisplayDate(row.refill_on) : "—"}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-semibold whitespace-nowrap ${
                          dueDays < 0
                            ? "text-red-600"
                            : dueDays <= nearDueDays
                            ? "text-amber-700"
                            : ""
                        }`}
                      >
                        {row.due_on ? formatDisplayDate(row.due_on) : "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.hpt_on ? formatDisplayDate(row.hpt_on) : "—"}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-semibold whitespace-nowrap ${
                          hptDays < 0
                            ? "text-red-600"
                            : hptDays <= nearDueDays
                            ? "text-amber-700"
                            : ""
                        }`}
                      >
                        {row.hpt_due ? formatDisplayDate(row.hpt_due) : "—"}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2.5 text-slate-600">
                        {row.cylinder_pressure ||
                          Object.values(row.details || {})
                            .filter(Boolean)
                            .join(" / ") ||
                          "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                        {row.remarks || "—"}
                      </td>
                      <td className="no-print px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            aria-label={`Edit row ${row.id_no || row.sr_no}`}
                            className="rounded border border-slate-200 p-1 text-blue-600 hover:bg-blue-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row)}
                              aria-label={`Delete row ${row.id_no || row.sr_no}`}
                              className="rounded border border-slate-200 p-1 text-red-600 hover:bg-red-50"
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

      {/* Edit Row Modal from Master Report */}
      <dialog
        ref={editDialogRef}
        aria-labelledby="master-edit-title"
        onClose={() => setEditingRow(null)}
        className="w-full max-w-2xl rounded-2xl bg-transparent p-0"
      >
        {editingRow && activeEditSection && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
              <h1 id="master-edit-title" className="text-base font-bold">
                Edit — {activeEditSection.title}
              </h1>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="max-h-[78dvh] space-y-4 overflow-y-auto p-4 sm:p-6">
              <div>
                <label htmlFor="m-edit-unit" className="mb-1 block text-xs font-bold text-slate-700">
                  Unit / Plant / Plot Name
                </label>
                <input
                  id="m-edit-unit"
                  type="text"
                  required
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {activeEditSection.columns.map((col) => {
                  const val = editValues[col.key] ?? "";
                  const useNativeDate =
                    col.inputType === "date" && (!val || /^\d{4}-\d{2}-\d{2}$/.test(val));
                  return (
                    <div key={col.key} className={col.key === "remarks" ? "sm:col-span-2" : ""}>
                      <label
                        htmlFor={`m-field-${col.key}`}
                        className="mb-1 block text-xs font-bold text-slate-800"
                      >
                        {col.label}
                      </label>
                      <input
                        id={`m-field-${col.key}`}
                        type={useNativeDate ? "date" : "text"}
                        value={val}
                        onChange={(e) =>
                          setEditValues((prev) => ({
                            ...prev,
                            [col.key]: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}
      </dialog>
    </div>
  );
}
