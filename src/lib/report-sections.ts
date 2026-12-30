export type FrequencyType =
  | "monthly"
  | "quarterly"
  | "half_yearly"
  | "yearly"
  | "custom";

export const FREQUENCY_META: Record<
  FrequencyType,
  { label: string; shortLabel: string; description: string; defaultMonths: number[] }
> = {
  monthly: {
    label: "Monthly",
    shortLabel: "Monthly",
    description: "Inspected every month (12 visits/year)",
    defaultMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },
  quarterly: {
    label: "Quarterly",
    shortLabel: "Quarterly",
    description: "Inspected every 3 months (4 visits/year)",
    defaultMonths: [3, 6, 9, 12],
  },
  half_yearly: {
    label: "Half-Yearly",
    shortLabel: "Half-Yearly",
    description: "Inspected every 6 months (2 visits/year)",
    defaultMonths: [6, 12],
  },
  yearly: {
    label: "Yearly",
    shortLabel: "Yearly",
    description: "Inspected once per year",
    defaultMonths: [12],
  },
  custom: {
    label: "Custom",
    shortLabel: "Custom",
    description: "Custom interval or specific scheduled months",
    defaultMonths: [],
  },
};

export type SectionType =
  | "fire_extinguishers"
  | "hydrant_pump"
  | "fire_brigade_point"
  | "safety_shower"
  | "hydrant_box"
  | "hydrant_point"
  | "hose_reel_drum"
  | "alarm_hooter"
  | "manual_call_point"
  | "smoke_detector"
  | "beam_detector";

export type FieldInputType = "text" | "date" | "status" | "textarea";

export interface ColumnDef {
  key: string;
  label: string; // Exact Word document column name used as form label & table header
  inputType: FieldInputType;
  storage: "top" | "details"; // 'top' maps directly to service_report_rows column, 'details' maps to details JSONB
  placeholder?: string;
  suggestions?: string[];
  required?: boolean;
}

export interface SectionConfig {
  id: SectionType;
  title: string;
  shortTitle: string;
  defaultUnit: string;
  columns: ColumnDef[];
}

