export type SubnetId = 1 | 18 | 19 | 22 | 64;

export type NetworkName = "finney" | "testnet";

export type ResponseSource = "live-miner" | "live-telemetry";

export interface ChainStatus {
  network: NetworkName;
  chain: string;
  blockNumber: number;
  blockHash: string | null;
  peers: number;
  isSyncing: boolean;
  rpcUrl: string;
  latencyMs: number;
  observedAt: string;
}

export interface NetworkSnapshot {
  finney: ChainStatus | null;
  testnet: ChainStatus | null;
  taoUsd: number | null;
  taoUsdSource: string | null;
  observedAt: string;
}

export interface SubnetNeuronSummary {
  uid: number;
  hotkey: string;
  stakeTao: number;
  validatorPermit: boolean;
  incentive: number;
  dividends: number;
  emissionTao: number;
}

export interface SubnetLiveStats {
  netuid: SubnetId;
  name: string;
  slug: string;
  description: string;
  websiteUrl: string | null;
  docsUrl: string | null;
  emissionShare: number | null;
  validatorCount: number | null;
  minerCount: number | null;
  neuronCount: number | null;
  maxUids: number | null;
  totalStakeAlpha: number | null;
  taoInPool: number | null;
  alphaPriceTao: number | null;
  registrationCostTao: number | null;
  block: number | null;
  topValidatorStakeTao: number | null;
  stakeWeight: number | null;
  health: "healthy" | "degraded" | "offline";
  healthDetail: string;
  avgLatencyMs: number | null;
  costPer1kTokensTao: number | null;
  costPer1kTokensUsd: number | null;
  surfaceLatencyMs: number | null;
  extra: Record<string, string | number | boolean | null>;
}

export interface Citation {
  title: string;
  url: string;
  snippet: string;
}

export interface SubnetResponse {
  netuid: SubnetId;
  name: string;
  role: string;
  source: ResponseSource;
  ok: boolean;
  latencyMs: number;
  costTao: number;
  costUsd: number;
  stakeWeight: number;
  summary: string;
  claims: string[];
  citations: Citation[];
  raw: string;
  error?: string;
  model?: string;
}

export interface PairwiseScore {
  a: SubnetId;
  b: SubnetId;
  score: number;
}

export interface ClaimVerdict {
  claim: string;
  agreedBy: SubnetId[];
  disagreedBy: SubnetId[];
  status: "agree" | "split" | "diverge";
}

export interface ConsensusResult {
  confidence: number;
  pairwise: PairwiseScore[];
  matrix: Record<string, number>;
  claims: ClaimVerdict[];
  agreements: string[];
  divergences: string[];
  weightedStake: number;
  meanLatencyMs: number;
  totalCostTao: number;
  totalCostUsd: number;
  quorumMet: boolean;
}

export interface VerificationReceipt {
  id: string;
  createdAt: string;
  query: string;
  netuids: SubnetId[];
  network: NetworkSnapshot;
  responses: SubnetResponse[];
  consensus: ConsensusResult;
  proofHash: string;
  policy?: RoutingPolicy;
}

export interface RoutingPolicy {
  quorum: number;
  maxLatencyMs: number;
  maxCostTao: number;
  minConfidence: number;
  requiredNetuids: SubnetId[];
}

export interface SubnetCatalogEntry {
  netuid: SubnetId;
  name: string;
  shortName: string;
  role: string;
  purpose: string;
  accent: string;
  defaultCostPer1kTao: number;
}
