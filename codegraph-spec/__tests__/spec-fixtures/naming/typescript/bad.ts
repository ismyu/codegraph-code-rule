// __tests__/spec-fixtures/naming/typescript/bad.ts
// 反例：违反命名规范的所有要点
// 期望：codegraph 搜索时拿不到清晰/唯一的 qualified_name

// ❌ 规则 1.1: 匿名聚合导出
export default {
  findById(id) { return null; },
  delete(id) { return; },
};

// ❌ 规则 1.2: 同名顶层函数在不同文件
export function process(input: any): any {
  return input;
}

export function helper1(): void {}
export function helper2(): void {}

// ❌ 规则 1.3: 短缩写标识符
export function procUR(fd: any): any { return fd; }
export function vldEml(em: any): boolean { return !!em; }
export function calcOT(it: any): number { return 0; }

// ❌ 规则 1.4: 命名风格混用
export enum OrderStatus {
  pending = 'pending',
  CONFIRMED = 'confirmed',
  Shipped = 'shipped',
  cAnCeLlEd = 'cancelled',
}

// ❌ 规则 1.5: 参数无语义
export function apply(o: any, c: string): any {
  return { ...o, c };
}

// ❌ 规则 1.7: 魔术字符串作为函数引用
const handlers: Record<string, Function> = {};

export function setupTimer(): void {
  setTimeout('process', 1000);  // 字符串函数名
}