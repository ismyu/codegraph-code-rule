import { db } from './db';
export class UserService {
  async findById(id: string) { return db.find(id); }
}
