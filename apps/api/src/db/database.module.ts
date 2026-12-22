import { Global, Module } from '@nestjs/common';
import { db, pool } from './index.js';

export const DRIZZLE_DB = Symbol('DRIZZLE_DB');
export const PG_POOL = Symbol('PG_POOL');

@Global()
@Module({
  providers: [
    { provide: DRIZZLE_DB, useValue: db },
    { provide: PG_POOL, useValue: pool },
  ],
  exports: [DRIZZLE_DB, PG_POOL],
})
export class DatabaseModule {}
