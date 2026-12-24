import type {
  ClaimVerdict,
  ConsensusResult,
  PairwiseScore,
  RoutingPolicy,
  SubnetId,
  SubnetResponse,
} from "@/lib/types";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "this",
  "from",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "not",
  "but",
  "you",
  "your",
  "their",
  "they",
  "its",
  "into",
  "than",
  "then",
  "also",
  "can",
  "will",
  "about",
  "over",
  "such",
  "using",
  "used",
  "use",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function termFrequency(tokens: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const token of tokens) {
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }
  return freq;
}

export function cosineSimilarity(a: string, b: string): number {
  const left = termFrequency(tokenize(a));
  const right = termFrequency(tokenize(b));
  if (!left.size || !right.size) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (const value of left.values()) leftNorm += value * value;
  for (const value of right.values()) rightNorm += value * value;
  for (const [token, value] of left) {
    const other = right.get(token);
    if (other) dot += value * other;
  }
  if (!leftNorm || !rightNorm) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function jaccard(a: string, b: string): number {
  const left = new Set(tokenize(a));
  const right = new Set(tokenize(b));
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection += 1;
  }
  return intersection / (left.size + right.size - intersection);
}

export function semanticAgreement(a: string, b: string): number {
  return 0.65 * cosineSimilarity(a, b) + 0.35 * jaccard(a, b);
}

function claimSupport(claim: string, response: SubnetResponse): boolean {
  const haystack = `${response.summary} ${response.claims.join(" ")} ${response.raw}`;
  return semanticAgreement(claim, haystack) >= 0.28 || tokenize(claim).some((token) => haystack.toLowerCase().includes(token) && token.length > 5);
}

function uniqueClaims(responses: SubnetResponse[]): string[] {
  const seen = new Set<string>();
  const claims: string[] = [];
  for (const response of responses) {
    for (const claim of response.claims) {
      const key = tokenize(claim).slice(0, 8).join(" ");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      claims.push(claim);
    }
  }
  return claims.slice(0, 12);
}

export function scoreConsensus(
  responses: SubnetResponse[],
  policy?: RoutingPolicy,
): ConsensusResult {
  const usable = responses.filter((response) => response.ok);
  const pairwise: PairwiseScore[] = [];
  const matrix: Record<string, number> = {};

  for (let i = 0; i < usable.length; i += 1) {
    for (let j = i + 1; j < usable.length; j += 1) {
      const left = usable[i];
      const right = usable[j];
      const score = semanticAgreement(
        `${left.summary} ${left.claims.join(" ")}`,
        `${right.summary} ${right.claims.join(" ")}`,
      );
      pairwise.push({ a: left.netuid, b: right.netuid, score });
      matrix[`${left.netuid}-${right.netuid}`] = score;
      matrix[`${right.netuid}-${left.netuid}`] = score;
    }
  }

  const meanPairwise =
    pairwise.length === 0
      ? 0
      : pairwise.reduce((sum, item) => sum + item.score, 0) / pairwise.length;

  const claims: ClaimVerdict[] = uniqueClaims(usable).map((claim) => {
    const agreedBy = usable.filter((response) => claimSupport(claim, response)).map((r) => r.netuid);
    const disagreedBy = usable
      .filter((response) => !agreedBy.includes(response.netuid))
      .map((r) => r.netuid);
    const ratio = usable.length ? agreedBy.length / usable.length : 0;
    const status: ClaimVerdict["status"] =
      ratio >= 0.8 ? "agree" : ratio >= 0.4 ? "split" : "diverge";
    return { claim, agreedBy, disagreedBy, status };
  });

  const agreements = claims.filter((claim) => claim.status === "agree").map((claim) => claim.claim);
  const divergences = claims
    .filter((claim) => claim.status !== "agree")
    .map((claim) => claim.claim);

  const stakeTotal = usable.reduce((sum, response) => sum + response.stakeWeight, 0);
  const weightedAgreement =
    usable.length === 0
      ? 0
      : usable.reduce((sum, response) => {
          const peers = usable.filter((peer) => peer.netuid !== response.netuid);
          const peerScore =
            peers.length === 0
              ? 1
              : peers.reduce(
                  (inner, peer) =>
                    inner +
                    semanticAgreement(
                      `${response.summary} ${response.claims.join(" ")}`,
                      `${peer.summary} ${peer.claims.join(" ")}`,
                    ),
                  0,
                ) / peers.length;
          const weight = stakeTotal > 0 ? response.stakeWeight / stakeTotal : 1 / usable.length;
          return sum + peerScore * weight;
        }, 0);

  const claimAgreement =
    claims.length === 0
      ? meanPairwise
      : claims.filter((claim) => claim.status === "agree").length / claims.length;

  const coverage = responses.length ? usable.length / responses.length : 0;
  const confidence = Math.round(
    Math.max(0, Math.min(100, (0.5 * weightedAgreement + 0.3 * claimAgreement + 0.2 * coverage) * 100)),
  );

  const meanLatencyMs =
    usable.length === 0
      ? 0
      : usable.reduce((sum, response) => sum + response.latencyMs, 0) / usable.length;
  const totalCostTao = responses.reduce((sum, response) => sum + response.costTao, 0);
  const totalCostUsd = responses.reduce((sum, response) => sum + response.costUsd, 0);

  const agreeing = usable.filter((response) => {
    const peers = usable.filter((peer) => peer.netuid !== response.netuid);
    if (!peers.length) return true;
    const score =
      peers.reduce(
        (sum, peer) =>
          sum +
          semanticAgreement(
            `${response.summary} ${response.claims.join(" ")}`,
            `${peer.summary} ${peer.claims.join(" ")}`,
          ),
        0,
      ) / peers.length;
    return score >= 0.32;
  }).length;

  const quorumTarget = policy?.quorum ?? Math.min(3, Math.max(1, usable.length));
  const latencyOk = policy ? meanLatencyMs <= policy.maxLatencyMs : true;
  const costOk = policy ? totalCostTao <= policy.maxCostTao : true;
  const confidenceOk = policy ? confidence >= policy.minConfidence : true;
  const requiredOk = policy
    ? policy.requiredNetuids.every((netuid) => usable.some((response) => response.netuid === netuid))
    : true;

  return {
    confidence,
    pairwise,
    matrix,
    claims,
    agreements,
    divergences,
    weightedStake: stakeTotal,
    meanLatencyMs,
    totalCostTao,
    totalCostUsd,
    quorumMet: agreeing >= quorumTarget && latencyOk && costOk && confidenceOk && requiredOk,
  };
}

export function pairKey(a: SubnetId, b: SubnetId): string {
  return `${a}-${b}`;
}
