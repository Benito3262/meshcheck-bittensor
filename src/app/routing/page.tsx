"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { SUBNET_CATALOG, SUBNET_IDS } from "@/lib/catalog";
import { DEFAULT_POLICY, loadPolicy, savePolicy } from "@/lib/ledger";
import type { RoutingPolicy, SubnetId } from "@/lib/types";

export default function RoutingPage() {
  const [policy, setPolicy] = useState<RoutingPolicy>(DEFAULT_POLICY);
  const [copied, setCopied] = useState<"ts" | "curl" | null>(null);

  useEffect(() => {
    setPolicy(loadPolicy());
  }, []);

  function update<K extends keyof RoutingPolicy>(key: K, value: RoutingPolicy[K]) {
    setPolicy((current) => {
      const next = { ...current, [key]: value };
      savePolicy(next);
      return next;
    });
  }

  function toggleRequired(netuid: SubnetId) {
    const required = (
      policy.requiredNetuids.includes(netuid)
        ? policy.requiredNetuids.filter((id) => id !== netuid)
        : [...policy.requiredNetuids, netuid]
    ).sort((a, b) => a - b);
    update("requiredNetuids", required);
  }

  const tsSnippet = useMemo(
    () => `import { MeshCheck } from "@meshcheck/sdk";

const client = new MeshCheck({ endpoint: process.env.MESHCHECK_URL });

const receipt = await client.verify({
  query: "Is Finney settlement-ready at the current head?",
  netuids: [${SUBNET_IDS.join(", ")}],
  policy: {
    quorum: ${policy.quorum},
    maxLatencyMs: ${policy.maxLatencyMs},
    maxCostTao: ${policy.maxCostTao},
    minConfidence: ${policy.minConfidence},
    requiredNetuids: [${policy.requiredNetuids.join(", ")}],
  },
});

if (!receipt.consensus.quorumMet) {
  throw new Error("Consensus policy rejected the run");
}`,
    [policy],
  );

  const curlSnippet = useMemo(
    () => `curl -X POST "$MESHCHECK_URL/api/verify" \\
  -H "Content-Type: application/json" \\
  -d '{
    "query": "Is Finney settlement-ready at the current head?",
    "netuids": [${SUBNET_IDS.join(", ")}],
    "policy": {
      "quorum": ${policy.quorum},
      "maxLatencyMs": ${policy.maxLatencyMs},
      "maxCostTao": ${policy.maxCostTao},
      "minConfidence": ${policy.minConfidence},
      "requiredNetuids": [${policy.requiredNetuids.join(", ")}]
    }
  }'`,
    [policy],
  );

  async function copy(kind: "ts" | "curl", value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Routing policies</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Define quorum, latency, cost, and required subnet rules. Console runs inherit the saved
          policy.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel rounded-2xl p-5">
          <Slider
            label={`Quorum ${policy.quorum}-of-5`}
            min={1}
            max={5}
            value={policy.quorum}
            onChange={(value) => update("quorum", value)}
          />
          <Slider
            label={`Max latency ${policy.maxLatencyMs} ms`}
            min={500}
            max={20000}
            step={100}
            value={policy.maxLatencyMs}
            onChange={(value) => update("maxLatencyMs", value)}
          />
          <Slider
            label={`Max cost ${policy.maxCostTao.toFixed(4)} TAO`}
            min={0.0001}
            max={0.05}
            step={0.0001}
            value={policy.maxCostTao}
            onChange={(value) => update("maxCostTao", value)}
          />
          <Slider
            label={`Minimum confidence ${policy.minConfidence}%`}
            min={0}
            max={100}
            value={policy.minConfidence}
            onChange={(value) => update("minConfidence", value)}
          />
          <p className="mb-2 mt-4 text-xs text-slate-400">Required subnets</p>
          <div className="flex flex-wrap gap-2">
            {SUBNET_IDS.map((netuid) => {
              const active = policy.requiredNetuids.includes(netuid);
              return (
                <motion.button
                  key={netuid}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => toggleRequired(netuid)}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    active ? "border-teal-300/40 bg-teal-300/10" : "border-white/10 text-slate-400"
                  }`}
                >
                  SN{netuid} {SUBNET_CATALOG[netuid].name}
                </motion.button>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <Snippet
            title="TypeScript"
            value={tsSnippet}
            copied={copied === "ts"}
            onCopy={() => copy("ts", tsSnippet)}
          />
          <Snippet
            title="cURL"
            value={curlSnippet}
            copied={copied === "curl"}
            onCopy={() => copy("curl", curlSnippet)}
          />
        </section>
      </div>
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-2 block text-sm">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-teal-300"
      />
    </label>
  );
}

function Snippet({
  title,
  value,
  copied,
  onCopy,
}: {
  title: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="panel rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium">{title}</p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={onCopy}
          className="rounded-lg border border-white/10 px-3 py-1 text-xs"
        >
          {copied ? "Copied" : "Copy"}
        </motion.button>
      </div>
      <pre className="overflow-x-auto rounded-xl bg-[#0b1017] p-3 font-mono text-[11px] text-slate-300">
        {value}
      </pre>
    </div>
  );
}
