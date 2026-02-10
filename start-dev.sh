#!/bin/bash

echo "Starting Energy Ingestion System Test..."
echo ""

echo "1. Checking environment..."
if [ ! -f .env ]; then
  echo "   ⚠️  .env file not found. Copying from .env.example..."
  cp .env.example .env
  echo "   Please update DATABASE_URL in .env before continuing!"
  exit 1
fi

echo "   ✓ Environment configured"
echo ""

echo "2. Starting PostgreSQL..."
docker-compose up postgres -d
sleep 3
echo "   ✓ PostgreSQL running"
echo ""

echo "3. Running backend..."
echo "   Access endpoints:"
echo "   - POST http://localhost:3000/v1/ingest/batch"
echo "   - GET  http://localhost:3000/v1/analytics/performance/:vehicleId"
echo "   - GET  http://localhost:3000/v1/analytics/live/:vehicleId"
echo ""

pnpm run start:dev
