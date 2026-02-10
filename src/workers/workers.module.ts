import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PartitionManagerService } from './partition-manager.service';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [PartitionManagerService],
})
export class WorkersModule {}
