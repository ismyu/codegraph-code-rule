// 正例: 显式类型 + unknown + 类型守卫 —— signature 完整可索引

// ✅ 显式接口
export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Order {
  id: string;
  items: OrderItem[];
}

export interface OrderItem {
  price: number;
  quantity: number;
}

export interface Plugin {
  name: string;
  init(): void;
}

// ✅ 显式参数和返回类型
export function findUser(id: string): User | null {
  return db.query<User>(`SELECT * FROM users WHERE id=${id}`);
}

export function parseConfig(text: string): Config {
  return JSON.parse(text) as Config;
}

export interface Config {
  apiKey: string;
  endpoint: string;
}

// ✅ unknown + 类型守卫（处理动态数据时）
export function processOrder(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// ✅ 显式映射表代替动态 require
const PLUGIN_MAP: Record<string, () => Plugin> = {
  analytics: () => import('./plugins/analytics').then(m => m.default),
  logger: () => import('./plugins/logger').then(m => m.default),
};

export async function loadPlugin(name: string): Promise<Plugin> {
  const loader = PLUGIN_MAP[name];
  if (!loader) throw new Error(`unknown plugin: ${name}`);
  return loader();
}

// 模拟依赖
declare const db: { query<T>(sql: string): T | null };