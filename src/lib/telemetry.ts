import { SUBNET_CATALOG, SUBNET_IDS } from "@/lib/catalog";
import { getFinneyStatus, getTestnetStatus, measureRpcLatency } from "@/lib/chain";
import { fetchJson } from "@/lib/http";
import type {
  NetworkSnapshot,
  SubnetId,
  SubnetLiveStats,
  SubnetNeuronSummary,
} from "@/lib/types";

interface MetagraphSubnetResponse {
  data?: {
    subnet?: {
      name?: string;
      slug?: string;
      description?: string;
      website_url?: string | null;
      docs_url?: string | null;
    };
    economics?: {
      name?: string;
      slug?: string;
      emission_share?: number;
      validator_count?: number;
      miner_count?: number;
      max_uids?: number;
      total_stake_alpha?: number;
      tao_in_pool_tao?: number;
      alpha_price_tao?: number;
      registration_cost_tao?: number;
      block?: number;
    };
    health_source?: string;
  };
}

interface MetagraphNeuronsResponse {
  data?: {
    neuron_count?: number;
    block_number?: number;
    neurons?: Array<{
      uid: number;
      hotkey: string;
      stake_tao: number;
      validator_permit: boolean;
      incentive: number;
      dividends: number;
      emission_tao: number;
    }>;
  };
}

interface ChutesModelsResponse {
  data?: Array<{
    id: string;
    price?: { input?: { tao?: number; usd?: number }; output?: { tao?: number; usd?: number } };
  }>;
}

interface DesearchStats {
  total_searchable_pages?: number;
  searches_completed_today?: number;
  urls_crawled_today?: number;
  updated_at?: string;
}

interface CoinGeckoPrice {
  bittensor?: { usd?: number };
}

async function getTaoUsd(): Promise<{ price: number | null; source: string | null }> {
  try {
    const data = await fetchJson<CoinGeckoPrice>(
      "https://api.coingecko.com/api/v3/simple/price?ids=bittensor&vs_currencies=usd",
      { timeoutMs: 6000 },
    );
    if (typeof data.bittensor?.usd === "number") {
      return { price: data.bittensor.usd, source: "CoinGecko" };
    }
  } catch {
    // Fall through to Chutes-implied pricing.
  }

  try {
    const models = await fetchJson<ChutesModelsResponse>("https://llm.chutes.ai/v1/models", {
      timeoutMs: 6000,
    });
    const sample = models.data?.find((model) => model.price?.input?.tao && model.price.input.usd);
    if (sample?.price?.input?.tao && sample.price.input.usd) {
      return {
        price: sample.price.input.usd / sample.price.input.tao,
        source: "Chutes SN64 price sheet",
      };
    }
  } catch {
    return { price: null, source: null };
  }

  return { price: null, source: null };
}

export async function getNetworkSnapshot(): Promise<NetworkSnapshot> {
  const [finney, testnet, tao] = await Promise.all([
    getFinneyStatus(),
    getTestnetStatus(),
    getTaoUsd(),
  ]);
  return {
    finney,
    testnet,
    taoUsd: tao.price,
    taoUsdSource: tao.source,
    observedAt: new Date().toISOString(),
  };
}

async function getChutesSurface(): Promise<{
  latencyMs: number | null;
  modelCount: number;
  cheapestOutputTao: number | null;
  cheapestOutputUsd: number | null;
  sampleModel: string | null;
}> {
  const started = Date.now();
  try {
    const models = await fetchJson<ChutesModelsResponse>("https://llm.chutes.ai/v1/models", {
      timeoutMs: 7000,
    });
    const list = models.data ?? [];
    const priced = list
      .map((model) => model.price?.output?.tao)
      .filter((value): value is number => typeof value === "number");
    const usd = list
      .map((model) => model.price?.output?.usd)
      .filter((value): value is number => typeof value === "number");
    return {
      latencyMs: Date.now() - started,
      modelCount: list.length,
      cheapestOutputTao: priced.length ? Math.min(...priced) : null,
      cheapestOutputUsd: usd.length ? Math.min(...usd) : null,
      sampleModel: list[0]?.id ?? null,
    };
  } catch {
    return {
      latencyMs: null,
      modelCount: 0,
      cheapestOutputTao: null,
      cheapestOutputUsd: null,
      sampleModel: null,
    };
  }
}

