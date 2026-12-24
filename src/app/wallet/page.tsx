"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { clearSession, createSandboxSession, loadSession, type SandboxSession } from "@/lib/ledger";
import { shortKey } from "@/lib/format";

interface InjectedAccount {
  address: string;
  name?: string;
}

interface InjectedProvider {
  enable: (dapp: string) => Promise<{
    accounts: { get: () => Promise<InjectedAccount[]> };
  }>;
}

declare global {
  interface Window {
    injectedWeb3?: Record<string, InjectedProvider>;
  }
}

export default function WalletPage() {
  const [session, setSession] = useState<SandboxSession | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("No wallet connected");
  const [extensions, setExtensions] = useState<string[]>([]);

  useEffect(() => {
    setSession(loadSession());
    const keys = Object.keys(window.injectedWeb3 ?? {});
    setExtensions(keys);
  }, []);

  async function connect(source: string) {
    const provider = window.injectedWeb3?.[source];
    if (!provider) {
      setStatus(`${source} is not available in this browser`);
      return;
    }
    try {
      const enabled = await provider.enable("MeshCheck");
      const accounts = await enabled.accounts.get();
      if (!accounts.length) {
        setStatus("The wallet returned no accounts");
        return;
      }
      setAddress(accounts[0].address);
      setWalletName(accounts[0].name ?? source);
      setStatus(`Connected through ${source}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Wallet connection was rejected");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Connect a Bittensor-compatible Polkadot.js or Talisman wallet, or open a sandbox session
          for local verification runs.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel rounded-2xl p-5">
          <p className="text-sm font-medium">Wallet connect</p>
          <p className="mt-1 text-xs text-slate-400">
            MeshCheck reads injected Substrate accounts and never requests a seed phrase.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["polkadot-js", "talisman", "subwallet-js"].map((source) => (
              <motion.button
                key={source}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => connect(source)}
                className="rounded-xl border border-white/10 px-3 py-2 text-sm hover:border-teal-300/40"
              >
                Connect {source}
              </motion.button>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-400">{status}</p>
          {address ? (
            <div className="mt-3 rounded-xl bg-white/4 p-3 font-mono text-xs">
              <p>{walletName}</p>
              <p className="mt-1 text-slate-300">{address}</p>
            </div>
          ) : null}
          <p className="mt-3 text-[11px] text-slate-500">
            Detected extensions: {extensions.length ? extensions.join(", ") : "none"}
          </p>
        </section>

        <section className="panel rounded-2xl p-5">
          <p className="text-sm font-medium">Sandbox session</p>
          <p className="mt-1 text-xs text-slate-400">
            Instant local session key for routing tests. It cannot sign extrinsics or move TAO.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => setSession(createSandboxSession())}
              className="rounded-xl bg-teal-300 px-3 py-2 text-sm font-semibold text-slate-950"
            >
              Create sandbox session
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                clearSession();
                setSession(null);
              }}
              className="rounded-xl border border-white/10 px-3 py-2 text-sm"
            >
              Clear session
            </motion.button>
          </div>
          {session ? (
            <div className="mt-4 rounded-xl bg-white/4 p-3 text-xs">
              <p className="text-slate-400">{session.label}</p>
              <p className="mt-1 font-mono text-slate-200">{session.id}</p>
              <p className="mt-1 text-slate-500">
                Opened {new Date(session.createdAt).toLocaleString()} · {shortKey(session.id)}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">No sandbox session is active.</p>
          )}
        </section>
      </div>
    </div>
  );
}
