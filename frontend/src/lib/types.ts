export interface Principal {
  user_id: string;
  full_name: string;
  role: string;
  assigned_state_code: string | null;
  assigned_lgd_code: string | null;
  is_demo: boolean;
}

export interface DemoUserOption {
  username: string;
  label: string;
  role: string;
}

export interface Geography {
  lgd_code: string;
  name: string;
  level: string;
  parent_lgd_code: string | null;
  state_code: string | null;
  is_synthetic: boolean;
}

export interface AdminUser {
  user_id: string;
  username: string;
  full_name: string;
  role: string;
  assigned_state_code: string | null;
  assigned_lgd_code: string | null;
  is_active: boolean;
}

export interface DatasetPermission {
  dataset_key: string;
  can_read: boolean;
  can_edit: boolean;
  can_add: boolean;
}

export interface Scheme {
  scheme_id: string;
  scheme_name: string;
  ministry: string | null;
  sector: string | null;
  benefit_type: string | null;
  target_population: string | null;
  beneficiary_unit: string | null;
  saturation_threshold_pct: number;
  status: string;
  source_system: string;
}

export interface KPI {
  kpi_id: string;
  kpi_name: string;
  category: string | null;
  unit: string | null;
  beneficiary_unit: string | null;
  numerator_definition: string | null;
  denominator_definition: string | null;
  periodicity: string | null;
  saturation_threshold_pct: number | null;
}

export interface DistrictSaturation {
  lgd_code: string;
  district_name: string;
  state_code: string | null;
  scheme_id: string;
  kpi_id: string;
  period: string;
  coverage_pct: number | null;
  numerator_value: number | null;
  denominator_value: number | null;
  coverage_gap: number | null;
  saturation_threshold_pct: number;
  is_saturated: boolean | null;
  saturation_status:
    | "SATURATED"
    | "NEAR_SATURATION"
    | "BELOW_SATURATION"
    | "OVER_REPORTED"
    | "INSUFFICIENT_DATA";
  diff_from_saturation_pct: number | null;
  gap_to_saturation_pct: number | null;
  state_benchmark_pct: number | null;
  national_benchmark_pct: number | null;
  gap_from_state_benchmark_pct: number | null;
  gap_from_national_benchmark_pct: number | null;
  risk_level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL" | "UNKNOWN";
  data_flags: string[];
}

export interface SaturationReport {
  scheme_id: string;
  scheme_name: string;
  kpi_id: string;
  kpi_name: string;
  period: string;
  unit: string | null;
  denominator_definition: string | null;
  scope_state_code: string | null;
  saturation_threshold_pct: number;
  state_benchmark_pct: number | null;
  national_benchmark_pct: number | null;
  total_districts: number;
  saturated_count: number;
  near_saturation_count: number;
  below_saturation_count: number;
  insufficient_data_count: number;
  risk_districts: DistrictSaturation[];
  overperformers: DistrictSaturation[];
  districts: DistrictSaturation[];
  data_label: string;
}

export interface KPICompatibilityResult {
  kpi_a_id: string;
  kpi_b_id: string;
  compatibility_class: "DIRECT" | "TRANSFORMABLE" | "CONTEXTUAL" | "INCOMPATIBLE";
  allow_direct_comparison: boolean;
  allow_subtraction: boolean;
  checks: Record<string, boolean>;
  reasons: string[];
  method_version: string;
}

export interface RelationshipNode {
  scheme_id: string;
  scheme_name: string;
  sector: string | null;
  ministry: string | null;
  beneficiary_unit: string | null;
  saturation_threshold_pct: number;
}

export interface RelationshipEdge {
  scheme_a_id: string;
  scheme_b_id: string;
  similarity_score: number;
  edge_color: "RED" | "BLUE" | "YELLOW" | "NONE";
  similarity_class: string;
  direct_kpi_matches: number;
  evidence: string[];
  limitations: string[];
  method_version: string;
}

export interface RelationshipResponse {
  nodes: RelationshipNode[];
  edges: RelationshipEdge[];
  method_version: string;
}

export interface PredictionResponse {
  status: "OK" | "INSUFFICIENT_HISTORY";
  message?: string;
  data_points?: number;
  model_version: string;
  scheme_id: string;
  kpi_id: string;
  lgd_code: string;
  history: { period: string; value: number | null; quality_status: string }[];
  training_points?: number;
  slope_per_period?: number;
  metrics: {
    holdout_period: string;
    holdout_actual: number;
    holdout_predicted: number;
    mae: number;
    rmse: number;
  } | null;
  forecast: {
    period: string;
    step: number;
    label: string;
    predicted_value: number;
    lower_95: number;
    upper_95: number;
  }[];
  limitations: string[];
  data_label: string;
}

export interface DataSubmissionSummary {
  submission_id: number;
  source_id: string;
  dataset_version: string;
  status: string;
  row_count: number;
  valid_row_count: number;
  flagged_row_count: number;
  rejected_row_count: number;
  submitted_by: string;
  reviewed_by: string | null;
  created_at: string;
}

export interface AuditEventItem {
  event_id: number;
  actor_id: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  outcome: string;
  details: Record<string, unknown> | null;
  created_at: string;
}
