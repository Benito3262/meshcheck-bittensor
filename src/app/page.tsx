"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AgreementHeatmap } from "@/components/AgreementHeatmap";
import { FanOutGraph } from "@/components/FanOutGraph";
import { MetricCharts } from "@/components/MetricCharts";
import { SUBNET_CATALOG, SUBNET_IDS } from "@/lib/catalog";
import { formatMs, formatPct, formatTao, formatUsd } from "@/lib/format";
import { loadPolicy, saveReceipt } from "@/lib/ledger";
import type { SubnetId, VerificationReceipt } from "@/lib/types";

const PRESETS = [
  {
    label: "Finney settlement readiness",
    query:
      "Is the current Bittensor Finney head healthy enough for settlement, and do SN1, SN18, SN19, SN22, and SN64 show live validator coverage?",
  },
  {
    label: "Chutes GPU pricing",
    query:
      "Verify whether Chutes on SN64 currently publishes live inference models with TAO-denominated pricing, and whether that route is cheaper than a single centralized GPU vendor for a 1k-token completion.",
  },
  {
    label: "Desearch grounding load",
    query:
      "Confirm that Desearch SN22 is serving live search traffic today and summarize whether web grounding should be required before accepting a market-moving claim.",
  },
  {
    label: "Treasury routing policy",
    query:
      "A treasury wants to route high-stakes research through Bittensor subnets. Which quorum, latency budget, and TAO cost cap should apply if SN19 is the fast path and SN22 must corroborate sources?",
  },
];

export default function ConsolePage() {
  const [query, setQuery] = useState(PRESETS[0].query);
  const [selected, setSelected] = useState<SubnetId[]>([...SUBNET_IDS]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<VerificationReceipt | null>(null);

  const confidence = receipt?.consensus.confidence ?? null;

  const toggle = (netuid: SubnetId) => {
    setSelected((current) =>
      current.includes(netuid) ? current.filter((id) => id !== netuid) : [...current, netuid],
    );
  };

  async function run() {
    if (!query.trim() || selected.length === 0) return;
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          netuids: selected,
          policy: loadPolicy(),
        }),
      });
      const data = (await response.json()) as VerificationReceipt & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Verification failed");
      setReceipt(data);
      saveReceipt(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setRunning(false);
    }
  }

  const selectedLabel = useMemo(() => selected.map((id) => `SN${id}`).join(" · "), [selected]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Verification console</h1>
        <p className="max-w-3xl text-sm text-slate-400">
          Send a claim across live Bittensor subnets, compare independent answers, and settle a
          consensus score weighted by latency, cost, and validator stake.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="panel rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <motion.button
                key={preset.label}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setQuery(preset.query)}
                className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 hover:border-teal-300/40 hover:text-white"
              >
                {preset.label}
              </motion.button>
            ))}
          </div>
          <textarea
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            rows={6}
            className="w-full resize-none rounded-xl border border-white/10 bg-[#0b1017] px-3 py-3 text-sm outline-none ring-teal-300/30 focus:ring-2"
            placeholder="Enter a claim, policy question, or market-moving statement"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {SUBNET_IDS.map((netuid) => {
              const active = selected.includes(netuid);
              return (
                <motion.button
                  key={netuid}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => toggle(netuid)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs ${
                    active
                      ? "border-teal-300/40 bg-teal-300/10 text-white"
                      : "border-white/10 text-slate-400"
                  }`}
                >
                  <span className="block font-medium">
                    SN{netuid} {SUBNET_CATALOG[netuid].name}
                  </span>
                  <span className="text-[11px] text-slate-400">{SUBNET_CATALOG[netuid].role}</span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Routing {selectedLabel || "no subnets"}</p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={running || selected.length === 0}
              onClick={run}
              className="rounded-xl bg-teal-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
            >
              {running ? "Routing query…" : "Run verification"}
            </motion.button>
          </div>
          {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
        </section>

        <FanOutGraph
          active={selected}
          running={running}
          responses={receipt?.responses ?? []}
          confidence={confidence}
        />
      </div>

      {receipt ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Stat label="Confidence" value={`${receipt.consensus.confidence}%`} />
            <Stat label="Quorum" value={receipt.consensus.quorumMet ? "Met" : "Open"} />
            <Stat label="Mean latency" value={formatMs(receipt.consensus.meanLatencyMs)} />
            <Stat
              label="Run cost"
              value={`${formatTao(receipt.consensus.totalCostTao, 5)} · ${formatUsd(receipt.consensus.totalCostUsd, 4)}`}
            />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <AgreementHeatmap consensus={receipt.consensus} active={selected} />
            <div className="panel rounded-2xl p-4">
              <p className="text-sm font-medium">Claim ledger</p>
              <p className="mb-3 text-xs text-slate-400">
                Agreement and divergence across the routed answers.
              </p>
              <div className="space-y-2">
                {receipt.consensus.claims.map((claim) => (
                  <div key={claim.claim} className="rounded-xl border border-white/8 bg-white/3 p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] uppercase tracking-wide ${
                          claim.status === "agree"
                            ? "text-teal-300"
                            : claim.status === "split"
                              ? "text-amber-300"
                              : "text-rose-300"
                        }`}
                      >
                        {claim.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {claim.agreedBy.map((id) => `SN${id}`).join(" ")}
                      </span>
                    </div>
                    <p className="text-sm text-slate-200">{claim.claim}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <MetricCharts responses={receipt.responses} />
          <div className="grid gap-4 lg:grid-cols-2">
            {receipt.responses.map((response) => (
              <article key={response.netuid} className="panel rounded-2xl p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      SN{response.netuid} {response.name}
                    </p>
                    <p className="text-xs text-slate-400">{response.role}</p>
                  </div>
                  <span className="rounded-full border border-white/10 px-2 py-1 font-mono text-[11px] text-slate-300">
                    {response.source === "live-miner" ? "Live miner" : "Live telemetry"}
                  </span>
                </div>
                <p className="text-sm text-slate-200">{response.summary}</p>
                <ul className="mt-3 space-y-1 text-xs text-slate-400">
                  {response.claims.map((claim) => (
                    <li key={claim}>• {claim}</li>
                  ))}
                </ul>
                {response.citations.length ? (
                  <div className="mt-3 space-y-1">
                    {response.citations.map((citation) => (
                      <a
                        key={citation.url}
                        href={citation.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-xs text-cyan-300 hover:underline"
                      >
                        {citation.title}
                      </a>
                    ))}
                  </div>
                ) : null}
                <p className="mt-3 font-mono text-[11px] text-slate-500">
                  {formatMs(response.latencyMs)} · {formatTao(response.costTao, 5)} · stake{" "}
                  {formatPct(response.stakeWeight)}
                </p>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel rounded-2xl p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
