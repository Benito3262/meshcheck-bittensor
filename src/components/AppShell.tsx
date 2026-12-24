"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  GitBranch,
  History,
  Network,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { NetworkBar } from "@/components/NetworkBar";

const NAV = [
  { href: "/", label: "Console", icon: ShieldCheck },
  { href: "/subnets", label: "Subnets", icon: Network },
  { href: "/history", label: "Verifications", icon: History },
  { href: "/routing", label: "Routing", icon: GitBranch },
  { href: "/wallet", label: "Account", icon: Wallet },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-white/10 bg-[#0b1017]/90 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5 lg:block">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-300/15 text-teal-300">
              <Activity size={18} />
            </span>
            <span>
              <span className="block text-sm font-semibold tracking-wide">MeshCheck</span>
              <span className="block text-[11px] text-slate-400">Subnet consensus</span>
            </span>
          </Link>
        </div>
        <nav className="grid grid-cols-5 gap-1 px-2 pb-3 lg:flex lg:flex-col lg:px-3">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="relative">
                <motion.span
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] transition-colors lg:flex-row lg:gap-2 lg:px-3 lg:text-sm",
                    active ? "text-white" : "text-slate-400 hover:text-white",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-xl bg-white/8 ring-1 ring-teal-300/20"
                    />
                  ) : null}
                  <Icon size={16} className="relative" />
                  <span className="relative">{item.label}</span>
                </motion.span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">
        <NetworkBar />
        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
