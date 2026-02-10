import { Controller, Get } from '@nestjs/common';
import { HealthCheckService } from './health-check.service';

@Controller('health')
export class HealthCheckController {
  constructor(private healthCheckService: HealthCheckService) {}

  @Get()
  async check() {
    return this.healthCheckService.check();
  }

  @Get('ready')
  async ready() {
    return this.healthCheckService.checkReadiness();
  }
}
