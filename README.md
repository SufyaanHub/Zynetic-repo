TELEMETRY INGESTION ENGINE

High-throughput telemetry ingestion system for smart meters and EV charging stations. Handles 67k+ records/sec with minimal infrastructure.

ARCHITECTURE

Client -> NestJS API -> In-memory buffers -> PostgreSQL (partitioned)
         Raw JSON      Background flush      NeonDB Serverless

FEATURES

- Zero-overhead ingestion (synchronous in-memory push)
- Raw SQL bulk inserts (60k parameters/query)
- Time-partitioned tables (daily partitions + DEFAULT overflow)
- Live state tracking (latest values per device)
- Health checks (database + partition status)
- Analytics endpoints (performance, efficiency metrics)

QUICK START

Install dependencies:
  pnpm install

Configure database:
  Set DATABASE_URL in environment

Run locally:
  pnpm run start:dev

Run with Docker:
  docker-compose up

Build for production:
  pnpm run build
  node dist/src/main

ENDPOINTS

POST /v1/ingest/batch
  Body: { "meters": [...], "vehicles": [...] }
  Returns: { "accepted": true }

GET /v1/ingest/stats
  Returns buffer and flush statistics

GET /v1/analytics/performance/:vehicleId?date=YYYY-MM-DD
  Returns daily performance metrics

GET /v1/analytics/live/:vehicleId
  Returns current live state

GET /health
  Returns database and partition health

BENCHMARK

Run benchmark:
  node scripts/benchmark.js

Prompts for:
  - Base URL (local or deployed)
  - Data size in MB

Generates test data, runs load test, reports throughput.

DEPLOYMENT

Backend: render (auto-deploy from GitHub master)
Database: NeonDB Serverless (ap-southeast-1)
URL: https://datainjestion-backend-nestjs-x7dl8p4537-myzr9ff6.render.app (temp) - spin up again !

PERFORMANCE

67,593 records/sec sustained throughput
500MB payload in 73s
Zero errors under load
Free-tier infrastructure (NeonDB 500MB, render 3 vCPU)

See STUDY.md for detailed architecture decisions and benchmark results.
