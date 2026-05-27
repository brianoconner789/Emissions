# Emissions Ingestion & Analytics Platform

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io) 9+
- Docker & Docker Compose

Or step by step:

```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
pnpm install
docker compose up -d
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- **API:** [http://localhost:3000](http://localhost:3000)  
- **Dashboard:** [http://localhost:3001](http://localhost:3001)

## API examples

### Create a site

```bash
curl -s -X POST http://localhost:3000/v1/sites \
  -H "Content-Type: application/json" \
  -d '{"name":"Well Pad 7","emission_limit":50000,"metadata":{"region":"AB"}}' | jq
```

### Ingest readings (idempotent)

```bash
SITE_ID="<site-uuid>"
KEY="$(uuidgen)"

curl -s -X POST http://localhost:3000/v1/ingest \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $KEY" \
  -d "{
    \"site_id\": \"$SITE_ID\",
    \"readings\": [{
      \"source_reading_id\": \"sensor-001\",
      \"methane_ppm\": 42.5,
      \"recorded_at\": \"2026-05-19T12:00:00.000Z\"
    }]
  }" | jq

# Safe retry — same key + body, no double-count
curl -s -X POST http://localhost:3000/v1/ingest \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $KEY" \
  -d "..." | jq
```

### Site metrics

```bash
curl -s http://localhost:3000/v1/sites/$SITE_ID/metrics | jq
```

### Observability

```bash
curl -s http://localhost:3000/v1/health | jq
curl -s http://localhost:3000/v1/metrics/json | jq
```

## Tests

```bash
# Unit
pnpm test

# Integration (Postgres required — start with: docker compose up -d)
cp .env.example .env   # if you have not already
pnpm test:integration
```

Integration tests load `DATABASE_URL` from the repo root `.env` (default port **5433**, matching `docker-compose.yml`) and apply migrations automatically before running.

## Project structure

```
apps/api/          NestJS + Drizzle + PostgreSQL
apps/web/          Next.js monitoring dashboard
packages/shared/   Zod schemas shared across API and web
ARCHITECTURE.md    Design decisions and trade-offs
```

