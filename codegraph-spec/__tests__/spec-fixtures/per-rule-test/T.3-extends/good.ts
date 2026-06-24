export interface UserRepository { findById(id: string): Promise<any | null>; save(user: any): Promise<any>; }
export class PgUserRepo implements UserRepository {
  findById(id: string): Promise<any | null> { return Promise.resolve(null); }
  save(user: any): Promise<any> { return Promise.resolve(user); }
}
export class UserService {
  constructor(private readonly repo: UserRepository) {}
  findById(id: string) { return this.repo.findById(id); }
}
