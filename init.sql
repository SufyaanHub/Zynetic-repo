CREATE TABLE IF NOT EXISTS meter_live_state (
  meter_id VARCHAR(50) PRIMARY KEY,
  kwh_consumed_ac REAL NOT NULL,
  voltage REAL NOT NULL,
  last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicle_live_state (
  vehicle_id VARCHAR(50) PRIMARY KEY,
  soc REAL NOT NULL,
  kwh_delivered_dc REAL NOT NULL,
  battery_temp REAL NOT NULL,
  last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meter_history (
  meter_id VARCHAR(50) NOT NULL,
  kwh_consumed_ac REAL NOT NULL,
  voltage REAL NOT NULL,
  timestamp TIMESTAMP NOT NULL
) PARTITION BY RANGE (timestamp);

CREATE TABLE IF NOT EXISTS vehicle_history (
  vehicle_id VARCHAR(50) NOT NULL,
  soc REAL NOT NULL,
  kwh_delivered_dc REAL NOT NULL,
  battery_temp REAL NOT NULL,
  timestamp TIMESTAMP NOT NULL
) PARTITION BY RANGE (timestamp);

CREATE TABLE IF NOT EXISTS meter_history_default PARTITION OF meter_history DEFAULT;
CREATE TABLE IF NOT EXISTS vehicle_history_default PARTITION OF vehicle_history DEFAULT;
