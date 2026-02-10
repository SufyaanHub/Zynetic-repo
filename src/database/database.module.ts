import { Global, Module } from '@nestjs/common';
import { databaseProviders, DATABASE_CONNECTION, DATABASE_POOL } from './database.provider';

@Global()
@Module({
  providers: [...databaseProviders],
  exports: [DATABASE_CONNECTION, DATABASE_POOL],
})
export class DatabaseModule {}
