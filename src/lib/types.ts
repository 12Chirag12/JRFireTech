import type { FrequencyType, SectionType } from "./report-sections";

export type UserRole = "admin" | "staff";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppSettings {
  id: string;
  org_key: string;
  org_name: string;
  org_address: string;
  org_email: string;
  org_contact: string;
  near_due_days: number;
  updated_at: string;
}

export interface AmcSchedule {
  id: string;
  sr_no: number | null;
  company_name: string;
  site_location: string;
  service_scope: string;
  frequency: FrequencyType;
  custom_interval_days: number | null;
  due_months: number[];
  next_due_date: string; // YYYY-MM-DD
  last_done_date: string | null; // YYYY-MM-DD
  is_active: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AmcScheduleLog {
  id: string;
  schedule_id: string;
  period_label: string;
  due_date: string | null;
  completed_date: string;
  completed_by: string;
  remarks: string;
  created_at: string;
}

export interface ServiceReport {
  id: string;
  report_title: string;
  report_category: "unit_plant" | "vendor_plant";
  client_name: string;
  client_address: string;
  inspection_date_from: string;
  inspection_date_to: string | null;
  done_by_company: string;
  done_by_names: string;
  verified_by_company: string;
  verified_by_names: string;
  overall_remark: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceReportRow {
  id: string;
  report_id: string;
  section_type: SectionType;
  unit_or_plot: string;
  row_order: number;
  sr_no: string;
  id_no: string;
  location_or_area: string;
  fe_type: string;
  fe_capacity: string;
  refill_on: string;
  due_on: string;
  hpt_on: string;
  hpt_due: string;
  due_on_date: string | null;
  hpt_due_date: string | null;
  cylinder_pressure: string;
  due_done_for_date: string | null;
  hpt_done_for_date: string | null;
  details: Record<string, string>;
  remarks: string;
  created_at: string;
  updated_at: string;
}

export interface NearDueAlert {
  alertId: string;
  kind: "amc_schedule" | "extinguisher_due" | "extinguisher_hpt_due";
  title: string;
  subtitle: string;
  meta: string;
  dueDate: string; // YYYY-MM-DD
  daysRemaining: number; // negative means overdue
  sourceId: string; // schedule_id or row_id
  reportId?: string;
}
