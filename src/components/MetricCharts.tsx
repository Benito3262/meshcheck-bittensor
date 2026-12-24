"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SubnetResponse } from "@/lib/types";

export function MetricCharts({ responses }: { responses: SubnetResponse[] }) {
  const data = responses.map((response) => ({
    name: `SN${response.netuid}`,
    latency: response.latencyMs,
    cost: Number((response.costTao * 1000).toFixed(4)),
    stake: Number((response.stakeWeight * 100).toFixed(1)),
  }));

  if (!data.length) {
    return (
      <div className="panel rounded-2xl p-4 text-sm text-slate-400">
        Latency, cost, and stake charts appear after a verification run.
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartCard title="Latency (ms)" data={data} dataKey="latency" color="#5ad7ff" />
      <ChartCard title="Cost (mTAO)" data={data} dataKey="cost" color="#f5c16c" />
      <ChartCard title="Stake weight (%)" data={data} dataKey="stake" color="#8b97ff" />
    </div>
  );
}

function ChartCard({
  title,
  data,
  dataKey,
  color,
}: {
  title: string;
  data: Array<Record<string, string | number>>;
  dataKey: string;
  color: string;
}) {
  return (
    <div className="panel rounded-2xl p-4">
      <p className="mb-3 text-sm font-medium">{title}</p>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="name" stroke="#8b9bb0" fontSize={11} />
            <YAxis stroke="#8b9bb0" fontSize={11} />
            <Tooltip
              contentStyle={{
                background: "#121925",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
              }}
            />
            <Bar dataKey={dataKey} fill={color} radius={[6, 6, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
