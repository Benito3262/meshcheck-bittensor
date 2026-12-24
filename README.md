# MeshCheck

MeshCheck is a multi-subnet verification console for high-stakes AI answers. It fans a query out across live Bittensor subnets, scores pairwise agreement, and returns a consensus confidence receipt with latency, cost, and validator stake context.

## Who it is for

- Risk, treasury, and research teams that cannot accept a single-model answer
- Application developers who need a quorum policy before acting on model output
- Operators who want live Finney and testnet telemetry beside each verification

## Track 3: Build with Bittensor Subnets

MeshCheck integrates five distinct Bittensor subnets. Each route has a dedicated adapter in `src/lib/subnets/`.

| NetUID | Live Finney identity | MeshCheck role |
| --- | --- | --- |
| SN1 | Apex | Primary reasoning and claim analysis |
| SN18 | Zeus (independent verification lane; Cortex.t / Corcel keys supported) | Cross-model verification |
| SN19 | blockmachine (Nineteen API supported when keyed) | Latency benchmark inference and SN19 RPC health |
| SN22 | Desearch | Real-time web and social grounding |
| SN64 | Chutes | Serverless GPU compute verification |

The console always reads live Subtensor RPC for Finney and testnet block height, peer count, and sync status. Subnet emission, validator counts, and metagraph stake come from public Finney snapshots. If a miner API key is absent, MeshCheck continues on live telemetry rather than failing the run.

## Architecture

```
                  ┌──────────────┐
                  │    Query     │
                  └──────┬───────┘
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
     SN1 Apex        SN18 verify      SN19 latency
        │                │                │
        └────────┬───────┴────────┬───────┘
                 ▼                ▼
            SN22 Desearch    SN64 Chutes
                 │                │
                 └────────┬───────┘
                          ▼
              Consensus & divergence engine
                          │
                          ▼
                 Confidence receipt (0–100%)
```

Server routes:

- `GET /api/network` — Finney and testnet RPC status plus TAO/USD
- `GET /api/subnets` — live registry for SN1, SN18, SN19, SN22, SN64
- `GET /api/health` — compact health pulse
- `POST /api/verify` — parallel fan-out, consensus scoring, proof hash

Consensus lives in `src/lib/consensus.ts`. It computes pairwise semantic agreement, claim-level agreement versus divergence, per-subnet latency, estimated TAO/USD cost, validator stake weight, and a final 0–100 confidence score.

## Environment variables

No secrets are required to run MeshCheck. Optional keys unlock miner-side inference:

```
BITTENSOR_RPC_URL=
BITTENSOR_TESTNET_RPC_URL=
TAOSTATS_API_KEY=
CHUTES_API_KEY=
DESEARCH_API_KEY=
NINETEEN_API_KEY=
CORTEX_API_KEY=
CORCEL_API_KEY=
SN1_API_KEY=
```

Copy `.env.example` if you want to supply keys. Public telemetry still works when every optional key is empty.

## How to run

```bash
npm install && npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npx tsc --noEmit
```
