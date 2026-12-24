"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SUBNET_CATALOG } from "@/lib/catalog";
import { formatCompact, formatMs, formatNumber, formatPct, formatTao, formatUsd } from "@/lib/format";
import type { NetworkSnapshot, SubnetLiveStats } from "@/lib/types";

export default function SubnetsPage() {
  const [rows, setRows] = useState<SubnetLiveStats[]>([]);
  const [network, setNetwork] = useState<NetworkSnapshot | null>(null);
  const [filter, setFilter] = useState("");
  const [health, setHealth] = useState<"all" | SubnetLiveStats["health"]>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/subnets", { cache: "no-store" });
        const data = (await response.json()) as {
          subnets?: SubnetLiveStats[];
          network?: NetworkSnapshot;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? "Unable to load subnets");
        if (!cancelled) {
          setRows(data.subnets ?? []);
          setNetwork(data.network ?? null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load subnets");
      }
    }
    load();
    const timer = window.setInterval(load, 25000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const visible = useMemo(() => {
    return rows.filter((row) => {
      const haystack = `${row.netuid} ${row.name} ${SUBNET_CATALOG[row.netuid].role}`.toLowerCase();
      const matchesFilter = haystack.includes(filter.toLowerCase());
      const matchesHealth = health === "all" || row.health === health;
      return matchesFilter && matchesHealth;
    });
  }, [rows, filter, health]);

  const chartData = visible.map((row) => ({
    name: `SN${row.netuid}`,
    emission: row.emissionShare !== null ? Number((row.emissionShare * 100).toFixed(2)) : 0,
    latency: row.avgLatencyMs ?? 0,
    validators: row.validatorCount ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Subnet registry</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Live Finney coverage for the five MeshCheck routes, including emission share, validator
          count, latency, and cost per 1k tokens.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter by netuid, name, or role"
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-[#0b1017] px-3 py-2 text-sm outline-none"
        />
        {(["all", "healthy", "degraded", "offline"] as const).map((value) => (
          <motion.button
            key={value}
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => setHealth(value)}
            className={`rounded-xl border px-3 py-2 text-xs capitalize ${
              health === value ? "border-teal-300/40 bg-teal-300/10" : "border-white/10 text-slate-400"
            }`}
          >
            {value}
          </motion.button>
        ))}
      </div>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((row) => (
          <article key={row.netuid} className="panel rounded-2xl p-4">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">
                  SN{row.netuid} {row.name}
                </p>
                <p className="text-xs text-slate-400">{SUBNET_CATALOG[row.netuid].role}</p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs capitalize text-slate-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    row.health === "healthy"
                      ? "bg-teal-300 pulse-dot"
                      : row.health === "degraded"
                        ? "bg-amber-300"
                        : "bg-rose-400"
                  }`}
                />
                {row.health}
              </span>
            </div>
            <p className="mb-3 text-xs text-slate-400">{row.description}</p>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <Item label="Emission" value={formatPct(row.emissionShare, 2)} />
              <Item label="Validators" value={formatNumber(row.validatorCount)} />
              <Item label="Miners" value={formatNumber(row.minerCount)} />
              <Item label="Latency" value={formatMs(row.avgLatencyMs)} />
              <Item label="Cost / 1k" value={formatTao(row.costPer1kTokensTao, 5)} />
              <Item label="USD / 1k" value={formatUsd(row.costPer1kTokensUsd, 4)} />
              <Item label="TAO in pool" value={formatCompact(row.taoInPool)} />
              <Item label="Block" value={formatNumber(row.block)} />
            </dl>
            <p className="mt-3 text-[11px] text-slate-500">{row.healthDetail}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Emission share (%)" data={chartData} dataKey="emission" color="#2ee6c7" />
        <Chart title="Surface latency (ms)" data={chartData} dataKey="latency" color="#5ad7ff" />
      </div>
      <p className="text-xs text-slate-500">
        Snapshot block {network?.finney ? formatNumber(network.finney.blockNumber) : "—"} · TAO{" "}
        {network?.taoUsd ? formatUsd(network.taoUsd) : "—"}
      </p>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/3 px-2 py-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-mono text-slate-200">{value}</dd>
    </div>
  );
}

function Chart({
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
      <div className="h-56">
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
