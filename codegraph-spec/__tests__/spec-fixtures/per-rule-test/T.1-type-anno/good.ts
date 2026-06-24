interface UserRepository { findById(id: string): Promise<any | null>; save(user: any): Promise<any>; }
export class UserService {
  constructor(private readonly repository: UserRepository) {}
  async findById(id: string): Promise<any | null> { return this.repository.findById(id); }
  async save(user: any): Promise<any> { return this.repository.save(user); }
}
