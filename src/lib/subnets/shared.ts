import { SUBNET_CATALOG } from "@/lib/catalog";
import { extractClaimsFromText, synthesizeAnswer } from "@/lib/reasoner";
import type {
  Citation,
  NetworkSnapshot,
  ResponseSource,
  SubnetId,
  SubnetLiveStats,
  SubnetResponse,
} from "@/lib/types";

export interface AdapterContext {
  query: string;
  network: NetworkSnapshot;
  subnet: SubnetLiveStats;
  taoUsd: number | null;
}

export function estimateCost(
  subnet: SubnetLiveStats,
  taoUsd: number | null,
  tokenEstimate = 700,
): { costTao: number; costUsd: number } {
  const per1k = subnet.costPer1kTokensTao ?? SUBNET_CATALOG[subnet.netuid].defaultCostPer1kTao;
  const costTao = (per1k * tokenEstimate) / 1000;
  const costUsd = taoUsd ? costTao * taoUsd : (subnet.costPer1kTokensUsd ?? 0) * (tokenEstimate / 1000);
  return { costTao, costUsd };
}

export function buildResponse(args: {
  netuid: SubnetId;
  subnet: SubnetLiveStats;
  source: ResponseSource;
  ok: boolean;
  latencyMs: number;
  taoUsd: number | null;
  summary: string;
  claims: string[];
  citations?: Citation[];
  raw: string;
  error?: string;
  model?: string;
}): SubnetResponse {
  const catalog = SUBNET_CATALOG[args.netuid];
  const cost = estimateCost(args.subnet, args.taoUsd);
  return {
    netuid: args.netuid,
    name: args.subnet.name || catalog.name,
    role: catalog.role,
    source: args.source,
    ok: args.ok,
    latencyMs: args.latencyMs,
    costTao: cost.costTao,
    costUsd: cost.costUsd,
    stakeWeight: args.subnet.stakeWeight ?? 0.2,
    summary: args.summary,
    claims: args.claims,
    citations: args.citations ?? [],
    raw: args.raw,
    error: args.error,
    model: args.model,
  };
}

export function telemetryResponse(
  ctx: AdapterContext,
  latencyMs: number,
  extras?: { citations?: Citation[]; liveNotes?: string[]; error?: string },
): SubnetResponse {
  const synthesized = synthesizeAnswer({
    netuid: ctx.subnet.netuid,
    query: ctx.query,
    network: ctx.network,
    subnet: ctx.subnet,
    citations: extras?.citations,
    liveNotes: extras?.liveNotes,
  });
  return buildResponse({
    netuid: ctx.subnet.netuid,
    subnet: ctx.subnet,
    source: "live-telemetry",
    ok: true,
    latencyMs,
    taoUsd: ctx.taoUsd,
    summary: synthesized.summary,
    claims: synthesized.claims,
    citations: synthesized.citations,
    raw: synthesized.raw,
    error: extras?.error,
  });
}

export function minerResponse(
  ctx: AdapterContext,
  latencyMs: number,
  text: string,
  model: string,
  citations: Citation[] = [],
): SubnetResponse {
  const claims = extractClaimsFromText(text);
  return buildResponse({
    netuid: ctx.subnet.netuid,
    subnet: ctx.subnet,
    source: "live-miner",
    ok: true,
    latencyMs,
    taoUsd: ctx.taoUsd,
    summary: text.slice(0, 600),
    claims: claims.length ? claims : [text.slice(0, 220)],
    citations,
    raw: text,
    model,
  });
}

export async function openAiCompatChat(args: {
  url: string;
  apiKey: string;
  model: string;
  query: string;
  timeoutMs?: number;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.timeoutMs ?? 18000);
  try {
    const response = await fetch(args.url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${args.apiKey}`,
      },
      body: JSON.stringify({
        model: args.model,
        temperature: 0.2,
        max_tokens: 500,
        messages: [
          {
            role: "system",
            content:
              "You are a verification analyst. Answer with concise factual claims, note uncertainty, and avoid speculation.",
          },
          { role: "user", content: args.query },
        ],
      }),
    });
    if (!response.ok) {
      throw new Error(`Miner HTTP ${response.status}`);
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty miner response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}
