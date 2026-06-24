// 反例 A1: 匿名导出边界
//
// 验证目标：export default { ... } / export default anonymous class
// 在 codegraph 里完全不被索引（kind:export 节点缺失 / kind:class 节点缺失）

// ❌ 聚合对象导出：12 个具名 handler 全被掩盖成匿名 default
export default {
  createUser: (data: UserInput): User => ({ id: '1', ...data }),
  updateUser: (id: string, data: UserInput): User => ({ id, ...data }),
  deleteUser: (id: string): void => undefined,
  listUsers: (): User[] => [],
  createOrder: (data: OrderInput): Order => ({ id: '1', ...data }),
  payOrder: (id: string): Payment => ({ id, status: 'paid' }),
  shipOrder: (id: string): void => undefined,
  cancelOrder: (id: string): void => undefined,
  listOrders: (): Order[] => [],
  sendEmail: (to: string, subject: string, body: string): void => undefined,
  hashPassword: (pwd: string): string => pwd,
  validateToken: (token: string): boolean => token.length > 0,
};

// ❌ 匿名 default class — 整个类消失
export default class {
  constructor(public name: string) {}
  greet(): string { return `hi ${this.name}`; }
}

// ❌ 匿名 default function
export default function (req: Request): Response {
  return new Response('ok');
}

// 类型定义（这些能正常索引）
export interface User { id: string; name: string }
export interface UserInput { name: string; email: string }
export interface Order { id: string; total: number }
export interface OrderInput { items: string[] }
export interface Payment { id: string; status: 'paid' | 'pending' }
export interface Request { url: string }
export interface Response { body: string }