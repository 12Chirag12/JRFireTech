"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ClipboardList,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/dates";
import { exportSingleServiceReportToExcel } from "@/lib/excel-export";
import type { AppSettings, ServiceReport, ServiceReportRow } from "@/lib/types";
import { useProfile } from "./ProfileContext";

export default function ReportsListClient() {
  const supabase = useMemo(() => createClient(), []);
  const { isAdmin } = useProfile();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reports, setReports] = useState<ServiceReport[]>([]);
  const [rowCounts, setRowCounts] = useState<Record<string, number>>({});
  const [category, setCategory] = useState<"all" | "unit_plant" | "vendor_plant">("all");
  const [query, setQuery] = useState("");
  const [exportingId, setExportingId] = useState<string | null>(null);

  const loadReports = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [repRes, rowsRes] = await Promise.all([
        supabase
          .from("service_reports")
          .select("*")
          .order("inspection_date_from", { ascending: false }),
        supabase.from("service_report_rows").select("report_id"),
      ]);
      if (repRes.error) throw repRes.error;
      if (rowsRes.error) throw rowsRes.error;

      const counts: Record<string, number> = {};
      for (const r of rowsRes.data ?? []) {
        counts[r.report_id] = (counts[r.report_id] || 0) + 1;
      }
      setRowCounts(counts);
      setReports((repRes.data ?? []) as ServiceReport[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleExportReport(rep: ServiceReport) {
    setExportingId(rep.id);
    setError("");
    try {
      const [rowRes, setRes] = await Promise.all([
        supabase
          .from("service_report_rows")
          .select("*")
          .eq("report_id", rep.id)
          .order("row_order", { ascending: true }),
        supabase.from("app_settings").select("*").eq("org_key", "default").maybeSingle(),
      ]);
      if (rowRes.error) throw rowRes.error;
      const setObj = (setRes.data as AppSettings | null) ?? null;
      await exportSingleServiceReportToExcel(
        rep,
        (rowRes.data ?? []) as ServiceReportRow[],
        setObj,
        setObj?.near_due_days ?? 15
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to export Excel.");
    } finally {
      setExportingId(null);
    }
  }

  async function handleDeleteReport(rep: ServiceReport) {
    if (
      !window.confirm(
        `Delete "${rep.report_title}" and all ${rowCounts[rep.id] ?? 0} equipment rows inside it?`
      )
    ) {
      return;
    }
    setReports((prev) => prev.filter((r) => r.id !== rep.id));
    const { error: delErr } = await supabase
      .from("service_reports")
      .delete()
      .eq("id", rep.id);
    if (delErr) {
      setError(delErr.message);
      await loadReports(true);
      return;
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (category !== "all" && r.report_category !== category) return false;
      if (!q) return true;
      return (
        r.report_title.toLowerCase().includes(q) ||
        r.client_name.toLowerCase().includes(q) ||
        r.client_address.toLowerCase().includes(q)
      );
    });
  }, [reports, category, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Service Reports
          </h1>
          <p className="text-sm text-slate-600">
            Create, edit, print, and manage Unit/Plant &amp; Vendor Plant AMC
            inspection reports with exact Word document column labels.
          </p>
        </div>

        <Link
          href="/reports/new"
          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          New Service Report
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Report category filter">
          {[
            { id: "all", label: `All (${reports.length})` },
            {
              id: "unit_plant",
              label: `Unit / Plant (${reports.filter((r) => r.report_category === "unit_plant").length})`,
            },
            {
              id: "vendor_plant",
              label: `Vendor Plant (${reports.filter((r) => r.report_category === "vendor_plant").length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={category === t.id}
              onClick={() => setCategory(t.id as typeof category)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                category === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <search className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search client or report title..."
            aria-label="Search service reports"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-base sm:text-sm"
          />
        </search>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-red-600" /> Loading reports...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-semibold text-slate-900">No Service Reports yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create a new Service Report or import your existing Dec-26 reports from the Dashboard.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((rep) => (
            <article
              key={rep.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      rep.report_category === "vendor_plant"
                        ? "bg-purple-50 text-purple-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    <Building2 className="h-3 w-3" />
                    {rep.report_category === "vendor_plant"
                      ? "Vendor Plant Report"
                      : "Unit / Plant Report"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {rowCounts[rep.id] ?? 0} rows
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  {rep.report_title}
                </h2>
                <p className="mt-1 text-sm font-semibold text-emerald-700">
                  {rep.client_name}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                  {rep.client_address}
                </p>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>
                    <strong>Date:</strong>{" "}
                    {formatDisplayDate(rep.inspection_date_from)}
                    {rep.inspection_date_to &&
                    rep.inspection_date_to !== rep.inspection_date_from
                      ? ` to ${formatDisplayDate(rep.inspection_date_to)}`
                      : ""}
                  </span>
                  {rep.done_by_names && (
                    <span>
                      <strong>Done by:</strong> {rep.done_by_names}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <Link
                  href={`/reports/${rep.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Open &amp; Edit Rows
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingId === rep.id}
                    onClick={() => handleExportReport(rep)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    {exportingId === rep.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    )}
                    Excel
                  </button>
                  <Link
                    href={`/reports/${rep.id}?print=1`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / PDF
                  </Link>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteReport(rep)}
                      aria-label={`Delete ${rep.report_title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
