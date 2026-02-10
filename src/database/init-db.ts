import { getPool } from './pool';

export async function initializeDatabase() {
  const pool = getPool();
  const client = await pool.connect();

  await client.query('SET synchronous_commit = off');

  await client.query(`
    CREATE TABLE IF NOT EXISTS meter_live_state (
      meter_id VARCHAR(50) PRIMARY KEY,
      kwh_consumed_ac REAL NOT NULL,
      voltage REAL NOT NULL,
      last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS vehicle_live_state (
      vehicle_id VARCHAR(50) PRIMARY KEY,
      soc REAL NOT NULL,
      kwh_delivered_dc REAL NOT NULL,
      battery_temp REAL NOT NULL,
      last_seen_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS meter_history (
      meter_id VARCHAR(50) NOT NULL,
      kwh_consumed_ac REAL NOT NULL,
      voltage REAL NOT NULL,
      timestamp TIMESTAMP NOT NULL
    ) PARTITION BY RANGE (timestamp)
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS vehicle_history (
      vehicle_id VARCHAR(50) NOT NULL,
      soc REAL NOT NULL,
      kwh_delivered_dc REAL NOT NULL,
      battery_temp REAL NOT NULL,
      timestamp TIMESTAMP NOT NULL
    ) PARTITION BY RANGE (timestamp)
  `);

  const now = Date.now();
  const dates = [0, 86400000, 172800000].map(d => new Date(now + d).toISOString().split('T')[0]);
  const tags = dates.map(d => d.replace(/-/g, ''));

  for (let i = 0; i < 2; i++) {
    for (const t of ['meter_history', 'vehicle_history']) {
      await client.query(
        `CREATE TABLE IF NOT EXISTS ${t}_${tags[i]} PARTITION OF ${t} FOR VALUES FROM ('${dates[i]}') TO ('${dates[i + 1]}')`
      ).catch(() => {});
    }
  }

  await client.query('CREATE TABLE IF NOT EXISTS meter_history_default PARTITION OF meter_history DEFAULT').catch(() => {});
  await client.query('CREATE TABLE IF NOT EXISTS vehicle_history_default PARTITION OF vehicle_history DEFAULT').catch(() => {});

  client.release();
  console.log('schema ready');
}
