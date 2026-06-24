/**
 * 反例 A9: utils 桶
 *
 * 把所有不相关的工具函数堆在一个 `utils.ts` 里，
 * codegraph 拿到的是一个无业务语义的 namespace。
 * 规范要求：按业务域拆分（orders/、users/、payments/）。
 */

// --- 用户相关 ---
export function getUserById(id: string): User | null { return db.users.find(id); }
export function saveUser(user: User): void { db.users.save(user); }
export function hashPassword(pwd: string): string { return pwd; }
export function validateEmail(email: string): boolean { return email.includes('@'); }

// --- 订单相关 ---
export function createOrder(userId: string, items: OrderItem[]): Order {
  return { id: 'o-' + Date.now(), userId, items, status: 'pending' };
}
export function calculateOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, it) => sum + it.price * it.qty, 0);
}
export function applyDiscount(order: Order, code: string): Order { return order; }

// --- 支付相关 ---
export function chargeCard(card: CardInfo, amount: number): PaymentResult {
  return { success: true, txId: 'tx-' + Date.now() };
}
export function refundPayment(txId: string): boolean { return true; }

// --- 字符串处理 ---
export function slugify(s: string): string { return s.toLowerCase().replace(/\s+/g, '-'); }
export function truncate(s: string, len: number): string { return s.slice(0, len); }

// --- 日期 ---
export function formatDate(d: Date): string { return d.toISOString(); }
export function isExpired(d: Date): boolean { return d.getTime() < Date.now(); }

interface User { id: string; email: string; }
interface OrderItem { sku: string; qty: number; price: number; }
interface Order { id: string; userId: string; items: OrderItem[]; status: string; }
interface CardInfo { number: string; cvv: string; }
interface PaymentResult { success: boolean; txId: string; }
