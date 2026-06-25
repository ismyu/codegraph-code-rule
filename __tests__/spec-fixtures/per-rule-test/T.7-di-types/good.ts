export interface Db { find(id: string): Promise<any | null>; }
export class UserService {
  constructor(private readonly db: Db) {}
  async findById(id: string) { return this.db.find(id); }
}
