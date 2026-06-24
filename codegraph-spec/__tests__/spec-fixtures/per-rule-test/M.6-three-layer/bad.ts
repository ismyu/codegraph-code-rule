// domain 直接 import infrastructure
import { PostgresDb } from './db';
export class Order {
  id: string = '';
  save(db: PostgresDb): void {}
}
export class PostgresDb {
  query(sql: string): any { return null; }
}
