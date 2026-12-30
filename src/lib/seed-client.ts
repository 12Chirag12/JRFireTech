import type { SupabaseClient } from "@supabase/supabase-js";
import seedData from "./seed-data.json";

export async function seedDatabaseFromDocs(supabase: SupabaseClient) {
  // Check if already seeded
  const { count: schedCount, error: countErr } = await supabase
    .from("amc_schedules")
    .select("*", { count: "exact", head: true });

  if (countErr) throw countErr;

  if ((schedCount ?? 0) === 0) {
    const schedulesPayload = seedData.amc_schedules.map((s) => ({
      sr_no: s.sr_no,
      company_name: s.company_name,
      site_location: s.site_location,
      service_scope: s.service_scope,
      frequency: s.frequency,
      due_months: s.due_months,
      next_due_date: s.next_due_date,
      last_done_date: s.last_done_date,
      is_active: true,
      notes: s.notes,
    }));
    const { error: insSchedErr } = await supabase
      .from("amc_schedules")
      .insert(schedulesPayload);
    if (insSchedErr) throw insSchedErr;
  }

  const { count: repCount, error: repCountErr } = await supabase
    .from("service_reports")
    .select("*", { count: "exact", head: true });

  if (repCountErr) throw repCountErr;

  if ((repCount ?? 0) === 0) {
    for (const rep of seedData.reports) {
      const { data: insertedRep, error: repErr } = await supabase
        .from("service_reports")
        .insert({
          report_title: rep.report_title,
          report_category: rep.report_category,
          client_name: rep.client_name,
          client_address: rep.client_address,
          inspection_date_from: rep.inspection_date_from,
          inspection_date_to: rep.inspection_date_to,
          done_by_company: rep.done_by_company,
          done_by_names: rep.done_by_names,
          verified_by_company: rep.verified_by_company,
          verified_by_names: rep.verified_by_names,
          overall_remark: rep.overall_remark,
        })
        .select("id")
        .single();

      if (repErr) throw repErr;

      const rowsPayload = rep.rows.map((r: Record<string, unknown>) => ({
        report_id: insertedRep.id,
        section_type: r.section_type,
        unit_or_plot: r.unit_or_plot,
        row_order: r.row_order,
        sr_no: r.sr_no ?? "",
        id_no: r.id_no ?? "",
        location_or_area: r.location_or_area ?? "",
        fe_type: r.fe_type ?? "",
        fe_capacity: r.fe_capacity ?? "",
        refill_on: r.refill_on ?? "",
        due_on: r.due_on ?? "",
        hpt_on: r.hpt_on ?? "",
        hpt_due: r.hpt_due ?? "",
        due_on_date: r.due_on_date ?? null,
        hpt_due_date: r.hpt_due_date ?? null,
        cylinder_pressure: r.cylinder_pressure ?? "",
        details: r.details ?? {},
        remarks: r.remarks ?? "",
      }));

      // Insert in chunks of 100
      for (let i = 0; i < rowsPayload.length; i += 100) {
        const chunk = rowsPayload.slice(i, i + 100);
        const { error: rowErr } = await supabase
          .from("service_report_rows")
          .insert(chunk);
        if (rowErr) throw rowErr;
      }
    }
  }
}
