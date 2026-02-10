import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { WorkersModule } from './workers/workers.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    DatabaseModule,
    IngestionModule,
    AnalyticsModule,
    WorkersModule,
    HealthModule,
  ],
})
export class AppModule {}
