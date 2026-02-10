import { Injectable, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Pool } from '@neondatabase/serverless';
import { DATABASE_POOL } from '../database/database.provider';

@Injectable()
export class BatchWriterService implements OnModuleInit, OnModuleDestroy {
  private meterBuf: any[][] = [];
  private vehicleBuf: any[][] = [];
  private meterLive = new Map<string, any[]>();
  private vehicleLive = new Map<string, any[]>();
  private historyTimer: NodeJS.Timeout;
  private liveTimer: NodeJS.Timeout;
  private flushing = false;
  private liveLock = false;
  private metersFlushed = 0;
  private vehiclesFlushed = 0;

  constructor(@Inject(DATABASE_POOL) private pool: Pool) {}

  onModuleInit() {
    this.historyTimer = setInterval(() => this.flushHistory(), 500);
    this.liveTimer = setInterval(() => this.flushLive(), 5000);
  }

  onModuleDestroy() {
    clearInterval(this.historyTimer);
    clearInterval(this.liveTimer);
  }

  pushMeters(records: any[]) {
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const row = [r.meterId, r.kwhConsumedAc, r.voltage, r.timestamp];
      this.meterBuf.push(row);
      this.meterLive.set(r.meterId, row);
    }
  }

  pushVehicles(records: any[]) {
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const row = [r.vehicleId, r.soc, r.kwhDeliveredDc, r.batteryTemp, r.timestamp];
      this.vehicleBuf.push(row);
      this.vehicleLive.set(r.vehicleId, row);
    }
  }

  getStats() {
    return {
      meterBuffer: this.meterBuf.length,
      vehicleBuffer: this.vehicleBuf.length,
      meterLive: this.meterLive.size,
      vehicleLive: this.vehicleLive.size,
      metersFlushed: this.metersFlushed,
      vehiclesFlushed: this.vehiclesFlushed,
    };
  }

  private async flushHistory() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      const m = this.meterBuf;
      const v = this.vehicleBuf;
      this.meterBuf = [];
      this.vehicleBuf = [];
      if (m.length === 0 && v.length === 0) return;

      const promises: Promise<void>[] = [];
      if (m.length > 0) promises.push(this.bulkInsert('meter_history(meter_id,kwh_consumed_ac,voltage,timestamp)', m, 4));
      if (v.length > 0) promises.push(this.bulkInsert('vehicle_history(vehicle_id,soc,kwh_delivered_dc,battery_temp,timestamp)', v, 5));
      await Promise.all(promises);

      this.metersFlushed += m.length;
      this.vehiclesFlushed += v.length;
    } catch (e: any) {
      console.error('flush:', e.message);
    } finally {
      this.flushing = false;
    }
  }

  private async bulkInsert(target: string, rows: any[][], colCount: number) {
    const CHUNK = Math.floor(60000 / colCount);
    for (let i = 0; i < rows.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, rows.length);
      const params: any[] = [];
      const placeholders: string[] = [];
      let idx = 1;
      for (let j = i; j < end; j++) {
        const row = rows[j];
        let ph = '(';
        for (let k = 0; k < colCount; k++) {
          if (k > 0) ph += ',';
          ph += '$' + idx++;
          params.push(row[k]);
        }
        placeholders.push(ph + ')');
      }
      await this.pool.query(`INSERT INTO ${target} VALUES ${placeholders.join(',')}`, params);
    }
  }

  private async flushLive() {
    if (this.liveLock) return;
    this.liveLock = true;
    try {
      const m = Array.from(this.meterLive.values());
      const v = Array.from(this.vehicleLive.values());
      this.meterLive.clear();
      this.vehicleLive.clear();
      if (m.length === 0 && v.length === 0) return;

      if (m.length > 0) {
        await this.upsert(
          'meter_live_state(meter_id,kwh_consumed_ac,voltage,last_seen_at)',
          'meter_id', m, 3,
          'kwh_consumed_ac=EXCLUDED.kwh_consumed_ac,voltage=EXCLUDED.voltage,last_seen_at=NOW()',
        );
      }
      if (v.length > 0) {
        await this.upsert(
          'vehicle_live_state(vehicle_id,soc,kwh_delivered_dc,battery_temp,last_seen_at)',
          'vehicle_id', v, 4,
          'soc=EXCLUDED.soc,kwh_delivered_dc=EXCLUDED.kwh_delivered_dc,battery_temp=EXCLUDED.battery_temp,last_seen_at=NOW()',
        );
      }
    } catch (e: any) {
      console.error('live:', e.message);
    } finally {
      this.liveLock = false;
    }
  }

  private async upsert(target: string, pk: string, rows: any[][], dataCols: number, setClause: string) {
    const colCount = dataCols + 1;
    const CHUNK = Math.floor(60000 / colCount);
    for (let i = 0; i < rows.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, rows.length);
      const params: any[] = [];
      const placeholders: string[] = [];
      let idx = 1;
      for (let j = i; j < end; j++) {
        const row = rows[j];
        let ph = '(';
        for (let k = 0; k < dataCols; k++) {
          if (k > 0) ph += ',';
          ph += '$' + idx++;
          params.push(row[k]);
        }
        placeholders.push(ph + ',NOW())');
      }
      await this.pool.query(
        `INSERT INTO ${target} VALUES ${placeholders.join(',')}
         ON CONFLICT (${pk}) DO UPDATE SET ${setClause}`,
        params,
      );
    }
  }
}
