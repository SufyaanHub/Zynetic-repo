import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../database/database.provider';

@Injectable()
export class PartitionManagerService {
  private readonly logger = new Logger(PartitionManagerService.name);

  constructor(@Inject(DATABASE_CONNECTION) private db: ReturnType<typeof drizzle>) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async createTomorrowPartitions() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const partitionDate = tomorrow.toISOString().split('T')[0].replace(/-/g, '');

    try {
      await this.createMeterPartition(partitionDate, tomorrow);
      await this.createVehiclePartition(partitionDate, tomorrow);
      this.logger.log(`Created partitions for ${partitionDate}`);
    } catch (error) {
      this.logger.error(`Failed to create partitions for ${partitionDate}`, error);
    }
  }

  private async createMeterPartition(partitionDate: string, date: Date) {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);

    const createPartitionSql = sql.raw(`
      CREATE TABLE IF NOT EXISTS meter_history_${partitionDate}
      PARTITION OF meter_history
      FOR VALUES FROM ('${date.toISOString()}') TO ('${nextDay.toISOString()}')
    `);

    await this.db.execute(createPartitionSql);
  }

  private async createVehiclePartition(partitionDate: string, date: Date) {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);

    const createPartitionSql = sql.raw(`
      CREATE TABLE IF NOT EXISTS vehicle_history_${partitionDate}
      PARTITION OF vehicle_history
      FOR VALUES FROM ('${date.toISOString()}') TO ('${nextDay.toISOString()}')
    `);

    await this.db.execute(createPartitionSql);
  }

  async initializePartitioning() {
    try {
      await this.db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS meter_history_partitioned (
          LIKE meter_history INCLUDING ALL
        ) PARTITION BY RANGE (timestamp)
      `));

      await this.db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS vehicle_history_partitioned (
          LIKE vehicle_history INCLUDING ALL
        ) PARTITION BY RANGE (timestamp)
      `));

      this.logger.log('Initialized partitioned tables');
    } catch (error) {
      this.logger.warn('Partitioning already initialized or failed', error.message);
    }
  }
}
