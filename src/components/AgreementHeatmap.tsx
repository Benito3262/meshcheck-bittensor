"use client";

import { SUBNET_IDS } from "@/lib/catalog";
import type { ConsensusResult, SubnetId } from "@/lib/types";

function colorFor(score: number | undefined, self: boolean): string {
  if (self) return "rgba(46,230,199,0.28)";
  if (score === undefined) return "rgba(255,255,255,0.04)";
  if (score >= 0.55) return "rgba(46,230,199,0.55)";
  if (score >= 0.32) return "rgba(245,193,108,0.45)";
  return "rgba(255,107,122,0.45)";
}

export function AgreementHeatmap({
  consensus,
  active,
}: {
  consensus: ConsensusResult | null;
  active: SubnetId[];
}) {
  const ids = SUBNET_IDS.filter((id) => active.includes(id));

  return (
    <div className="panel rounded-2xl p-4">
      <p className="text-sm font-medium">Agreement heatmap</p>
      <p className="mb-4 text-xs text-slate-400">Pairwise semantic agreement across routed responses.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-separate border-spacing-1 text-center text-xs">
          <thead>
            <tr>
              <th className="p-2 text-slate-500" />
              {ids.map((id) => (
                <th key={id} className="p-2 font-mono text-slate-400">
                  {id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ids.map((row) => (
              <tr key={row}>
                <td className="p-2 font-mono text-slate-400">{row}</td>
                {ids.map((col) => {
                  const score = row === col ? 1 : consensus?.matrix[`${row}-${col}`];
                  return (
                    <td
                      key={`${row}-${col}`}
                      className="rounded-md p-2 font-mono text-[11px] text-white"
                      style={{ background: colorFor(score, row === col) }}
                    >
                      {score === undefined ? "—" : score.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