export const REPORT_SECTIONS: SectionConfig[] = [
  {
    id: "fire_extinguishers",
    title: "Fire Extinguishers",
    shortTitle: "Fire Extinguishers",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "SR. NO", inputType: "text", storage: "top", placeholder: "1)" },
      { key: "id_no", label: "ID NO.", inputType: "text", storage: "top", placeholder: "1", required: true },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "LG Store", required: true },
      { key: "fe_type", label: "Type", inputType: "text", storage: "top", placeholder: "ABC", suggestions: ["ABC", "CO2", "M/Foam", "Water", "Clean Agent"] },
      { key: "fe_capacity", label: "Cap.", inputType: "text", storage: "top", placeholder: "06Kg", suggestions: ["02Kg", "04Kg", "05Kg", "06Kg", "09Kg", "4.5kg", "6.5 Kg", "22.5kg", "45 Ltr", "50 Ltr"] },
      { key: "refill_on", label: "Refill on", inputType: "date", storage: "top" },
      { key: "due_on", label: "Due on", inputType: "date", storage: "top" },
      { key: "hpt_on", label: "HPT on", inputType: "date", storage: "top" },
      { key: "hpt_due", label: "HPT Due", inputType: "date", storage: "top" },
      { key: "cylinder_pressure", label: "Cylinder Pressure", inputType: "status", storage: "top", suggestions: ["OK", "NA", "Low", "Refill Req."] },
      { key: "remarks", label: "Remark", inputType: "text", storage: "top", placeholder: "Powder Flow Checked", suggestions: ["Powder Flow Checked", "Checked", "Not Working", "Refill Required"] },
    ],
  },
  {
    id: "hydrant_pump",
    title: "Fire Hydrant Pump Inspection",
    shortTitle: "Hydrant Pump",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr. No", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Pump House", required: true },
      { key: "type", label: "Type", inputType: "text", storage: "details", placeholder: "Jockey", suggestions: ["Jockey", "Electrical", "Diesel"] },
      { key: "make", label: "Make", inputType: "text", storage: "details", placeholder: "Kirloskar" },
      { key: "head", label: "Head", inputType: "text", storage: "details", placeholder: "70 M" },
      { key: "capacity", label: "Capacity", inputType: "text", storage: "details", placeholder: "10.8 M3" },
      { key: "startup_pressure", label: "Start-up Pressure", inputType: "text", storage: "details", placeholder: "6 Kg/CM2" },
      { key: "cutoff_pressure", label: "Cut Off Pressure", inputType: "text", storage: "details", placeholder: "Auto", suggestions: ["Auto", "Manually"] },
      { key: "observation_any", label: "Observation any", inputType: "text", storage: "details", placeholder: "Nil" },
      { key: "remarks", label: "Remark", inputType: "text", storage: "top", placeholder: "Checked" },
    ],
  },
  {
    id: "fire_brigade_point",
    title: "Fire Brigade Point Inspection",
    shortTitle: "Fire Brigade Point",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr. No", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "NEAR Gate", required: true },
      { key: "id_no", label: "ID No", inputType: "text", storage: "top", placeholder: "FBI-1" },
      { key: "valve_type", label: "Valve Type", inputType: "text", storage: "details", placeholder: "NRV Two way" },
      { key: "valve", label: "Valve", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "Damage", "NA"] },
      { key: "open_close", label: "Open Close", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "Jam", "NA"] },
      { key: "cape_with_chain", label: "Cape With Chain", inputType: "status", storage: "details", suggestions: ["OK", "Missing", "Damage", "NA"] },
      { key: "spring", label: "Spring", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "disc_washer", label: "Disc Washer", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "remarks", label: "Remark", inputType: "text", storage: "top", placeholder: "Checked" },
    ],
  },
  {
    id: "safety_shower",
    title: "Safety Shower",
    shortTitle: "Safety Shower",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr. No", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Near LG Store Outside", required: true },
      { key: "id_no", label: "ID No", inputType: "text", storage: "top", placeholder: "SS-1" },
      { key: "shower", label: "Shower", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "shower_valve", label: "Shower Valve", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "eye_wash_sprinkler", label: "Eye Wash Sprinkler", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "eye_wash_valve", label: "Eye Wash Valve", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "eye_wash_bowl", label: "Eye Wash Bowl", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "remarks", label: "Remark", inputType: "text", storage: "top", placeholder: "Checked" },
    ],
  },
  {
    id: "hydrant_box",
    title: "Fire Hydrant Box Inspection",
    shortTitle: "Hydrant Box",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr No.", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Unit-2 Main Gate", required: true },
      { key: "id_no", label: "ID No.", inputType: "text", storage: "top", placeholder: "HB-01" },
      { key: "no_of_hose", label: "No. of Hose", inputType: "text", storage: "details", placeholder: "Double", suggestions: ["Single", "Double"] },
      { key: "box_condition", label: "Box Condition", inputType: "status", storage: "details", suggestions: ["OK", "Rusted", "Damage", "Door Damage"] },
      { key: "door_glass", label: "Door Glass", inputType: "status", storage: "details", suggestions: ["OK", "Broken", "Missing", "NA"] },
      { key: "box_key", label: "Box Key", inputType: "status", storage: "details", suggestions: ["OK", "Missing", "NA"] },
      { key: "hose_coupling", label: "Hose Coupling", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "hose_pipe", label: "Hose Pipe", inputType: "status", storage: "details", suggestions: ["OK", "Damage", "Leaking", "NA"] },
      { key: "hose_lugs", label: "Hose Lugs", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Hose Lugs Oiling" },
    ],
  },
  {
    id: "hydrant_point",
    title: "Fire Hydrant Point Inspection",
    shortTitle: "Hydrant Point",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr No.", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Unit-2 Main Gate", required: true },
      { key: "id_no", label: "ID No.", inputType: "text", storage: "top", placeholder: "HP-01" },
      { key: "type", label: "Type", inputType: "text", storage: "details", placeholder: "Single", suggestions: ["Single", "Double"] },
      { key: "coupling", label: "Coupling", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "lugs", label: "Lugs", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "NA"] },
      { key: "blank_cap", label: "Blank Cap", inputType: "status", storage: "details", suggestions: ["OK", "Missing", "NA"] },
      { key: "coupling_washer", label: "Coupling Washer", inputType: "status", storage: "details", suggestions: ["OK", "Damage", "NA"] },
      { key: "open_close_wheel", label: "Open Close Wheel", inputType: "status", storage: "details", suggestions: ["OK", "Jam", "Missing", "NA"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Valve greasing, Lugs Oiling" },
    ],
  },
  {
    id: "hose_reel_drum",
    title: "Hose Reel & Drum Inspection",
    shortTitle: "Hose Reel & Drum",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr No.", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Furnace East Wall", required: true },
      { key: "id_no", label: "ID No.", inputType: "text", storage: "top", placeholder: "HR-01" },
      { key: "type", label: "Type", inputType: "text", storage: "details", placeholder: "30 Mtr." },
      { key: "reel_drum", label: "REEL Drum", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "Rusted"] },
      { key: "valve", label: "Valve", inputType: "status", storage: "details", suggestions: ["OK", "Not OK", "Leaking"] },
      { key: "hose_pipe", label: "Hose Pipe", inputType: "status", storage: "details", suggestions: ["OK", "Damage", "Leaking"] },
      { key: "wall_mounting", label: "Wall Mounting", inputType: "status", storage: "details", suggestions: ["OK", "Loose", "Damage"] },
      { key: "spray_nozzle", label: "Spray Nozzle", inputType: "status", storage: "details", suggestions: ["OK", "Missing", "Damage"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Drum Oiling, Valve Greasing" },
    ],
  },
  {
    id: "alarm_hooter",
    title: "Fire Alarm Hooter Status",
    shortTitle: "Alarm Hooter",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr. No.", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Near Fire Panel", required: true },
      { key: "id_no", label: "ID No.", inputType: "text", storage: "top", placeholder: "FH-01" },
      { key: "body_condition", label: "Body Condition", inputType: "status", storage: "details", suggestions: ["OK", "Damage", "Loose"] },
      { key: "sound", label: "Sound", inputType: "status", storage: "details", suggestions: ["OK", "Not Working", "Low"] },
      { key: "connection", label: "Connection", inputType: "status", storage: "details", suggestions: ["OK", "Loose", "Disconnected"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Checked" },
    ],
  },
  {
    id: "manual_call_point",
    title: "Fire Manual Call Point",
    shortTitle: "Manual Call Point",
    defaultUnit: "Unit - I",
    columns: [
      { key: "sr_no", label: "Sr. No.", inputType: "text", storage: "top", placeholder: "1" },
      { key: "location_or_area", label: "Area", inputType: "text", storage: "top", placeholder: "Dispatched Area", required: true },
      { key: "id_no", label: "ID No.", inputType: "text", storage: "top", placeholder: "MCP-01" },
      { key: "mcp_securely_wall", label: "MCP Securely Wall", inputType: "status", storage: "details", suggestions: ["OK", "Loose", "Damage"] },
      { key: "indication_of_mcp", label: "Indication of MCP", inputType: "status", storage: "details", suggestions: ["OK", "Not Working", "NA"] },
      { key: "body_condition", label: "Body Condition", inputType: "status", storage: "details", suggestions: ["OK", "Damage", "Glass Broken"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Nil", suggestions: ["Nil", "New Req.", "Checked"] },
    ],
  },
  {
    id: "smoke_detector",
    title: "Smoke Detector",
    shortTitle: "Smoke Detector",
    defaultUnit: "Main Plant",
    columns: [
      { key: "sr_no", label: "Sr No.", inputType: "text", storage: "top", placeholder: "1." },
      { key: "id_no", label: "Smoke Detector NO.", inputType: "text", storage: "top", placeholder: "SD-01 to SD-03", required: true },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Safety Department", required: true },
      { key: "detector_securely_fastener", label: "Detector securely fastener", inputType: "status", storage: "details", suggestions: ["OK", "Loose", "Not OK"] },
      { key: "dust_accumulated", label: "Dust Accumulated on detector", inputType: "status", storage: "details", suggestions: ["OK", "Cleaned", "Dusty"] },
      { key: "indication_on_off", label: "Indication of Detector is on/Off", inputType: "status", storage: "details", suggestions: ["OK", "Off", "Fault"] },
      { key: "remarks", label: "Remarks", inputType: "text", storage: "top", placeholder: "Nil", suggestions: ["Nil", "Tested with Aerosol found in working Condition"] },
    ],
  },
  {
    id: "beam_detector",
    title: "Beam Detector Inspection",
    shortTitle: "Beam Detector",
    defaultUnit: "Main Plant",
    columns: [
      { key: "sr_no", label: "Sr.No.", inputType: "text", storage: "top", placeholder: "1." },
      { key: "id_no", label: "Beam Detector No.", inputType: "text", storage: "top", placeholder: "BD-01", required: true },
      { key: "location_or_area", label: "Location", inputType: "text", storage: "top", placeholder: "Hipper Dept.", required: true },
      { key: "mounting_condition", label: "Mounting / Physical Condition", inputType: "status", storage: "details", suggestions: ["OK", "-", "Damage", "Not Working"] },
      { key: "receiver_cleanliness", label: "Receiver cleanliness", inputType: "status", storage: "details", suggestions: ["OK", "-", "Cleaned"] },
      { key: "power_supply", label: "Power supply", inputType: "status", storage: "details", suggestions: ["OK", "-", "Off", "Fault"] },
      { key: "remarks", label: "Remark", inputType: "text", storage: "top", placeholder: "Checked", suggestions: ["Checked", "Not Working"] },
    ],
  },
];

export const SECTION_MAP: Record<SectionType, SectionConfig> = Object.fromEntries(
  REPORT_SECTIONS.map((s) => [s.id, s])
) as Record<SectionType, SectionConfig>;
