/**
 * 正例 partner: b.ts 也只通过 mediator 引用 a
 */

import { Mediator } from './good-mediator';

export class ClassB {
  constructor(private readonly mediator: Mediator) {}

  public callA(): string {
    return this.mediator.a?.greet() ?? 'no-a';
  }

  public greet(): string {
    return 'hello-from-b';
  }
}

export function createB(mediator: Mediator): ClassB {
  return new ClassB(mediator);
}
