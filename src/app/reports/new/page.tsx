"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getTodayPlainDate } from "@/lib/dates";
import AppShell from "@/components/AppShell";

export default function NewReportPage() {
  const router = useRouter();
  const today = getTodayPlainDate();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [reportCategory, setReportCategory] = useState<"unit_plant" | "vendor_plant">(
    "unit_plant"
  );
  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [doneByCompany, setDoneByCompany] = useState("HESA ONE LLP");
  const [doneByNames, setDoneByNames] = useState("");
  const [verifiedByCompany, setVerifiedByCompany] = useState("");
  const [verifiedByNames, setVerifiedByNames] = useState("");
  const [overallRemark, setOverallRemark] = useState("Nil");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("service_reports")
        .insert({
          report_title: reportTitle.trim(),
          report_category: reportCategory,
          client_name: clientName.trim(),
          client_address: clientAddress.trim(),
          inspection_date_from: dateFrom,
          inspection_date_to: dateTo || null,
          done_by_company: doneByCompany.trim(),
          done_by_names: doneByNames.trim(),
          verified_by_company: verifiedByCompany.trim() || clientName.trim(),
          verified_by_names: verifiedByNames.trim(),
          overall_remark: overallRemark.trim() || "Nil",
        })
        .select("id")
        .single();

      if (insErr) throw insErr;
      router.push(`/reports/${data.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create report.");
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Create New Service Report
            </h1>
            <p className="text-sm text-slate-600">
              Enter the HESA ONE LLP report header, then add rows across any of the 11 inspection tables.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="rep-title" className="mb-1 block text-xs font-bold text-slate-700">
                Report Title <span className="text-red-600">*</span>
              </label>
              <input
                id="rep-title"
                type="text"
                required
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="e.g. AMC Camlin Jan-27 Unit 1 & 2 Report"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="rep-cat" className="mb-1 block text-xs font-bold text-slate-700">
                Report Type
              </label>
              <select
                id="rep-cat"
                value={reportCategory}
                onChange={(e) =>
                  setReportCategory(e.target.value as "unit_plant" | "vendor_plant")
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="unit_plant">Unit / Plant Report</option>
                <option value="vendor_plant">Vendor Plant (Plots) Report</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="client-name" className="mb-1 block text-xs font-bold text-slate-700">
              Client Name <span className="text-red-600">*</span>
            </label>
            <input
              id="client-name"
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="M/s. Kokuyo Camlin Limited"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="client-addr" className="mb-1 block text-xs font-bold text-slate-700">
              Client Address
            </label>
            <textarea
              id="client-addr"
              rows={2}
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              placeholder="Plot No. D-2/1, Camlin Naka, Tarapur MIDC Area, Tal. & Dist. - Palghar, Maharashtra – 401506"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="date-from" className="mb-1 block text-xs font-bold text-slate-700">
                Date (From) <span className="text-red-600">*</span>
              </label>
              <input
                id="date-from"
                type="date"
                required
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="date-to" className="mb-1 block text-xs font-bold text-slate-700">
                Date (To)
              </label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="done-company" className="mb-1 block text-xs font-bold text-slate-700">
                Done by (Company)
              </label>
              <input
                id="done-company"
                type="text"
                value={doneByCompany}
                onChange={(e) => setDoneByCompany(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="done-names" className="mb-1 block text-xs font-bold text-slate-700">
                Done by (Technician Names)
              </label>
              <input
                id="done-names"
                type="text"
                value={doneByNames}
                onChange={(e) => setDoneByNames(e.target.value)}
                placeholder="Mr. Pratham & Pruthviraj"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ver-company" className="mb-1 block text-xs font-bold text-slate-700">
                Verify by (Company)
              </label>
              <input
                id="ver-company"
                type="text"
                value={verifiedByCompany}
                onChange={(e) => setVerifiedByCompany(e.target.value)}
                placeholder="Same as Client Name if blank"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ver-names" className="mb-1 block text-xs font-bold text-slate-700">
                Verify by (Client Names)
              </label>
              <input
                id="ver-names"
                type="text"
                value={verifiedByNames}
                onChange={(e) => setVerifiedByNames(e.target.value)}
                placeholder="Mr. Shubhamkar Pandey & Ajay Patil"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="overall-remark" className="mb-1 block text-xs font-bold text-slate-700">
              Remark
            </label>
            <input
              id="overall-remark"
              type="text"
              value={overallRemark}
              onChange={(e) => setOverallRemark(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <Link
              href="/reports"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Create Report &amp; Add Equipment Rows
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
