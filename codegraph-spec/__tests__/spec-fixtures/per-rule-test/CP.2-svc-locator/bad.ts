const Services = {
  db: { query: (sql: string) => null },
  cache: { set: (k: string, v: any) => {} },
};
export class UserService {
  getUser(id: string) { Services.db.query(`SELECT * FROM users WHERE id=${id}`); Services.cache.set(id, 'cached'); return null; }
}
