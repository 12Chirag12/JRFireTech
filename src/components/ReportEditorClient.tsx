"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate, parsePlainDate } from "@/lib/dates";
import { exportSingleServiceReportToExcel } from "@/lib/excel-export";
import {
  REPORT_SECTIONS,
  SECTION_MAP,
  type ColumnDef,
  type SectionType,
} from "@/lib/report-sections";
import type { AppSettings, ServiceReport, ServiceReportRow } from "@/lib/types";
import { useProfile } from "./ProfileContext";
import EquipmentRowModal from "./EquipmentRowModal";

function getCellValue(row: ServiceReportRow, col: ColumnDef): string {
  if (col.storage === "top") {
    return String((row as unknown as Record<string, unknown>)[col.key] ?? "");
  }
  return String(row.details?.[col.key] ?? "");
}

function emptyRowDraft(sectionId: SectionType, unitOrPlot: string, nextSr: number) {
  const section = SECTION_MAP[sectionId];
  const values: Record<string, string> = {};
  for (const col of section.columns) {
    if (col.key === "sr_no") values[col.key] = String(nextSr);
    else if (col.inputType === "status" && col.key !== "cylinder_pressure") values[col.key] = "OK";
    else values[col.key] = "";
  }
  return {
    id: undefined as string | undefined,
    unit_or_plot: unitOrPlot,
    values,
  };
}

