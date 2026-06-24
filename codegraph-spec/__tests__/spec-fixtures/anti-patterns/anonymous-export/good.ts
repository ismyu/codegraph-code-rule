// 正例: 全部具名导出 → 每个 handler/class/function 都是独立节点

export interface User { id: string; name: string }
export interface UserInput { name: string; email: string }
export interface Order { id: string; total: number }
export interface OrderInput { items: string[] }
export interface Payment { id: string; status: 'paid' | 'pending' }
export interface Request { url: string }
export interface Response { body: string }

// ✅ 具名 class
export class GreetingHandler {
  constructor(public name: string) {}
  greet(): string { return `hi ${this.name}`; }
}

// ✅ 具名 function
export function handle(req: Request): Response {
  return new Response('ok');
}

// ✅ 具名 service 拆类（按 domain 分组）
export class UserService {
  create(data: UserInput): User { return { id: '1', ...data }; }
  update(id: string, data: UserInput): User { return { id, ...data }; }
  delete(id: string): void { undefined; }
  list(): User[] { return []; }
}

export class OrderService {
  create(data: OrderInput): Order { return { id: '1', ...data }; }
  pay(id: string): Payment { return { id, status: 'paid' }; }
  ship(id: string): void { undefined; }
  cancel(id: string): void { undefined; }
  list(): Order[] { return []; }
}

export class NotificationService {
  sendEmail(to: string, subject: string, body: string): void { undefined; }
}

export class AuthService {
  hashPassword(pwd: string): string { return pwd; }
  validateToken(token: string): boolean { return token.length > 0; }
}