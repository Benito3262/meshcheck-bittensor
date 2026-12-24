import type { SubnetCatalogEntry, SubnetId } from "@/lib/types";

export const SUBNET_IDS: SubnetId[] = [1, 18, 19, 22, 64];

export const SUBNET_CATALOG: Record<SubnetId, SubnetCatalogEntry> = {
  1: {
    netuid: 1,
    name: "Apex",
    shortName: "SN1",
    role: "Primary reasoning",
    purpose: "Claim analysis and structured reasoning across the query.",
    accent: "#2ee6c7",
    defaultCostPer1kTao: 0.00042,
  },
  18: {
    netuid: 18,
    name: "Zeus",
    shortName: "SN18",
    role: "Cross-model verification",
    purpose: "Independent second-pass verification against the primary analysis.",
    accent: "#5ad7ff",
    defaultCostPer1kTao: 0.00038,
  },
  19: {
    netuid: 19,
    name: "blockmachine",
    shortName: "SN19",
    role: "Latency benchmark",
    purpose: "High-speed inference pass used to score response time under load.",
    accent: "#7c8cff",
    defaultCostPer1kTao: 0.00021,
  },
  22: {
    netuid: 22,
    name: "Desearch",
    shortName: "SN22",
    role: "Web and social grounding",
    purpose: "Live search, citations, and source corroboration.",
    accent: "#f5c16c",
    defaultCostPer1kTao: 0.00055,
  },
  64: {
    netuid: 64,
    name: "Chutes",
    shortName: "SN64",
    role: "GPU compute verification",
    purpose: "Serverless decentralized inference on the Chutes GPU mesh.",
    accent: "#ff7ab6",
    defaultCostPer1kTao: 0.00031,
  },
};

export function isSubnetId(value: number): value is SubnetId {
  return SUBNET_IDS.includes(value as SubnetId);
}
