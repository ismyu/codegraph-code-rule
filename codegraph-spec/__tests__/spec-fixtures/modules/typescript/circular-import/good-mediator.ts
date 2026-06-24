/**
 * 正例 mediator: 持有 a/b 引用，但不导入它们。
 *
 * 避免循环的关键：a 和 b 都通过 mediator 间接访问对方。
 */

import { ClassA, createA } from './good';
import { ClassB, createB } from './good-b';

export class Mediator {
  public a: ClassA | null = null;
  public b: ClassB | null = null;
}

export function wire(): Mediator {
  const mediator = new Mediator();
  mediator.a = createA(mediator);
  mediator.b = createB(mediator);
  return mediator;
}
