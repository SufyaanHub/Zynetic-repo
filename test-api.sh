#!/bin/bash

# Test batch ingestion endpoint

BACKEND_URL="http://localhost:3000"
SECRET="dev-secret-key-12345"

echo "Testing batch ingestion..."

curl -X POST "$BACKEND_URL/v1/ingest/batch" \
  -H "Content-Type: application/json" \
  -H "X-CF-Worker-Secret: $SECRET" \
  -d '{
    "meters": [
      {
        "meterId": "M001",
        "kwhConsumedAc": 45.2,
        "voltage": 220,
        "timestamp": "2026-02-09T12:00:00Z"
      },
      {
        "meterId": "M002",
        "kwhConsumedAc": 38.5,
        "voltage": 218,
        "timestamp": "2026-02-09T12:00:00Z"
      }
    ],
    "vehicles": [
      {
        "vehicleId": "V001",
        "soc": 75,
        "kwhDeliveredDc": 38.5,
        "batteryTemp": 32,
        "timestamp": "2026-02-09T12:00:00Z"
      },
      {
        "vehicleId": "V002",
        "soc": 82,
        "kwhDeliveredDc": 41.2,
        "batteryTemp": 28,
        "timestamp": "2026-02-09T12:00:00Z"
      }
    ]
  }'

echo ""
echo ""
echo "Testing live state query..."
sleep 4

curl "$BACKEND_URL/v1/analytics/live/V001"

echo ""
echo ""
echo "Testing performance analytics..."

curl "$BACKEND_URL/v1/analytics/performance/V001?date=2026-02-09"

echo ""
