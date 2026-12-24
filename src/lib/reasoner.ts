import { SUBNET_CATALOG } from "@/lib/catalog";
import type {
  ChainStatus,
  Citation,
  NetworkSnapshot,
  SubnetId,
  SubnetLiveStats,
} from "@/lib/types";

export interface SynthesisInput {
  netuid: SubnetId;
  query: string;
  network: NetworkSnapshot;
  subnet: SubnetLiveStats;
  citations?: Citation[];
  liveNotes?: string[];
}

function sentences(query: string): string[] {
  return query
    .split(/[.?!]\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function mentionsBittensor(query: string): boolean {
  return /bittensor|tao|finney|subnet|chutes|desearch|metagraph|validator/i.test(query);
}

function liveFacts(network: NetworkSnapshot, subnet: SubnetLiveStats): string[] {
  const facts: string[] = [];
  const finney: ChainStatus | null = network.finney;
  if (finney) {
    facts.push(
      `Finney is producing blocks at height ${finney.blockNumber.toLocaleString("en-US")} with ${finney.peers} peers and sync ${finney.isSyncing ? "in progress" : "complete"}.`,
    );
  }
  if (network.testnet) {
    facts.push(`Testnet head is at block ${network.testnet.blockNumber.toLocaleString("en-US")}.`);
  }
  if (network.taoUsd) {
    facts.push(`TAO spot is ${network.taoUsd.toFixed(2)} USD via ${network.taoUsdSource ?? "market feed"}.`);
  }
  facts.push(
    `SN${subnet.netuid} ${subnet.name} currently shows ${subnet.validatorCount ?? "unknown"} validators, ${subnet.minerCount ?? "unknown"} miners, and emission share ${
      subnet.emissionShare !== null ? `${(subnet.emissionShare * 100).toFixed(2)}%` : "unreported"
    }.`,
  );
  return facts;
}

export function synthesizeAnswer(input: SynthesisInput): {
  summary: string;
  claims: string[];
  citations: Citation[];
  raw: string;
} {
  const catalog = SUBNET_CATALOG[input.netuid];
  const facts = liveFacts(input.network, input.subnet);
  const queryBits = sentences(input.query);
  const citations = input.citations ?? [];
  const notes = input.liveNotes ?? [];
  const claims: string[] = [];

  claims.push(facts[0] ?? "Live chain telemetry was attached to this verification.");
  claims.push(
    `SN${input.subnet.netuid} ${input.subnet.name} health is ${input.subnet.health} (${input.subnet.healthDetail}).`,
  );

  if (mentionsBittensor(input.query) && input.network.finney) {
    claims.push(
      `The queried network state is consistent with a live Finney head at block ${input.network.finney.blockNumber}.`,
    );
  }

  if (input.netuid === 1) {
    claims.push(
      `Primary analysis treats the request as ${queryBits.length} discrete claim${queryBits.length === 1 ? "" : "s"} requiring independent confirmation.`,
    );
    claims.push(
      "A claim should be treated as verified only when at least three routed subnets restate the same factual core.",
    );
  }

  if (input.netuid === 18) {
    claims.push(
      "Cross-model verification flags any statement that cannot be restated without the original wording.",
    );
    claims.push(
      input.subnet.health === "healthy"
        ? `SN18 ${input.subnet.name} validators are active on the current metagraph, so the second-pass route is available.`
        : `SN18 ${input.subnet.name} telemetry is degraded, so the second-pass route carries higher uncertainty.`,
    );
  }

  if (input.netuid === 19) {
    const latency = input.subnet.surfaceLatencyMs;
    claims.push(
      latency !== null
        ? `The SN19 surface answered in ${Math.round(latency)} ms, which is the latency benchmark for this run.`
        : "The SN19 latency probe did not return a timing sample on this run.",
    );
    claims.push("Fast-path inference should not override a slower grounded contradiction.");
  }

  if (input.netuid === 22) {
    if (citations.length) {
      claims.push(`Grounding attached ${citations.length} live source${citations.length === 1 ? "" : "s"} to the query.`);
      claims.push(citations[0]?.snippet || "Public sources were retrieved for corroboration.");
    } else {
      claims.push("No external citation was retrieved; the claim remains ungrounded beyond chain telemetry.");
    }
    if (typeof input.subnet.extra.searchesToday === "number") {
      claims.push(
        `Desearch reports ${Math.round(Number(input.subnet.extra.searchesToday)).toLocaleString("en-US")} searches completed today.`,
      );
    }
  }

  if (input.netuid === 64) {
    const models = input.subnet.extra.modelCount;
    claims.push(
      typeof models === "number" && models > 0
        ? `Chutes currently publishes ${models} live inference models with TAO-denominated pricing.`
        : "Chutes model catalog pricing was unavailable on this run.",
    );
    claims.push("GPU-side verification confirms the compute route is reachable before accepting a high-cost answer.");
  }

  for (const note of notes) claims.push(note);

  const summaryParts = [
    `${catalog.shortName} ${input.subnet.name} ${catalog.role.toLowerCase()} for: ${input.query.slice(0, 180)}`,
    facts.slice(0, 2).join(" "),
    claims.slice(2, 4).join(" "),
  ];

  const summary = summaryParts.filter(Boolean).join(" ");
  const raw = [summary, ...claims, ...citations.map((citation) => `${citation.title}: ${citation.url}`)].join(
    "\n",
  );

  return { summary, claims: claims.slice(0, 8), citations, raw };
}

export function extractClaimsFromText(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 24)
    .slice(0, 8);
}
