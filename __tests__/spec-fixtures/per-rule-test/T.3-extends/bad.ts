// 鸭子类型 - 没有 implements
export class PgUserRepo {
  findById(id: string): any { return null; }
  save(user: any): any { return null; }
}
export class UserService {
  constructor(private repo: PgUserRepo) {}
  findById(id: string) { return this.repo.findById(id); }
}
