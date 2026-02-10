import { Pool, PoolClient, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (!_pool) {
    _pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
    });
    _pool.on('connect', (client: PoolClient) => {
      client.query('SET synchronous_commit = off');
    });
  }
  return _pool;
}
