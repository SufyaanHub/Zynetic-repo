import { Injectable } from '@nestjs/common';
import { BatchWriterService } from './batch-writer.service';

@Injectable()
export class IngestionService {
  constructor(private writer: BatchWriterService) {}

  processBatch(meters: any[], vehicles: any[]) {
    if (meters && meters.length > 0) this.writer.pushMeters(meters);
    if (vehicles && vehicles.length > 0) this.writer.pushVehicles(vehicles);
  }

  getBufferStats() {
    return this.writer.getStats();
  }
}
