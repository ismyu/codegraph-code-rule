// 反例 A5: any / as any / @ts-ignore 切断类型追踪
//
// 验证目标：any 让 codegraph signature 字段降级为 any 类型，
// agent 看不到参数和返回值的真实类型

// ❌ 参数 any —— 调用方传什么都行，codegraph 拿不到 User 类型
export function findUser(id: any): any {
  return db.query(`SELECT * FROM users WHERE id=${id}`);
}

// ❌ 返回 any —— agent 不知道返回什么结构
export function parseConfig(text: any): any {
  return JSON.parse(text);
}

// ❌ as any —— 强制类型断言
export function processOrder(order: Order): any {
  return (order as any).items.map((i: any) => i.price);
}

// ❌ @ts-ignore —— 完全隐藏错误
export function loadPlugin(name: string): any {
  // @ts-ignore
  return require(`./plugins/${name}`);
}

// ❌ 嵌套对象 any —— 整个对象结构丢失
interface User {
  name: string;
}
function process(data: any): any {  // data 内部结构完全不可见
  return data.user.profile.settings.theme;
}

// 模拟依赖
declare const db: { query(sql: string): any };
interface Order { items: { price: number }[] }