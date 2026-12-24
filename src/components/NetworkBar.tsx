"use client";

import { useEffect, useState } from "react";
import type { NetworkSnapshot } from "@/lib/types";
import { formatNumber, formatUsd } from "@/lib/format";

export function NetworkBar() {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/network", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as NetworkSnapshot;
        if (!cancelled) setSnapshot(data);
      } catch {
        if (!cancelled) setSnapshot(null);
      }
    }
    load();
    const timer = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const finney = snapshot?.finney;
  const testnet = snapshot?.testnet;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1017]/70 px-4 py-3 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
        <span className="inline-flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${finney ? "bg-teal-300 pulse-dot" : "bg-rose-400"}`} />
          Finney {finney ? `#${formatNumber(finney.blockNumber)}` : "unreachable"}
        </span>
        <span>Peers {finney ? formatNumber(finney.peers) : "—"}</span>
        <span>Testnet {testnet ? `#${formatNumber(testnet.blockNumber)}` : "—"}</span>
        <span>TAO {snapshot?.taoUsd ? formatUsd(snapshot.taoUsd) : "—"}</span>
      </div>
      <div className="font-mono text-[11px] text-slate-500">
        {finney ? `${finney.latencyMs} ms RPC` : "Awaiting Subtensor"}
      </div>
    </header>
  );
}
