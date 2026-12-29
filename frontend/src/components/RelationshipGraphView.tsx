import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { RelationshipEdge, Scheme } from "../lib/types";

const EDGE_COLORS: Record<string, string> = {
  HIGH: "#C83D4D", // Red = highly comparable
  PARTIAL: "#367FC4", // Blue = partially comparable
  EDGE_CASE: "#D7A52D", // Yellow = edge-case similarity
};

export function RelationshipGraphView() {
  const { token, scope } = useAuth();
  const [selectedScheme, setSelectedScheme] = useState<Scheme | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<RelationshipEdge | null>(null);
  const [filterClass, setFilterClass] = useState<string>("ALL");

  const schemesQuery = useQuery({
    queryKey: ["schemes", scope],
    queryFn: () => api.getSchemes(token!),
    enabled: Boolean(token),
  });

  const relQuery = useQuery({
    queryKey: ["relationships", scope],
    queryFn: () => api.getRelationships(token!),
    enabled: Boolean(token),
  });

  const nodes: Node[] = useMemo(() => {
    const schemes = schemesQuery.data ?? [];
    const positions = [
      { x: 60, y: 60 },
      { x: 420, y: 60 },
      { x: 60, y: 260 },
      { x: 420, y: 260 },
    ];
    return schemes.map((s, idx) => ({
      id: s.scheme_id,
      position: positions[idx % positions.length],
      data: {
        label: (
          <div className="text-left">
            <div className="text-xs font-bold text-[#14243A]">{s.scheme_id}</div>
            <div className="text-[11px] text-slate-600">{s.sector_name}</div>
          </div>
        ),
      },
      style: {
        border: "2px solid #1B3554",
        borderRadius: 8,
        background: "#FFFFFF",
        padding: 10,
        width: 210,
      },
    }));
  }, [schemesQuery.data]);

  const edges: Edge[] = useMemo(() => {
    const rels = relQuery.data ?? [];
    return rels
      .filter((r) => r.similarity_class !== "NONE")
      .filter((r) => filterClass === "ALL" || r.similarity_class === filterClass)
      .map((r) => {
        const color = EDGE_COLORS[r.similarity_class] ?? "#64748B";
        return {
          id: r.edge_id,
          source: r.scheme_a_id,
          target: r.scheme_b_id,
          label: `${r.compatibility_class} (${r.similarity_score})`,
          style: { stroke: color, strokeWidth: 2.5 },
          labelStyle: { fontSize: 11, fill: "#14243A", fontWeight: 600 },
          markerEnd: { type: MarkerType.ArrowClosed, color },
          data: r as unknown as Record<string, unknown>,
        };
      });
  }, [relQuery.data, filterClass]);

  if (schemesQuery.isLoading || relQuery.isLoading) {
    return <div className="p-6 text-sm text-slate-500">Loading 2D relationship graph...</div>;
  }

  const allRels = (relQuery.data ?? []).filter(
    (r) => filterClass === "ALL" || r.similarity_class === filterClass,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#14243A]">
              2D Scheme Relationship Graph &amp; Comparability Matrix
            </h2>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
              SYNTHETIC DEMO
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Red = Highly Comparable, Blue = Partially Comparable, Yellow = Edge-case Similarity, No Line = Incompatible / Not Similar.
          </p>
        </div>

        <label className="text-xs font-medium text-slate-600">
          Filter Similarity Class
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="mt-1 block rounded border border-slate-300 px-2.5 py-1.5 text-sm text-[#14243A]"
          >
            <option value="ALL">All Pairs (incl. No-Line)</option>
            <option value="HIGH">Red — Highly Comparable</option>
            <option value="PARTIAL">Blue — Partially Comparable</option>
            <option value="EDGE_CASE">Yellow — Edge Case</option>
            <option value="NONE">No Line — Incompatible</option>
          </select>
        </label>
      </div>

      {/* 2D React Flow Canvas */}
      <div className="h-[400px] w-full rounded-lg border border-slate-200 bg-white">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_, node) => {
            const found = (schemesQuery.data ?? []).find((s) => s.scheme_id === node.id) ?? null;
            setSelectedScheme(found);
            setSelectedEdge(null);
          }}
          onEdgeClick={(_, edge) => {
            const found = (relQuery.data ?? []).find((r) => r.edge_id === edge.id) ?? null;
            setSelectedEdge(found);
            setSelectedScheme(null);
          }}
        >
          <Background />
          <Controls />
        </ReactFlow>
      </div>

      {/* Evidence Drawer */}
      {selectedEdge && (
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#14243A]">
              Edge Evidence: {selectedEdge.kpi_a_id} ↔ {selectedEdge.kpi_b_id}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedEdge(null)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs"
            >
              Close
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-700">{selectedEdge.evidence}</p>
          {selectedEdge.limitations.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-[#C83D4D]">
              {selectedEdge.limitations.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selectedScheme && (
        <div className="rounded-lg border border-slate-300 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#14243A]">{selectedScheme.scheme_name}</h3>
            <button
              type="button"
              onClick={() => setSelectedScheme(null)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {selectedScheme.ministry_name} • {selectedScheme.sector_name}
          </p>
          <p className="mt-2 text-sm text-slate-700">{selectedScheme.objective}</p>
          <p className="mt-2 text-xs text-slate-600">
            <strong>Target Population:</strong> {selectedScheme.target_population}
          </p>
        </div>
      )}

      {/* Accessible Comparability Matrix / Table Fallback */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase text-slate-600">
          Accessible Comparability Matrix (Includes No-Line Incompatible Pairs)
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Pair</th>
              <th className="px-4 py-3">Compatibility Gate</th>
              <th className="px-4 py-3">Edge State</th>
              <th className="px-4 py-3">Direct Compare?</th>
              <th className="px-4 py-3">Evidence &amp; Limitations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {allRels.map((r) => (
              <tr
                key={r.edge_id}
                onClick={() => setSelectedEdge(r)}
                className="cursor-pointer hover:bg-slate-50"
              >
                <td className="px-4 py-3 font-medium text-[#14243A]">
                  {r.kpi_a_id} ↔ {r.kpi_b_id}
                  <div className="text-xs text-slate-500">
                    {r.scheme_a_id} / {r.scheme_b_id}
                  </div>
                </td>
                <td className="px-4 py-3 font-medium">{r.compatibility_class}</td>
                <td className="px-4 py-3">
                  <span
                    className="rounded px-2 py-0.5 text-xs font-medium text-white"
                    style={{ backgroundColor: EDGE_COLORS[r.similarity_class] ?? "#64748B" }}
                  >
                    {r.similarity_class} ({r.similarity_score})
                  </span>
                </td>
                <td className="px-4 py-3 text-xs font-semibold">
                  {r.allow_direct_comparison ? (
                    <span className="text-[#23845D]">PERMITTED</span>
                  ) : (
                    <span className="text-[#C83D4D]">BLOCKED</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.evidence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

