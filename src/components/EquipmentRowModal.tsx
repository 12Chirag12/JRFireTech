"use client";

import { useEffect, useRef } from "react";
import { Calendar, ClipboardCheck, Flame, Loader2, MapPin, Save, X } from "lucide-react";
import type { ColumnDef, SectionConfig } from "@/lib/report-sections";

interface EquipmentRowModalProps {
  open: boolean;
  isEditing: boolean;
  section: SectionConfig;
  unitOrPlot: string;
  unitSuggestions: string[];
  values: Record<string, string>;
  saving: boolean;
  onChangeUnit: (val: string) => void;
  onChangeValue: (key: string, val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

const INPUT_CLASS =
  "min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-2xs transition placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-3 focus:ring-red-600/15 sm:text-sm";

export default function EquipmentRowModal({
  open,
  isEditing,
  section,
  unitOrPlot,
  unitSuggestions,
  values,
  saving,
  onChangeUnit,
  onChangeValue,
  onClose,
  onSubmit,
}: EquipmentRowModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const isFireExtinguisher = section.id === "fire_extinguishers";

  // Partition columns cleanly for UI/UX grouping
  const srCol = section.columns.find((c) => c.key === "sr_no");
  const idCol = section.columns.find((c) => c.key === "id_no");
  const locCol = section.columns.find((c) => c.key === "location_or_area");
  const remarkCol = section.columns.find((c) => c.key === "remarks");

  // Fire extinguisher specific columns
  const typeCol = section.columns.find((c) => c.key === "fe_type");
  const capCol = section.columns.find((c) => c.key === "fe_capacity");
  const refillCol = section.columns.find((c) => c.key === "refill_on");
  const dueCol = section.columns.find((c) => c.key === "due_on");
  const hptOnCol = section.columns.find((c) => c.key === "hpt_on");
  const hptDueCol = section.columns.find((c) => c.key === "hpt_due");
  const pressureCol = section.columns.find((c) => c.key === "cylinder_pressure");

  // Other sections' technical/inspection columns
  const usedKeys = new Set([
    "sr_no",
    "id_no",
    "location_or_area",
    "remarks",
    ...(isFireExtinguisher
      ? [
          "fe_type",
          "fe_capacity",
          "refill_on",
          "due_on",
          "hpt_on",
          "hpt_due",
          "cylinder_pressure",
        ]
      : []),
  ]);
  const inspectionCols = section.columns.filter((c) => !usedKeys.has(c.key));

  function renderField(col: ColumnDef, colSpanClass = "") {
    const inputId = `eq-field-${section.id}-${col.key}`;
    const listId = col.suggestions ? `eq-list-${section.id}-${col.key}` : undefined;
    const val = values[col.key] ?? "";
    const isDateField = col.inputType === "date";
    const useNativeDate =
      isDateField && (!val || /^\d{4}-\d{2}-\d{2}$/.test(val));

    return (
      <div key={col.key} className={colSpanClass}>
        <label
          htmlFor={inputId}
          className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
        >
          <span>
            {col.label}
            {col.required && (
              <span aria-hidden="true" className="ml-0.5 text-red-600">
                *
              </span>
            )}
          </span>
          {isDateField && val && !useNativeDate && (
            <span className="text-[10px] font-medium text-amber-700">
              Legacy text
            </span>
          )}
        </label>
        <input
          id={inputId}
          type={useNativeDate ? "date" : "text"}
          list={listId}
          required={col.required}
          value={val}
          placeholder={col.placeholder}
          onChange={(e) => onChangeValue(col.key, e.target.value)}
          className={INPUT_CLASS}
        />
        {listId && col.suggestions && (
          <datalist id={listId}>
            {col.suggestions.map((opt) => (
              <option key={opt} value={opt} />
            ))}
          </datalist>
        )}
      </div>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="eq-modal-title"
      onClose={onClose}
      className="w-full max-w-2xl rounded-2xl bg-transparent p-0"
    >
      <div className="flex max-h-[88dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-5 py-4 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-xs">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 id="eq-modal-title" className="truncate text-base font-bold">
                {isEditing ? "Edit Entry" : "New Entry"} — {section.title}
              </h1>
              <p className="text-[11px] text-slate-400">
                Exact HESA ONE LLP report columns
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form wraps scrollable body + sticky footer */}
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Scrollable Form Body */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {/* Group 1: Location & Identification */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <MapPin className="h-4 w-4 text-red-600" aria-hidden="true" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Location &amp; Identification
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label
                    htmlFor="eq-unit-plot"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Unit / Plant / Plot Name{" "}
                    <span aria-hidden="true" className="text-red-600">
                      *
                    </span>
                  </label>
                  <input
                    id="eq-unit-plot"
                    type="text"
                    list="eq-unit-suggestions"
                    required
                    value={unitOrPlot}
                    onChange={(e) => onChangeUnit(e.target.value)}
                    placeholder="Unit - I / Plot No. J-149"
                    className={INPUT_CLASS}
                  />
                  <datalist id="eq-unit-suggestions">
                    <option value="Unit - I" />
                    <option value="Unit - II" />
                    <option value="New Building" />
                    <option value="New Plant" />
                    <option value="Main Plant" />
                    {unitSuggestions.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                {srCol && renderField(srCol, idCol ? "sm:col-span-3" : "sm:col-span-6")}
                {idCol && renderField(idCol, "sm:col-span-3")}

                {isFireExtinguisher ? (
                  <>
                    {locCol && renderField(locCol, "sm:col-span-6")}
                    {typeCol && renderField(typeCol, "sm:col-span-3")}
                    {capCol && renderField(capCol, "sm:col-span-3")}
                  </>
                ) : (
                  locCol && renderField(locCol, "sm:col-span-12")
                )}
              </div>
            </section>

            {/* Group 2: Dates (Fire Extinguisher) OR Inspection Checklist (Other 10 Types) */}
            {isFireExtinguisher ? (
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Calendar className="h-4 w-4 text-red-600" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Refill &amp; HPT Dates
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {refillCol && renderField(refillCol)}
                  {dueCol && renderField(dueCol)}
                  {hptOnCol && renderField(hptOnCol)}
                  {hptDueCol && renderField(hptDueCol)}
                </div>
              </section>
            ) : (
              inspectionCols.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <ClipboardCheck className="h-4 w-4 text-red-600" aria-hidden="true" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Inspection Checks
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {inspectionCols.map((col) => renderField(col))}
                  </div>
                </section>
              )
            )}

            {/* Group 3: Status & Remarks */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                {isFireExtinguisher && pressureCol && renderField(pressureCol, "sm:col-span-4")}
                {remarkCol &&
                  renderField(
                    remarkCol,
                    isFireExtinguisher && pressureCol ? "sm:col-span-8" : "sm:col-span-12"
                  )}
              </div>
            </section>
          </div>

          {/* Sticky Footer (always visible!) */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEditing ? "Save Changes" : "Add Entry"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
