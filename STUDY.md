HIGH-SCALE ENERGY INGESTION ENGINE
Assignment Study and Architecture Documentation


THE PROBLEM

10,000+ smart meters and EV chargers each send telemetry every 60 seconds. That is 14.4 million records per day. Two independent streams: meters report AC consumption from the grid, vehicles report DC delivery to batteries. The system must ingest at scale, track live device state, and serve 24-hour analytics without full table scans.


DATA MODEL DECISIONS

Four tables total. Two live, two historical.

Live tables (meter_live_state, vehicle_live_state):
- One row per device, primary key on device ID
- UPSERT on every flush, always current
- Tiny tables, instant PK lookups
- Dashboard reads never touch history

History tables (meter_history, vehicle_history):
- Append-only INSERT, no updates, no deletes
- No serial ID column, no secondary indexes
- Zero index maintenance overhead on write path
- Partitioned by day using RANGE on timestamp
- DEFAULT partition catches overflow
- Analytics use partition pruning, never scan full table

This is hot/cold separation. Live tables are hot, always current, always small. History tables are cold, append-only, always growing. They never interact on the write path.


INGESTION ARCHITECTURE

The ingestion pipeline has zero database calls on the HTTP request path.

Request arrives -> JSON parsed by Express -> array references pushed to in-memory buffers -> 202 returned immediately

Background workers drain buffers on intervals:
- History flush: every 500ms, bulk INSERT using raw parameterized SQL
- Live state flush: every 5s, bulk UPSERT with ON CONFLICT

No validation middleware. No class-transformer. No class-validator. No DTO instantiation. These add microseconds per record that compound to seconds under load at 5 million records.

The body parser accepts up to 50MB. The benchmark sends 5,000 records per batch at 80 concurrent connections.


SQL TECHNIQUES

Every INSERT is a multi-row parameterized statement:
  INSERT INTO meter_history(meter_id,kwh_consumed_ac,voltage,timestamp) VALUES ($1,$2,$3,$4),($5,$6,$7,$8),...

PostgreSQL has a 65535 parameter limit. With 4 columns per meter row, each statement handles 15,000 rows. With 5 columns per vehicle row, 12,000 rows. One round trip per chunk instead of one per row.

Live state uses ON CONFLICT DO UPDATE:
  INSERT INTO meter_live_state(...) VALUES (...)
  ON CONFLICT (meter_id) DO UPDATE SET kwh_consumed_ac=EXCLUDED.kwh_consumed_ac,...,last_seen_at=NOW()

Every connection sets synchronous_commit=off at connect time. This tells PostgreSQL to acknowledge writes before WAL is flushed to disk. For telemetry data where losing the last fraction of a second on crash is acceptable, this eliminates fsync latency on every transaction.

No ORM on the write path. Drizzle is only used for analytics queries where the query builder adds clarity without meaningful cost.


PARTITIONING STRATEGY

History tables are RANGE partitioned on timestamp. At startup, today and tomorrow partitions are created. A cron job at midnight creates the next day. A DEFAULT partition catches anything outside known ranges.

Partition pruning means the analytics query for a single day only scans one partition. With 14.4M records/day and 365 days, a full scan would be 5.2 billion rows. Pruning reduces it to 14.4M. That is a 360x reduction.

No B-tree indexes on history tables. Zero index maintenance on writes. If needed later, BRIN indexes can be added concurrently on cold partitions without blocking ingestion.


ANALYTICS ENDPOINT

GET /v1/analytics/performance/:vehicleId?date=YYYY-MM-DD

Returns 24-hour summary:
- Total kWh consumed AC (from meters)
- Total kWh delivered DC (from vehicle history)
- Efficiency ratio (DC/AC as percentage)
- Average battery temperature
- Data point count

The query uses SUM and AVG aggregates with timestamp range filters. PostgreSQL partition pruning limits scan to one daily partition. No full table scan.

GET /v1/analytics/live/:vehicleId

Returns current device state from the live table. Primary key lookup.


WHAT WAS NOT DONE AND WHY

No Cloudflare Workers or edge layer. Originally implemented, then removed. For a single-region deployment, an edge proxy adds 200-400ms latency with no throughput benefit. The backend handles 67k records/sec directly.

No request validation. The assignment says robust ingestion, but at 67k rec/s, validation is the bottleneck. We accept what comes and let PostgreSQL enforce constraints at the schema level. NOT NULL on every column. VARCHAR(50) on IDs. REAL on numerics. The database is the validation layer.

No correlation IDs, circuit breakers, or retry logic. These are operational concerns for multi-service architectures. This is a single service writing to a single database. Errors go to console.error. The health endpoint confirms database and partition status.

No UNLOGGED tables. Acceptable for benchmarking but not for production telemetry. The synchronous_commit=off setting provides most of the same performance benefit while still maintaining WAL durability.


DOCKER SETUP

docker-compose.yml runs PostgreSQL 16 with tuned settings:
- synchronous_commit=off (matches application-level setting)
- max_wal_size=2GB (fewer checkpoints during bulk writes)
- checkpoint_timeout=30min (delay checkpoint flushes)
- shared_buffers=512MB (large buffer pool)
- effective_cache_size=2GB (query planner hint)

The backend Dockerfile uses multi-stage build on node:20-alpine. Production image has only runtime dependencies.


BENCHMARK RESULTS

Test: 5 million records, 500MB, 80 concurrent connections, 5000 records per batch.

Results:
- Throughput: 67,593 records/sec
- Duration: 73.58s
- Bandwidth: 6.8 MB/sec
- Errors: 0
- Infrastructure: Free-tier NeonDB (500MB), 3 vCPU render

At 67k records/sec sustained, the system handles the 14.4M daily requirement in 3.5 minutes. The remaining 23 hours 56 minutes of each day is headroom.


PROJECT STRUCTURE

19 TypeScript files. No comments. No unused imports. No middleware. No decorators beyond NestJS core.

src/
  main.ts                              application entry, 50MB body parser, CORS
  app.module.ts                        root module wiring
  database/
    pool.ts                            singleton connection pool, sync_commit=off per connection
    database.module.ts                 global module exposing pool and drizzle
    database.provider.ts               DI tokens for pool and drizzle instance
    schema.ts                          4 table definitions, drizzle schema
    init-db.ts                         DDL execution, partition creation
  ingestion/
    ingestion.controller.ts            POST /v1/ingest/batch (202), GET /v1/ingest/stats
    ingestion.service.ts               buffer push, zero processing
    ingestion.module.ts                module wiring
    batch-writer.service.ts            in-memory buffers, timed flush, raw SQL bulk ops
  analytics/
    analytics.controller.ts            GET /v1/analytics/performance/:id, GET /v1/analytics/live/:id
    analytics.service.ts               partition-pruned aggregation queries
    analytics.module.ts                module wiring
  health/
    health-check.controller.ts         GET /health, GET /health/ready
    health-check.service.ts            DB ping, partition existence check
    health.module.ts                   module wiring
  workers/
    partition-manager.service.ts       midnight cron, creates tomorrow partitions
    workers.module.ts                  schedule module wiring
