export interface Db { query(sql: string): any; }
export interface Cache { set(k: string, v: any): void; }
export class UserService {
  constructor(private readonly db: Db, private readonly cache: Cache) {}
  getUser(id: string) { this.db.query(`SELECT * FROM users WHERE id=${id}`); this.cache.set(id, 'cached'); return null; }
}
