// 具名重新导出
class UserService {
  static findById(id: string): any { return null; }
  static delete(id: string): void {}
}
export { UserService };
