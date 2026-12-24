"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { formatMs, formatTao, shortHash } from "@/lib/format";
import { loadLedger } from "@/lib/ledger";
import type { VerificationReceipt } from "@/lib/types";

export default function HistoryPage() {
  const [rows, setRows] = useState<VerificationReceipt[]>([]);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    setRows(loadLedger());
  }, []);

  const visible = useMemo(() => {
    const needle = query.toLowerCase();
    return rows.filter((row) => {
      const blob = `${row.query} ${row.consensus.confidence} ${row.netuids.join(" ")}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [rows, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Verification ledger</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Search prior multi-subnet runs, inspect consensus scores, and open the proof receipt for
          each settlement.
        </p>
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search claims, scores, or netuids"
        className="w-full rounded-xl border border-white/10 bg-[#0b1017] px-3 py-2 text-sm outline-none"
      />
      {visible.length === 0 ? (
        <div className="panel rounded-2xl p-6 text-sm text-slate-400">
          No verifications in this browser yet. Run a query from the console to write the first
          receipt.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((row) => {
            const open = openId === row.id;
            return (
              <article key={row.id} className="panel rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-200">{row.query}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {new Date(row.createdAt).toLocaleString()} · {shortHash(row.proofHash, 8)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-semibold text-teal-300">
                      {row.consensus.confidence}%
                    </span>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setOpenId(open ? null : row.id)}
                      className="rounded-lg border border-white/10 px-3 py-1 text-xs"
                    >
                      {open ? "Hide receipt" : "Open receipt"}
                    </motion.button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-400">
                  <span>{row.netuids.map((id) => `SN${id}`).join(" · ")}</span>
                  <span>{formatMs(row.consensus.meanLatencyMs)}</span>
                  <span>{formatTao(row.consensus.totalCostTao, 5)}</span>
                  <span>{row.consensus.divergences.length} divergence alerts</span>
                  <span>Finney #{row.network.finney?.blockNumber ?? "—"}</span>
                </div>
                {open ? (
                  <pre className="mt-4 overflow-x-auto rounded-xl bg-[#0b1017] p-3 font-mono text-[11px] text-slate-300">
                    {JSON.stringify(row, null, 2)}
                  </pre>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
