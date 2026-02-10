import { Controller, Post, Get, Body, HttpCode } from '@nestjs/common';
import { IngestionService } from './ingestion.service';

@Controller('v1/ingest')
export class IngestionController {
  constructor(private ingestionService: IngestionService) {}

  @Post('batch')
  @HttpCode(202)
  ingestBatch(@Body() payload: any) {
    this.ingestionService.processBatch(
      payload.meters || [],
      payload.vehicles || [],
    );
    return { accepted: true };
  }

  @Get('stats')
  getStats() {
    return this.ingestionService.getBufferStats();
  }
}
