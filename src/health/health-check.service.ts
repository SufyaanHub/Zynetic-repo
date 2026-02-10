import { Injectable, Inject } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../database/database.provider';

@Injectable()
export class HealthCheckService {
  constructor(@Inject(DATABASE_CONNECTION) private db: ReturnType<typeof drizzle>) {}

  async check() {
    const dbHealthy = await this.checkDatabase();
    const partitionsHealthy = await this.checkPartitions();

    const status = dbHealthy && partitionsHealthy ? 'healthy' : 'unhealthy';

    return {
      status,
      timestamp: new Date().toISOString(),
      checks: {
        database: dbHealthy ? 'up' : 'down',
        partitions: partitionsHealthy ? 'ready' : 'not_ready',
      },
    };
  }

  async checkReadiness() {
    const dbHealthy = await this.checkDatabase();
    return {
      ready: dbHealthy,
      timestamp: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch {
      return false;
    }
  }

  private async checkPartitions(): Promise<boolean> {
    try {
      const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const result = await this.db.execute(
        sql`SELECT EXISTS (
          SELECT FROM pg_tables
          WHERE tablename = ${`meter_history_${today}`}
        ) as exists`
      );
      return Boolean(result.rows?.[0]?.exists);
    } catch {
      return false;
    }
  }
}