export default function ReportEditorClient({ reportId }: { reportId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { isAdmin } = useProfile();
  const searchParams = useSearchParams();
  const headerDialogRef = useRef<HTMLDialogElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ServiceReport | null>(null);
  const [rows, setRows] = useState<ServiceReportRow[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const [activeSection, setActiveSection] = useState<SectionType>("fire_extinguishers");
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [printScope, setPrintScope] = useState<"full" | "chosen">("full");

  // Row Modal State
  const [rowModalOpen, setRowModalOpen] = useState(false);
  const [rowDraft, setRowDraft] = useState(() =>
    emptyRowDraft("fire_extinguishers", "Unit - I", 1)
  );

  // Header Edit Modal State
  const [headerModalOpen, setHeaderModalOpen] = useState(false);
  const [headerDraft, setHeaderDraft] = useState<Partial<ServiceReport>>({});

  const loadReport = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [repRes, rowRes, setRes] = await Promise.all([
        supabase.from("service_reports").select("*").eq("id", reportId).single(),
        supabase
          .from("service_report_rows")
          .select("*")
          .eq("report_id", reportId)
          .order("row_order", { ascending: true }),
        supabase.from("app_settings").select("*").eq("org_key", "default").maybeSingle(),
      ]);

      if (repRes.error) throw repRes.error;
      if (rowRes.error) throw rowRes.error;

      setReport(repRes.data as ServiceReport);
      setRows((rowRes.data ?? []) as ServiceReportRow[]);
      setSettings(setRes.data as AppSettings | null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load service report.");
    } finally {
      setLoading(false);
    }
  }, [reportId, supabase]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (!loading && searchParams.get("print") === "1") {
      const timer = setTimeout(() => window.print(), 400);
      return () => clearTimeout(timer);
    }
  }, [loading, searchParams]);

  useEffect(() => {
    const dlg = headerDialogRef.current;
    if (!dlg) return;
    if (headerModalOpen && !dlg.open) dlg.showModal();
    if (!headerModalOpen && dlg.open) dlg.close();
  }, [headerModalOpen]);

  const sectionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of rows) {
      map[r.section_type] = (map[r.section_type] || 0) + 1;
    }
    return map;
  }, [rows]);

  const currentSection = SECTION_MAP[activeSection];

  const sectionRows = useMemo(
    () => rows.filter((r) => r.section_type === activeSection),
    [rows, activeSection]
  );

  const unitOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of sectionRows) {
      if (r.unit_or_plot) set.add(r.unit_or_plot);
    }
    return Array.from(set);
  }, [sectionRows]);

  useEffect(() => {
    const onAfterPrint = () => setPrintScope("full");
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  const visibleRows = useMemo(() => {
    if (unitFilter === "all") return sectionRows;
    return sectionRows.filter((r) => r.unit_or_plot === unitFilter);
  }, [sectionRows, unitFilter]);

  const selectedVisibleCount = useMemo(
    () => visibleRows.filter((r) => selectedIds.has(r.id)).length,
    [visibleRows, selectedIds]
  );

  const chosenRows = useMemo(() => {
    if (selectedIds.size > 0) {
      return rows.filter((r) => selectedIds.has(r.id));
    }
    return visibleRows;
  }, [rows, visibleRows, selectedIds]);

  function toggleRowSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allSelected =
        visibleRows.length > 0 && visibleRows.every((r) => next.has(r.id));
      if (allSelected) {
        visibleRows.forEach((r) => next.delete(r.id));
      } else {
        visibleRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  }

  function handlePrintWithScope(scope: "full" | "chosen") {
    setPrintScope(scope);
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 60);
    });
  }

  function handleExportChosenExcel() {
    if (!report || chosenRows.length === 0) return;
    const suffix =
      selectedIds.size > 0
        ? `Selected_${chosenRows.length}`
        : unitFilter !== "all"
        ? unitFilter
        : currentSection.shortTitle;
    const scopedReport: ServiceReport = {
      ...report,
      report_title: `${report.report_title} (${suffix})`,
    };
    exportSingleServiceReportToExcel(
      scopedReport,
      chosenRows,
      settings,
      settings?.near_due_days ?? 15
    );
  }

  function openAddRowModal() {
    const defaultUnit =
      unitFilter !== "all"
        ? unitFilter
        : unitOptions[0] ??
          (report?.report_category === "vendor_plant"
            ? "Plot No. J-149 (A.P Enterprises)"
            : currentSection.defaultUnit);
    setRowDraft(emptyRowDraft(activeSection, defaultUnit, sectionRows.length + 1));
    setRowModalOpen(true);
  }

  function openEditRowModal(row: ServiceReportRow) {
    const section = SECTION_MAP[row.section_type];
    const values: Record<string, string> = {};
    for (const col of section.columns) {
      values[col.key] = getCellValue(row, col);
    }
    setActiveSection(row.section_type);
    setRowDraft({
      id: row.id,
      unit_or_plot: row.unit_or_plot,
      values,
    });
    setRowModalOpen(true);
  }

  async function handleSaveRow(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report) return;
    setSaving(true);
    setError("");

    try {
      const section = SECTION_MAP[activeSection];
      const topFields: Record<string, unknown> = {
        report_id: report.id,
        section_type: activeSection,
        unit_or_plot: rowDraft.unit_or_plot.trim() || section.defaultUnit,
        sr_no: rowDraft.values.sr_no ?? "",
        id_no: rowDraft.values.id_no ?? "",
        location_or_area: rowDraft.values.location_or_area ?? "",
        remarks: rowDraft.values.remarks ?? "",
      };

      const details: Record<string, string> = {};
      for (const col of section.columns) {
        const val = rowDraft.values[col.key] ?? "";
        if (col.storage === "top") {
          topFields[col.key] = val;
        } else {
          details[col.key] = val;
        }
      }

      if (activeSection === "fire_extinguishers") {
        const duePlain = parsePlainDate(rowDraft.values.due_on);
        const hptPlain = parsePlainDate(rowDraft.values.hpt_due);
        topFields.due_on_date = duePlain ? duePlain.toString() : null;
        topFields.hpt_due_date = hptPlain ? hptPlain.toString() : null;
      }

      topFields.details = details;

      if (rowDraft.id) {
        const { error: updErr } = await supabase
          .from("service_report_rows")
          .update(topFields)
          .eq("id", rowDraft.id);
        if (updErr) throw updErr;
      } else {
        topFields.row_order = rows.length + 1;
        const { error: insErr } = await supabase
          .from("service_report_rows")
          .insert(topFields);
        if (insErr) throw insErr;
      }

      setRowModalOpen(false);
      await loadReport(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save row.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRow(row: ServiceReportRow) {
    if (
      !window.confirm(
        `Delete row ${row.id_no || row.sr_no || ""} (${row.location_or_area})?`
      )
    ) {
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== row.id));
    const { error: delErr } = await supabase
      .from("service_report_rows")
      .delete()
      .eq("id", row.id);
    if (delErr) {
      setError(delErr.message);
      await loadReport(true);
      return;
    }
  }

  async function handleSaveHeader(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!report) return;
    setSaving(true);
    setError("");
    try {
      const { error: updErr } = await supabase
        .from("service_reports")
        .update({
          report_title: headerDraft.report_title?.trim() || report.report_title,
          client_name: headerDraft.client_name?.trim() || report.client_name,
          client_address: headerDraft.client_address?.trim() ?? "",
          inspection_date_from:
            headerDraft.inspection_date_from || report.inspection_date_from,
          inspection_date_to: headerDraft.inspection_date_to || null,
          done_by_company: headerDraft.done_by_company?.trim() ?? "HESA ONE LLP",
          done_by_names: headerDraft.done_by_names?.trim() ?? "",
          verified_by_company: headerDraft.verified_by_company?.trim() ?? "",
          verified_by_names: headerDraft.verified_by_names?.trim() ?? "",
          overall_remark: headerDraft.overall_remark?.trim() ?? "Nil",
        })
        .eq("id", report.id);

      if (updErr) throw updErr;
      setHeaderModalOpen(false);
      await loadReport(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update report header.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-600">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-red-600" /> Loading Service Report...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || "Service report not found."}
      </div>
    );
  }

  // Group rows for the Printable HESA ONE LLP Report (Full vs Chosen selection/view)
  const rowsForPrint = printScope === "chosen" ? chosenRows : rows;
  const populatedSections = REPORT_SECTIONS.filter((s) =>
    rowsForPrint.some((r) => r.section_type === s.id)
  );

  return (
    <div className="space-y-6">
      {/* Top Toolbar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Reports
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{report.report_title}</h1>
            <p className="text-xs font-medium text-emerald-700">
              {report.client_name} • {rows.length} total equipment rows
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setHeaderDraft(report);
              setHeaderModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit Header
          </button>
          <button
            type="button"
            onClick={() =>
              exportSingleServiceReportToExcel(
                report,
                rows,
                settings,
                settings?.near_due_days ?? 15
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Full Excel
          </button>
          <button
            type="button"
            onClick={() => handlePrintWithScope("full")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Full PDF
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="no-print rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Interactive Editor (hidden on print) */}
      <div className="no-print space-y-4">
        {/* 11 Equipment Section Selector: Dropdown on Mobile, Clean Wrapped Pills on Tablet/Laptop */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="sm:hidden">
            <label htmlFor="mobile-sec-select" className="mb-1 block text-xs font-bold text-slate-600">
              Equipment Section
            </label>
            <select
              id="mobile-sec-select"
              value={activeSection}
              onChange={(e) => {
                setActiveSection(e.target.value as SectionType);
                setUnitFilter("all");
              }}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-semibold text-slate-900"
            >
              {REPORT_SECTIONS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.title} ({sectionCounts[sec.id] || 0})
                </option>
              ))}
            </select>
          </div>

          <div
            role="tablist"
            aria-label="Service Report Equipment Sections"
            className="hidden flex-wrap gap-1.5 sm:flex"
          >
            {REPORT_SECTIONS.map((sec) => {
              const count = sectionCounts[sec.id] || 0;
              const selected = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveSection(sec.id);
                    setUnitFilter("all");
                  }}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    selected
                      ? "bg-red-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {sec.shortTitle}{" "}
                  <span
                    className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${
                      selected ? "bg-white/20 text-white" : "bg-white text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section Action & Unit Filter Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-bold text-slate-900">
              {currentSection.title}
            </h2>
            {unitOptions.length > 0 && (
              <select
                aria-label="Filter by Unit or Plot"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-base font-semibold text-slate-700 sm:w-auto sm:text-xs"
              >
                <option value="all">All Units / Plots ({sectionRows.length})</option>
                {unitOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {chosenRows.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportChosenExcel}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 sm:flex-initial"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Excel ({selectedIds.size > 0 ? `${selectedIds.size} Selected` : unitFilter !== "all" ? unitFilter : currentSection.shortTitle})
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintWithScope("chosen")}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 sm:flex-initial"
                >
                  <Printer className="h-4 w-4" />
                  PDF ({selectedIds.size > 0 ? `${selectedIds.size} Selected` : unitFilter !== "all" ? unitFilter : currentSection.shortTitle})
                </button>
              </>
            )}

            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Clear ({selectedIds.size})
              </button>
            )}

            <button
              type="button"
              onClick={openAddRowModal}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-red-700 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Add {currentSection.shortTitle} Row
            </button>
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="space-y-3 md:hidden">
          {visibleRows.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No rows in {currentSection.title}. Tap &ldquo;Add {currentSection.shortTitle} Row&rdquo; above.
            </div>
          ) : (
            visibleRows.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(row.id)}
                      onChange={() => toggleRowSelected(row.id)}
                      aria-label={`Select row ${row.id_no || row.sr_no}`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 accent-red-600"
                    />
                    <div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {row.unit_or_plot}
                      </span>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {row.id_no ? `#${row.id_no} • ` : ""}
                        {row.location_or_area || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditRowModal(row)}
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

                <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  {currentSection.columns
                    .filter((c) => c.key !== "id_no" && c.key !== "location_or_area")
                    .map((col) => {
                      const val = getCellValue(row, col);
                      return (
                        <div key={col.key} className={col.key === "remarks" ? "col-span-2" : ""}>
                          <dt className="text-[10px] font-bold uppercase text-slate-400">
                            {col.label}
                          </dt>
                          <dd className="font-medium text-slate-800">
                            {col.inputType === "date" && parsePlainDate(val)
                              ? formatDisplayDate(val)
                              : val || "—"}
                          </dd>
                        </div>
                      );
                    })}
                </dl>
              </article>
            ))
          )}
        </div>

        {/* Desktop Table with Exact Column Names + Edit/Delete Every Row (md+) */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="section-table-caption"
          className="table-wrapper hidden md:block"
        >
          <table className="text-left text-xs">
            <caption id="section-table-caption" className="sr-only">
              {currentSection.title} inspection rows
            </caption>
            <thead className="bg-slate-900 text-[11px] font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={
                      visibleRows.length > 0 &&
                      selectedVisibleCount === visibleRows.length
                    }
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all visible rows"
                    className="h-4 w-4 rounded border-slate-400 accent-red-500"
                  />
                </th>
                <th className="px-3 py-3 whitespace-nowrap">Unit / Plot</th>
                {currentSection.columns.map((col) => (
                  <th key={col.key} className="px-3 py-3 whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
                <th className="px-3 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentSection.columns.length + 3}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No rows in {currentSection.title}. Click &ldquo;Add{" "}
                    {currentSection.shortTitle} Row&rdquo; to enter data.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, idx) => {
                  const showUnit =
                    idx === 0 ||
                    visibleRows[idx - 1].unit_or_plot !== row.unit_or_plot;
                  const isChecked = selectedIds.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50 ${
                        isChecked ? "bg-red-50/50" : ""
                      } ${showUnit && idx > 0 ? "border-t-2 border-slate-300" : ""}`}
                    >
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRowSelected(row.id)}
                          aria-label={`Select row ${row.id_no || row.sr_no}`}
                          className="h-4 w-4 rounded border-slate-300 accent-red-600"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-semibold whitespace-nowrap text-slate-800">
                        {showUnit ? row.unit_or_plot : ""}
                      </td>
                      {currentSection.columns.map((col) => {
                        const val = getCellValue(row, col);
                        return (
                          <td key={col.key} className="px-3 py-2.5 whitespace-nowrap text-slate-800">
                            {col.inputType === "date" && parsePlainDate(val)
                              ? formatDisplayDate(val)
                              : val || "—"}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditRowModal(row)}
                            aria-label={`Edit row ${row.id_no || row.sr_no}`}
                            className="rounded border border-slate-200 p-1 text-blue-600 hover:bg-blue-50"
                            title="Edit row"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row)}
                              aria-label={`Delete row ${row.id_no || row.sr_no}`}
                              className="rounded border border-slate-200 p-1 text-red-600 hover:bg-red-50"
                              title="Delete row (Admin only)"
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
      </div>

      {/* Official HESA ONE LLP Print / PDF Layout (Hidden on screen? Shown cleanly when printing!) */}
      <section className="hidden print:block">
        <div className="border-b-2 border-emerald-600 pb-3 text-center">
          <h1 className="text-xl font-extrabold text-amber-600">
            {settings?.org_name ?? "HESA ONE LLP"}
          </h1>
          <p className="text-xs font-semibold text-slate-800">
            {settings?.org_address ??
              "501, Kudan Saiwadi, Pachamarg, Next to CISF Colony, Boisar (West)"}
          </p>
          <p className="text-xs text-slate-700">
            {settings?.org_email ?? "jituhesaonellp@gmail.com"}, Contact –{" "}
            {settings?.org_contact ?? "9673786820"}
          </p>
        </div>

        <div className="mt-3 flex items-start justify-between border-b border-slate-300 pb-3 text-xs">
          <div>
            <p className="font-bold text-blue-800">Client Name &amp; Address</p>
            <p className="text-sm font-bold text-emerald-700">{report.client_name}</p>
            <p className="max-w-lg text-slate-700">{report.client_address}</p>
          </div>
          <p className="font-bold text-red-600">
            Date: {formatDisplayDate(report.inspection_date_from)}
            {report.inspection_date_to &&
            report.inspection_date_to !== report.inspection_date_from
              ? ` to ${formatDisplayDate(report.inspection_date_to)}`
              : ""}
          </p>
        </div>

        <div className="mt-4 space-y-6">
          {populatedSections.map((sec) => {
            const secRows = rowsForPrint.filter((r) => r.section_type === sec.id);
            const units = Array.from(new Set(secRows.map((r) => r.unit_or_plot)));
            return (
              <div key={sec.id} className="space-y-3">
                <h2 className="text-sm font-bold text-red-600">{sec.title}</h2>
                {units.map((u) => {
                  const uRows = secRows.filter((r) => r.unit_or_plot === u);
                  return (
                    <div key={u} className="print-section">
                      <h3 className="mb-1 text-center text-xs font-bold text-slate-900">
                        {u}
                      </h3>
                      <table className="w-full border-collapse border border-black text-[10px]">
                        <thead>
                          <tr className="bg-slate-100">
                            {sec.columns.map((col) => (
                              <th
                                key={col.key}
                                className="border border-black px-1.5 py-1 text-center font-bold"
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {uRows.map((r) => (
                            <tr key={r.id}>
                              {sec.columns.map((col) => {
                                const val = getCellValue(r, col);
                                return (
                                  <td
                                    key={col.key}
                                    className="border border-black px-1.5 py-1 text-center"
                                  >
                                    {col.inputType === "date" && parsePlainDate(val)
                                      ? formatDisplayDate(val)
                                      : val}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <table className="mt-6 w-full border-collapse border border-black text-xs">
          <tbody>
            <tr>
              <td className="w-1/4 border border-black p-2 font-bold">
                Done by,
                <br />
                {report.done_by_company}
              </td>
              <td className="w-1/4 border border-black p-2 font-semibold">
                {report.done_by_names}
              </td>
              <td className="w-1/4 border border-black p-2 font-bold">
                Verify by
                <br />
                {report.verified_by_company}
              </td>
              <td className="w-1/4 border border-black p-2 font-semibold">
                {report.verified_by_names}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="border border-black p-2 font-bold">
                Remark: {report.overall_remark || "Nil"}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Add / Edit Equipment Row Modal — Premium Grouped Form */}
      <EquipmentRowModal
        open={rowModalOpen}
        isEditing={Boolean(rowDraft.id)}
        section={currentSection}
        unitOrPlot={rowDraft.unit_or_plot}
        unitSuggestions={unitOptions}
        values={rowDraft.values}
        saving={saving}
        onChangeUnit={(val) =>
          setRowDraft((prev) => ({ ...prev, unit_or_plot: val }))
        }
        onChangeValue={(key, val) =>
          setRowDraft((prev) => ({
            ...prev,
            values: { ...prev.values, [key]: val },
          }))
        }
        onClose={() => setRowModalOpen(false)}
        onSubmit={handleSaveRow}
      />

      {/* Edit Report Header Modal */}
      <dialog
        ref={headerDialogRef}
        aria-labelledby="hdr-modal-title"
        onClose={() => setHeaderModalOpen(false)}
        className="w-full max-w-xl rounded-2xl bg-transparent p-0"
      >
        <div className="flex max-h-[88dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 px-5 py-4 text-white sm:px-6">
            <h1 id="hdr-modal-title" className="text-base font-bold">
              Edit Report Header &amp; Sign-off
            </h1>
            <button
              type="button"
              onClick={() => setHeaderModalOpen(false)}
              aria-label="Close modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSaveHeader} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <section className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div>
                  <label htmlFor="hdr-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Report Title
                  </label>
                  <input
                    id="hdr-title"
                    type="text"
                    required
                    value={headerDraft.report_title ?? ""}
                    onChange={(e) =>
                      setHeaderDraft((d) => ({ ...d, report_title: e.target.value }))
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="hdr-client" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Client Name
                  </label>
                  <input
                    id="hdr-client"
                    type="text"
                    required
                    value={headerDraft.client_name ?? ""}
                    onChange={(e) =>
                      setHeaderDraft((d) => ({ ...d, client_name: e.target.value }))
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="hdr-addr" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Client Address
                  </label>
                  <textarea
                    id="hdr-addr"
                    rows={2}
                    value={headerDraft.client_address ?? ""}
                    onChange={(e) =>
                      setHeaderDraft((d) => ({ ...d, client_address: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="hdr-from" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Date From
                    </label>
                    <input
                      id="hdr-from"
                      type="date"
                      value={headerDraft.inspection_date_from ?? ""}
                      onChange={(e) =>
                        setHeaderDraft((d) => ({
                          ...d,
                          inspection_date_from: e.target.value,
                        }))
                      }
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="hdr-to" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Date To
                    </label>
                    <input
                      id="hdr-to"
                      type="date"
                      value={headerDraft.inspection_date_to ?? ""}
                      onChange={(e) =>
                        setHeaderDraft((d) => ({
                          ...d,
                          inspection_date_to: e.target.value,
                        }))
                      }
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                </div>
              </section>

              <section className="grid gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-2">
                <div>
                  <label htmlFor="hdr-done" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Done by (Names)
                  </label>
                  <input
                    id="hdr-done"
                    type="text"
                    value={headerDraft.done_by_names ?? ""}
                    onChange={(e) =>
                      setHeaderDraft((d) => ({ ...d, done_by_names: e.target.value }))
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="hdr-ver" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Verify by (Names)
                  </label>
                  <input
                    id="hdr-ver"
                    type="text"
                    value={headerDraft.verified_by_names ?? ""}
                    onChange={(e) =>
                      setHeaderDraft((d) => ({ ...d, verified_by_names: e.target.value }))
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </section>
            </div>

            <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setHeaderModalOpen(false)}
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
                Save Header
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
