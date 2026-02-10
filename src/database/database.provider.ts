import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from './schema';
import { getPool } from './pool';

export const DATABASE_CONNECTION = 'DATABASE_CONNECTION';
export const DATABASE_POOL = 'DATABASE_POOL';

export const databaseProviders = [
  {
    provide: DATABASE_CONNECTION,
    useFactory: () => drizzle(getPool(), { schema }),
  },
  {
    provide: DATABASE_POOL,
    useFactory: () => getPool(),
  },
];
