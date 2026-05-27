# Architecture

A short guide to how the emissions platform is built and why.

## What we're solving

Field sensors send methane readings over unreliable networks. If a request times out, the device may send the same data again. **Counting those readings twice would break compliance reports and site totals.**

So we:

1. Store every reading in `**measurements`** (the full history).
2. Keep a running `**total_emissions_to_date**` on each `**sites**` row (fast for dashboards and limit checks).

## How the pieces fit together

```mermaid
flowchart LR
  Dashboard[Web dashboard]
  Sensors[Field sensors]
  API[NestJS API v1]
  DB[(PostgreSQL)]
  Redis[(Redis optional)]
  Dashboard --> API
  Sensors --> API
  API --> DB
  API --> Redis
```



- **API** — NestJS, routes under `/v1`
- **Web** — Next.js dashboard + manual ingest form
- **Postgres** — source of truth
- **Redis** — cache for faster idempotent retries

## Preventing double-counting

We use two safeguards:


| What               | How                                                                              | Stops                                    |
| ------------------ | -------------------------------------------------------------------------------- | ---------------------------------------- |
| **Whole request**  | Client sends `Idempotency-Key` header; we save the result and replay it on retry | Same batch sent twice after a timeout    |
| **Single reading** | Unique `(site_id, source_reading_id)`; duplicates are skipped                    | Same sensor row sent under a new request |


**Simple rules:**

- Same key + same body → return the saved answer, don't write again.
- Same key + different body → `409` error (client mistake).
- Only **new** rows add to the site total (not the whole batch on retry).

## Concurrent updates to one site

Many sensors can post to the same site at once. We lock that site's row in the database (`FOR UPDATE`) while updating the total, so two requests can't overwrite each other.

**Trade-off:** One busy site queues updates; different sites don't block each other.

## Alerts without losing data (outbox)

When ingest succeeds, we write an `**outbox_events`** row in the **same transaction** as the measurements. A background worker picks those up and notifies the alerting service (simulated with logs today).

That way we never "save to DB but forget to alert" — if the row is committed, the alert will be sent eventually.

## API shape

- All routes: `**/v1/...`**
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code", "message" } }`

Ingest responses include `**inserted_count**` and `**skipped_count**` so clients know if some readings were duplicates.

## When things go wrong


| Situation                       | What happens                                             |
| ------------------------------- | -------------------------------------------------------- |
| Timeout after server saved data | Retry with same `Idempotency-Key` — safe, no extra total |
| Timeout before save finishes    | Retry may run again or briefly get "in progress"         |
| Some readings already exist     | They're skipped; total only grows by new ones            |
| Redis is down                   | Everything still works via Postgres                      |


## Later improvements (not in this repo)

- Monthly partitions on `measurements` when the table gets huge (see `apps/api/drizzle/0001_partitioning_stub.sql`)
- Auth on ingest, rate limits, Kafka for outbox, read replicas for metrics

