"use client";

import { motion } from "framer-motion";
import { SUBNET_CATALOG, SUBNET_IDS } from "@/lib/catalog";
import type { SubnetId, SubnetResponse } from "@/lib/types";

const POSITIONS: Record<SubnetId, { x: number; y: number }> = {
  1: { x: 168, y: 18 },
  18: { x: 168, y: 70 },
  19: { x: 168, y: 122 },
  22: { x: 168, y: 174 },
  64: { x: 168, y: 226 },
};

export function FanOutGraph({
  active,
  running,
  responses,
  confidence,
}: {
  active: SubnetId[];
  running: boolean;
  responses: SubnetResponse[];
  confidence: number | null;
}) {
  const byId = new Map(responses.map((response) => [response.netuid, response]));

  return (
    <div className="panel grid-fade relative overflow-hidden rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Fan-out path</p>
          <p className="text-xs text-slate-400">Query splits across selected subnets, then converges.</p>
        </div>
        <div className="font-mono text-xs text-teal-300">
          {confidence === null ? "Awaiting run" : `${confidence}% consensus`}
        </div>
      </div>
      <svg viewBox="0 0 440 290" className="h-[300px] w-full">
        {SUBNET_IDS.map((netuid) => {
          const selected = active.includes(netuid);
          const pos = POSITIONS[netuid];
          return (
            <g key={`edge-${netuid}`}>
              <line
                x1="86"
                y1="145"
                x2={pos.x}
                y2={pos.y + 16}
                stroke={selected ? SUBNET_CATALOG[netuid].accent : "rgba(255,255,255,0.08)"}
                strokeWidth="1.5"
                className={running && selected ? "flow-line" : undefined}
              />
              <line
                x1={pos.x + 56}
                y1={pos.y + 16}
                x2="354"
                y2="145"
                stroke={selected ? "rgba(46,230,199,0.45)" : "rgba(255,255,255,0.06)"}
                strokeWidth="1.5"
                className={running && selected ? "flow-line" : undefined}
              />
            </g>
          );
        })}
        <Node x={30} y={129} label="Query" accent="#e8eef6" active />
        {SUBNET_IDS.map((netuid) => {
          const pos = POSITIONS[netuid];
          const response = byId.get(netuid);
          return (
            <Node
              key={netuid}
              x={pos.x}
              y={pos.y}
              label={`SN${netuid}`}
              accent={SUBNET_CATALOG[netuid].accent}
              active={active.includes(netuid)}
              pulse={running && active.includes(netuid)}
              meta={response ? `${response.latencyMs} ms` : undefined}
            />
          );
        })}
        <Node
          x={354}
          y={129}
          label="Score"
          accent="#2ee6c7"
          active={confidence !== null}
          meta={confidence !== null ? `${confidence}%` : undefined}
        />
      </svg>
    </div>
  );
}

function Node({
  x,
  y,
  label,
  accent,
  active,
  pulse,
  meta,
}: {
  x: number;
  y: number;
  label: string;
  accent: string;
  active: boolean;
  pulse?: boolean;
  meta?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={active ? 1 : 0.35}>
      <motion.rect
        width="56"
        height="32"
        rx="10"
        fill="#101722"
        stroke={accent}
        strokeWidth="1.4"
        animate={pulse ? { opacity: [0.6, 1, 0.6] } : { opacity: 1 }}
        transition={pulse ? { repeat: Infinity, duration: 1.1 } : undefined}
      />
      <text x="28" y="20" textAnchor="middle" fill="#e8eef6" fontSize="10">
        {label}
      </text>
      {meta ? (
        <text x="28" y="46" textAnchor="middle" fill="#8b9bb0" fontSize="9">
          {meta}
        </text>
      ) : null}
    </g>
  );
}