async function getDesearchSurface(): Promise<{
  latencyMs: number | null;
  healthy: boolean;
  searchesToday: number | null;
  pagesIndexed: number | null;
}> {
  const started = Date.now();
  try {
    const [health, stats] = await Promise.all([
      fetchJson<{ status?: string }>("https://api.desearch.ai/health", { timeoutMs: 6000 }),
      fetchJson<DesearchStats>("https://api.desearch.ai/network/stats", { timeoutMs: 6000 }),
    ]);
    return {
      latencyMs: Date.now() - started,
      healthy: health.status === "health" || health.status === "ok",
      searchesToday: stats.searches_completed_today ?? null,
      pagesIndexed: stats.total_searchable_pages ?? null,
    };
  } catch {
    return { latencyMs: null, healthy: false, searchesToday: null, pagesIndexed: null };
  }
}

function summarizeValidators(
  neurons: SubnetNeuronSummary[],
): { topStake: number | null; stakeWeight: number | null } {
  const validators = neurons.filter((neuron) => neuron.validatorPermit);
  if (!validators.length) return { topStake: null, stakeWeight: null };
  const total = validators.reduce((sum, neuron) => sum + neuron.stakeTao, 0);
  const top = Math.max(...validators.map((neuron) => neuron.stakeTao));
  return {
    topStake: top,
    stakeWeight: total > 0 ? top / total : null,
  };
}

async function loadSubnet(netuid: SubnetId): Promise<SubnetLiveStats> {
  const catalog = SUBNET_CATALOG[netuid];
  const started = Date.now();
  let health: SubnetLiveStats["health"] = "offline";
  let healthDetail = "Metagraph snapshot unavailable";
  let stats: SubnetLiveStats = {
    netuid,
    name: catalog.name,
    slug: `sn-${netuid}`,
    description: catalog.purpose,
    websiteUrl: null,
    docsUrl: null,
    emissionShare: null,
    validatorCount: null,
    minerCount: null,
    neuronCount: null,
    maxUids: null,
    totalStakeAlpha: null,
    taoInPool: null,
    alphaPriceTao: null,
    registrationCostTao: null,
    block: null,
    topValidatorStakeTao: null,
    stakeWeight: null,
    health,
    healthDetail,
    avgLatencyMs: null,
    costPer1kTokensTao: catalog.defaultCostPer1kTao,
    costPer1kTokensUsd: null,
    surfaceLatencyMs: null,
    extra: {},
  };

  try {
    const [detail, metagraph] = await Promise.all([
      fetchJson<MetagraphSubnetResponse>(`https://api.metagraph.sh/api/v1/subnets/${netuid}`, {
        timeoutMs: 8000,
      }),
      fetchJson<MetagraphNeuronsResponse>(
        `https://api.metagraph.sh/api/v1/subnets/${netuid}/metagraph`,
        { timeoutMs: 10000 },
      ),
    ]);
    const subnet = detail.data?.subnet;
    const economics = detail.data?.economics;
    const neurons: SubnetNeuronSummary[] = (metagraph.data?.neurons ?? []).map((neuron) => ({
      uid: neuron.uid,
      hotkey: neuron.hotkey,
      stakeTao: neuron.stake_tao,
      validatorPermit: neuron.validator_permit,
      incentive: neuron.incentive,
      dividends: neuron.dividends,
      emissionTao: neuron.emission_tao,
    }));
    const stake = summarizeValidators(neurons);
    health = "healthy";
    healthDetail = "Live Finney metagraph snapshot";
    stats = {
      ...stats,
      name: subnet?.name ?? economics?.name ?? catalog.name,
      slug: subnet?.slug ?? economics?.slug ?? stats.slug,
      description: subnet?.description ?? catalog.purpose,
      websiteUrl: subnet?.website_url ?? null,
      docsUrl: subnet?.docs_url ?? null,
      emissionShare: economics?.emission_share ?? null,
      validatorCount: economics?.validator_count ?? neurons.filter((n) => n.validatorPermit).length,
      minerCount: economics?.miner_count ?? null,
      neuronCount: metagraph.data?.neuron_count ?? neurons.length,
      maxUids: economics?.max_uids ?? null,
      totalStakeAlpha: economics?.total_stake_alpha ?? null,
      taoInPool: economics?.tao_in_pool_tao ?? null,
      alphaPriceTao: economics?.alpha_price_tao ?? null,
      registrationCostTao: economics?.registration_cost_tao ?? null,
      block: metagraph.data?.block_number ?? economics?.block ?? null,
      topValidatorStakeTao: stake.topStake,
      stakeWeight: stake.stakeWeight,
      health,
      healthDetail,
      surfaceLatencyMs: Date.now() - started,
    };
  } catch (error) {
    stats.health = "degraded";
    stats.healthDetail = error instanceof Error ? error.message : "Telemetry fallback";
    stats.surfaceLatencyMs = Date.now() - started;
  }

  return stats;
}

