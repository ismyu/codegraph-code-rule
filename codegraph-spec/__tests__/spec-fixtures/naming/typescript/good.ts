// __tests__/spec-fixtures/naming/typescript/good.ts
// 正例：遵守命名规范的所有要点
// 期望：codegraph 搜索时拿到清晰、唯一的 qualified_name

// ✅ 规则 1.1: 命名空间完整且具名
export class UserService {
  static findById(id: string): User | null { return null; }
  static delete(id: string): void {}
}

// ✅ 规则 1.2: 跨文件同名通过类成员区分
export class OrderService {
  static findById(id: string): Order | null { return null; }
  static delete(id: string): void {}
}

// ✅ 规则 1.3: 完整命名
export function processUserRegistration(formData: RegistrationForm): User {
  return { id: '1', email: formData.email };
}
export function validateEmailAddress(email: string): boolean {
  return email.includes('@');
}
export function calculateOrderTotal(items: CartItem[]): Money {
  return new Money(0);
}

// ✅ 规则 1.4: 风格一致
export enum OrderStatus {
  Pending = 'PENDING',
  Confirmed = 'CONFIRMED',
  Shipped = 'SHIPPED',
  Cancelled = 'CANCELLED',
}

// ✅ 规则 1.5: 参数语义化
export function applyDiscount(order: Order, discountCode: string): Order {
  return { ...order, discountCode };
}

// ✅ 规则 1.7: 函数引用
export function setupLoginTimer(handler: () => void): void {
  setTimeout(handler, 1000);
}

// 类型定义（支撑上面的签名）
export interface User {
  id: string;
  email: string;
}
export interface Order {
  id: string;
  items: CartItem[];
}
export interface RegistrationForm {
  email: string;
  password: string;
}
export interface CartItem {
  productId: string;
  quantity: number;
  price: number;
}
export class Money {
  constructor(public amount: number) {}
}