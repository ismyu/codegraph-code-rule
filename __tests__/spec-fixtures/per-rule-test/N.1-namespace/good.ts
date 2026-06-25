export class UserService {
  static findById(id: string): User | null { return null; }
  static delete(id: string): void {}
}
export interface User { id: string; }
