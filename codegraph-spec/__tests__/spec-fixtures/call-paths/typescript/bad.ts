// __tests__/spec-fixtures/call-paths/typescript/bad.ts
// 反例：违反调用路径规范
// 验证：codegraph 看不到的调用关系

// ❌ 规则 5.1: 字符串 callback
export function startWithString(): void {
  setTimeout('handleTimeout', 1000);
}

// ❌ 规则 5.2: 服务定位器
const services = {
  payment: { charge: (amount: number) => ({ id: 'p1', amount }) },
  inventory: { reserve: (items: string[]) => ({ id: 'i1', items }) },
};

export class OrderServiceBad {
  async place(orderId: string, amount: number): Promise<unknown> {
    const payment = services.payment.charge(amount);  // 全局服务
    const inventory = services.inventory.reserve(['item1']);
    return { orderId, payment, inventory };
  }
}

// ❌ 规则 5.3: 动态方法调用
export class DynamicDispatchBad {
  invoke(methodName: string, ...args: unknown[]): unknown {
    const obj = { create: () => 'created', update: () => 'updated' };
    return (obj as any)[methodName](...args);  // 计算属性
  }
}

// ❌ 规则 5.7: 分散的状态机
export class OrderStateBad {
  status: string = 'draft';

  applyEvent(event: string): void {
    if (this.status === 'draft' && event === 'submit') {
      this.status = 'pending';
    }
    if (this.status === 'pending' && event === 'confirm') {
      this.status = 'confirmed';
    }
    if (this.status === 'confirmed' && event === 'ship') {
      this.status = 'shipped';
    }
  }
}

// ❌ 规则 5.8: 错误吞掉
export class ErrorSwallowBad {
  async save(data: unknown): Promise<boolean> {
    try {
      // 假装保存
      return true;
    } catch (err) {
      // 静默忽略
      return false;
    }
  }
}

// ❌ 规则 5.9: 字符串路由表
const ROUTE_HANDLERS: Record<string, string> = {
  'GET /users': 'getUsers',
  'POST /users': 'createUser',
};

export class StringRouterBad {
  handle(method: string, path: string): string {
    const key = `${method} ${path}`;
    const handlerName = ROUTE_HANDLERS[key];
    return `Invoked ${handlerName}`;  // 动态分发
  }
}