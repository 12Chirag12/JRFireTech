import ExcelJS from "exceljs";
import { diffDaysFromToday, formatDisplayDate, parsePlainDate } from "./dates";
import {
  FREQUENCY_META,
  REPORT_SECTIONS,
  type ColumnDef,
  type FrequencyType,
  type SectionType,
} from "./report-sections";
import type {
  AmcSchedule,
  AppSettings,
  ServiceReport,
  ServiceReportRow,
} from "./types";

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

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

const BORDER_DARK: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF334155" } },
  left: { style: "thin", color: { argb: "FF334155" } },
  bottom: { style: "thin", color: { argb: "FF334155" } },
  right: { style: "thin", color: { argb: "FF334155" } },
};

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, "-").slice(0, 31);
}

function getCellValue(row: ServiceReportRow, col: ColumnDef): string {
  const raw =
    col.storage === "top"
      ? String((row as unknown as Record<string, unknown>)[col.key] ?? "")
      : String(row.details?.[col.key] ?? "");

  if (col.inputType === "date" && parsePlainDate(raw)) {
    return formatDisplayDate(raw);
  }
  return raw;
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 7, maxWidth = 34) {
  ws.columns.forEach((column) => {
    let maxLen = minWidth;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      // Never let merged banner, section title, or unit/plot header rows stretch column widths
      if (cell.isMerged) return;
      const val = cell.value == null ? "" : String(cell.value);
      const longestLine = val
        .split("\n")
        .reduce((acc, line) => Math.max(acc, line.length), 0);
      if (longestLine + 2.5 > maxLen) {
        maxLen = longestLine + 2.5;
      }
    });
    column.width = Math.min(Math.max(maxLen, minWidth), maxWidth);
  });
}

function applyStatusStyle(cell: ExcelJS.Cell, value: string) {
  const v = value.trim().toLowerCase();
  if (!v) return;
  if (v === "ok" || v === "active" || v === "checked" || v === "powder flow checked") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFDCFCE7" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF166534" } };
  } else if (
    v.includes("damage") ||
    v.includes("not working") ||
    v.includes("not ok") ||
    v.includes("broken") ||
    v.includes("missing") ||
    v.includes("overdue") ||
    v === "low" ||
    v === "fault"
  ) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEE2E2" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FFB91C1C" } };
  } else if (v.includes("rusted") || v.includes("jam") || v.includes("due in")) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEF3C7" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FF92400E" } };
  }
}

function applyDueDateStyle(
  cell: ExcelJS.Cell,
  isoDate: string | null | undefined,
  nearDueDays: number
) {
  if (!isoDate) return;
  const days = diffDaysFromToday(isoDate);
  if (days < 0) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEE2E2" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FFB91C1C" } };
  } else if (days <= nearDueDays) {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEF3C7" },
    };
    cell.font = { bold: true, size: 10, color: { argb: "FFB45309" } };
  }
}

function addLetterhead(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string,
  settings?: AppSettings | null
): number {
  const lastCol = Math.max(colCount, 6);
  const orgName = settings?.org_name ?? "HESA ONE LLP";
  const orgAddr =
    settings?.org_address ??
    "501, Kudan Saiwadi, Pachamarg, Next to CISF Colony, Boisar (West)";
  const orgEmail = settings?.org_email ?? "jituhesaonellp@gmail.com";
  const orgContact = settings?.org_contact ?? "9673786820";

  ws.mergeCells(1, 1, 1, lastCol);
  const r1 = ws.getRow(1);
  r1.getCell(1).value = orgName;
  r1.getCell(1).font = { bold: true, size: 16, color: { argb: "FFB45309" } };
  r1.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  r1.height = 24;

  ws.mergeCells(2, 1, 2, lastCol);
  const r2 = ws.getRow(2);
  r2.getCell(1).value = `${orgAddr} • ${orgEmail} • Contact: ${orgContact}`;
  r2.getCell(1).font = { size: 9.5, color: { argb: "FF334155" } };
  r2.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  r2.height = 18;

  ws.mergeCells(3, 1, 3, lastCol);
  const r3 = ws.getRow(3);
  r3.getCell(1).value = title;
  r3.getCell(1).font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  r3.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFDC2626" },
  };
  r3.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  r3.height = 22;

  ws.mergeCells(4, 1, 4, lastCol);
  const r4 = ws.getRow(4);
  r4.getCell(1).value = subtitle;
  r4.getCell(1).font = { italic: true, size: 9.5, color: { argb: "FF0F172A" } };
  r4.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF1F5F9" },
  };
  r4.getCell(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  r4.height = 28;

  return 6; // next available row (leaves row 5 blank)
}

function styleTableHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = BORDER_DARK;
  });
}

async function downloadWorkbook(wb: ExcelJS.Workbook, filename: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function addEquipmentSectionSheets(
  wb: ExcelJS.Workbook,
  rows: ServiceReportRow[],
  reportsById: Record<string, ServiceReport>,
  nearDueDays: number,
  settings?: AppSettings | null,
  includeClientCols = true
) {
  for (const section of REPORT_SECTIONS) {
    const sectionRows = rows.filter(
      (r) => r.section_type === (section.id as SectionType)
    );
    if (sectionRows.length === 0) continue;

    const ws = wb.addWorksheet(sanitizeSheetName(section.shortTitle), {
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    const headers = includeClientCols
      ? ["Client Name", "Unit / Plot", ...section.columns.map((c) => c.label)]
      : ["Unit / Plot", ...section.columns.map((c) => c.label)];

    const startRow = addLetterhead(
      ws,
      headers.length,
      section.title,
      `Generated on ${formatDisplayDate(new Date().toISOString().slice(0, 10))} • ${sectionRows.length} rows`,
      settings
    );

    const headerRow = ws.getRow(startRow);
    headers.forEach((h, idx) => {
      headerRow.getCell(idx + 1).value = h;
    });
    styleTableHeaderRow(headerRow);

    sectionRows.forEach((r, rIdx) => {
      const excelRow = ws.getRow(startRow + 1 + rIdx);
      const rep = reportsById[r.report_id];
      const prefix = includeClientCols
        ? [rep?.client_name ?? "", r.unit_or_plot]
        : [r.unit_or_plot];

      const values = [...prefix, ...section.columns.map((c) => getCellValue(r, c))];
      values.forEach((val, cIdx) => {
        const cell = excelRow.getCell(cIdx + 1);
        cell.value = val || "";
        cell.font = { size: 10, color: { argb: "FF0F172A" } };
        cell.border = BORDER_THIN;
        cell.alignment = { vertical: "middle", wrapText: true };

        if (rIdx % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF8FAFC" },
          };
        }

        const colOffset = prefix.length;
        if (cIdx >= colOffset) {
          const colDef = section.columns[cIdx - colOffset];
          if (colDef.inputType === "date" || colDef.key === "sr_no" || colDef.key === "id_no") {
            cell.alignment = { horizontal: "center", vertical: "middle" };
          }
          if (colDef.inputType === "status") {
            cell.alignment = { horizontal: "center", vertical: "middle" };
            applyStatusStyle(cell, val);
          }
          if (colDef.key === "due_on") {
            applyDueDateStyle(cell, r.due_on_date, nearDueDays);
          }
          if (colDef.key === "hpt_due") {
            applyDueDateStyle(cell, r.hpt_due_date, nearDueDays);
          }
        }
      });
    });

    ws.views = [{ state: "frozen", ySplit: startRow }];
    ws.autoFilter = {
      from: { row: startRow, column: 1 },
      to: { row: startRow + sectionRows.length, column: headers.length },
    };
    autoFitColumns(ws);
  }
}

function addAmcScheduleSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  schedules: AmcSchedule[],
  title: string,
  nearDueDays: number,
  settings?: AppSettings | null
) {
  const ws = wb.addWorksheet(sanitizeSheetName(sheetName), {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const headers = [
    "SR. NO.",
    "COMPANY NAME",
    "Site / Location",
    "Service Scope",
    "Frequency",
    "Due Months",
    "Next Due Date",
    "Due Status",
    "Last Done Date",
    "Active",
    "Notes",
  ];

  const startRow = addLetterhead(
    ws,
    headers.length,
    title,
    `Total Clients: ${schedules.length} • Generated on ${formatDisplayDate(
      new Date().toISOString().slice(0, 10)
    )}`,
    settings
  );

  const headerRow = ws.getRow(startRow);
  headers.forEach((h, idx) => {
    headerRow.getCell(idx + 1).value = h;
  });
  styleTableHeaderRow(headerRow);

  schedules.forEach((s, idx) => {
    const excelRow = ws.getRow(startRow + 1 + idx);
    const days = diffDaysFromToday(s.next_due_date);
    const statusText =
      days < 0
        ? `Overdue (${Math.abs(days)}d)`
        : days === 0
        ? "Due Today"
        : days <= nearDueDays
        ? `Due in ${days}d`
        : `Scheduled (${days}d)`;

    const monthsLabel = s.due_months?.length
      ? s.due_months.map((m) => MONTH_NAMES[m - 1]).join(", ")
      : s.custom_interval_days
      ? `Every ${s.custom_interval_days}d`
      : "—";

    const rowVals = [
      s.sr_no ?? idx + 1,
      s.company_name,
      s.site_location || "—",
      s.service_scope,
      FREQUENCY_META[s.frequency]?.label ?? s.frequency,
      monthsLabel,
      formatDisplayDate(s.next_due_date),
      statusText,
      s.last_done_date ? formatDisplayDate(s.last_done_date) : "—",
      s.is_active ? "Active" : "Paused",
      s.notes || "",
    ];

    rowVals.forEach((val, cIdx) => {
      const cell = excelRow.getCell(cIdx + 1);
      cell.value = val;
      cell.font = { size: 10, color: { argb: "FF0F172A" } };
      cell.border = BORDER_THIN;
      cell.alignment = {
        horizontal: cIdx === 0 || cIdx >= 4 && cIdx <= 9 ? "center" : "left",
        vertical: "middle",
        wrapText: true,
      };
      if (idx % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
      }
      if (cIdx === 6) applyDueDateStyle(cell, s.next_due_date, nearDueDays);
      if (cIdx === 7) applyStatusStyle(cell, statusText);
      if (cIdx === 9) applyStatusStyle(cell, s.is_active ? "Active" : "Paused");
    });
  });

  ws.views = [{ state: "frozen", ySplit: startRow }];
  ws.autoFilter = {
    from: { row: startRow, column: 1 },
    to: { row: startRow + Math.max(1, schedules.length), column: headers.length },
  };
  autoFitColumns(ws);
}

/**
 * 1. Styled Single Service Report Excel (matches HESA ONE LLP Word report layout + per-section tabs)
 */
export async function exportSingleServiceReportToExcel(
  report: ServiceReport,
  rows: ServiceReportRow[],
  settings?: AppSettings | null,
  nearDueDays = 15
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings?.org_name ?? "HESA ONE LLP";
  wb.created = new Date();

  const dateSpan =
    report.inspection_date_to &&
    report.inspection_date_to !== report.inspection_date_from
      ? `${formatDisplayDate(report.inspection_date_from)} to ${formatDisplayDate(
          report.inspection_date_to
        )}`
      : formatDisplayDate(report.inspection_date_from);

  // Sheet 1: Full Formatted Report (Exact HESA ONE LLP layout grouped by Section & Unit/Plot)
  const wsFull = wb.addWorksheet("Service Report", {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  let curRow = addLetterhead(
    wsFull,
    11,
    report.report_title,
    `Client: ${report.client_name} | Address: ${report.client_address || "—"} | Date: ${dateSpan}`,
    settings
  );

  const populatedSections = REPORT_SECTIONS.filter((sec) =>
    rows.some((r) => r.section_type === sec.id)
  );

  for (const sec of populatedSections) {
    const secRows = rows.filter((r) => r.section_type === sec.id);
    const colCount = sec.columns.length;

    // Section Title Banner
    wsFull.mergeCells(curRow, 1, curRow, Math.max(colCount, 6));
    const secTitleRow = wsFull.getRow(curRow);
    secTitleRow.getCell(1).value = sec.title.toUpperCase();
    secTitleRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FFB91C1C" } };
    secTitleRow.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEF2F2" },
    };
    secTitleRow.height = 20;
    curRow++;

    const units = Array.from(new Set(secRows.map((r) => r.unit_or_plot || sec.defaultUnit)));

    for (const unit of units) {
      const unitRows = secRows.filter(
        (r) => (r.unit_or_plot || sec.defaultUnit) === unit
      );

      // Unit / Plot Sub-header
      wsFull.mergeCells(curRow, 1, curRow, colCount);
      const unitRow = wsFull.getRow(curRow);
      unitRow.getCell(1).value = unit;
      unitRow.getCell(1).font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
      unitRow.getCell(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE2E8F0" },
      };
      unitRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      unitRow.getCell(1).border = BORDER_DARK;
      unitRow.height = 19;
      curRow++;

      // Column Headers
      const hdrRow = wsFull.getRow(curRow);
      sec.columns.forEach((col, cIdx) => {
        hdrRow.getCell(cIdx + 1).value = col.label;
      });
      styleTableHeaderRow(hdrRow);
      curRow++;

      // Data Rows
      unitRows.forEach((r, rIdx) => {
        const dRow = wsFull.getRow(curRow);
        sec.columns.forEach((col, cIdx) => {
          const val = getCellValue(r, col);
          const cell = dRow.getCell(cIdx + 1);
          cell.value = val || "";
          cell.font = { size: 10, color: { argb: "FF0F172A" } };
          cell.border = BORDER_THIN;
          cell.alignment = {
            horizontal:
              col.inputType === "date" ||
              col.inputType === "status" ||
              col.key === "sr_no" ||
              col.key === "id_no"
                ? "center"
                : "left",
            vertical: "middle",
            wrapText: true,
          };
          if (rIdx % 2 === 1) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF8FAFC" },
            };
          }
          if (col.inputType === "status") applyStatusStyle(cell, val);
          if (col.key === "due_on") applyDueDateStyle(cell, r.due_on_date, nearDueDays);
          if (col.key === "hpt_due") applyDueDateStyle(cell, r.hpt_due_date, nearDueDays);
        });
        curRow++;
      });

      curRow++; // Blank spacing row between units
    }
  }

  // Sign-off Footer
  curRow++;
  const signRow = wsFull.getRow(curRow);
  signRow.getCell(1).value = `Done by: ${report.done_by_company}`;
  signRow.getCell(2).value = report.done_by_names || "—";
  signRow.getCell(4).value = `Verify by: ${report.verified_by_company || report.client_name}`;
  signRow.getCell(5).value = report.verified_by_names || "—";
  [1, 2, 4, 5].forEach((colIdx) => {
    signRow.getCell(colIdx).font = { bold: colIdx === 1 || colIdx === 4, size: 10 };
    signRow.getCell(colIdx).border = BORDER_THIN;
  });

  const remRow = wsFull.getRow(curRow + 1);
  remRow.getCell(1).value = `Remark: ${report.overall_remark || "Nil"}`;
  remRow.getCell(1).font = { bold: true, size: 10 };

  autoFitColumns(wsFull);

  // Additional per-section Filterable Tabs
  addEquipmentSectionSheets(
    wb,
    rows,
    { [report.id]: report },
    nearDueDays,
    settings,
    false
  );

  const safeTitle = report.report_title.replace(/[^a-zA-Z0-9_-]+/g, "_");
  await downloadWorkbook(wb, `${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/**
 * 2. Styled Master Report Excel (Executive Summary + Master Summary + 11 Equipment Tabs + AMC Schedule)
 */
export async function exportMasterReportToExcel(
  rows: ServiceReportRow[],
  reportsById: Record<string, ServiceReport>,
  schedules: AmcSchedule[],
  fileNamePrefix = "HESA_ONE_Master_Report",
  settings?: AppSettings | null,
  nearDueDays = 15
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings?.org_name ?? "HESA ONE LLP";
  wb.created = new Date();

  const todayStr = formatDisplayDate(new Date().toISOString().slice(0, 10));

  // Sheet 1: Executive Summary
  const wsExec = wb.addWorksheet("Executive Summary");
  let execRow = addLetterhead(
    wsExec,
    6,
    "MASTER AMC & SERVICE REPORT — EXECUTIVE SUMMARY",
    `Generated on ${todayStr} • Near-Due Alert Threshold: ${nearDueDays} Days`,
    settings
  );

  const extRows = rows.filter((r) => r.section_type === "fire_extinguishers");
  const extOverdue = extRows.filter(
    (r) =>
      (r.due_on_date && diffDaysFromToday(r.due_on_date) < 0) ||
      (r.hpt_due_date && diffDaysFromToday(r.hpt_due_date) < 0)
  ).length;
  const extNear = extRows.filter(
    (r) =>
      (r.due_on_date &&
        diffDaysFromToday(r.due_on_date) >= 0 &&
        diffDaysFromToday(r.due_on_date) <= nearDueDays) ||
      (r.hpt_due_date &&
        diffDaysFromToday(r.hpt_due_date) >= 0 &&
        diffDaysFromToday(r.hpt_due_date) <= nearDueDays)
  ).length;
  const amcOverdue = schedules.filter(
    (s) => s.is_active && diffDaysFromToday(s.next_due_date) < 0
  ).length;
  const amcNear = schedules.filter(
    (s) =>
      s.is_active &&
      diffDaysFromToday(s.next_due_date) >= 0 &&
      diffDaysFromToday(s.next_due_date) <= nearDueDays
  ).length;

  const summaryHeader = wsExec.getRow(execRow);
  summaryHeader.getCell(1).value = "Metric";
  summaryHeader.getCell(2).value = "Count";
  summaryHeader.getCell(3).value = "Notes";
  styleTableHeaderRow(summaryHeader);
  execRow++;

  const metrics = [
    ["Total Service Reports Included", Object.keys(reportsById).length, "Unit / Plant & Vendor Plant reports"],
    ["Total Equipment Rows Exported", rows.length, "Across all 11 inspection tables"],
    ["Fire Extinguishers Tracked", extRows.length, "Includes Refill Due on & HPT on / HPT Due"],
    ["Extinguishers Overdue (Due / HPT)", extOverdue, "Immediate action required"],
    [`Extinguishers Near-Due (<= ${nearDueDays}d)`, extNear, "Upcoming refills or HPT"],
    ["Total AMC Schedule Clients", schedules.length, "Monthly, Quarterly, Half-Yearly, Yearly, Custom"],
    ["AMC Visits Overdue", amcOverdue, "Scheduled visits past due date"],
    [`AMC Visits Near-Due (<= ${nearDueDays}d)`, amcNear, "Upcoming AMC visits"],
  ];

  metrics.forEach(([label, count, note], idx) => {
    const r = wsExec.getRow(execRow);
    r.getCell(1).value = label;
    r.getCell(2).value = count;
    r.getCell(3).value = note;
    [1, 2, 3].forEach((c) => {
      const cell = r.getCell(c);
      cell.border = BORDER_THIN;
      cell.font = { bold: c === 1 || c === 2, size: 10 };
      cell.alignment = { horizontal: c === 2 ? "center" : "left", vertical: "middle" };
      if (idx % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
      }
    });
    if ((label as string).includes("Overdue") && Number(count) > 0) {
      applyStatusStyle(r.getCell(2), "overdue");
    }
    execRow++;
  });
  autoFitColumns(wsExec);

  // Sheet 2: Master Summary (All Filtered Rows)
  const wsMaster = wb.addWorksheet("Master Summary", {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const masterHeaders = [
    "Client",
    "Report",
    "Category",
    "Inspection Date",
    "Unit / Plot",
    "Section",
    "SR. NO",
    "ID NO.",
    "Location / Area",
    "Type",
    "Cap.",
    "Refill on",
    "Due on",
    "HPT on",
    "HPT Due",
    "Cylinder Pressure",
    "Details Summary",
    "Remark / Remarks",
  ];

  const mStart = addLetterhead(
    wsMaster,
    masterHeaders.length,
    "MASTER INSPECTION REPORT — ALL EQUIPMENT",
    `${rows.length} Equipment Records • Generated on ${todayStr}`,
    settings
  );

  const mHdr = wsMaster.getRow(mStart);
  masterHeaders.forEach((h, i) => {
    mHdr.getCell(i + 1).value = h;
  });
  styleTableHeaderRow(mHdr);

  rows.forEach((r, idx) => {
    const rep = reportsById[r.report_id];
    const secTitle =
      REPORT_SECTIONS.find((s) => s.id === r.section_type)?.title ?? r.section_type;
    const detailsSummary = Object.entries(r.details || {})
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join(" | ");

    const vals = [
      rep?.client_name ?? "",
      rep?.report_title ?? "",
      rep?.report_category === "vendor_plant" ? "Vendor Plant" : "Main Unit / Plant",
      rep?.inspection_date_from ? formatDisplayDate(rep.inspection_date_from) : "",
      r.unit_or_plot,
      secTitle,
      r.sr_no,
      r.id_no,
      r.location_or_area,
      r.fe_type || r.details?.type || r.details?.valve_type || "",
      r.fe_capacity || r.details?.capacity || "",
      r.refill_on ? formatDisplayDate(r.refill_on) : "",
      r.due_on ? formatDisplayDate(r.due_on) : "",
      r.hpt_on ? formatDisplayDate(r.hpt_on) : "",
      r.hpt_due ? formatDisplayDate(r.hpt_due) : "",
      r.cylinder_pressure || "",
      detailsSummary,
      r.remarks || "",
    ];

    const eRow = wsMaster.getRow(mStart + 1 + idx);
    vals.forEach((v, cIdx) => {
      const cell = eRow.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { size: 10, color: { argb: "FF0F172A" } };
      cell.border = BORDER_THIN;
      cell.alignment = {
        horizontal: [3, 6, 7, 11, 12, 13, 14, 15].includes(cIdx) ? "center" : "left",
        vertical: "middle",
        wrapText: true,
      };
      if (idx % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
      }
      if (cIdx === 12) applyDueDateStyle(cell, r.due_on_date, nearDueDays);
      if (cIdx === 14) applyDueDateStyle(cell, r.hpt_due_date, nearDueDays);
      if (cIdx === 15) applyStatusStyle(cell, v);
    });
  });

  wsMaster.views = [{ state: "frozen", ySplit: mStart }];
  wsMaster.autoFilter = {
    from: { row: mStart, column: 1 },
    to: { row: mStart + Math.max(1, rows.length), column: masterHeaders.length },
  };
  autoFitColumns(wsMaster);

  // Sheets 3..N: One per Equipment Section
  addEquipmentSectionSheets(wb, rows, reportsById, nearDueDays, settings, true);

  // Final Sheet: AMC Schedule
  if (schedules.length > 0) {
    addAmcScheduleSheet(
      wb,
      "AMC Schedule",
      schedules,
      "AMC INSPECTION SCHEDULE",
      nearDueDays,
      settings
    );
  }

  await downloadWorkbook(
    wb,
    `${fileNamePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/**
 * 3. Styled AMC Schedule Excel (All Schedules + Separate Tabs per Frequency)
 */
export async function exportAmcScheduleToExcel(
  schedules: AmcSchedule[],
  settings?: AppSettings | null,
  nearDueDays = 15
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings?.org_name ?? "HESA ONE LLP";
  wb.created = new Date();

  addAmcScheduleSheet(
    wb,
    "All AMC Schedules",
    schedules,
    "AMC INSPECTION SCHEDULE — ALL CLIENTS",
    nearDueDays,
    settings
  );

  const freqs: FrequencyType[] = [
    "monthly",
    "quarterly",
    "half_yearly",
    "yearly",
    "custom",
  ];

  for (const f of freqs) {
    const sub = schedules.filter((s) => s.frequency === f);
    if (sub.length === 0) continue;
    addAmcScheduleSheet(
      wb,
      FREQUENCY_META[f].label,
      sub,
      `AMC SCHEDULE — ${FREQUENCY_META[f].label.toUpperCase()}`,
      nearDueDays,
      settings
    );
  }

  await downloadWorkbook(
    wb,
    `HESA_ONE_AMC_Schedule_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
