import { Module } from '@nestjs/common';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';
import { BatchWriterService } from './batch-writer.service';

@Module({
  controllers: [IngestionController],
  providers: [IngestionService, BatchWriterService],
})
export class IngestionModule {}
