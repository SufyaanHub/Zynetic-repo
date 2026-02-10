import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql, and, eq, gte, lt } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../database/database.provider';
import { vehicleHistory, meterHistory, vehicleLiveState } from '../database/schema';

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(DATABASE_CONNECTION) private db: ReturnType<typeof drizzle>,
  ) {}

  async getVehiclePerformance(vehicleId: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const vehicleData = await this.db
      .select({
        totalKwhDc: sql<number>`SUM(${vehicleHistory.kwhDeliveredDc})`,
        avgBatteryTemp: sql<number>`AVG(${vehicleHistory.batteryTemp})`,
        dataPoints: sql<number>`COUNT(*)`,
      })
      .from(vehicleHistory)
      .where(
        and(
          eq(vehicleHistory.vehicleId, vehicleId),
          gte(vehicleHistory.timestamp, startOfDay),
          lt(vehicleHistory.timestamp, endOfDay),
        ),
      )
      .then((r) => r[0]);

    if (!vehicleData || vehicleData.dataPoints === 0) {
      throw new NotFoundException(
        `No data found for vehicle ${vehicleId} on ${targetDate.toISOString().split('T')[0]}`,
      );
    }

    const meterData = await this.db
      .select({
        totalKwhAc: sql<number>`SUM(${meterHistory.kwhConsumedAc})`,
      })
      .from(meterHistory)
      .where(
        and(
          gte(meterHistory.timestamp, startOfDay),
          lt(meterHistory.timestamp, endOfDay),
        ),
      )
      .then((r) => r[0]);

    const totalKwhAc = meterData?.totalKwhAc || 0;
    const totalKwhDc = vehicleData.totalKwhDc || 0;
    const efficiencyRatio = totalKwhAc > 0 ? totalKwhDc / totalKwhAc : 0;

    return {
      vehicleId,
      date: targetDate.toISOString().split('T')[0],
      totalKwhConsumedAc: parseFloat(totalKwhAc.toFixed(2)),
      totalKwhDeliveredDc: parseFloat(totalKwhDc.toFixed(2)),
      efficiencyRatio: parseFloat((efficiencyRatio * 100).toFixed(2)),
      avgBatteryTemp: parseFloat(vehicleData.avgBatteryTemp?.toFixed(2) || '0'),
      dataPointsCount: Number(vehicleData.dataPoints),
    };
  }

  async getLiveState(vehicleId: string) {
    const liveData = await this.db
      .select()
      .from(vehicleLiveState)
      .where(eq(vehicleLiveState.vehicleId, vehicleId))
      .then((r) => r[0]);

    if (!liveData) {
      throw new NotFoundException(`No live state found for vehicle ${vehicleId}`);
    }

    return {
      vehicleId: liveData.vehicleId,
      soc: liveData.soc,
      kwhDeliveredDc: liveData.kwhDeliveredDc,
      batteryTemp: liveData.batteryTemp,
      lastSeenAt: liveData.lastSeenAt.toISOString(),
    };
  }
}
