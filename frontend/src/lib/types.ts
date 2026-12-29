export type Role =
  | "platform_admin"
  | "central_analyst"
  | "state_data_contributor"
  | "state_analyst"
  | "district_viewer";

export interface DemoUserScope {
  role: Role;
  label: string;
  state_code?: string;
  lgd_code?: string;
}

export interface KPI {
  kpi_id: string;
  scheme_id: string;
  kpi_name: string;
  description: string;
  category: string;
  unit: string;
  beneficiary_unit: string;
  numerator_definition: string;
  denominator_definition: string | null;
  direction: string;
  periodicity: string;
  geography_level: string;
}

export interface Scheme {
  scheme_id: string;
  scheme_name: string;
  ministry_name: string;
  sector_name: string;
  objective: string;
  benefit_type: string;
  target_population: string;
  eligibility_summary: string;
  status: string;
  source_system: string;
  kpis: KPI[];
}

export interface GateCheck {
  dimension: string;
  passed: boolean;
  detail: string;
}

export interface CompatibilityResult {
  kpi_a_id: string;
  kpi_b_id: string;
  scheme_a_id: string;
  scheme_b_id: string;
  compatibility_class: "DIRECT" | "TRANSFORMABLE" | "CONTEXTUAL" | "INCOMPATIBLE";
  similarity_class: "HIGH" | "PARTIAL" | "EDGE_CASE" | "NONE";
  similarity_score: number;
  allow_direct_comparison: boolean;
  checks: GateCheck[];
  limitations: string[];
  provenance_label: string;
}

export interface RelationshipEdge {
  edge_id: string;
  scheme_a_id: string;
  scheme_b_id: string;
  scheme_a_name: string;
  scheme_b_name: string;
  kpi_a_id: string;
  kpi_b_id: string;
  compatibility_class: "DIRECT" | "TRANSFORMABLE" | "CONTEXTUAL" | "INCOMPATIBLE";
  similarity_class: "HIGH" | "PARTIAL" | "EDGE_CASE" | "NONE";
  similarity_score: number;
  allow_direct_comparison: boolean;
  relationship_type: string;
  evidence: string;
  limitations: string[];
}

export interface GapRow {
  scheme_id: string;
  scheme_name: string;
  kpi_id: string;
  kpi_name: string;
  lgd_code: string;
  geography_name: string;
  state_code: string | null;
  geography_level: string;
  period: string;
  unit: string;
  beneficiary_unit: string;
  eligible_population: number | null;
  actual_beneficiaries: number | null;
  coverage_rate: number | null;
  coverage_gap: number | null;
  status: "VALID" | "UNAVAILABLE" | "ANOMALY_ACTUAL_EXCEEDS_ELIGIBLE" | "BLOCKED_UNIT";
  quality_status: string;
  dataset_version: string;
  source_id: string;
  note: string;
}

export interface BenchmarkKPISlotContribution {
  slot_id: string;
  slot_label: string;
  kpi_id: string;
  weight: number;
  percentage_score: number | null;
  status: "AVAILABLE" | "MISSING" | "UNAVAILABLE" | "ANOMALY";
  note: string;
}

export interface BenchmarkPeerMatch {
  peer_lgd_code: string;
  peer_name: string;
  peer_state_code: string | null;
  peer_score: number;
  score_delta: number;
  is_local_peer: boolean;
}

export interface BenchmarkDistrictScore {
  lgd_code: string;
  geography_name: string;
  state_code: string | null;
  composite_score: number | null;
  available_kpi_count: number;
  total_kpi_count: number;
  weight_coverage_pct: number;
  data_completeness_status: "COMPLETE" | "PARTIAL_DATA" | "INSUFFICIENT_DATA";
  missing_kpis: string[];
  anomaly_flags: string[];
  local_benchmark: number | null;
  national_benchmark: number | null;
  gap_vs_local: number | null;
  gap_vs_national: number | null;
  benchmark_tier: string;
  peer_matches: BenchmarkPeerMatch[];
  contributions: BenchmarkKPISlotContribution[];
}

export interface BenchmarkStateScore {
  state_code: string;
  state_name: string;
  local_benchmark: number | null;
  national_benchmark: number | null;
  gap_vs_national: number | null;
  scored_district_count: number;
  total_district_count: number;
  below_national_count: number;
  status: "ABOVE_NATIONAL" | "BELOW_NATIONAL" | "INSUFFICIENT_DATA";
}

export interface BenchmarkResponse {
  matrix_id: string;
  matrix_name: string;
  min_weight_coverage_pct: number;
  national_benchmark: number | null;
  local_benchmarks: Record<string, number>;
  slots: { slot_id: string; slot_label: string; primary_kpi_id: string; weight: number }[];
  states: BenchmarkStateScore[];
  districts: BenchmarkDistrictScore[];
}