export async function getSubnetRegistry(taoUsd: number | null): Promise<SubnetLiveStats[]> {
  const [rows, chutes, desearch, sn19Rpc] = await Promise.all([
    Promise.all(SUBNET_IDS.map((netuid) => loadSubnet(netuid))),
    getChutesSurface(),
    getDesearchSurface(),
    measureRpcLatency("https://rpc.blockmachine.io"),
  ]);

  return rows.map((row) => {
    const next = { ...row, extra: { ...row.extra } };
    if (taoUsd && next.costPer1kTokensTao) {
      next.costPer1kTokensUsd = next.costPer1kTokensTao * taoUsd;
    }
    if (row.netuid === 64) {
      next.extra.modelCount = chutes.modelCount;
      next.extra.sampleModel = chutes.sampleModel;
      next.surfaceLatencyMs = chutes.latencyMs ?? next.surfaceLatencyMs;
      if (chutes.cheapestOutputTao) {
        next.costPer1kTokensTao = chutes.cheapestOutputTao;
        next.costPer1kTokensUsd = chutes.cheapestOutputUsd;
      }
      if (chutes.modelCount > 0) {
        next.health = next.health === "offline" ? "degraded" : "healthy";
        next.healthDetail = `${chutes.modelCount} live Chutes models on the public catalog`;
      } else if (next.health === "healthy") {
        next.health = "degraded";
        next.healthDetail = "Metagraph live; Chutes catalog unreachable";
      }
    }
    if (row.netuid === 22) {
      next.extra.searchesToday = desearch.searchesToday;
      next.extra.pagesIndexed = desearch.pagesIndexed;
      next.surfaceLatencyMs = desearch.latencyMs ?? next.surfaceLatencyMs;
      if (desearch.healthy) {
        next.health = next.health === "offline" ? "degraded" : "healthy";
        next.healthDetail = "Desearch API healthy";
      } else if (next.health === "healthy") {
        next.health = "degraded";
        next.healthDetail = "Metagraph live; Desearch API unreachable";
      }
    }
    if (row.netuid === 19) {
      next.extra.rpcLatencyMs = sn19Rpc;
      next.surfaceLatencyMs = sn19Rpc ?? next.surfaceLatencyMs;
      if (sn19Rpc !== null) {
        next.healthDetail = `SN19 RPC responded in ${sn19Rpc} ms`;
      }
    }
    next.avgLatencyMs = next.surfaceLatencyMs;
    return next;
  });
}

export async function getSubnetById(
  netuid: SubnetId,
  taoUsd: number | null,
): Promise<SubnetLiveStats> {
  const registry = await getSubnetRegistry(taoUsd);
  const match = registry.find((row) => row.netuid === netuid);
  if (!match) {
    throw new Error(`Unknown subnet ${netuid}`);
  }
  return match;
}
