/**
 * 反例 A13: 循环导入
 *
 * bad-b.ts 反向导入 bad-a.ts，形成循环。
 * 模块加载时一方得到 undefined（运行时报错）。
 * codegraph 静态解析时能识别但 references 关系不完整。
 */

import { ClassA } from './bad-a';

export class ClassB {
  public a: ClassA | null = null;

  public callA(): string {
    return this.a?.greet() ?? 'no-a';
  }

  public greet(): string {
    return 'hello-from-b';
  }
}

export function createB(): ClassB {
  const b = new ClassB();
  b.a = new ClassA();  // ClassA 引用 ClassB
  return b;
}
