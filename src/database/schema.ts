import { pgTable, varchar, real, timestamp } from 'drizzle-orm/pg-core';

export const meterLiveState = pgTable('meter_live_state', {
  meterId: varchar('meter_id', { length: 50 }).primaryKey(),
  kwhConsumedAc: real('kwh_consumed_ac').notNull(),
  voltage: real('voltage').notNull(),
  lastSeenAt: timestamp('last_seen_at').notNull().defaultNow(),
});

export const vehicleLiveState = pgTable('vehicle_live_state', {
  vehicleId: varchar('vehicle_id', { length: 50 }).primaryKey(),
  soc: real('soc').notNull(),
  kwhDeliveredDc: real('kwh_delivered_dc').notNull(),
  batteryTemp: real('battery_temp').notNull(),
  lastSeenAt: timestamp('last_seen_at').notNull().defaultNow(),
});

export const meterHistory = pgTable('meter_history', {
  meterId: varchar('meter_id', { length: 50 }).notNull(),
  kwhConsumedAc: real('kwh_consumed_ac').notNull(),
  voltage: real('voltage').notNull(),
  timestamp: timestamp('timestamp').notNull(),
});

export const vehicleHistory = pgTable('vehicle_history', {
  vehicleId: varchar('vehicle_id', { length: 50 }).notNull(),
  soc: real('soc').notNull(),
  kwhDeliveredDc: real('kwh_delivered_dc').notNull(),
  batteryTemp: real('battery_temp').notNull(),
  timestamp: timestamp('timestamp').notNull(),
});
