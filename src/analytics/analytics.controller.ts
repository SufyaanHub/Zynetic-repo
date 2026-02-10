import { Controller, Get, Param, Query } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

@Controller('v1/analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get('performance/:vehicleId')
  async getPerformance(
    @Param('vehicleId') vehicleId: string,
    @Query('date') date?: string,
  ) {
    return this.analyticsService.getVehiclePerformance(vehicleId, date);
  }

  @Get('live/:vehicleId')
  async getLiveState(@Param('vehicleId') vehicleId: string) {
    return this.analyticsService.getLiveState(vehicleId);
  }
}
