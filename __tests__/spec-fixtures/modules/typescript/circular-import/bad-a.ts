/**
 * 反例 A13: 循环导入
 *
 * a.ts 导入 b.ts，b.ts 又导入 a.ts。
 * codegraph 处理时只能解析一边的 references。
 */

import { ClassB } from './bad-b';

export class ClassA {
  public b: ClassB | null = null;

  public callB(): string {
    return this.b?.greet() ?? 'no-b';
  }

  public greet(): string {
    return 'hello-from-a';
  }
}

export function createA(): ClassA {
  const a = new ClassA();
  a.b = new ClassB();
  a.b.a = a;  // ClassB 引用 ClassA
  return a;
}
