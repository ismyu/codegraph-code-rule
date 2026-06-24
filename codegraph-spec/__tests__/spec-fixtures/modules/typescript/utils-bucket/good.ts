/**
 * 正例: 按业务域拆分为 orders/、users/、payments/ 三个目录
 *
 * 每个目录有一个 domain service 入口，
 * 内部 helper 放 _internal/，不暴露在 qualified_name 链外。
 */

// ==================== users/ ====================
// src/users/UserService.ts
export class UserService {
  findById(id: string): User | null { return db.users.find(id); }
  save(user: User): void { db.users.save(user); }
  hashPassword(pwd: string): string { /* ... */ return pwd; }
  validateEmail(email: string): boolean { return email.includes('@'); }
}

// ==================== orders/ ====================
// src/orders/OrderService.ts
export class OrderService {
  create(userId: string, items: OrderItem[]): Order {
    return { id: 'o-' + Date.now(), userId, items, status: 'pending' };
  }
  calculateTotal(items: OrderItem[]): number {
    return items.reduce((sum, it) => sum + it.price * it.qty, 0);
  }
  applyDiscount(order: Order, code: string): Order { /* ... */ return order; }
}

// ==================== payments/ ====================
// src/payments/PaymentService.ts
export class PaymentService {
  charge(card: CardInfo, amount: number): PaymentResult {
    return { success: true, txId: 'tx-' + Date.now() };
  }
  refund(txId: string): boolean { return true; }
}

interface User { id: string; email: string; }
interface OrderItem { sku: string; qty: number; price: number; }
interface Order { id: string; userId: string; items: OrderItem[]; status: string; }
interface CardInfo { number: string; cvv: string; }
interface PaymentResult { success: boolean; txId: string; }
