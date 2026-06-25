// 通配重新导出
class UserService {
  static findById(id: string): any { return null; }
  static delete(id: string): void {}
}
export * from './user-service-module';
