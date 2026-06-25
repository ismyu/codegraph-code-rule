/**
 * 正例: 用 mediator（mediator.ts）打破循环
 *
 * a.ts 和 b.ts 都导入 mediator.ts，
 * 互相不直接 import。
 */

import { Mediator } from './good-mediator';

export class ClassA {
  constructor(private readonly mediator: Mediator) {}

  public callB(): string {
    return this.mediator.b?.greet() ?? 'no-b';
  }

  public greet(): string {
    return 'hello-from-a';
  }
}

export function createA(mediator: Mediator): ClassA {
  return new ClassA(mediator);
}
