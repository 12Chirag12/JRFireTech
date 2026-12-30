import { diffDaysFromToday } from "./dates";
import type { AmcSchedule, NearDueAlert, ServiceReport, ServiceReportRow } from "./types";

export function computeNearDueAlerts(
  schedules: AmcSchedule[],
  extinguisherRows: ServiceReportRow[],
  reportsById: Record<string, ServiceReport>,
  nearDueDays: number
): NearDueAlert[] {
  const alerts: NearDueAlert[] = [];

  for (const s of schedules) {
    if (!s.is_active || !s.next_due_date) continue;
    const daysRemaining = diffDaysFromToday(s.next_due_date);
    if (daysRemaining <= nearDueDays) {
      alerts.push({
        alertId: `amc-${s.id}-${s.next_due_date}`,
        kind: "amc_schedule",
        title: s.company_name,
        subtitle: `${s.frequency.replace("_", "-").toUpperCase()} AMC • ${s.service_scope}`,
        meta: s.site_location || "Scheduled AMC Visit",
        dueDate: s.next_due_date,
        daysRemaining,
        sourceId: s.id,
      });
    }
  }

  for (const r of extinguisherRows) {
    if (r.section_type !== "fire_extinguishers") continue;
    const report = reportsById[r.report_id];
    const clientLabel = report ? report.client_name : "Service Report";

    // 1. Check Extinguisher Refill "Due on"
    if (r.due_on_date && r.due_done_for_date !== r.due_on_date) {
      const daysRemaining = diffDaysFromToday(r.due_on_date);
      if (daysRemaining <= nearDueDays) {
        alerts.push({
          alertId: `ext-due-${r.id}-${r.due_on_date}`,
          kind: "extinguisher_due",
          title: `Extinguisher #${r.id_no || r.sr_no || "—"} (${r.fe_type || "FE"} ${r.fe_capacity || ""})`.trim(),
          subtitle: `Refill "Due on" • ${r.location_or_area}`,
          meta: `${clientLabel} • ${r.unit_or_plot}`,
          dueDate: r.due_on_date,
          daysRemaining,
          sourceId: r.id,
          reportId: r.report_id,
        });
      }
    }

    // 2. Check Extinguisher "HPT Due"
    if (r.hpt_due_date && r.hpt_done_for_date !== r.hpt_due_date) {
      const daysRemaining = diffDaysFromToday(r.hpt_due_date);
      if (daysRemaining <= nearDueDays) {
        alerts.push({
          alertId: `ext-hpt-${r.id}-${r.hpt_due_date}`,
          kind: "extinguisher_hpt_due",
          title: `Extinguisher #${r.id_no || r.sr_no || "—"} (${r.fe_type || "FE"} ${r.fe_capacity || ""})`.trim(),
          subtitle: `Hydrostatic Pressure Test "HPT Due" • ${r.location_or_area}`,
          meta: `${clientLabel} • ${r.unit_or_plot}`,
          dueDate: r.hpt_due_date,
          daysRemaining,
          sourceId: r.id,
          reportId: r.report_id,
        });
      }
    }
  }

  // Sort most overdue / nearest due first
  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
